(() => {
"use strict";
const { loc, DEMO } = G;
const $ = id => document.getElementById(id);
const CATS = ["Mercado", "Comer fora", "Transporte", "Casa", "Outros"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
let reg = loc.ler("reg", {}), tela = "inicio", dig = "", estado = "", edit = null;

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
function resumo() {
  const m = hoje().slice(0, 7), fx = vivos("fixo");
  const entra = soma(fx.filter(f => f.lado === "entra"));
  return { entra, sobra: entra - soma(fx.filter(f => f.lado === "sai")) - soma(vivos("gasto").filter(g => g.data.startsWith(m))) };
}

function render() {
  const a = $("app");
  if (tela === "gastei") {
    const v = centavos(dig || "0");
    a.innerHTML = `<button class="link topo" data-ir="inicio">‹ Voltar</button><div class="m">Quanto?</div>
      <div class="num" aria-live="polite">R$ ${esc(dig ? dig.replace(/^\d+/, x => Number(x).toLocaleString("pt-BR")) : "0")}</div>
      <div class="m">${v ? "Toque em uma e já salva" : "Digite o valor"}</div>
      <div class="cats">${CATS.map(c => `<button data-cat="${c}" ${v ? "" : "disabled"}>${c}</button>`).join("")}</div>
      <div class="tec">${["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map(k => `<button data-tecla="${k}" ${k === "⌫" ? 'aria-label="Apagar"' : ""}>${k}</button>`).join("")}</div>`;
  } else if (tela === "mes") {
    const lado = (l, t) => `<h2>${t}</h2>` + vivos("fixo").filter(f => f.lado === l).map(f => `<button class="lin" data-fixo="${esc(f.id)}"><span>${esc(f.nome)}</span><b>${R(f.valor)}</b></button>`).join("") +
      `<button class="link esq" data-novo="${l}">+ Adicionar</button>`;
    a.innerHTML = `<button class="link topo" data-ir="inicio">‹ Voltar</button>` + lado("entra", "Entra todo mês") + lado("sai", "Sai todo mês");
  } else {
    const r = resumo(), u = reg[loc.ler("ultimo", "")], txt = R(Math.abs(r.sobra));
    const g = DEMO ? "Demonstração" : { ok: "Guardado no Google Drive", indo: "Guardando…", erro: "Não consegui guardar no Drive. Está salvo neste aparelho" }[estado];
    a.innerHTML = `<div class="meio">` + (r.entra
      ? `<div class="m">${r.sobra < 0 ? "Vai faltar" : "Vai sobrar"} em ${MESES[new Date().getMonth()]}</div><div class="num ${r.sobra < 0 ? "falta" : ""} ${txt.length > 11 ? "longo" : ""}">${txt}</div>`
      : `<div class="m">Para começar, diga quanto entra por mês</div>`) + `</div>
      <div class="ult">${u && !u.del ? `<span>${esc(u.cat)} ${R(u.valor)}</span><button class="link" data-desfazer>Desfazer</button>` : ""}</div>
      ${r.entra ? `<button class="cheio" data-ir="gastei">+ Gastei</button><button class="link" data-ir="mes">Todo mês</button>` : `<button class="cheio" data-ir="mes">Começar</button>`}
      ${g ? `<div class="m" style="font-size:15px">${g}</div>` : `<button class="link" style="font-size:15px" data-entrar>Entrar no Google para guardar</button>`}`;
  }
}
function tecla(k) {
  if (k === "⌫") dig = dig.slice(0, -1);
  else if (k === ",") { if (!dig.includes(",")) dig = (dig || "0") + ","; }
  else if (dig.includes(",") ? dig.split(",")[1].length < 2 : dig.length < 6) dig = dig === "0" ? k : dig + k;
  render();
}
function abrirFixo(f) {
  edit = f;
  $("dlgT").textContent = f.lado === "entra" ? "Entra todo mês" : "Sai todo mês";
  $("nome").value = f.nome || ""; $("nome").placeholder = f.lado === "entra" ? "Ex.: Salário" : "Ex.: Aluguel";
  $("valor").value = f.valor ? (f.valor / 100).toFixed(2).replace(".", ",") : "";
  $("erro").hidden = true; $("tirar").hidden = !f.id;
  $("dlg").showModal();
}
$("app").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.ir) { tela = d.ir; dig = ""; render(); }
  else if (d.tecla) tecla(d.tecla);
  else if (d.cat) {
    const id = "g-" + crypto.randomUUID();
    loc.gravar("ultimo", id);
    gravar({ id, tipo: "gasto", valor: centavos(dig), data: hoje(), cat: d.cat });
    dig = ""; tela = "inicio"; render();
  }
  else if (d.novo) abrirFixo({ lado: d.novo });
  else if (d.fixo) abrirFixo(reg[d.fixo]);
  else if ("desfazer" in d) { const u = reg[loc.ler("ultimo", "")]; if (u) gravar({ ...u, del: true }); loc.apagar("ultimo"); render(); }
  else if ("entrar" in d) G.entrar();
});
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const nome = $("nome").value.trim(), valor = centavos($("valor").value);
  if (!nome || !valor) { $("erro").textContent = nome ? "Digite um valor, como 1200 ou 89,90." : "Digite um nome."; $("erro").hidden = false; return; }
  gravar({ id: edit.id || "f-" + crypto.randomUUID(), tipo: "fixo", lado: edit.lado, nome, valor });
  $("dlg").close(); render();
});
$("cancelar").onclick = () => $("dlg").close();
$("tirar").onclick = () => { if (confirm("Remover " + edit.nome + "?")) { gravar({ ...edit, del: true }); $("dlg").close(); render(); } };
document.addEventListener("keydown", e => {
  if (tela !== "gastei" || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key === "Backspace" ? "⌫" : e.key === "." ? "," : e.key;
  if (/^[\d,⌫]$/.test(k)) { e.preventDefault(); tecla(k); }
});

// Junta registro a registro: vale o mais novo. Nunca troca tudo de uma vez.
function mesclar(a, b) { const o = { ...a }; for (const [id, r] of Object.entries(b)) if (!o[id] || (r.upd || 0) > (o[id].upd || 0)) o[id] = r; return o; }
let rodando = false, deNovo = false;
async function sincronizar() {
  if (DEMO) return;
  if (!G.token()) { estado = ""; if (tela === "inicio") render(); return; }
  if (rodando) { deNovo = true; return; }
  rodando = true; estado = "indo"; if (tela === "inicio") render();
  try {
    const id = await G.achar() || await G.criar();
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
if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("sw.js");
})();
