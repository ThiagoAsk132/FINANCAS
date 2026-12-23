(() => {
"use strict";
const { loc, DEMO } = G;
const $ = id => document.getElementById(id);
const CATS = ["Mercado", "Comer fora", "Transporte", "Casa", "Outros"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
let reg = loc.ler("reg", {}), tela = "inicio", dig = "", parc = 1, estado = "", edit = null, aberto = "";
let pag = loc.ler("pag", { forma: "pix" });   // última forma de pagamento usada neste aparelho

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const R = c => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const p2 = n => String(n).padStart(2, "0");
const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
const vivos = tipo => Object.values(reg).filter(r => r.tipo === tipo && !r.del);
const soma = l => l.reduce((s, r) => s + r.valor, 0);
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
function resumo() {
  const m = hoje().slice(0, 7), fx = vivos("fixo");
  const entra = soma(fx.filter(f => f.lado === "entra"));
  return { entra, sobra: entra - soma(fx.filter(f => f.lado === "sai")) - vivos("gasto").reduce((s, g) => s + noMes(g, m), 0) };
}

// Quanto dá por dia até o fim do mês, contando hoje, em reais inteiros (para baixo).
function porDia(sobra) {
  const d = new Date(), fim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), dias = fim - d.getDate() + 1;
  const v = "R$ " + Math.floor(sobra / dias / 100).toLocaleString("pt-BR");
  return dias === 1 ? `Dá ${v} para hoje, último dia do mês` : `Dá ${v} por dia até o dia ${fim}`;
}
function render() {
  const a = $("app");
  if (tela === "gastei") {
    const v = centavos(dig || "0"), pg = pagAtual();
    a.innerHTML = `<button class="link topo" data-ir="inicio">‹ Voltar</button><div class="m">Quanto?</div>
      <div class="num" aria-live="polite">R$ ${esc(dig ? dig.replace(/^\d+/, x => Number(x).toLocaleString("pt-BR")) : "0")}</div>
      <button class="pag" data-pag><span>${esc(nomePag(pg))}</span><b>Trocar</b></button>
      ${pg.forma !== "credito" ? "" : `<div class="parc">${parc > 1
        ? `<button data-parc="-1" aria-label="Menos parcelas">−</button><span aria-live="polite">${parc}× de ${R(parcela(v, parc, 1))}</span><button data-parc="1" aria-label="Mais parcelas" ${parc > 23 ? "disabled" : ""}>+</button>`
        : `<button class="link" data-parc="1">Parcelado?</button>`}</div>`}
      <div class="m dica">${v ? "Toque em uma e já salva" : "Digite o valor"}</div>
      <div class="cats">${CATS.map(c => `<button data-cat="${c}" ${v ? "" : "disabled"}>${c}</button>`).join("")}</div>
      <div class="tec">${["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map(k => `<button data-tecla="${k}" ${k === "⌫" ? 'aria-label="Apagar"' : ""}>${k}</button>`).join("")}</div>`;
  } else if (tela === "cartoes") {
    const m = hoje().slice(0, 7), [ay, am] = m.split("-").map(Number);
    a.innerHTML = `<button class="link topo" data-ir="inicio">‹ Voltar</button><h2>Cartões em ${MESES[am - 1]}</h2>` + (vivos("cartao").map(c => {
      const l = vivos("gasto").filter(g => g.cartao === c.id && noMes(g, m)).sort((x, y) => y.data.localeCompare(x.data) || y.upd - x.upd);
      const total = l.reduce((s, g) => s + noMes(g, m), 0), ab = aberto === c.id;
      return `<button class="lin" data-abrir="${esc(c.id)}" aria-expanded="${ab}"><span>${esc(c.nome)} <i>${ab ? "▴" : "▾"}</i></span><b>${R(total)}</b></button>` + (!ab ? "" : `<div class="itens">${l.map(g => {
        const [y, mm, d] = g.data.split("-").map(Number), k = (ay - y) * 12 + am - mm + 1;
        return `<div><span>${p2(d)}/${p2(mm)} ${esc(g.cat)}${g.parc > 1 ? ` ${k}/${g.parc}` : ""}${g.forma === "debito" ? " · débito" : ""}</span><span>${R(noMes(g, m))}</span></div>`;
      }).join("") || "Nada neste mês"}</div>`);
    }).join("") || `<div class="m" style="text-align:left;margin-top:12px">Nenhum cartão ainda. Para adicionar, toque em + Gastei e depois em Trocar.</div>`);
  } else if (tela === "mes") {
    const lado = (l, t) => `<h2>${t}</h2>` + vivos("fixo").filter(f => f.lado === l).map(f => `<button class="lin" data-fixo="${esc(f.id)}"><span>${esc(f.nome)}</span><b>${R(f.valor)}</b></button>`).join("") +
      `<button class="link esq" data-novo="${l}">+ Adicionar</button>`;
    a.innerHTML = `<button class="link topo" data-ir="inicio">‹ Voltar</button>` + lado("entra", "Entra todo mês") + lado("sai", "Sai todo mês") +
      (arq ? (meu ? `<button class="link esq" data-junto style="margin-top:22px">Usar junto com outra pessoa</button>` : `<div class="m" style="margin-top:28px;text-align:left">Controle usado por vocês dois</div>`) : "") +
      (loc.ler("recusados", []).length ? `<button class="link esq" data-aceitar>Ver convite recusado</button>` : "");
  } else {
    const r = resumo(), u = reg[loc.ler("ultimo", "")], txt = R(Math.abs(r.sobra));
    const g = DEMO ? "Demonstração" : { ok: "Guardado no Google Drive", indo: "Guardando…", erro: "Não consegui guardar no Drive. Está salvo neste aparelho" }[estado];
    a.innerHTML = `<div class="meio">` + (r.entra
      ? `<div class="m">${r.sobra < 0 ? "Vai faltar" : "Vai sobrar"} em ${MESES[new Date().getMonth()]}</div><div class="num ${r.sobra < 0 ? "falta" : ""} ${txt.length > 11 ? "longo" : ""}">${txt}</div>${r.sobra >= 0 ? `<div class="m">${porDia(r.sobra)}</div>` : ""}`
      : `<div class="m">Para começar, diga quanto entra por mês</div>`) + `</div>
      <div class="ult">${u && !u.del ? `<span>${esc(u.cat)} ${R(u.valor)}${u.parc > 1 ? ` em ${u.parc}×` : ""}${nomePag(u) ? " · " + esc(nomePag(u)) : ""}</span><button class="link" data-desfazer>Desfazer</button>` : ""}</div>
      ${r.entra ? `<button class="cheio" data-ir="gastei">+ Gastei</button><div class="duo"><button class="link" data-ir="mes">Todo mês</button><button class="link" data-ir="cartoes">Cartões</button></div>` : `<button class="cheio" data-ir="mes">Começar</button>`}
      ${g ? `<div class="m" style="font-size:15px">${g}</div>` : `<button class="link" style="font-size:15px" data-entrar>Entrar no Google para guardar</button>`}`;
  }
}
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
  const cartao = f.tipo === "cartao"; $("lValor").hidden = cartao;
  $("dlgT").textContent = cartao ? "Cartão" : f.lado === "entra" ? "Entra todo mês" : "Sai todo mês";
  $("nome").value = f.nome || ""; $("nome").placeholder = cartao ? "Ex.: Nubank da Ana" : f.lado === "entra" ? "Ex.: Salário" : "Ex.: Aluguel";
  $("valor").value = f.valor ? (f.valor / 100).toFixed(2).replace(".", ",") : "";
  $("erro").hidden = true; $("tirar").hidden = !f.id;
  $("dlg").showModal();
}
$("app").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.abrir) { aberto = aberto === d.abrir ? "" : d.abrir; render(); }
  else if (d.ir) { tela = d.ir; aberto = ""; dig = ""; parc = 1; render(); }
  else if (d.tecla) tecla(d.tecla);
  else if ("pag" in d) abrirPag();
  else if (d.parc) { parc = Math.min(24, Math.max(1, parc + Number(d.parc))); render(); }
  else if (d.cat) {
    const id = "g-" + crypto.randomUUID();
    loc.gravar("ultimo", id);
    gravar({ id, tipo: "gasto", valor: centavos(dig), data: hoje(), cat: d.cat, ...pagAtual(), ...(parc > 1 ? { parc } : {}) });
    dig = ""; parc = 1; tela = "inicio"; render();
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
  gravar({ id: edit.id || "f-" + crypto.randomUUID(), tipo: "fixo", lado: edit.lado, nome, valor });
  $("dlg").close(); render();
});
function fecharEdit() { $("dlg").close(); render(); if (edit.tipo === "cartao") abrirPag(); }
$("cancelar").onclick = fecharEdit;
$("tirar").onclick = () => { if (confirm("Remover " + edit.nome + "?")) { gravar({ ...edit, del: true }); fecharEdit(); } };
document.addEventListener("keydown", e => {
  if (tela !== "gastei" || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key === "Backspace" ? "⌫" : e.key === "." ? "," : e.key;
  if (/^[\d,⌫]$/.test(k)) { e.preventDefault(); tecla(k); }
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
  } catch (e) { estado = e instanceof G.SemLogin ? "" : "erro"; if (estado) console.error(e); }
  rodando = false;
  if (tela !== "gastei") render();
  if (deNovo) { deNovo = false; sincronizar(); }
}
function acordar() { if (document.visibilityState !== "visible") return; if (tela === "inicio" && G.podeRenovar()) return G.entrar(true); if (tela === "inicio") render(); sincronizar(); }
G.lerRetorno();
render();
acordar();
document.addEventListener("visibilitychange", acordar);
window.addEventListener("online", acordar);
setInterval(() => { if (document.visibilityState === "visible" && tela === "inicio" && !document.querySelector("dialog[open]") && G.token()) sincronizar(); }, 60000);
if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("sw.js");
})();
