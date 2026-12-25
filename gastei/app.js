(() => {
"use strict";
const { loc, DEMO } = G, { semAcento, parecidos } = X;
const $ = id => document.getElementById(id);
const CATS = ["Mercado", "Comer fora", "Transporte", "Casa", "Outros"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
let reg = loc.ler("reg", {}), tela = "inicio", dig = "", parc = 1, estado = "", edit = null, aberto = "", chegou = null, de = "";
let mesP = "", voltaP = "futuro";   // mês à mostra em "O que pagar" e tela de onde veio
let ladoDe = "sai";   // de qual tela (entra ou sai) veio "De quem é cada um"
let mesL = "", catL = "", ext = null, apagado = null, gx = null;   // Lançamentos: mês e categoria à mostra; extrato em conferência; último apagado; gasto em edição
let sim = "";   // valor digitado na simulação de compra
let pag = loc.ler("pag", { forma: "pix" });   // última forma de pagamento usada neste aparelho

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const R = c => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const p2 = n => String(n).padStart(2, "0");
const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
const vivos = tipo => Object.values(reg).filter(r => r.tipo === tipo && !r.del);
// Conta de todo mês pode ter valor fixo, valor que muda todo mês (varia; mes = mês em que foi preenchido) ou valer só em um mês (só mes, ex.: 13º).
// Varia e ainda não preenchida neste mês: renda conta zero; gasto conta o último valor. Assim o app nunca mostra dinheiro que não veio.
const velho = f => !!f.varia && f.mes !== hoje().slice(0, 7);
const valendo = (m = hoje().slice(0, 7)) => vivos("fixo").filter(f => !f.mes || f.mes === m || f.varia && f.lado === "sai");
const mesMais = (m, n) => { const [a, b] = m.split("-").map(Number), k = a * 12 + b - 1 + n; return Math.floor(k / 12) + "-" + p2(k % 12 + 1); };
const naTela = () => { const m = hoje().slice(0, 7); return vivos("fixo").filter(f => !f.mes || f.mes === m || f.varia); };
const obs = f => velho(f) ? (f.lado === "sai" ? "valor de " + nomeMes(f.mes) : "falta preencher") : f.varia ? "muda todo mês" : f.mes ? "só em " + nomeMes(f.mes) : "";
const nomeMes = m => MESES[Number(m.slice(5, 7)) - 1];
const soma = l => l.reduce((s, r) => s + r.valor, 0);
// Metas de guardar: são saídas "só em um mês" (as que se chamam Guardar... ou marcadas com guarda), por isso já descontam do que sobra.
// Depois de marcar quanto guardou (feito), valor vira o que saiu de verdade e a meta combinada fica em meta.
const ehMeta = f => f.lado === "sai" && !!f.mes && !f.varia && !f.cartao && (f.guarda === true || /^guardar/.test(semAcento(f.nome)));
const metas = () => vivos("fixo").filter(ehMeta).sort((a, b) => a.mes.localeCompare(b.mes) || a.id.localeCompare(b.id));
const alvo = f => f.feito ? f.meta : f.valor;
const metasDaLista = lista => lista.filter(r => r.guarda).map(r => {
  const x = metas().find(f => f.mes === r.mes);
  return x && alvo(x) !== r.valor ? { ...x, guarda: true, ...(x.feito ? { meta: r.valor } : { valor: r.valor }) } : null;
}).filter(Boolean);
// "1.234,56", "1234.56", "1.200" e "45" viram centavos; inválido = 0
function centavos(s) {
  s = String(s).replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^\d{1,7}(\.\d{0,2})?$/.test(s) ? Math.round(Number(s) * 100) : 0;
}
function gravar(r) {
  const antes = reg[r.id];
  reg[r.id] = { ...r, upd: Math.max(Date.now(), ((antes && antes.upd) || 0) + 1) };
  if (!loc.gravar("reg", reg)) alert("Não consegui salvar neste aparelho. Libere espaço e tente de novo.");
  clearTimeout(gravar.t); gravar.t = setTimeout(sincronizar, 1000);
}
// Parcelado: uma parcela por mês, a partir do mês da compra. Os centavos que sobram vão na primeira.
function parcela(valor, n, k) { const p = Math.floor(valor / n); return k ? p : valor - p * (n - 1); }
function noMes(g, m) {
  const [a, b] = g.data.split("-").map(Number), [c, d] = m.split("-").map(Number);
  const k = (c - a) * 12 + d - b, n = g.parc || 1;
  return k >= 0 && k < n ? parcela(g.valor, n, k) : 0;
}
const FORMA = { debito: "débito", credito: "crédito" };
function pagAtual() { const c = reg[pag.cartao]; return pag.forma === "pix" || (c && !c.del) ? pag : { forma: "pix" }; }
function nomePag(p) { return FORMA[p.forma] ? (reg[p.cartao] ? reg[p.cartao].nome + " " : "") + FORMA[p.forma] : p.forma === "pix" ? "Pix" : ""; }
// Separar por pessoa: cada gasto é de uma pessoa (p-1 ou p-2) ou dos dois ("nos"). Sem marcação = de quem ligou a separação (p-1).
const pessoas = () => ["p-1", "p-2"].map(i => reg[i]).filter(p => p && !p.del);
const eu = () => { const e = loc.ler("eu", ""); return pessoas().some(p => p.id === e) ? e : ""; };
const outra = () => pessoas().find(p => p.id !== eu());
const dono = r => r.de === "nos" || r.de === "p-2" ? r.de : "p-1";
const nomeDono = d => d === "nos" ? "Nosso" : d === eu() ? "Meu" : reg[d].nome;
const selo = r => { const d = dono(r); return `<span class="dono ${d === "nos" ? "nos" : d === eu() ? "" : "outra"}">${esc(nomeDono(d))}</span>`; };
const renda = (p, m) => soma(valendo(m).filter(f => f.lado === "entra" && dono(f) === p));
// Parte de cada um no que é dos dois, conforme a renda do mês. Sem renda nenhuma, metade.
function cota(p, m) { const a = renda("p-1", m), b = renda("p-2", m); return a + b ? (p === "p-1" ? a : b) / (a + b) : 0.5; }
// O mês inteiro, linha por linha: renda, o que já foi pago e o que falta pagar. p = uma pessoa (com a parte dela no Nosso) ou "" para os dois.
// Dinheiro de verdade: Pix, débito e boleto saem no mês; o crédito sai no mês seguinte, quando a fatura é paga.
// "Pago" é um registro à parte (pago-<mês>-<conta ou fat-cartão>): só muda a linha de lugar, nunca vira gasto nem muda a sobra.
const idPago = (m, ref) => `pago-${m}-${ref}`;
const foiPago = (m, ref) => { const r = reg[idPago(m, ref)]; return !!r && !r.del; };
function doMes(m, p = "") {
  const c = cota("p-1", m), minha = i => { const d = dono(i.r), a = Math.round(i.valor * c); return !p || d === p ? i.valor : d !== "nos" ? 0 : p === "p-1" ? a : i.valor - a; };
  const junta = l => l.reduce((s, i) => s + minha(i), 0);
  const linhas = aPagar(m).flatMap(g => g.fatura ? [{ ref: "fat-" + g.id, nome: g.nome, info: "cartão", fatura: true, valor: junta(g.itens), pago: foiPago(m, "fat-" + g.id) }]
    : g.compras ? [{ nome: g.nome, info: g.itens.length === 1 ? "1 compra" : g.itens.length + " compras", compras: true, valor: junta(g.itens), pago: true }]
    : g.itens.map(i => ({ ref: i.r.id, nome: i.nome, info: [i.info, p && dono(i.r) === "nos" ? "parte no Nosso" : ""].filter(Boolean).join(" · "), meta: ehMeta(i.r), valor: minha(i), pago: ehMeta(i.r) ? !!i.r.feito : foiPago(m, i.r.id) }))
  ).filter(l => l.valor).sort((a, b) => b.valor - a.valor);
  const entra = junta(valendo(m).filter(f => f.lado === "entra").map(f => ({ r: f, valor: f.valor }))), pago = soma(linhas.filter(l => l.pago)), falta = soma(linhas.filter(l => !l.pago));
  // Mês que ainda não chegou: guarda também o dia a dia, igual a Próximos meses. Por pessoa, divide como o Nosso.
  const rt = m > hoje().slice(0, 7) ? reservaDe(m) : 0, r1 = Math.round(rt * c), reserva = !p ? rt : p === "p-1" ? r1 : rt - r1;
  return { m, entra, linhas, pago, falta, reserva, sobra: entra - pago - falta - reserva };
}
const resumo = () => doMes(hoje().slice(0, 7));

// Próximos meses: o que já está comprometido em cada um e quanto fica livre depois de reservar o dia a dia (mercado, comer fora, transporte).
// Renda que muda todo mês não conta: ela ainda não é certa.
const avista = (g, x) => (g.parc || 1) === 1 && (g.forma === "credito" ? mesMais(g.data.slice(0, 7), 1) : g.data.slice(0, 7)) === x;
function diaADia() {
  const r = reg["dia-a-dia"]; if (r && !r.del) return r.valor;
  const m = hoje().slice(0, 7), t = x => soma(vivos("gasto").filter(g => (g.parc || 1) === 1 && g.data.slice(0, 7) === x));
  return Math.max(t(m), t(mesMais(m, -1)));
}
// O que ainda falta reservar para o dia a dia no mês: a reserva menos o que já foi comprado à vista e cai nele.
const reservaDe = m => Math.max(0, diaADia() - soma(vivos("gasto").filter(g => avista(g, m))));
function futuro(k) {
  const m = mesMais(hoje().slice(0, 7), k), ant = mesMais(m, -1), sai = x => valendo(x).filter(f => f.lado === "sai");
  const contas = sai(m).filter(f => !f.cartao), fcart = sai(ant).filter(f => f.cartao), gs = vivos("gasto");
  const vista = soma(gs.filter(g => avista(g, m)));
  const parcelas = gs.filter(g => g.parc > 1).map(g => { const x = g.forma === "credito" ? ant : m, [a, b] = g.data.split("-").map(Number), [c, d] = x.split("-").map(Number); return { nome: g.desc || g.cat, k: (c - a) * 12 + d - b + 1, n: g.parc, valor: noMes(g, x) }; }).filter(p => p.valor).sort((x, y) => y.valor - x.valor);
  const ja = soma(contas) + soma(fcart) + soma(parcelas) + vista, reserva = reservaDe(m);
  return { m, contas: soma(contas), fcart: soma(fcart), parcelas, vista, ja, reserva, livre: soma(valendo(m).filter(f => f.lado === "entra")) - ja - reserva };
}
// O que pagar em um mês, nome por nome: contas, a fatura de cada cartão (compras do mês anterior) e o que já está marcado em Pix ou débito. A soma é o "já tem" de futuro().
function aPagar(m) {
  const ant = mesMais(m, -1), sai = x => valendo(x).filter(f => f.lado === "sai"), cartoes = {};
  const conta = f => ({ nome: f.nome, info: obs(f), valor: f.valor, r: f });
  const compra = (g, x) => { const k = numMes(x) - numMes(g.data.slice(0, 7)) + 1; return { nome: g.desc || g.cat, info: g.parc > 1 ? `parcela ${k} de ${g.parc}` + (k === g.parc ? ", última" : "") : "compra de " + dm(g.data), valor: noMes(g, x), r: g }; };
  const por = (id, i) => (cartoes[id] = cartoes[id] || []).push(i);
  for (const f of sai(ant)) if (f.cartao) por(f.cartao, conta(f));
  for (const g of vivos("gasto")) if (g.forma === "credito" && noMes(g, ant)) por(g.cartao || "", compra(g, ant));
  const grupo = (nome, l, mais) => ({ nome, itens: l.sort((a, b) => b.valor - a.valor), total: soma(l), ...mais });
  return [grupo("Contas", sai(m).filter(f => !f.cartao).map(conta)),
    ...Object.entries(cartoes).map(([id, l]) => grupo("Fatura " + (reg[id] ? reg[id].nome : "do cartão"), l, { fatura: true, id: id || "sem" })).sort((a, b) => b.total - a.total),
    grupo("Compras no Pix e débito", vivos("gasto").filter(g => g.forma !== "credito" && noMes(g, m)).map(g => compra(g, m)), { compras: true })].filter(g => g.itens.length);
}
// Compra no crédito feita hoje: a 1ª parcela cai no mês que vem. Cabe sem apertar = a parcela usa no máximo metade do que fica livre em cada mês.
function simular(v) {
  if (!v) return "Digite o valor da compra.";
  const f = [...Array(24)].map((_, i) => futuro(i + 1)), apertado = l => l.reduce((a, b) => b.livre < a.livre ? b : a);
  for (let n = 1; n <= 24; n++) {
    if (!f.slice(0, n).every((x, k) => parcela(v, n, k) * 2 <= x.livre)) continue;
    const p = apertado(f.slice(0, n)), k = f.indexOf(p);
    return `<strong>${n === 1 ? `Cabe em 1×, ${R(v)}` : `Cabe em ${n}× de ${R(parcela(v, n, 1))}`}</strong><br>${n === 1 ? `Paga em ${nomeMes(p.m)}.` : `De ${nomeMes(f[0].m)} a ${nomeMes(f[n - 1].m)}. Menos parcelas que isso aperta.`}<br>Mês mais apertado: ${nomeMes(p.m)}, ainda ficam ${R(p.livre - parcela(v, n, k))}.`;
  }
  const p = apertado(f.slice(0, 12));
  return `<strong class="falta">Agora não cabe sem apertar</strong><br>${p.livre <= 0 ? `Em ${nomeMes(p.m)} já faltam ${R(-p.livre)}.` : `O mês mais apertado é ${nomeMes(p.m)}: só ficam livres ${R(p.livre)}.`}`;
}

// Lista pronta que chegou pelo Drive: aceita só campos conhecidos e válidos. Cada arquivo entra uma vez (registro "lote").
function limpar(r) {
  const cent = v => Number.isInteger(v) && v > 0 && v < 1e9, txt = (s, n) => String(s || "").trim().slice(0, n);
  if (!r || !/^[\w-]{3,60}$/.test(r.id)) return null;
  const o = { id: r.id, tipo: r.tipo, ...(["nos", "p-1", "p-2"].includes(r.de) ? { de: r.de } : {}) };
  if (r.tipo === "cartao") return txt(r.nome, 30) ? { ...o, nome: txt(r.nome, 30) } : null;
  const meta = r.tipo === "fixo" && r.guarda === true;
  if (meta && !(r.lado === "sai" && !r.varia && /^20\d\d-(0[1-9]|1[0-2])$/.test(r.mes))) return null;
  if (!cent(r.valor) && !(meta && r.valor === 0)) return null;
  if (r.tipo === "fixo") return ["entra", "sai"].includes(r.lado) && txt(r.nome, 30) ? { ...o, lado: r.lado, nome: txt(r.nome, 30), valor: r.valor, ...(/^20\d\d-(0[1-9]|1[0-2])$/.test(r.mes) ? { mes: r.mes, ...(r.varia === true ? { varia: true } : {}) } : {}), ...(meta ? { guarda: true } : r.cartao && r.lado === "sai" ? { cartao: String(r.cartao) } : {}) } : null;
  if (r.tipo !== "gasto" || !/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.data) || !CATS.includes(r.cat) || !["pix", "debito", "credito"].includes(r.forma)) return null;
  if (r.parc !== undefined && !(Number.isInteger(r.parc) && r.parc > 1 && r.parc < 100)) return null;
  return { ...o, valor: r.valor, data: r.data, cat: r.cat, forma: r.forma, ...(r.cartao ? { cartao: String(r.cartao) } : {}), ...(r.parc ? { parc: r.parc } : {}), ...(txt(r.desc, 40) ? { desc: txt(r.desc, 40) } : {}) };
}
// Conta fixa que já existe e que a lista diz em qual cartão cai: só recebe o cartão, o resto fica como está.
function ligar(lista, troca) {
  return lista.filter(r => r.tipo === "fixo" && r.cartao).map(r => {
    const x = reg[r.id] || vivos("fixo").find(f => f.lado === r.lado && semAcento(f.nome) === semAcento(r.nome)), c = reg[troca[r.cartao] || r.cartao];
    return x && !x.del && !x.cartao && c && !c.del ? { ...x, cartao: c.id } : null;
  }).filter(Boolean);
}
// Tira da lista o que já existe aqui com o mesmo nome (conta fixa ou cartão), para não contar em dobro.
function novos(lista, troca = {}) {
  const n = semAcento;
  const l = lista.filter(r => {
    if (r.guarda) return !reg[r.id] && !metas().some(x => x.mes === r.mes);
    if (reg[r.id]) return false;
    const igual = r.tipo !== "gasto" && vivos(r.tipo).find(x => x.lado === r.lado && n(x.nome) === n(r.nome));
    if (igual) troca[r.id] = igual.id;
    return !igual;
  });
  return l.map(r => troca[r.cartao] ? { ...r, cartao: troca[r.cartao] } : r);
}
function comLista() {
  const upd = Date.now(), o = { ...reg };
  const troca = {}, l = novos(chegou.lista, troca);
  for (const r of [...l, ...ligar(chegou.lista, troca), ...metasDaLista(chegou.lista)]) o[r.id] = { ...r, upd: Math.max(upd, ((o[r.id] && o[r.id].upd) || 0) + 1) };
  o["lote-" + chegou.id] = { id: "lote-" + chegou.id, tipo: "lote", upd };
  return o;
}
// ---------- lançamentos repetidos ----------
const doBanco = r => /^g-(lt\d|x)/.test(r.id);   // veio de extrato ou fatura; o resto foi lançado à mão
const dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const idPar = (a, b) => "par-" + [a, b].sort().join("~");
const mantido = (a, b) => { const p = reg[idPar(a, b)]; return !!p && !p.del; };
// Mesmo valor e mesmas parcelas. Dois do banco: só no mesmo dia e com nome parecido. Lançado à mão e banco: até 3 dias. Dois à mão: mesmo dia.
function igual(a, b) {
  if (a.valor !== b.valor || (a.parc || 1) !== (b.parc || 1)) return false;
  const d = dias(a.data, b.data), pa = doBanco(a), pb = doBanco(b), nome = parecidos(a.desc, b.desc);
  if (pa && pb) return d === 0 && nome;
  return d <= (pa || pb ? 3 : 0) && (!a.desc || !b.desc || nome);
}
// Cada lançamento aparece em um par só, com o mais próximo. Par que a pessoa mandou manter não volta.
function repetidos() {
  const gs = vivos("gasto"), porValor = {}, pares = [], usado = new Set();
  const decididos = new Set(vivos("par").flatMap(p => [p.a, p.b]));
  for (const g of gs) (porValor[g.valor] = porValor[g.valor] || []).push(g);
  for (const l of Object.values(porValor)) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (mantido(a.id, b.id) || !igual(a, b)) continue;
    // lançado à mão que já foi conferido com um do banco não é comparado com os outros do banco
    if (doBanco(a) !== doBanco(b) && decididos.has(doBanco(a) ? b.id : a.id)) continue;
    pares.push({ a, b, d: dias(a.data, b.data) });
  }
  for (const g of gs) {
    if (g.parc > 1) continue;
    const f = valendo(g.data.slice(0, 7)).find(f => f.lado === "sai" && f.valor === g.valor && !mantido(g.id, f.id) && (parecidos(g.desc, f.nome) || !g.desc && !doBanco(g)));
    if (f) pares.push({ a: g, b: f, d: 9 });
  }
  return pares.sort((x, y) => x.d - y.d || y.a.data.localeCompare(x.a.data) || x.a.id.localeCompare(y.a.id)).filter(p => !usado.has(p.a.id) && !(p.b.tipo === "gasto" && usado.has(p.b.id)) && usado.add(p.a.id) && usado.add(p.b.id));
}
// ---------- teto por categoria: só compra à vista feita no mês, dos dois juntos ----------
const tetos = () => CATS.map((c, i) => ({ c, i, t: reg["teto-" + i] })).filter(x => x.t && !x.t.del && x.t.valor);
const gastoCat = (c, m) => soma(vivos("gasto").filter(g => g.cat === c && (g.parc || 1) === 1 && g.data.slice(0, 7) === m));
// ---------- extrato do banco ----------
// st: entra | dup (parece repetido) | fora. "sim" diz se vai entrar; a pessoa pode trocar em todos, menos nos que já estão no app.
function conferir(x) {
  const gs = vivos("gasto"), usado = new Set(), vista = gs.filter(g => (g.parc || 1) === 1).map(g => g.data.slice(0, 7)).sort();
  const comeco = vista[0] || hoje().slice(0, 7), pessoasN = pessoas().map(p => p.nome), nc = x.linhas.filter(l => l.nocredito).map(l => l.data + l.valor);   // Pix no crédito: entra e sai o mesmo valor no mesmo dia
  const pref = "g-x" + x.conta + "-", vistoAgora = new Set(), nCart = vivos("cartao").filter(c => c.id !== x.cartao);
  const r = x.linhas.map(l => ({ ...l, cat: "", st: "", por: "" }));
  const fora = (l, por, trava) => { l.st = "fora"; l.por = por; l.trava = !!trava; }, dup = (l, por, de) => { l.st = "dup"; l.por = por; l.par = de; };
  for (const l of r) {
    if (vistoAgora.has(l.id)) { fora(l, "aparece duas vezes nos arquivos", true); continue; }
    vistoAgora.add(l.id);
    if (reg[l.id]) { fora(l, reg[l.id].del ? "você apagou antes" : "já está no app", !reg[l.id].del); usado.add(l.id); if (reg[l.id].del) l.volta = true; }
    else if (!l.sai) fora(l, l.estorno ? "estorno: corrija ou apague a compra" : l.fatura ? "pagamento da fatura" : l.nocredito ? "Pix no crédito" : "dinheiro que entrou", true);
    else if (l.fatura) fora(l, "pagamento da fatura: as compras já contam", true);
    else if (l.forma === "pix" && !l.boleto && nc.includes(l.data + l.valor)) { nc.splice(nc.indexOf(l.data + l.valor), 1); fora(l, "Pix no crédito: vem na fatura do cartão"); }
  }
  // parcelas que já estão no app: mesmo número de parcelas, valor e mês
  for (const l of r) if (!l.st && l.n) {
    const m = l.data.slice(0, 7), g = gs.filter(g => !usado.has(g.id) && g.parc === l.n && Math.abs(parcela(g.valor, l.n, l.k - 1) - l.valor) <= 2 && Math.abs(numMes(m) - numMes(g.data.slice(0, 7)) + 1 - l.k) <= 1).sort((a, b) => parecidos(l.desc, b.desc) - parecidos(l.desc, a.desc))[0];
    if (g) { usado.add(g.id); parecidos(l.desc, g.desc) ? fora(l, "já está no app", true) : dup(l, "mesma parcela de " + (g.desc || g.cat), g); }
  }
  for (const l of r) if (!l.st && l.data.slice(0, 7) < comeco) fora(l, "antes de começar a usar o Gastei");
  // compra que já está no app: primeiro o mesmo dia e o nome parecido, depois o resto. Cada uma casa uma vez só.
  const cand = [];
  for (const l of r) if (!l.st && !l.n) for (const g of gs) {
    if ((g.parc || 1) > 1 || g.valor !== l.valor || usado.has(g.id) || g.id.startsWith(pref)) continue;
    const d = dias(l.data, g.data), nome = parecidos(l.desc, g.desc);
    if (d > 3 || !(nome || d === 0 || !doBanco(g) && !g.desc)) continue;
    cand.push({ l, g, d, p: d * 2 + (nome ? 0 : 1) });
  }
  for (const c of cand.sort((a, b) => a.p - b.p)) if (!c.l.st && !usado.has(c.g.id)) { usado.add(c.g.id); dup(c.l, (c.g.desc || c.g.cat) + ", " + dm(c.g.data) + (doBanco(c.g) ? ", já está no app" : ", lançado à mão"), c.g); }
  for (const l of r) if (!l.st) {
    const f = valendo(l.data.slice(0, 7)).filter(f => f.lado === "sai").sort((a, b) => (b.valor === l.valor) - (a.valor === l.valor)).find(f => f.valor === l.valor || parecidos(l.desc, semNomes(f.nome, pessoasN)));
    const entre = l.forma === "pix" && !l.boleto && pessoasN.some(n => { const q = semAcento(n).split(" ")[0]; return semAcento(l.desc).split(" ").some(p => p === q || q.length > 3 && p.startsWith(q)); });
    if (entre) dup(l, "parece Pix entre vocês" + (f && f.valor === l.valor ? ", ou " + f.nome : ""));
    else if (f) dup(l, "parece " + f.nome + ", que já está em Saídas", f);
    else if (l.boleto && nCart.some(c => parecidos(l.desc, semNomes(c.nome, pessoasN)))) dup(l, "parece a fatura de um cartão");
  }
  for (const l of r) if (l.iof && l.st !== "fora") { const p = l.fit && r.find(o => o !== l && !o.iof && o.fit === l.fit); if (p) { l.st = p.st === "entra" ? "" : p.st; l.por = p.por; l.trava = p.trava; l.par = p.par; } }
  for (const l of r) {
    if (!l.st) l.st = "entra";
    l.sim = l.st === "entra";
    const antes = l.sai && gs.filter(g => g.desc && parecidos(l.desc, g.desc)).sort((a, b) => b.data.localeCompare(a.data))[0];
    l.cat = antes ? antes.cat : X.palpite(l.texto);
  }
  return r.sort((a, b) => b.data.localeCompare(a.data));
}
const numMes = m => { const [a, b] = m.split("-").map(Number); return a * 12 + b; };
const dm = d => d.slice(8) + "/" + d.slice(5, 7);
const semNomes = (s, nomes) => s.split(" ").filter(p => !nomes.some(n => semAcento(n).split(" ")[0] === semAcento(p))).join(" ");
function gravarExtrato() {
  const upd = Date.now(), o = { ...reg }, poe = r => { o[r.id] = { ...r, upd: Math.max(upd, ((o[r.id] && o[r.id].upd) || 0) + 1) }; };
  let n = 0;
  for (const l of ext.linhas) {
    if (!l.sim || l.trava || o[l.id] && !o[l.id].del) continue;
    let data = l.data;
    if (l.n) { const m = mesMais(l.data.slice(0, 7), 1 - l.k), [a, b] = m.split("-").map(Number); data = m + "-" + p2(Math.min(Number(l.data.slice(8)), new Date(a, b, 0).getDate())); }
    poe({ id: l.id, tipo: "gasto", valor: l.valor * (l.n || 1), data, cat: l.cat, forma: l.forma, ...(l.forma !== "pix" && ext.cartao ? { cartao: ext.cartao } : {}), ...(l.n ? { parc: l.n } : {}), desc: l.desc, ...(eu() ? { de: ext.de } : {}) });
    if (l.par) poe({ id: idPar(l.id, l.par.id), tipo: "par", a: l.id, b: l.par.id });
    n++;
  }
  if (ext.cartao) poe({ id: "conta-" + ext.conta, tipo: "conta", cartao: ext.cartao, ...(eu() ? { de: ext.de } : {}) });
  if (!loc.gravar("reg", o)) { alert("Não consegui salvar neste aparelho. Libere espaço e tente de novo."); return -1; }
  reg = o; sincronizar(); return n;
}
async function abrirExtrato(arqs) {
  const lidos = [], ruins = [];
  for (const a of arqs) {
    let x = null;
    try { if (a.size < 5e6) x = X.ler(await a.arrayBuffer()); } catch (e) { console.error(e); }
    x && x.linhas.length ? lidos.push(x) : ruins.push(a.name);
  }
  if (ruins.length) alert("Não consegui ler: " + ruins.join(", ") + ".\n\nNo app do banco, exporte o extrato ou a fatura em OFX.");
  if (!lidos.length) return;
  // um banco por vez: cada conta tem o seu cartão e o seu dono
  const conta = lidos[0].conta, mesmos = lidos.filter(x => x.conta === conta), c = reg["conta-" + conta];
  if (mesmos.length < lidos.length) alert("Os arquivos são de contas diferentes. Vou mostrar a primeira; depois leia as outras.");
  ext = { conta, fatura: mesmos[0].fatura, brutas: mesmos.flatMap(x => x.linhas), ruins: mesmos.reduce((s, x) => s + x.ruins, 0), cartao: c && reg[c.cartao] && !reg[c.cartao].del ? c.cartao : "", de: c && c.de || eu() };
  ext.linhas = conferir({ ...ext, linhas: ext.brutas });
  tela = "extrato"; menu = false; $("app").scrollTop = 0; render();
}
// ---------- só visual ----------
let metaE = null, quem = 0, mesAb = null, verPagos = false, pagou = null, menu = false, salvou = 0, abriuEm = 0;   // nada disso é gravado
const I = {
  guardar: '<path d="M4 5h16v4H4zM5.5 9v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9M12 12v5M9.5 14.5h5"/>',
  ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8v.1"/>',
  lanc: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', inicio: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>', entra: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', sai: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>', cartoes: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/>', futuro: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', tri: '<path d="M4 7h16M4 12h16M4 17h16"/>', volta: '<path d="M14 6l-6 6 6 6"/>',
  Mercado: '<path d="M3 4h3l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>', "Comer fora": '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-3 8 0 10"/>', Transporte: '<path d="M4 16v-4l2-6h12l2 6v4zM4 12h16"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/>', Casa: '<path d="M3 11 12 4l9 7v9H3z"/>', Outros: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const CORES = ["#7fd1ff", "#ffc46b", "#c5b0ff", "#ff9f9f", "#b7c6da"];
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const bola = (k, cor) => `<span class="bola" style="--k:${cor}">${svg(k)}</span>`;
const TELAS = [["inicio", "Início"], ["lanc", "Lançamentos"], ["entra", "Entradas"], ["sai", "Saídas"], ["cartoes", "Cartões"], ["guardar", "Guardar"], ["futuro", "Próximos meses"], ["ajuda", "Como usar"]];
const tri = () => `<button class="tri" data-menu aria-label="Abrir menu" aria-controls="menu" aria-expanded="${menu}">${svg("tri")}Gastei</button>`;
function pintaMenu(atual) {
  const enc = loc.ler("enc", false);
  $("raiz").classList.toggle("enc", enc);
  $("menu").innerHTML = `<strong>Gastei</strong>` + TELAS.map(([t, n]) => `<button data-ir="${t}" aria-label="${n}" title="${n}" ${({ separar: ladoDe, repetidos: "lanc", extrato: "lanc", pagar: "futuro" }[atual] || atual) === t ? 'aria-current="page"' : ""}>${svg(t)}<span>${n}</span></button>`).join("") +
    `<button class="rec" data-encolher aria-label="${enc ? "Abrir menu" : "Encolher menu"}" title="${enc ? "Abrir menu" : "Encolher menu"}">${svg(enc ? "tri" : "volta")}<span>Encolher menu</span></button>`;
}
// Menu aberto (celular) e folha deixam o fundo sem foco.
function travas() {
  const folha = !$("folha").hidden;
  $("raiz").classList.toggle("aberto", menu);
  $("app").inert = $("fab").inert = folha || menu;
  $("menu").inert = folha;
  const t = document.querySelector(".tri"); if (t) t.setAttribute("aria-expanded", menu);
}
function abrirMenu(v) {
  menu = v; travas();
  const f = document.querySelector(v ? "#menu [aria-current], #menu button" : ".tri");
  if (f) setTimeout(() => f.focus({ preventScroll: true }), v ? 60 : 0);
}
function avisoPago() { pagou = null; const f = document.querySelector(".pgo"); if (f) f.remove(); }   // o Desfazer do "pago" some sozinho
function refocar(sel) { const f = document.querySelector(sel); if (f) f.focus({ preventScroll: true }); }
const MESES_INICIO = 4;   // este mês e os 3 seguintes; o resto fica em Próximos meses
function cxMes(x, agora) {
  const ab = (mesAb === null ? hoje().slice(0, 7) : mesAb) === x.m, neg = x.sobra < 0, l = x.linhas.filter(i => !i.pago), pg = x.linhas.filter(i => i.pago);
  const leg = (c, t, v, k = "") => `<span class="leg ${k}"><span style="color:var(${c})">${t}</span><b>${R(v)}</b></span>`;
  const corpo = i => `<span class="t">${esc(i.nome)}${i.info ? `<small>${esc(i.info)}</small>` : ""}</span><b>${R(i.valor)}</b>`;
  const linha = i => !agora ? `<div class="li">${corpo(i)}</div>` : i.compras ? `<button class="li" data-ir="lanc"><span class="o ok">✓</span>${corpo(i)}</button>`
    : `<button class="li" ${i.meta ? `data-meta="${esc(i.ref)}"` : `data-pago="${esc(i.ref)}"`} aria-label="${esc(i.nome)}, ${R(i.valor)}, ${i.pago ? "já paguei. Tocar para desmarcar" : "falta pagar. Tocar para marcar como pago"}"><span class="o ${i.pago ? "ok" : ""}">${i.pago ? "✓" : ""}</span>${corpo(i)}</button>`;
  return `<div class="cx mm ${agora ? "agora" : ""}"><button class="mt" data-abmes="${x.m}" aria-expanded="${ab}"><span class="mn"><span>${nomeMes(x.m)}${x.m.slice(0, 4) === hoje().slice(0, 4) ? "" : " de " + x.m.slice(0, 4)}${agora ? " (agora)" : ""}</span><i>${ab ? "–" : "+"}</i></span>
    <span class="bar" aria-hidden="true">${[["--pg", x.pago], ["--fa", x.falta], ["--dd", x.reserva], ["--ac", x.sobra]].map(([c, v]) => v > 0 ? `<i style="flex:${v} 1 0;background:var(${c})"></i>` : "").join("")}</span>
    ${leg("--tx", "Renda", x.entra)}${agora ? leg("--pg", "Já paguei", x.pago) : ""}${leg("--fa", agora ? "Falta pagar" : "Vou pagar", x.falta)}${x.reserva ? leg("--dd", "Dia a dia", x.reserva) : ""}${leg(neg ? "--ne" : "--ac", neg ? "Vai faltar" : "Sobra", Math.abs(x.sobra), neg ? "sob neg" : "sob")}</button>` +
    (!ab ? "" : `<div class="mc">${l.map(linha).join("") || `<p class="m">${agora ? "Tudo pago neste mês." : "Nada marcado para este mês ainda."}</p>`}
      ${agora && pg.length ? `<button class="link esq" data-verpagos aria-expanded="${verPagos}">${verPagos ? "Esconder o que já paguei" : `Ver o que já paguei (${pg.length})`}</button>${verPagos ? pg.map(linha).join("") : ""}` : ""}
      ${x.linhas.some(i => i.fatura) ? `<button class="link esq" data-pagar="${x.m}">Ver as compras da fatura</button>` : ""}</div>`) + "</div>";
}
function inicio() {
  const r = resumo(), u = reg[loc.ler("ultimo", "")], nr = repetidos().length;
  const g = DEMO ? "Demonstração" : { ok: "Guardado no Google Drive", indo: "Guardando…", erro: "Não consegui guardar no Drive. Está salvo neste aparelho" }[estado];
  const avisos = (naTela().some(velho) ? `<button class="pag" data-ir="${naTela().some(f => velho(f) && f.lado === "entra") ? "entra" : "sai"}"><span>Falta preencher valor de ${MESES[new Date().getMonth()]}</span><b>Ver</b></button>` : "") +
    (nr ? `<button class="pag alerta" data-ir="repetidos"><span>${nr === 1 ? "1 lançamento parece repetido" : nr + " lançamentos parecem repetidos"}</span><b>Ver</b></button>` : "") +
    (chegou ? `<button class="pag" data-ir="lista"><span>Chegou uma lista de lançamentos</span><b>Ver</b></button>` : "");
  const convite = DEMO && G.TOUR || loc.ler("viuajuda", false) ? "" : `<button class="pag" data-ir="ajuda"><span>Aprenda a mexer no Gastei</span><b>Ver</b></button>`;
  const pe = `${u && !u.del ? `<div class="ult"><span>${esc(u.cat)} ${R(u.valor)}${u.parc > 1 ? ` em ${u.parc}×` : ""}${nomePag(u) ? " · " + esc(nomePag(u)) : ""}</span><button class="link" data-desfazer>Desfazer</button></div>` : ""}
    ${g ? `<div class="m drive">${g}</div>` : `<button class="link drive" data-entrar>Entrar no Google para guardar</button>`}`;
  if (!r.entra) return `<div class="tela centro">${tri()}${avisos}${convite}<div class="meio m">Para começar, diga quanto entra por mês</div><button class="cheio" data-ir="entra">Começar</button>${pe}</div>`;
  const ps = eu() ? pessoas() : [], p = ps[quem - 1], o = p && ps[2 - quem], mes = hoje().slice(0, 7), l = [...Array(MESES_INICIO)].map((_, i) => doMes(mesMais(mes, i), p ? p.id : ""));
  const falta = ps.map(x => doMes(mes, x.id).sobra), muda = vivos("fixo").some(f => f.lado === "entra" && f.varia);
  const botoes = !ps.length ? "" : `<div class="pts" role="group" aria-label="De quem">${["Os dois", ...ps.map(x => x.nome)].map((n, i) => `<button data-quem="${i}" aria-pressed="${i === (p ? quem : 0)}" class="${i && falta[i - 1] < 0 ? "falta" : ""}">${esc(n)}</button>`).join("")}</div>`;
  const feito = pagou && reg[pagou.id] && !reg[pagou.id].del ? `<div class="pgo" role="status"><span>${esc(pagou.nome)}: pago</span><button class="link" data-despago>Desfazer</button></div>` : "";
  return `<div class="tela ini">${tri()}${avisos}${convite}${botoes}${o && l[0].sobra > 0 && falta[2 - quem] < 0 ? `<p class="m cobre">Cuidado: vai faltar ${R(-falta[2 - quem])} para ${esc(o.nome)} neste mês.</p>` : ""}
    ${l.map((x, i) => cxMes(x, !i)).join("")}
    <p class="m">Dia a dia é a reserva para mercado, comida e transporte. Para mudar o valor, toque em Ver mais meses.${muda ? " Renda que muda todo mês ainda não entra nos próximos meses." : ""}</p>
    <button class="link esq" data-ir="futuro">Ver mais meses</button>${pe}${feito}</div>`;
}
function telaGuardar() {
  const l = metas(), m = hoje().slice(0, 7), nome = f => nomeMes(f.mes) + (f.mes.slice(0, 4) === m.slice(0, 4) ? "" : " de " + f.mes.slice(0, 4));
  const total = l.reduce((s, f) => s + alvo(f), 0), ja = soma(l.filter(f => f.feito)), vez = l.find(f => !f.feito && f.mes <= m), prox = l.find(f => !f.feito && f.mes > m);
  const estado = f => f.feito ? (f.valor >= alvo(f) ? "guardaram " : "guardaram só ") + R(f.valor) : f.mes < m ? "falta marcar" : f.mes === m ? "é a deste mês" : "";
  return `<div class="tela">${tri()}<div class="cx"><h2>Guardar</h2>` + (!l.length ? `<p class="m">Nenhuma meta ainda.</p>` :
    `<div class="teto"><div><span>Já guardaram</span><b>${R(ja)}</b></div><i style="--p:${total ? Math.min(100, ja / total * 100) : 0}%;--k:var(--ac)"></i><small>meta de ${R(total)} até ${nome(l[l.length - 1])}</small></div>` +
    (vez ? `<button class="cheio" data-meta="${esc(vez.id)}" style="margin-top:12px">Marcar ${nomeMes(vez.mes)}</button>` : prox ? `<p class="m">Próxima: ${nome(prox)}, ${R(alvo(prox))}</p>` : "")) + `</div>
    <div class="cx"><h2>Meta de cada mês</h2>` + l.map(f => `<button class="lin" data-meta="${esc(f.id)}"><span>${nome(f)}${estado(f) ? ` <i>${estado(f)}</i>` : ""}</span><b>${R(alvo(f))}</b></button>`).join("") +
    `<button class="link esq" data-novameta>+ Adicionar mês</button></div><div class="m">A meta já sai do Vai sobrar no mês dela. Toque em um mês para mudar a meta ou marcar quanto guardaram.</div></div>`;
}
function abrirMeta(f) {
  metaE = f; const s = v => (v / 100).toFixed(2).replace(".", ",");
  $("mtT").textContent = "Guardar em " + nomeMes(f.mes);
  $("mtM").value = f.id ? s(alvo(f)) : ""; $("mtG").value = f.feito ? s(f.valor) : "";
  $("mtE").hidden = true; $("mtA").hidden = !f.id; $("mt").showModal();
}
function cxTetos() {
  const m = hoje().slice(0, 7), l = tetos();
  if (!l.length) return `<button class="pag" data-tetos><span>Teto de gasto por categoria</span><b>Definir</b></button>`;
  return `<div class="cx"><h2>Teto de ${nomeMes(m)}</h2>` + l.map(({ c, i, t }) => {
    const g = gastoCat(c, m), r = t.valor - g;
    return `<div class="teto"><div><span>${c}</span><b class="${r < 0 ? "falta" : ""}">${r < 0 ? "passou " : r ? "resta " : "acabou, "}${R(Math.abs(r))}</b></div><i style="--p:${Math.min(100, g / t.valor * 100)}%;--k:${r < 0 ? "var(--ne)" : CORES[i]}"></i><small>${R(g)} de ${R(t.valor)}</small></div>`;
  }).join("") + `<button class="link esq" data-tetos>Mudar tetos</button></div>`;
}
const linhaG = (g, m) => {
  const k = g.parc > 1 ? numMes(m) - numMes(g.data.slice(0, 7)) + 1 : 0;
  return `<button class="li" data-gasto="${esc(g.id)}">${bola(I[g.cat] ? g.cat : "Outros", CORES[Math.max(0, CATS.indexOf(g.cat))])}<span class="t">${esc(g.desc || g.cat)}<small>${[g.desc ? g.cat : "", nomePag(g), k ? `parcela ${k}/${g.parc}` : "", eu() ? nomeDono(dono(g)) : ""].filter(Boolean).map(esc).join(" · ")}</small></span><b>${R(noMes(g, m))}</b></button>`;
};
const cxApagado = () => apagado && reg[apagado] && reg[apagado].del ? `<div class="ult"><span>Apagado: ${esc(reg[apagado].desc || reg[apagado].cat)} ${R(reg[apagado].valor)}</span><button class="link" data-voltar>Desfazer</button></div>` : "";
function telaLanc() {
  const m = mesL || hoje().slice(0, 7), nr = repetidos().length, todos = vivos("gasto").filter(g => noMes(g, m)), l = todos.filter(g => !catL || g.cat === catL);
  const ord = (x, y) => y.data.localeCompare(x.data) || (y.upd || 0) - (x.upd || 0), novas = l.filter(g => g.data.slice(0, 7) === m).sort(ord), velhas = l.filter(g => g.data.slice(0, 7) !== m).sort(ord);
  const porDia = {}; for (const g of novas) (porDia[g.data] = porDia[g.data] || []).push(g);
  const sm = x => x.reduce((s, g) => s + noMes(g, m), 0), cats = CATS.filter(c => todos.some(g => g.cat === c) || c === catL);
  return `<div class="tela">${tri()}${nr ? `<button class="pag alerta" data-ir="repetidos"><span>${nr === 1 ? "1 lançamento parece repetido" : nr + " lançamentos parecem repetidos"}</span><b>Ver</b></button>` : ""}${cxApagado()}
    <div class="mesn"><button data-mes="-1" aria-label="Mês anterior">${svg("volta")}</button><div><h2>${nomeMes(m)}${m.slice(0, 4) === hoje().slice(0, 4) ? "" : " de " + m.slice(0, 4)}</h2><strong class="v">${R(sm(l))}</strong><span class="m">${catL || "sem as contas de todo mês"}</span></div><button class="ir" data-mes="1" aria-label="Próximo mês">${svg("volta")}</button></div>
    ${cats.length > 1 || catL ? `<div class="pts">${["", ...cats].map(c => `<button data-filtro="${c}" aria-pressed="${c === catL}">${c || "Tudo"}</button>`).join("")}</div>` : ""}
    <button class="pag" data-extrato><span>Extrato ou fatura do banco (OFX)</span><b>Ler</b></button>
    ${Object.entries(porDia).map(([d, x]) => `<div class="cx dia"><div class="m">${d === hoje() ? "Hoje, " : ""}${dm(d)}</div>${x.map(g => linhaG(g, m)).join("")}</div>`).join("")}
    ${velhas.length ? `<div class="cx dia"><div class="m">Parcelas de compras antigas, ${R(sm(velhas))}</div>${velhas.map(g => linhaG(g, m)).join("")}</div>` : ""}
    ${l.length ? "" : `<div class="cx m">Nada lançado ${catL ? "em " + catL + " " : ""}neste mês.</div>`}
    ${m === hoje().slice(0, 7) ? cxTetos() : ""}</div>`;
}
function telaPagar() {
  const k = numMes(mesP) - numMes(hoje().slice(0, 7)), x = futuro(k), l = aPagar(mesP);
  const item = i => `<div class="li"><div>${esc(i.nome)}<small>${[i.info, eu() ? nomeDono(dono(i.r)) : ""].filter(Boolean).map(esc).join(" · ")}</small></div><b>${R(i.valor)}</b></div>`;
  return `<div class="tela">${tri()}<button class="link topo" data-ir="${voltaP}">‹ Voltar</button>
    <div class="mesn"><button data-mesp="-1" aria-label="Mês anterior" ${k <= 0 ? "disabled" : ""}>${svg("volta")}</button><div><span class="m">${k ? "O que pagar em" : "Tudo que sai em"}</span><h2>${nomeMes(mesP)}${mesP.slice(0, 4) === hoje().slice(0, 4) ? "" : " de " + mesP.slice(0, 4)}</h2><strong class="v">${R(x.ja)}</strong></div><button class="ir" data-mesp="1" aria-label="Próximo mês" ${k >= 12 ? "disabled" : ""}>${svg("volta")}</button></div>
    ${l.map(g => g.fatura ? `<details class="cx dia"><summary class="fat"><span>${esc(g.nome)}<small>${g.itens.length === 1 ? "1 item" : g.itens.length + " itens"}, toque para ver</small></span><b>${R(g.total)}</b></summary>${g.itens.map(item).join("")}</details>`
      : `<div class="cx dia"><div class="fat"><span>${esc(g.nome)}</span><b>${R(g.total)}</b></div>${g.itens.map(item).join("")}</div>`).join("") || `<div class="cx m">Nada marcado para este mês ainda.</div>`}
    <div class="m">Só o que já está lançado. Compra nova no crédito aumenta a fatura do mês seguinte.</div></div>`;
}
function telaRepetidos() {
  const l = repetidos();
  const lado = (r, fixo) => `<div class="par"><b>${esc(fixo ? r.nome : r.desc || r.cat)}</b><small>${(fixo ? ["conta de todo mês", r.cartao && reg[r.cartao] ? "no cartão " + reg[r.cartao].nome : ""] : [dm(r.data), r.desc ? r.cat : "", nomePag(r), r.parc > 1 ? r.parc + "×" : "", eu() ? nomeDono(dono(r)) : "", doBanco(r) ? "veio do banco" : "lançado à mão"]).filter(Boolean).map(esc).join(" · ")}</small>${fixo ? "" : `<button class="op tira" data-apaga="${esc(r.id)}">Apagar este</button>`}</div>`;
  return `<div class="tela">${tri()}<button class="link topo" data-ir="lanc">‹ Voltar</button><h2>${l.length ? "Parecem repetidos" : "Nenhum lançamento repetido"}</h2>${l.length ? `<div class="m">Se for a mesma compra, apague um dos dois. Se forem compras diferentes, mantenha.</div>` : ""}${cxApagado()}
    ${l.map(p => { const fixo = p.b.tipo === "fixo"; return `<div class="cx"><strong class="v">${R(p.a.valor)}</strong><div class="pares">${lado(p.a)}${lado(p.b, fixo)}</div><button class="op" data-mantem="${esc(p.a.id)}" data-com="${esc(p.b.id)}">Manter os dois</button></div>`; }).join("")}</div>`;
}
function telaExtrato() {
  const b = st => ext.linhas.map((l, i) => ({ ...l, i })).filter(l => l.st === st), falta = !ext.cartao && (ext.fatura || ext.linhas.some(l => l.sim && l.forma === "debito"));
  const vai = ext.linhas.filter(l => l.sim), dups = b("dup"), fora = b("fora");
  const lin = l => `<div class="ext"><label class="chk"><input type="checkbox" data-sim="${l.i}" ${l.sim ? "checked" : ""}><span class="t">${esc(l.desc || "Sem nome")}<small>${dm(l.data)}${l.n ? ` · parcela ${l.k}/${l.n}` : ""}${l.por ? " · " + esc(l.por) : ""}</small></span><b>${R(l.valor)}</b></label>${l.sim ? `<select data-catx="${l.i}" aria-label="Categoria de ${esc(l.desc)}">${CATS.map(c => `<option ${c === l.cat ? "selected" : ""}>${c}</option>`).join("")}</select>` : ""}</div>`;
  return `<div class="tela">${tri()}<button class="link topo" data-ir="lanc">‹ Cancelar</button><h2>${ext.fatura ? "Fatura do cartão" : "Extrato da conta"}</h2>
    <div class="cx"><label>${ext.fatura ? "De qual cartão é?" : "De qual conta é?"}<select id="exC"><option value="">Escolha</option>${vivos("cartao").map(c => `<option value="${esc(c.id)}" ${c.id === ext.cartao ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
      ${eu() ? `<label>De quem são os gastos?<select id="exD">${[eu(), "nos", outra().id].map(d => `<option value="${d}" ${d === ext.de ? "selected" : ""}>${esc(nomeDono(d))}</option>`).join("")}</select></label>` : ""}
      ${vivos("cartao").length ? "" : `<div class="m">Cadastre o cartão antes: + Gastei, Trocar, Adicionar cartão.</div>`}</div>
    ${ext.ruins ? `<div class="cx falta">${ext.ruins} linha${ext.ruins > 1 ? "s" : ""} do arquivo não deu para ler. Confira com o banco.</div>` : ""}
    ${dups.length ? `<div class="cx"><h2>Parecem repetidos (${dups.length})</h2><div class="m">Não vão entrar. Marque só se for outra compra.</div>${dups.map(lin).join("")}</div>` : ""}
    <div class="cx"><h2>Novos (${b("entra").length})</h2>${b("entra").map(lin).join("") || `<div class="m">Nada novo neste arquivo.</div>`}</div>
    ${fora.length ? `<details class="cx" ${ext.verFora ? "open" : ""}><summary>Ficam de fora (${fora.length})</summary>${fora.map(l => l.trava ? `<div class="ext"><div class="chk"><span class="t">${esc(l.desc || "Sem nome")}<small>${dm(l.data)} · ${esc(l.por)}</small></span><b>${R(l.valor)}</b></div></div>` : lin(l)).join("")}</details>` : ""}
    <button class="cheio" data-gravax ${vai.length && !falta ? "" : "disabled"}>${falta ? "Escolha o cartão ou a conta" : vai.length ? `Colocar ${vai.length} no Gastei, ${R(soma(vai))}` : "Nada para colocar"}</button></div>`;
}
function abrirGasto(g) {
  gx = g.id;
  $("gxV").value = (g.valor / 100).toFixed(2).replace(".", ","); $("gxN").value = g.desc || ""; $("gxD").value = g.data;
  const op = (v, t, s) => `<option value="${esc(v)}" ${s ? "selected" : ""}>${esc(t)}</option>`, at = (g.forma || "") + "|" + (g.cartao || "");
  $("gxC").innerHTML = [...new Set([...CATS, g.cat])].map(c => op(c, c, c === g.cat)).join("");
  const f = [["pix|", "Pix"], ...vivos("cartao").flatMap(c => [["debito|" + c.id, c.nome + " débito"], ["credito|" + c.id, c.nome + " crédito"]])];
  if (!f.some(x => x[0] === at)) f.push([at, nomePag(g) || "Não informado"]);
  $("gxF").innerHTML = f.map(x => op(x[0], x[1], x[0] === at)).join("");
  $("gxP").value = g.parc || 1; $("gxLQ").hidden = !eu();
  if (eu()) $("gxQ").innerHTML = [eu(), "nos", outra().id].map(d => op(d, nomeDono(d), d === dono(g))).join("");
  $("gxE").hidden = true; parcGasto(); $("gx").showModal();
}
function parcGasto() {
  const cr = $("gxF").value.startsWith("credito"), n = cr ? Number($("gxP").value) || 1 : 1, v = centavos($("gxV").value);
  $("gxLP").hidden = !cr; $("gxLV").firstChild.data = n > 1 ? "Valor total da compra" : "Valor"; $("gxR").hidden = !(n > 1 && v); if (n > 1 && v) $("gxR").textContent = `${n}× de ${R(parcela(v, n, 1))}`;
}
function folha() {
  const v = centavos(dig || "0"), pg = pagAtual(), num = "R$ " + (dig ? dig.replace(/^\d+/, x => Number(x).toLocaleString("pt-BR")) : "0");
  return `<button class="link fecha" data-ir="inicio">Fechar</button>
    <div class="num ${num.length > 10 ? "longo" : ""}" aria-live="polite">${esc(num)}</div>
    <button class="pag" data-pag><span>${esc(nomePag(pg))}</span><b>Trocar</b></button>
    ${pg.forma !== "credito" ? "" : `<div class="parc">${parc > 1
      ? `<button data-parc="-1" aria-label="Menos parcelas">−</button><span aria-live="polite">${parc}× de ${R(parcela(v, parc, 1))}</span><button data-parc="1" aria-label="Mais parcelas" ${parc > 23 ? "disabled" : ""}>+</button>`
      : `<button class="link" data-parc="1">Parcelado?</button>`}</div>`}
    ${eu() ? `<div class="tres">${[eu(), "nos", outra().id].map(d => `<button class="op" data-de="${d}" aria-pressed="${(de || eu()) === d}">${esc(nomeDono(d))}</button>`).join("")}</div>` : ""}
    <div class="tec">${["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map(k => `<button data-tecla="${k}" ${k === "⌫" ? 'aria-label="Apagar"' : ""}>${k}</button>`).join("")}</div>
    <div class="m dica">${v ? "Toque em uma e já salva" : "Digite o valor"}</div>
    <div class="cats">${CATS.map((c, i) => `<button data-cat="${c}" ${v ? "" : "disabled"}>${bola(c, CORES[i])}${c}</button>`).join("")}</div>`;
}
function render() {
  if (tela === "futuro" && document.activeElement && ["simV", "diaV"].includes(document.activeElement.id)) return;   // não apaga o que a pessoa está digitando
  const a = $("app");
  if (pessoas().length === 2 && !eu()) {
    menu = false; $("menu").hidden = $("fab").hidden = $("folha").hidden = true; $("raiz").classList.remove("comfab"); travas();
    a.innerHTML = `<div class="tela centro"><h2 style="text-align:center;font-size:24px">Este celular é de quem?</h2>${pessoas().map(p => `<button class="cheio" data-sou="${p.id}">${esc(p.nome)}</button>`).join("")}</div>`;
    return;
  }
  const lanca = tela === "gastei";
  const base = lanca || tela === "lista" && !chegou || tela === "extrato" && !ext || tela === "pagar" && !(mesP >= hoje().slice(0, 7)) || tela === "separar" && !eu() ? "inicio" : tela;
  const fab = !lanca && base !== "ajuda" && TELAS.some(t => t[0] === base) && !!resumo().entra;
  $("menu").hidden = false; pintaMenu(base);
  if (base === "inicio") {
    a.innerHTML = inicio();
  } else if (base === "lista") {
    const m = hoje().slice(0, 7), troca = {}, l = novos(chegou.lista, troca), lig = ligar(chegou.lista, troca), mts = metasDaLista(chegou.lista), antes = resumo().sobra, aqui = reg;
    reg = comLista(); const depois = resumo().sobra; reg = aqui;
    const S = v => (v < 0 ? "Vai faltar " : "Vai sobrar ") + R(Math.abs(v));
    const bloco = (t, x, val) => !x.length ? "" : `<div class="cx"><h2>${t}</h2>` + x.map(r => `<div class="lin"><span>${esc(r.nome || r.desc || r.cat)}${r.parc ? ` <i>${r.parc}×</i>` : r.data ? ` <i>${r.data.slice(8)}/${r.data.slice(5, 7)}</i>` : obs(r) ? ` <i>${obs(r)}</i>` : ""}</span><b>${R(val(r))}</b></div>`).join("") + "</div>";
    const g = l.filter(r => r.tipo === "gasto").sort((x, y) => y.data.localeCompare(x.data)), v = r => r.valor;
    a.innerHTML = `<div class="tela">${tri()}<button class="link topo" data-ir="inicio">‹ Voltar</button><h2>Lista para colocar no Gastei</h2>
      <div class="m">Hoje: ${S(antes)}<br>Com a lista: <strong>${S(depois)}</strong></div>
      <button class="cheio" data-colocar>Colocar no Gastei</button>` +
      bloco("Vão aparecer também no cartão", lig, v) + bloco("Metas de guardar que mudam", mts, alvo) + bloco("Entradas", l.filter(r => r.lado === "entra"), v) + bloco("Saídas", l.filter(r => r.lado === "sai"), v) +
      bloco("Parcelas (valor por mês)", g.filter(r => r.parc), r => parcela(r.valor, r.parc, 1)) +
      bloco("Gastos deste mês", g.filter(r => !r.parc && r.data.slice(0, 7) === m), v) + bloco("Gastos de outros meses", g.filter(r => !r.parc && r.data.slice(0, 7) !== m), v) + "</div>";
  } else if (base === "ajuda") {
    loc.gravar("viuajuda", true); a.innerHTML = T.tela(tri(), aberto);
  } else if (base === "lanc") {
    a.innerHTML = telaLanc();
  } else if (base === "repetidos") {
    a.innerHTML = telaRepetidos();
  } else if (base === "pagar") {
    a.innerHTML = telaPagar();
  } else if (base === "extrato") {
    a.innerHTML = telaExtrato();
  } else if (base === "guardar") {
    a.innerHTML = telaGuardar();
  } else if (base === "cartoes") {
    const m = hoje().slice(0, 7), [ay, am] = m.split("-").map(Number);
    a.innerHTML = `<div class="tela">${tri()}<h2>Crédito em ${MESES[am - 1]}</h2><div class="m">Sai da conta em ${nomeMes(mesMais(m, 1))}</div>` + (vivos("cartao").map(c => {
      const l = vivos("gasto").filter(g => g.cartao === c.id && noMes(g, m)).sort((x, y) => y.data.localeCompare(x.data) || y.upd - x.upd);
      const fx = vivos("fixo").filter(f => f.lado === "sai" && f.cartao === c.id), deb = l.filter(g => g.forma === "debito").reduce((s, g) => s + noMes(g, m), 0);
      const total = l.reduce((s, g) => s + noMes(g, m), 0) - deb + soma(fx), ab = aberto === c.id;
      return `<div class="cx"><button class="lin" data-abrir="${esc(c.id)}" aria-expanded="${ab}"><span>${esc(c.nome)} <i>${ab ? "▴" : "▾"}</i></span><b>${R(total)}</b></button>` + (!ab ? "" : `<div class="itens">${fx.map(f => `<div><span>${esc(f.nome)} · todo mês</span><span>${R(f.valor)}</span></div>`).join("")}${l.map(g => {
        const [y, mm, d] = g.data.split("-").map(Number), k = (ay - y) * 12 + am - mm + 1;
        return `<div><span>${p2(d)}/${p2(mm)} ${esc(g.desc || g.cat)}${g.parc > 1 ? ` ${k}/${g.parc}` : ""}${g.forma === "debito" ? " · débito" : ""}</span><span>${R(noMes(g, m))}</span></div>`;
      }).join("")}${deb ? `<div><b>Débito, fora do total</b><b>${R(deb)}</b></div>` : ""}${l.length || fx.length ? "" : "Nada neste mês"}</div>`) + "</div>";
    }).join("") || `<div class="cx m">Nenhum cartão ainda. Para adicionar, toque em + Gastei e depois em Trocar.</div>`) + "</div>";
  } else if (base === "separar") {
    const m = hoje().slice(0, 7), fx = naTela(), fim = g => { const [y, mm] = g.data.split("-").map(Number), k = y * 12 + mm - 2 + (g.parc || 1); return Math.floor(k / 12) + "-" + p2(k % 12 + 1); };
    const gs = vivos("gasto").filter(g => fim(g) >= m).sort((x, y) => y.data.localeCompare(x.data) || x.id.localeCompare(y.id));
    const bloco = (t, l, nome, val) => !l.length ? "" : `<div class="cx"><h2>${t}</h2>` + l.map(r => `<button class="lin" data-troca="${esc(r.id)}"><span>${esc(nome(r))} <i>${R(val(r))}</i></span>${selo(r)}</button>`).join("") + "</div>";
    const pc = Math.round(cota(eu()) * 100), falta = pessoas().filter(p => !renda(p.id));
    a.innerHTML = `<div class="tela">${tri()}<button class="link topo" data-ir="${ladoDe}">‹ Voltar</button><h2>De quem é cada um</h2>
      <div class="m">Toque para trocar.<br>${falta.length ? `Falta cadastrar quanto entra para ${esc(falta.map(p => p.nome).join(" e "))}. Sem isso, a divisão do Nosso não está certa.` : `Nosso, conforme a renda: você paga ${pc}% e ${esc(outra().nome)} ${100 - pc}%.`}</div>` +
      bloco("Entradas", fx.filter(f => f.lado === "entra"), f => f.nome + (obs(f) ? ", " + obs(f) : ""), f => f.valor) + bloco("Saídas", fx.filter(f => f.lado === "sai"), f => f.nome, f => f.valor) +
      bloco("Gastos", gs, g => g.data.slice(8) + "/" + g.data.slice(5, 7) + " " + (g.desc || g.cat) + (g.parc ? " " + g.parc + "×" : ""), g => parcela(g.valor, g.parc || 1, 0)) +
      `<button class="link esq" data-nomes>Mudar nomes</button><button class="link esq" data-sou="${outra().id}">Este celular é de ${esc(outra().nome)}</button></div>`;
  } else if (base === "futuro") {
    const l = [...Array(12)].map((_, i) => futuro(i + 1)), muda = vivos("fixo").filter(f => f.lado === "entra" && f.varia).map(f => f.nome);
    a.innerHTML = `<div class="tela">${tri()}<div class="cx"><h2>Quero comprar parcelado</h2>
      <label class="campo"><span>Valor da compra</span><input id="simV" inputmode="decimal" autocomplete="off" placeholder="1000" value="${esc(sim)}"></label>
      <div class="cabe" id="simR" aria-live="polite">${simular(centavos(sim || "0"))}</div></div>
      <div class="cx"><h2>Próximos meses</h2>
      <label class="campo"><span>Reserva do dia a dia, por mês</span><input id="diaV" inputmode="decimal" autocomplete="off" value="${(diaADia() / 100).toFixed(2).replace(".", ",")}"></label>
      <div class="m">Mercado, comer fora, transporte e outros.${muda.length ? ` Não conta renda que muda todo mês: ${esc(muda.join(", "))}.` : ""}</div>` +
      l.map(x => `<button class="lin" data-pagar="${x.m}"><span>${nomeMes(x.m)} <i>›<br>a pagar ${R(x.ja)}</i></span><b class="${x.livre < 0 ? "falta" : ""}">${x.livre < 0 ? "falta " : "sobra "}${R(Math.abs(x.livre))}</b></button>`).join("") + "</div></div>";
  } else if (base === "entra" || base === "sai") {
    const lado = (l, t) => `<div class="cx"><h2>${t}</h2>` + naTela().filter(f => f.lado === l).map(f => `<button class="lin" data-fixo="${esc(f.id)}"><span>${esc(f.nome)}${obs(f) ? ` <i>${obs(f)}</i>` : ""}${eu() ? " " + selo(f) : ""}</span><b>${velho(f) ? "Preencher" : R(f.valor)}</b></button>`).join("") +
      `<button class="link esq" data-novo="${l}">+ Adicionar</button></div>`;
    a.innerHTML = `<div class="tela">${tri()}` + (base === "entra" ? lado("entra", "Entradas") : lado("sai", "Saídas")) +
      (eu() ? `<button class="link esq" data-ir="separar">De quem é cada um</button>` : `<button class="link esq" data-nomes>Separar por pessoa</button>`) +
      (arq ? (meu ? `<button class="link esq" data-junto>Usar junto com outra pessoa</button>` : `<div class="m">Controle usado por vocês dois</div>`) : "") +
      (loc.ler("recusados", []).length ? `<button class="link esq" data-aceitar>Ver convite recusado</button>` : "") + "</div>";
  }
  $("fab").hidden = !fab; $("raiz").classList.toggle("comfab", fab);
  const f = document.querySelector(".folha");
  if (lanca) {
    const abriu = $("folha").hidden, k = f.contains(document.activeElement) && [...document.activeElement.attributes].find(x => /^data-/.test(x.name));
    menu = false; f.innerHTML = folha(); $("folha").hidden = false; travas();
    if (abriu) f.focus({ preventScroll: true });
    else if (k) refocar(`.folha [${k.name}="${CSS.escape(k.value)}"]`);
  } else {
    const fechou = !$("folha").hidden;
    $("folha").hidden = true; f.innerHTML = ""; travas();
    if (fechou && fab) $("fab").focus({ preventScroll: true });
  }
}
$("app").addEventListener("input", e => { if (e.target.id === "simV") { sim = e.target.value; $("simR").innerHTML = simular(centavos(sim || "0")); } });
$("app").addEventListener("change", e => {
  if (e.target.id !== "diaV") return;
  const v = centavos(e.target.value); e.target.blur(); if (v) gravar({ ...(reg["dia-a-dia"] || {}), id: "dia-a-dia", tipo: "dia", valor: v, del: false }); render();
});
function tecla(k) {
  if (k === "⌫") dig = dig.slice(0, -1);
  else if (k === ",") { if (!dig.includes(",")) dig = (dig || "0") + ","; }
  else if (dig.includes(",") ? dig.split(",")[1].length < 2 : dig.length < 6) dig = dig === "0" ? k : dig + k;
  render();
}
function abrirPag() {
  const pg = pagAtual(), op = (forma, c, t) => `<button type="button" class="op" data-forma="${forma}" data-cartao="${esc(c)}" aria-pressed="${pg.forma === forma && (pg.cartao || "") === c}">${t}</button>`;
  $("pgLista").innerHTML = op("pix", "", "Pix") + vivos("cartao").map(c => `<div class="cart"><button type="button" class="nomec" data-editar="${esc(c.id)}" aria-label="Editar ${esc(c.nome)}">${esc(c.nome)}</button>${op("debito", c.id, "Débito")}${op("credito", c.id, "Crédito")}</div>`).join("") +
    `<button type="button" class="link esq" data-novocartao>+ Adicionar cartão</button>`;
  if (!$("pg").open) $("pg").showModal();
}
$("pg").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.forma) { pag = d.cartao ? { forma: d.forma, cartao: d.cartao } : { forma: d.forma }; loc.gravar("pag", pag); if (pag.forma !== "credito") parc = 1; $("pg").close(); render(); }
  else if (d.editar) { $("pg").close(); abrirFixo(reg[d.editar]); }
  else if ("novocartao" in d) { $("pg").close(); abrirFixo({ tipo: "cartao" }); }
  else $("pg").close();
});
function abrirFixo(f) {
  edit = f;
  const cartao = f.tipo === "cartao"; $("lValor").hidden = cartao; $("lCart").hidden = f.lado !== "sai" || !vivos("cartao").length;
  $("fcart").innerHTML = `<option value="">Conta ou Pix</option>` + vivos("cartao").map(c => `<option value="${esc(c.id)}">${esc(c.nome)} crédito</option>`).join("");
  $("fcart").value = f.cartao && reg[f.cartao] && !reg[f.cartao].del ? f.cartao : "";
  $("dlgT").textContent = cartao ? "Cartão" : f.lado === "entra" ? "Entrada" : "Saída";
  $("nome").value = f.nome || ""; $("nome").placeholder = cartao ? "Ex.: Nubank da Ana" : f.lado === "entra" ? "Ex.: Salário" : "Ex.: Aluguel";
  $("valor").value = f.valor ? (f.valor / 100).toFixed(2).replace(".", ",") : "";
  const mm = !f.varia && f.mes || hoje().slice(0, 7);
  $("lMes").hidden = cartao; $("fmes").innerHTML = `<option value="">É igual todo mês</option><option value="varia">Muda todo mês</option>` + `<option value="so">É só em ${nomeMes(mm)}</option>`; $("fmes").value = f.varia ? "varia" : f.mes ? "so" : "";
  if (velho(f)) $("valor").value = "";
  $("lValor").firstChild.data = f.varia ? "Valor de " + nomeMes(hoje()) : "Valor";
  $("erro").hidden = true; $("tirar").hidden = !f.id;
  $("dlg").showModal();
}
$("raiz").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.ir === "gastei" && Date.now() - salvou < 600) return;   // segundo toque sem querer logo depois de salvar
  if (b.classList.contains("veu") && Date.now() - abriuEm < 500) return;   // duplo clique no + Gastei não fecha a folha
  if (d.ir === "gastei") abriuEm = Date.now();
  if (d.tour) T.comecar(d.tour);
  else if ("menu" in d) abrirMenu(true);
  else if ("fechamenu" in d) abrirMenu(false);
  else if ("encolher" in d) { loc.gravar("enc", !loc.ler("enc", false)); pintaMenu(tela); refocar("[data-encolher]"); }
  else if (d.quem) { quem = Number(d.quem); render(); refocar(`[data-quem="${quem}"]`); }
  else if (d.abmes) { mesAb = b.getAttribute("aria-expanded") === "true" ? "" : d.abmes; render(); refocar(`[data-abmes="${d.abmes}"]`); }
  else if ("verpagos" in d) { verPagos = !verPagos; render(); refocar("[data-verpagos]"); }
  else if (d.pago) {
    const m = hoje().slice(0, 7), id = idPago(m, d.pago), era = foiPago(m, d.pago), l = doMes(m).linhas.find(i => i.ref === d.pago);
    gravar({ id, tipo: "pago", mes: m, ref: d.pago, data: hoje(), del: era });
    clearTimeout(avisoPago.t); pagou = era || !l ? null : { id, nome: l.nome };
    if (pagou) avisoPago.t = setTimeout(avisoPago, 8000);
    render(); refocar(`[data-abmes="${m}"]`);
  }
  else if ("despago" in d) { if (pagou && reg[pagou.id]) gravar({ ...reg[pagou.id], del: true }); avisoPago(); render(); }
  else if (d.abrir) { if (document.activeElement) document.activeElement.blur(); aberto = aberto === d.abrir ? "" : d.abrir; render(); if (tela === "ajuda") refocar(`[data-abrir="${d.abrir}"]`); }
  else if (d.sou) { loc.gravar("eu", d.sou); tela = "inicio"; de = ""; render(); }
  else if (d.de) { de = d.de; render(); }
  else if (d.troca) {
    const r = reg[d.troca], c = [eu(), "nos", outra().id];
    gravar({ ...r, de: c[(c.indexOf(dono(r)) + 1) % c.length] }); render();
    const f = [...document.querySelectorAll("[data-troca]")].find(x => x.dataset.troca === d.troca); if (f) f.focus({ preventScroll: true });
  }
  else if ("nomes" in d) { const p = pessoas(); $("n1").value = p[0] ? p[0].nome : ""; $("n2").value = p[1] ? p[1].nome : ""; $("peD").hidden = !!p.length; $("n1").parentNode.firstChild.data = p.length ? "Primeira pessoa" : "Seu nome"; $("n2").parentNode.firstChild.data = p.length ? "Segunda pessoa" : "Nome da outra pessoa"; $("pe").showModal(); }
  else if (d.gasto) { if (reg[d.gasto] && !reg[d.gasto].del) abrirGasto(reg[d.gasto]); else render(); }
  else if (d.mes) { mesL = mesMais(mesL || hoje().slice(0, 7), Number(d.mes)); $("app").scrollTop = 0; render(); refocar(`[data-mes="${d.mes}"]`); }
  else if (d.pagar) { voltaP = tela === "inicio" ? "inicio" : "futuro"; mesP = d.pagar; tela = "pagar"; $("app").scrollTop = 0; render(); }
  else if (d.mesp) { if (b.disabled) return; mesP = mesMais(mesP, Number(d.mesp)); $("app").scrollTop = 0; render(); refocar(`[data-mesp="${d.mesp}"]`); }
  else if ("filtro" in d) { catL = d.filtro; render(); refocar(`[data-filtro="${catL}"]`); }
  else if ("extrato" in d) { $("arqx").value = ""; $("arqx").click(); }
  else if ("tetos" in d) abrirTetos();
  else if (d.meta) { if (reg[d.meta] && !reg[d.meta].del) abrirMeta(reg[d.meta]); else render(); }
  else if ("novameta" in d) { const u = metas().pop(), m = hoje().slice(0, 7); abrirMeta({ mes: u && u.mes >= m ? mesMais(u.mes, 1) : m }); }
  else if (d.apaga) apagar(d.apaga);
  else if (d.mantem) { gravar({ id: idPar(d.mantem, d.com), tipo: "par", a: d.mantem, b: d.com }); render(); }
  else if ("voltar" in d) { if (reg[apagado]) gravar({ ...reg[apagado], del: false }); apagado = null; render(); }
  else if ("gravax" in d) { if (b.disabled) return; const n = gravarExtrato(); if (n < 0) return; ext = null; tela = repetidos().length ? "repetidos" : "lanc"; $("app").scrollTop = 0; render(); }
  else if (d.ir) { if (d.ir === "separar") ladoDe = tela === "entra" ? "entra" : "sai"; if (d.ir === "lanc" && tela !== "repetidos") mesL = catL = ""; ext = null; apagado = null; pagou = null; menu = false; tela = d.ir; de = ""; $("app").scrollTop = 0; aberto = ""; dig = ""; parc = 1; render(); }
  else if (d.tecla) tecla(d.tecla);
  else if ("colocar" in d) {
    reg = comLista(); chegou = null; tela = "inicio";
    if (!loc.gravar("reg", reg)) alert("Não consegui salvar neste aparelho. Libere espaço e tente de novo.");
    render(); sincronizar();
  }
  else if ("pag" in d) abrirPag();
  else if (d.parc) { parc = Math.min(24, Math.max(1, parc + Number(d.parc))); render(); }
  else if (d.cat) {
    const id = "g-" + crypto.randomUUID();
    loc.gravar("ultimo", id);
    gravar({ id, tipo: "gasto", valor: centavos(dig), data: hoje(), cat: d.cat, ...pagAtual(), ...(parc > 1 ? { parc } : {}), ...(eu() ? { de: de || eu() } : {}) });
    dig = ""; de = ""; parc = 1; salvou = Date.now(); apagado = null;
    tela = repetidos().some(p => p.a.id === id || p.b.id === id) ? "repetidos" : "inicio"; if (tela !== "inicio") $("app").scrollTop = 0; render();
  }
  else if (d.novo) abrirFixo({ lado: d.novo });
  else if (d.fixo) abrirFixo(reg[d.fixo]);
  else if ("desfazer" in d) { const u = reg[loc.ler("ultimo", "")]; if (u) gravar({ ...u, del: true }); loc.apagar("ultimo"); render(); }
  else if ("aceitar" in d) { loc.apagar("recusados"); tela = "inicio"; render(); sincronizar(); }
  else if ("junto" in d) { $("email").value = ""; $("erroJ").hidden = true; $("jt").showModal(); }
  else if ("entrar" in d) G.entrar();
});
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const cartao = edit.tipo === "cartao", nome = $("nome").value.trim(), valor = centavos($("valor").value);
  if (!nome || !(cartao || valor)) { $("erro").textContent = nome ? "Digite um valor, como 1200 ou 89,90." : "Digite um nome."; $("erro").hidden = false; return; }
  if (cartao) { gravar({ id: edit.id || "c-" + crypto.randomUUID(), tipo: "cartao", nome }); fecharEdit(); return; }
  gravar({ id: edit.id || "f-" + crypto.randomUUID(), tipo: "fixo", lado: edit.lado, nome, valor, ...({ varia: { varia: true, mes: hoje().slice(0, 7) }, so: { mes: edit.varia ? hoje().slice(0, 7) : edit.mes || hoje().slice(0, 7) } }[$("fmes").value] || {}), ...($("fcart").value && edit.lado === "sai" ? { cartao: $("fcart").value } : {}), ...(edit.guarda && $("fmes").value === "so" ? { guarda: true, ...(edit.feito ? { feito: true, meta: edit.meta } : {}) } : {}), ...(edit.id ? (edit.de ? { de: edit.de } : {}) : eu() ? { de: eu() } : {}) });
  $("dlg").close(); render();
});
$("mtX").onclick = () => $("mt").close();
$("mtA").onclick = () => { if (confirm("Remover a meta de " + nomeMes(metaE.mes) + "?")) { gravar({ ...reg[metaE.id], del: true }); $("mt").close(); render(); } };
$("mtForm").addEventListener("submit", e => {
  e.preventDefault();
  // vazio = null; zero vale (mês sem meta ou em que não deu para guardar); inválido = -1
  const ler = i => { const s = $(i).value.trim(); return !s ? null : centavos(s) || (/^(0+([.,]0{0,2})?)$/.test(s) ? 0 : -1); }, meta = ler("mtM"), ja = ler("mtG");
  if (meta === null || meta < 0 || ja !== null && ja < 0) { $("mtE").textContent = meta === null ? "Digite a meta do mês. Pode ser 0." : "Confira o valor, como 300 ou 89,90."; $("mtE").hidden = false; return; }
  const { feito: _f, meta: _m, ...r } = metaE.id ? reg[metaE.id] : { id: "f-" + crypto.randomUUID(), tipo: "fixo", lado: "sai", nome: "Guardar dinheiro", mes: metaE.mes, ...(eu() ? { de: "nos" } : {}) };
  gravar({ ...r, guarda: true, ...(ja === null ? { valor: meta } : { valor: ja, meta, feito: true }) });
  $("mt").close(); render();
});
function fecharEdit() { $("dlg").close(); render(); if (edit.tipo === "cartao") abrirPag(); }
function apagar(id) { if (reg[id]) gravar({ ...reg[id], del: true }); if (loc.ler("ultimo", "") === id) loc.apagar("ultimo"); apagado = id; render(); }
for (const [i, e] of [["gxF", "change"], ["gxP", "input"], ["gxV", "input"]]) $(i).addEventListener(e, parcGasto);
$("gxX").onclick = () => $("gx").close();
$("gxA").onclick = () => { $("gx").close(); $("app").scrollTop = 0; apagar(gx); };
$("gxForm").addEventListener("submit", e => {
  e.preventDefault();
  const er = t => { $("gxE").textContent = t; $("gxE").hidden = false; }, valor = centavos($("gxV").value), data = $("gxD").value, [forma, cartao] = $("gxF").value.split("|"), n = forma === "credito" ? Number($("gxP").value || 1) : 1, desc = $("gxN").value.trim();
  if (!valor) return er("Digite um valor, como 45 ou 89,90.");
  if (!/^20\d\d-\d\d-\d\d$/.test(data)) return er("Escolha a data.");
  if (!Number.isInteger(n) || n < 1 || n > 99) return er("Parcelas: de 1 a 99.");
  const { parc: _p, cartao: _c, desc: _d, forma: _f, ...r } = reg[gx];
  gravar({ ...r, valor, data, cat: $("gxC").value, ...(forma ? { forma } : {}), ...(cartao ? { cartao } : {}), ...(n > 1 ? { parc: n } : {}), ...(desc ? { desc } : {}), ...(eu() ? { de: $("gxQ").value } : {}) });
  $("gx").close(); render();
});
function abrirTetos() { $("ttL").innerHTML = CATS.map((c, i) => { const t = reg["teto-" + i]; return `<label class="campo"><span>${c}</span><input data-teto="${i}" inputmode="decimal" autocomplete="off" placeholder="sem teto" value="${t && !t.del && t.valor ? (t.valor / 100).toFixed(2).replace(".", ",") : ""}"></label>`; }).join(""); $("ttE").hidden = true; $("tt").showModal(); }
$("ttX").onclick = () => $("tt").close();
$("ttForm").addEventListener("submit", e => {
  e.preventDefault();
  const l = [...document.querySelectorAll("[data-teto]")].map(x => ({ i: x.dataset.teto, s: x.value.trim(), v: centavos(x.value) })), ruim = l.find(x => x.s && !x.v && !/^[0,.]+$/.test(x.s));
  if (ruim) { $("ttE").textContent = "Confira o valor de " + CATS[ruim.i] + "."; $("ttE").hidden = false; return; }
  for (const { i, v } of l) { const id = "teto-" + i, a = reg[id], at = a && !a.del ? a.valor : 0; if (v !== at) gravar({ id, tipo: "teto", cat: CATS[i], valor: v, del: !v }); }
  $("tt").close(); render();
});
$("arqx").addEventListener("change", e => { const l = [...e.target.files]; if (l.length) abrirExtrato(l); });
$("app").addEventListener("toggle", e => { if (ext && e.target.tagName === "DETAILS") ext.verFora = e.target.open; }, true);
$("app").addEventListener("change", e => {
  const d = e.target.dataset; if (!ext) return;
  if (e.target.id === "exC") {
    // trocar o cartão refaz a conferência, mas guarda o que a pessoa já marcou
    const antes = new Map(ext.linhas.map(l => [l.id, l])); ext.cartao = e.target.value;
    ext.linhas = conferir({ ...ext, linhas: ext.brutas }).map(l => { const a = antes.get(l.id); return a && a.mexeu && !l.trava ? { ...l, sim: a.sim, cat: a.cat, mexeu: true } : l; });
  }
  else if (e.target.id === "exD") ext.de = e.target.value;
  else if (d.sim) { ext.linhas[d.sim].sim = e.target.checked; ext.linhas[d.sim].mexeu = true; }
  else if (d.catx) { ext.linhas[d.catx].cat = e.target.value; ext.linhas[d.catx].mexeu = true; }
  else return;
  render(); refocar(e.target.id ? "#" + e.target.id : d.sim ? `[data-sim="${d.sim}"]` : `[data-catx="${d.catx}"]`);
});
$("cancelar").onclick = fecharEdit;
$("tirar").onclick = () => { if (confirm("Remover " + edit.nome + "?")) { gravar({ ...edit, del: true }); fecharEdit(); } };
matchMedia("(max-width:700px)").addEventListener("change", () => { menu = false; travas(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
    if (menu) abrirMenu(false);
    else if (tela === "gastei") { tela = "inicio"; dig = ""; de = ""; parc = 1; render(); }
    return;
  }
  if (tela !== "gastei" || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key === "Backspace" ? "⌫" : e.key === "." ? "," : e.key;
  if (/^[\d,⌫]$/.test(k)) { e.preventDefault(); tecla(k); }
});

$("peFechar").onclick = () => $("pe").close();
$("peForm").addEventListener("submit", e => {
  e.preventDefault();
  const a = $("n1").value.trim(), b = $("n2").value.trim(), novo = !pessoas().length;
  if (!a || !b) { (a ? $("n2") : $("n1")).focus(); return; }
  gravar({ id: "p-1", tipo: "pessoa", nome: a }); gravar({ id: "p-2", tipo: "pessoa", nome: b });
  if (novo) loc.gravar("eu", "p-1");
  $("pe").close(); if (tela !== "separar") ladoDe = tela === "entra" ? "entra" : "sai"; tela = "separar"; render();
});
$("jtFechar").onclick = () => $("jt").close();
$("jtForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("email").value.trim(), er = t => { $("erroJ").textContent = t; $("erroJ").hidden = false; }, b = $("jtOk");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return er("Confira o e-mail.");
  b.disabled = true;
  try { await G.compartilhar(arq, email); $("jt").close(); alert("Pronto. Agora " + email + " abre o Gastei no celular, entra no Google e aceita usar o mesmo controle."); }
  catch (x) { er(x instanceof G.SemLogin ? "Entre no Google de novo e repita." : "Não consegui compartilhar. Confira o e-mail e a internet."); }
  b.disabled = false;
});

// Junta registro a registro: vale o mais novo. Nunca troca tudo de uma vez.
function mesclar(a, b) { const o = { ...a }; for (const [id, r] of Object.entries(b)) if (!o[id] || (r.upd || 0) > (o[id].upd || 0)) o[id] = r; return o; }
let rodando = false, deNovo = false, arq = null, meu = false;
async function sincronizar() {
  if (DEMO) return;
  if (!G.token()) { estado = ""; if (tela === "inicio") render(); return; }
  if (rodando) { deNovo = true; return; }
  rodando = true; estado = "indo"; if (tela === "inicio") render();
  try {
    await G.quemSou();
    const a = await G.achar(), c = a.convite;
    let id = a.id; meu = a.meu;
    if (c && tela === "inicio" && !document.querySelector("dialog[open]")) {
      if (confirm((c.dono || "Alguém") + " (" + c.email + ") compartilhou o Gastei com você.\n\nUsar o mesmo controle? O que já está neste aparelho vai junto.")) { id = c.id; meu = false; }
      else loc.gravar("recusados", [...loc.ler("recusados", []), c.id]);
    }
    if (!id) { id = await G.criar(); meu = true; }
    arq = id; loc.gravar("arq", id);
    const remoto = await G.baixar(id);
    reg = mesclar(reg, remoto); loc.gravar("reg", reg);
    if (Object.values(reg).some(r => !remoto[r.id] || remoto[r.id].upd !== r.upd)) await G.subir(id, reg);
    estado = "ok";
    if (tela !== "lista") try {   // se a lista falhar, o resto continua guardado
      const novo = (await G.entradas()).find(x => !reg["lote-" + x]);
      if (!novo) chegou = null;
      else if (!chegou || chegou.id !== novo) {
        const lista = Object.values(await G.baixar(novo)).map(limpar).filter(Boolean);
        chegou = lista.length ? { id: novo, lista } : null;
      }
    } catch (e) { console.error(e); }
  } catch (e) { estado = e instanceof G.SemLogin ? "" : "erro"; if (estado) console.error(e); }
  rodando = false;
  if (tela !== "gastei" && tela !== "lista" && tela !== "extrato") render();
  if (deNovo) { deNovo = false; sincronizar(); }
}
function acordar() { if (document.visibilityState !== "visible") return; if (tela === "inicio" && G.podeRenovar()) return G.entrar(true); if (tela === "inicio") render(); sincronizar(); }
G.lerRetorno();
if (location.hash === "#ajuda") { tela = "ajuda"; history.replaceState(null, "", location.pathname + location.search); }   // volta do treino
render();
acordar();
document.addEventListener("visibilitychange", acordar);
window.addEventListener("online", acordar);
setInterval(() => { if (document.visibilityState === "visible" && tela === "inicio" && !document.querySelector("dialog[open]") && G.token()) sincronizar(); }, 60000);
if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("sw.js");
})();
