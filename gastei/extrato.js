// Lê o extrato ou a fatura do banco (arquivo OFX) no próprio aparelho. Nada é enviado para fora.
// Testado com arquivos do Nubank (conta e cartão) e do Banco do Brasil (conta).
(() => {
"use strict";
const semAcento = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
// Número curto e sempre igual para o mesmo texto (dois FNV-1a de 32 bits): identifica o lançamento sem guardar o número da conta.
function marca(s) {
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
function texto(buf) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1252").decode(buf); }
}
const GERAIS = new Set("para pelo pela com das dos cartao credito debito conta pagamento pagamentos compra celular mercado mercadolivre comercio servicos tecnologia ltda brasil nubank banco dinheiro todos".split(" "));
const palavras = s => semAcento(s).split(/[^a-z0-9]+/).filter(p => p.length > 3 && !/^\d+$/.test(p) && !GERAIS.has(p));
// Nomes parecidos: um contém o outro, ou têm uma palavra em comum (o banco corta nomes longos).
function parecidos(a, b) {
  const x = semAcento(a).replace(/[^a-z0-9]/g, ""), y = semAcento(b).replace(/[^a-z0-9]/g, "");
  if (!x || !y) return false;
  if (x === y || Math.min(x.length, y.length) > 4 && (x.includes(y) || y.includes(x))) return true;
  const q = palavras(b);
  return palavras(a).some(p => q.some(r => p === r || Math.min(p.length, r.length) > 4 && (p.startsWith(r) || r.startsWith(p))));
}
function limpo(s) {
  s = s.replace(/^\d\d\/\d\d \d\d:\d\d\s+/, "").replace(/^(compra no d[ée]bito( via nupay)?|transfer[êe]ncia enviada pelo pix|pagamento de boleto efetuado|pix no cr[ée]dito|boleto no cr[ée]dito)\s*-\s*/i, "")
    .replace(/ - (parcela )?\d+\/\d+$/i, "").split(" - ")[0].replace(/^(mp|pg|ec|dl|stb|ifd|mtd|hna)\s*\*/i, "").replace(/^[\d.\/-]{8,}\s*/, "").replace(/\s+/g, " ").trim();
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s*])(\S)/g, (m, a, b) => a + b.toUpperCase());
  return s.slice(0, 40);
}
const PISTAS = [
  ["Comer fora", /ifood|99food|keeta|restaur|lanch|pizz|burg|churras|sorvet|acai|cafe\b|cafeteria|padaria|panif|confeit|bolos|subway|bombonie/],
  ["Mercado", /supermerc|mercearia|atacad|hortifr|acougue|congelados|mercado(?!\s*pago|\s*livre|\*)/],
  ["Transporte", /posto\b|combust|gasolin|uber|99 ?app|99 tecnologia|estaciona|allpark|pedagio|rede de p/],
  ["Casa", /energia|copel|sanepar|saneamento|condominio|imobiliaria|material de constr/]
];
const palpite = s => { s = semAcento(s); const p = PISTAS.find(x => x[1].test(s)); return p ? p[0] : "Outros"; };

function ler(buf) {
  const s = texto(buf);
  if (!/<OFX>/i.test(s) || !/<STMTTRN>/i.test(s)) return null;
  const campo = (t, k) => { const m = t.match(new RegExp("<" + k + ">([^<\\r\\n]*)", "i")); return m ? m[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim() : ""; };
  const fatura = /<CCSTMTRS>/i.test(s), conta = marca((fatura ? "c" : "b") + campo(s, "BANKID") + campo(s, "ACCTID")), vez = {}, linhas = [];
  let ruins = 0;
  for (const t of s.split(/<STMTTRN>/i).slice(1)) {
    const d = campo(t, "DTPOSTED").match(/^(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
    let n = campo(t, "TRNAMT").replace(/\s/g, ""); if (n.includes(",")) n = n.replace(/\./g, "").replace(",", ".");
    const valor = Math.round(Number(n) * 100);
    if (!d || !n || !Number.isFinite(valor)) { ruins++; continue; }
    if (!valor) continue;
    const memo = campo(t, "MEMO"), nome = campo(t, "NAME"), fit = campo(t, "FITID"), tudo = nome + " " + memo;
    let data = d.slice(1).join("-");
    // O Banco do Brasil põe a data da compra no texto ("05/12 14:56"); a do lançamento pode ser dias depois.
    const c = memo.match(/^(\d\d)\/(\d\d) \d\d:\d\d/);
    if (c && +c[2] > 0 && +c[2] < 13 && +c[1] > 0 && +c[1] < 32) data = (+c[2] > +d[2] ? d[1] - 1 : d[1]) + "-" + c[2] + "-" + c[1];
    const pc = memo.match(/ - (?:Parcela )?(\d{1,2})\/(\d{1,2})$/i), n2 = pc ? +pc[2] : 1, k = pc ? +pc[1] : 1, parc = n2 > 1 && k > 0 && k <= n2;
    // A mesma parcela volta em cada fatura com o mesmo código; por isso, nela a data não entra na marca. O BB repete código no mesmo dia: conta a vez.
    const chave = [fit, valor, parc ? "p" + n2 : d.slice(1).join(""), fit ? "" : memo].join("|"), z = parc ? 0 : vez[chave] = (vez[chave] || 0) + 1;
    linhas.push({ id: "g-x" + conta + "-" + marca(chave + "|" + z), fit, valor: Math.abs(valor), sai: valor < 0, data, texto: memo || nome, desc: limpo(memo || nome), ...(parc ? { k, n: n2 } : {}),
      forma: fatura ? "credito" : /compra (no d[ée]bito|com cart)|^d[ée]bito em conta/i.test(tudo) ? "debito" : "pix",
      boleto: /boleto/i.test(tudo), iof: /^iof\b/i.test(memo), estorno: /estorno/i.test(tudo),
      fatura: /pagamento (de fatura|recebido)|pgto.*cart[ãa]o/i.test(tudo), nocredito: /valor adicionado.*cr[ée]dito/i.test(tudo) });
  }
  return { conta, fatura, linhas, ruins };
}
window.X = { ler, parecidos, palavras, palpite, semAcento, marca };
})();
