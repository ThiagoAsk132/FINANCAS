// Manual e tour guiado. O treino abre em ?tour=<parte>, com dados inventados e guardados à parte (gasteiTour_):
// nunca lê nem muda o controle de verdade e nunca fala com o Google. Texto do manual: PARTES e DUVIDAS.
(() => {
"use strict";
const { loc, TOUR, VOLTA } = G, $ = id => document.getElementById(id), q = s => document.querySelector(s);
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const visivel = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
const num = s => Number(String(s).replace(/[^\d,]/g, "").replace(",", "."));

// ---------- passos ----------
// veja: só mostra. toque: a pessoa toca no lugar marcado. escreva: preenche e segue. ok = quando o passo está feito.
const veja = (a, t) => ({ tipo: "veja", a, t }), toque = (a, t, ok) => ({ tipo: "toque", a, t, ok }), escreva = (a, t, ok) => ({ tipo: "escreva", a, t, ok });
const irPara = (tela, nome) => [{ ...toque(".tri", "Toque nos três riscos para abrir o menu."), se: () => visivel(q(".tri")) }, toque(`#menu [data-ir="${tela}"]`, `Toque em ${nome}.`)];

const PARTES = [
  { id: "inicio", nome: "Entender a tela inicial", manual: ["Cada quadro é um mês: a renda, o que já paguei, o que falta pagar e a sobra.", "Pagou uma conta? Toque nela na lista: ela passa para Já paguei. A sobra não muda, porque já descontava essa conta.", "Marcou sem querer? Toque em Desfazer, ou abra Ver o que já paguei e toque nela de novo.", "Toque em outro mês para ver o que vai pagar nele. Nos próximos meses, a sobra já desconta também a reserva do dia a dia.", "Os botões do alto mostram o total dos dois ou a parte de cada pessoa."],
    passos: [
      veja(".agora .mt", "Este é o mês de agora: a renda, o que já foi pago, o que falta pagar e quanto sobra."),
      veja(".agora .sob", "A sobra já desconta tudo que falta pagar."),
      toque('[data-pago="f-alu"]', "Pagou o aluguel? Toque nele para marcar.", () => !q('[data-pago="f-alu"]')),
      veja(".agora .mt", "O aluguel passou de Falta pagar para Já paguei. A sobra ficou igual."),
      toque(".mm:not(.agora) [data-abmes]", "Agora toque no mês que vem.", () => q('.mm:not(.agora) [aria-expanded=true]')),
      veja(".mm:not(.agora) .mc", "Estas são as contas que você já sabe que vai pagar nesse mês."),
      toque('[data-quem="1"]', "Toque em Ana para ver só a parte dela.", () => q('[data-quem="1"][aria-pressed=true]')),
      { ...toque(".tri", "As outras telas ficam no menu. Toque nos três riscos."), se: () => visivel(q(".tri")) },
      veja("#menu", "Este é o menu, com todas as telas do app.")] },
  { id: "lancar", nome: "Lançar um gasto", manual: ["Toque em + Gastei.", "Digite o valor.", "Confira como pagou. Para mudar, toque em Trocar.", "No crédito, toque em Parcelado? se for em mais de uma vez. O valor digitado é o total da compra.", "Escolha se é Meu, Nosso ou da outra pessoa, se vocês separam os gastos.", "Toque na categoria. Já salva."],
    passos: [
      toque("#fab", "Este é o botão que você mais vai usar. Toque nele.", () => !$("folha").hidden),
      { ...toque(".tec", "Digite 90.", () => q(".folha .num").textContent === "R$ 90"), teclas: true },
      toque(".folha [data-pag]", "Está marcado Pix. Para mudar, toque em Trocar.", () => $("pg").open),
      toque('#pg [data-forma="credito"][data-cartao="c-1"]', "Escolha Crédito, no Nubank da Ana. O app lembra na próxima vez.", () => !$("pg").open),
      toque(".parc", "Toque em Parcelado?", () => q(".parc span")),
      veja(".parc", "Os botões − e + mudam as parcelas. O valor digitado é sempre o total da compra."),
      veja(".tres", "De quem é o gasto: seu, dos dois (Nosso) ou da outra pessoa."),
      toque(".cats", "Agora toque em uma categoria. Isso já salva.", () => $("folha").hidden),
      veja(".ini .ult", "Salvo. Se errou, o Desfazer apaga este último lançamento.")] },
  { id: "corrigir", nome: "Corrigir ou apagar um gasto", manual: ["No menu, abra Lançamentos.", "Toque no gasto.", "Mude o que precisar e toque em Salvar, ou toque em Apagar.", "Apagou sem querer? Toque em Desfazer, que aparece no alto."],
    passos: [
      ...irPara("lanc", "Lançamentos"),
      veja(".mesn", "O total do mês. As setas mudam de mês."),
      veja(".tela .pts", "Aqui dá para ver uma categoria só."),
      toque('[data-gasto="g-pizza"]', "Toque na Pizzaria para abrir.", () => $("gx").open),
      veja("#gxLV", "Aqui você corrige o valor. Embaixo: nome, data, categoria, pagamento e de quem é."),
      veja("#gxForm .cheio", "Depois de mudar, é o Salvar que grava."),
      toque("#gxA", "Agora treine apagar: toque em Apagar.", () => !$("gx").open),
      toque("[data-voltar]", "Apagou sem querer? Toque em Desfazer.", () => !q("[data-voltar]")),
      veja('[data-gasto="g-pizza"]', "A Pizzaria voltou.")] },
  { id: "contas", nome: "Cadastrar contas e salários", manual: ["No menu, abra Saídas para contas ou Entradas para salários.", "Toque em + Adicionar.", "Preencha o nome e o valor.", "Diga se o valor é igual todo mês, se muda todo mês ou se é só neste mês.", "Se a conta cai no cartão, escolha qual em Sai de onde.", "Toque em Salvar."],
    passos: [
      ...irPara("sai", "Saídas"),
      veja(".tela .cx", "As contas que se repetem. Não precisa lançar de novo a cada mês: elas já contam."),
      toque('[data-novo="sai"]', "Toque em + Adicionar.", () => $("dlg").open),
      escreva("#nome", "Escreva o nome da conta, por exemplo Academia.", () => $("nome").value.trim().length > 1),
      escreva("#valor", "Agora o valor, por exemplo 99.", () => num($("valor").value) > 0),
      veja("#lMes", "Igual todo mês, muda todo mês (como a luz) ou só neste mês. Na que muda, o app pede o valor novo quando o mês vira."),
      veja("#lCart", "Se a conta é cobrada no cartão, escolha o cartão aqui."),
      toque("#form .cheio", "Toque em Salvar.", () => !$("dlg").open),
      veja(".tela .cx", "Pronto, está na lista. Para mudar ou remover, toque nela."),
      ...irPara("entra", "Entradas"),
      veja(".tela .cx", "Os salários ficam aqui e são cadastrados do mesmo jeito.")] },
  { id: "cartoes", nome: "Ver os cartões", manual: ["No menu, abra Cartões.", "Toque no cartão para ver as compras do mês.", "Para cadastrar um cartão: + Gastei, Trocar, + Adicionar cartão."],
    passos: [
      ...irPara("cartoes", "Cartões"),
      toque('[data-abrir="c-1"]', "Aqui está o total de cada cartão. Toque no Nubank da Ana.", () => q(".itens")),
      veja(".itens", "As compras do mês e as parcelas. O 4/10 quer dizer parcela 4 de 10."),
      veja(".tela > .m", "Compra no crédito sai da conta no mês seguinte."),
      toque("#fab", "Para cadastrar um cartão, comece pelo + Gastei.", () => !$("folha").hidden),
      toque(".folha [data-pag]", "Toque em Trocar.", () => $("pg").open),
      veja("#pg [data-novocartao]", "É aqui que se adiciona um cartão. Para mudar o nome de um que já existe, toque no nome dele.")] },
  { id: "futuro", nome: "Ver os próximos meses e simular compra", manual: ["No menu, abra Próximos meses.", "Digite o valor da compra: o app diz em quantas vezes cabe.", "Confira a reserva do dia a dia, que é quanto vocês gastam por mês com mercado, comida e transporte.", "Toque em um mês para ver o que tem para pagar nele."],
    passos: [
      ...irPara("futuro", "Próximos meses"),
      escreva("#simV", "Quer comprar algo parcelado? Digite o valor, por exemplo 1200.", () => num($("simV").value) > 0),
      veja("#simR", "O app responde em quantas vezes cabe sem apertar. A conta é sem juros."),
      veja("#diaV", "Quanto vocês gastam por mês no dia a dia. O app desconta esse valor antes de dizer quanto sobra, aqui e na tela inicial."),
      toque(".tela .lin[data-pagar]", "Toque no primeiro mês.", () => q("[data-mesp]")),
      veja(".mesn", "Tudo o que já tem para pagar nesse mês. As setas mudam de mês."),
      toque(".fat:is(summary)", "Toque na fatura para abrir.", () => q("details[open]")),
      veja("details[open]", "Cada compra que entra nessa fatura.")] },
  { id: "teto", nome: "Definir um teto de gasto", manual: ["No menu, abra Lançamentos e, no fim da tela, toque em Teto de gasto por categoria.", "Digite o limite do mês nas categorias que quiser. Vazio fica sem teto.", "Toque em Salvar. A mesma tela mostra quanto resta."],
    passos: [
      ...irPara("lanc", "Lançamentos"),
      toque(".tela [data-tetos]", "Toque aqui para definir um limite por categoria.", () => $("tt").open),
      escreva('[data-teto="1"]', "Digite um limite para Comer fora, por exemplo 400.", () => num(q('[data-teto="1"]').value) > 0),
      toque("#ttForm .cheio", "Toque em Salvar.", () => !$("tt").open),
      veja(".teto", "Pronto: quanto resta e quanto já foi. Só contam compras à vista; parcelas e contas fixas ficam fora.")] },
  { id: "extrato", nome: "Ler o extrato do banco", manual: ["No app do banco, exporte o extrato ou a fatura em OFX.", "No Gastei, abra Lançamentos e toque em Ler.", "Escolha o arquivo e diga de qual cartão ou conta ele é.", "Confira a lista. O que parece repetido não entra, a não ser que você marque.", "Toque em Colocar no Gastei."],
    passos: [
      ...irPara("lanc", "Lançamentos"),
      toque("[data-extrato]", "No app do banco, você exporta um arquivo OFX. Aqui você lê esse arquivo. Toque em Ler: no treino, uso um de exemplo.", () => q("[data-gravax]")),
      veja(".tela .cx", "De qual conta e de quem é. O app lembra na próxima vez."),
      veja(".tela .cx:nth-of-type(2)", "Parece repetido: esta compra já estava lançada. Fica desmarcada e não entra."),
      veja(".tela .cx:nth-of-type(3)", "Estes são novos e vão entrar. Dá para desmarcar ou trocar a categoria."),
      toque("[data-gravax]", "Toque para colocar no Gastei.", () => !q("[data-gravax]")),
      veja('[data-gasto^="g-x"]', "A compra do extrato já está nos lançamentos.")] },
  { id: "pessoas", nome: "Separar o que é de cada um", manual: ["Em Entradas ou Saídas, toque em Separar por pessoa e escreva os dois nomes.", "Depois, em De quem é cada um, toque em cada linha para trocar entre Meu, Nosso e da outra pessoa.", "O que é Nosso é dividido conforme a renda de cada um."],
    passos: [
      ...irPara("sai", "Saídas"),
      toque('[data-ir="separar"]', "Toque em De quem é cada um.", () => q("[data-troca]")),
      veja(".tela > .m", "O que é Nosso é dividido conforme quanto cada um ganha."),
      toque('[data-troca="f-net"]', "Toque na Internet para trocar de quem ela é.", () => q('[data-troca="f-net"] .dono:not(.nos)')),
      veja('[data-troca="f-net"]', "Trocou. Cada toque passa para o próximo: Meu, Nosso, da outra pessoa.")] }
];
const DUVIDAS = [
  ["Marquei como pago e a sobra não mudou", "Está certo. A sobra já desconta todas as contas do mês, pagas ou não. Marcar só mostra o que ainda falta pagar."],
  ["Apareceu Falta preencher valor", "É uma conta ou renda que muda todo mês. Toque em Ver, depois na linha, e digite o valor deste mês."],
  ["Apareceu lançamento repetido", "Toque em Ver. Se for a mesma compra, apague um dos dois. Se forem compras diferentes, toque em Manter os dois."],
  ["Onde ficam os meus dados", "No aparelho e no seu Google Drive. Se no Início aparecer Entrar no Google para guardar, toque ali e entre."],
  ["Usar junto com outra pessoa", "Depois de entrar no Google, abra Entradas ou Saídas e toque em Usar junto com outra pessoa. Digite o e-mail Google dela. No celular dela, ela abre o Gastei, entra no Google e aceita."],
  ["Lancei a fatura do cartão e contou duas vezes", "Não lance o pagamento da fatura. As compras no crédito já contam sozinhas no mês seguinte. Apague o lançamento da fatura."]
];

// ---------- tela "Como usar" ----------
const feitas = () => loc.ler("aprendido", []);
function tela(tri, aberto) {
  const f = feitas(), falta = PARTES.filter(p => !f.includes(p.id)), n = PARTES.length - falta.length;
  const item = (id, titulo, corpo, ok) => `<div class="cx dia"><button class="lin" data-abrir="${id}" aria-expanded="${aberto === id}"><span>${esc(titulo)}</span><i>${ok ? "feito " : ""}${aberto === id ? "▴" : "▾"}</i></button>${aberto === id ? corpo : ""}</div>`;
  return `<div class="tela">${tri}<h2>Como usar</h2>
    <div class="cx"><p>${n ? `Você já fez ${n} de ${PARTES.length} partes.` : `Aprenda mexendo, em ${PARTES.length} partes curtas.`} O treino usa valores inventados e não muda nada no seu controle.</p>
      <button class="cheio tcom" data-tour="${(falta[0] || PARTES[0]).id}">${!n ? "Começar o tour" : falta.length ? "Continuar o tour" : "Fazer de novo"}</button>${falta.length && n ? `<p class="m tprox">Próxima: ${esc(falta[0].nome)}</p>` : ""}</div>
    ${PARTES.map(p => item("t-" + p.id, p.nome, `<ol class="tol">${p.manual.map(x => `<li>${esc(x)}</li>`).join("")}</ol><button class="link esq" data-tour="${p.id}">Treinar esta parte</button>`, f.includes(p.id))).join("")}
    <h2>Dúvidas comuns</h2>${DUVIDAS.map(([a, b], i) => item("d-" + i, a, `<p class="tol">${esc(b)}</p>`)).join("")}</div>`;
}
const base = location.pathname;
const comecar = id => { location.href = base + "?tour=" + id + (G.DEMO ? "&volta=demo" : ""); };
window.T = { tela, comecar };
if (!TOUR) return;

// ---------- treino ----------
const parte = PARTES.find(p => p.id === TOUR) || PARTES[0], passos = () => parte.passos.filter(p => !p.se || p.se());
const abrirParte = id => location.replace(base + "?tour=" + id + (VOLTA ? "&volta=demo" : ""));
const sair = ajuda => location.replace(base + (VOLTA ? "?demo=1" : "") + (ajuda ? "#ajuda" : ""));
const p2 = n => String(n).padStart(2, "0"), agora = new Date();
const dia = (d, m = 0) => { const x = new Date(agora.getFullYear(), agora.getMonth() + m, m ? d : Math.min(d, agora.getDate())); return x.getFullYear() + "-" + p2(x.getMonth() + 1) + "-" + p2(x.getDate()); };
const contaEx = X.marca("b" + "1" + "1");
(function exemplo() {
  const mes = dia(1).slice(0, 7), reg = {}, poe = (id, tipo, r) => { reg[id] = { id, tipo, upd: 1, ...r }; };
  poe("p-1", "pessoa", { nome: "Ana" }); poe("p-2", "pessoa", { nome: "Leo" });
  poe("c-1", "cartao", { nome: "Nubank da Ana" }); poe("c-2", "cartao", { nome: "Inter do Leo" });
  poe("f-ana", "fixo", { lado: "entra", nome: "Salário da Ana", valor: 300000, de: "p-1" });
  poe("f-leo", "fixo", { lado: "entra", nome: "Salário do Leo", valor: 280000, de: "p-2" });
  poe("f-alu", "fixo", { lado: "sai", nome: "Aluguel", valor: 150000, de: "nos" });
  poe("f-luz", "fixo", { lado: "sai", nome: "Luz", valor: 18000, varia: true, mes, de: "nos" });
  poe("f-net", "fixo", { lado: "sai", nome: "Internet", valor: 11000, cartao: "c-1", de: "nos" });
  poe("g-merc", "gasto", { valor: 23000, data: dia(12), cat: "Mercado", desc: "Supermercado Sol", forma: "pix", de: "nos" });
  poe("g-posto", "gasto", { valor: 15000, data: dia(9), cat: "Transporte", desc: "Posto Avenida", forma: "debito", cartao: "c-2", de: "p-2" });
  poe("g-pizza", "gasto", { valor: 6800, data: dia(15), cat: "Comer fora", desc: "Pizzaria", forma: "credito", cartao: "c-1", de: "nos" });
  poe("g-sofa", "gasto", { valor: 120000, data: dia(10, -3), cat: "Casa", desc: "Sofá", forma: "credito", cartao: "c-1", parc: 10, de: "nos" });
  poe("dia-a-dia", "dia", { valor: 150000 });
  poe("conta-" + contaEx, "conta", { cartao: "c-1", de: "p-1" });
  for (const k of ["ultimo", "enc", "recusados", "arq"]) loc.apagar(k);
  loc.gravar("reg", reg); loc.gravar("eu", "p-1"); loc.gravar("pag", { forma: "pix" });
})();
function arquivoExemplo() {
  const t = (d, v, id, m) => `<STMTTRN><DTPOSTED>${d.replace(/-/g, "")}<TRNAMT>${v}<FITID>${id}<MEMO>${m}</STMTTRN>`;
  return new File([`<OFX><BANKID>1<ACCTID>1\n` + [t(dia(5), "3000.00", "a", "Salário"), t(dia(12), "-230.00", "b", "Compra no débito - Supermercado Sol"), t(dia(14), "-38.90", "c", "Compra no débito - Farmácia Central")].join("\n") + "</OFX>"], "exemplo.ofx");
}

let lista = [], n = 0, fim = false, perdido = 0, ocupado = false;
const no = document.createElement("div");
no.id = "tour"; no.innerHTML = `<div class="tanel"></div><div class="tcard" role="group" aria-label="Treino"><div class="ttopo"><span></span><button type="button" class="link" data-t="sair">Sair</button></div><p aria-live="polite"></p><div class="tbot"></div></div>`;
const anel = no.children[0], card = no.children[1], texto = card.querySelector("p"), bot = card.querySelector(".tbot");
const alvo = () => fim || !lista[n] ? null : q(lista[n].a);
const pronto = () => { const p = lista[n]; try { return !p.ok || !!p.ok(); } catch { return false; } };

function pintar() {
  const p = lista[n];
  card.querySelector("span").textContent = fim ? "Treino" : `Treino · ${n + 1} de ${lista.length}`;
  if (fim) {
    const f = JSON.parse(localStorage.getItem((VOLTA ? "gasteiDemo_" : "gastei_") + "aprendido") || "[]"), prox = PARTES.find(x => !f.includes(x.id));
    texto.textContent = prox ? `Parte feita: ${parte.nome}. A próxima é ${prox.nome}.` : "Pronto, você fez todas as partes. Para rever alguma, abra Como usar no menu.";
    bot.innerHTML = (prox ? `<button type="button" class="link" data-t="sair">Parar aqui</button><button type="button" class="tcont" data-t="prox" data-id="${prox.id}">Próxima parte</button>` : `<button type="button" class="tcont" data-t="meu">Ir para o meu Gastei</button>`);
  } else {
    texto.textContent = p.t;
    bot.innerHTML = p.tipo === "toque" ? "" : `<button type="button" class="tcont" data-t="segue">Continuar</button>`;
  }
  anel.classList.toggle("toca", !fim && p.tipo !== "veja");
  bot.hidden = !bot.innerHTML;
}
function mostrar() {
  perdido = 0; no.classList.remove("erro"); pintar(); posicionar();
  const e = alvo(), p = lista[n];
  if (e) e.scrollIntoView({ block: "center", inline: "nearest" });
  const f = fim || p.tipo === "veja" ? bot.querySelector(".tcont") : p.tipo === "escreva" ? e : null;
  if (f) f.focus({ preventScroll: true });
}
function seguir() {
  if (fim) return;
  if (n + 1 < lista.length) n++;
  else {
    fim = true;
    const k = (VOLTA ? "gasteiDemo_" : "gastei_") + "aprendido";
    try { const f = JSON.parse(localStorage.getItem(k) || "[]"); if (!f.includes(parte.id)) localStorage.setItem(k, JSON.stringify([...f, parte.id])); } catch { }
  }
  mostrar();
}
function posicionar() {
  // janela aberta deixa o resto da página sem toque: o cartão do treino entra nela
  const casa = q("dialog[open]") || document.body;
  if (no.parentNode !== casa) casa.append(no);
  const e = alvo(), v = window.visualViewport, W = innerWidth, T = v ? v.offsetTop : 0, H = v ? v.height : innerHeight, h = card.offsetHeight, w = card.offsetWidth;
  if (!fim && !visivel(e)) {
    anel.style.display = "none";
    perdido = perdido || Date.now();
    if (Date.now() - perdido > 2500 && !no.classList.contains("erro")) {
      no.classList.add("erro"); texto.textContent = "O treino se perdeu nesta tela. Vamos recomeçar esta parte?"; bot.hidden = false;
      bot.innerHTML = `<button type="button" class="tcont" data-t="refaz">Recomeçar</button>`;
    }
  } else if (!fim) {
    if (no.classList.contains("erro")) { no.classList.remove("erro"); pintar(); }
    perdido = 0;
    const b = bot.querySelector('[data-t="segue"]'); if (b) b.disabled = !pronto();
  }
  if (fim || !visivel(e)) {
    card.style.left = Math.max(12, (W - w) / 2) + "px"; card.style.top = T + (H - h) / 2 + "px";
    if (fim) anel.style.cssText = "display:block;left:50%;top:50%;width:0;height:0;border:0";
    return;
  }
  const r = e.getBoundingClientRect(), g = 6, x1 = Math.max(3, r.left - g), y1 = Math.max(3, r.top - g), x2 = Math.min(W - 3, r.right + g), y2 = Math.min(innerHeight - 3, r.bottom + g);
  anel.style.cssText = `display:block;left:${x1}px;top:${y1}px;width:${Math.max(0, x2 - x1)}px;height:${Math.max(0, y2 - y1)}px`;
  let top, left = Math.min(Math.max(12, (x1 + x2 - w) / 2), W - w - 12);
  const emb = T + H - y2, cima = y1 - T;
  if (emb >= h + 22) top = y2 + 12;
  else if (cima >= h + 22) top = y1 - h - 12;
  else if (W - x2 >= w + 24) { left = x2 + 12; top = Math.min(Math.max(T + 12, y1), T + H - h - 12); }
  else if (x1 >= w + 24) { left = x1 - w - 12; top = Math.min(Math.max(T + 12, y1), T + H - h - 12); }
  else top = emb >= cima ? T + H - h - 10 : T + 10;
  card.style.left = left + "px"; card.style.top = top + "px";
}
function quadro() {
  posicionar();
  requestAnimationFrame(quadro);
}
function errou() { no.classList.remove("pulsa"); void no.offsetWidth; no.classList.add("pulsa"); }
// O passo "toque" anda sozinho quando o app fez o que se esperava.
function conferir() {
  if (fim || ocupado || lista[n].tipo !== "toque" || !lista[n].ok) return;
  ocupado = true; setTimeout(() => { ocupado = false; if (!fim && lista[n].tipo === "toque" && lista[n].ok && pronto()) seguir(); }, 0);
}
const livre = e => { const a = alvo(); return !!a && lista[n].tipo !== "veja" && a.contains(e.target); };
no.addEventListener("click", e => {
  e.stopPropagation();
  const b = e.target.closest("[data-t]"); if (!b || b.disabled) return;
  const t = b.dataset.t;
  if (t === "sair") sair(true); else if (t === "meu") sair(false); else if (t === "prox") abrirParte(b.dataset.id); else if (t === "refaz") location.reload(); else if (t === "segue" && pronto()) seguir();
});
// Só o lugar marcado aceita toque. O resto da tela fica parado enquanto o treino está aberto.
addEventListener("click", e => {
  if (no.contains(e.target)) return;
  if (e.target.id === "arqx") {   // no treino, o arquivo é o de exemplo: não abre a escolha de arquivo
    e.preventDefault(); const d = new DataTransfer(); d.items.add(arquivoExemplo()); e.target.files = d.files; e.target.dispatchEvent(new Event("change")); return;
  }
  if (!livre(e)) { e.preventDefault(); e.stopImmediatePropagation(); errou(); return; }
  if (lista[n].tipo === "toque" && !lista[n].ok && e.target.closest("button")) setTimeout(seguir, 0);
}, true);
for (const t of ["mousedown", "pointerdown"]) addEventListener(t, e => { if (!no.contains(e.target) && !livre(e)) { e.stopImmediatePropagation(); if (t === "mousedown") e.preventDefault(); } }, true);
addEventListener("cancel", e => e.preventDefault(), true);
addEventListener("keydown", e => {
  if (e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey || no.contains(e.target) && e.key !== "Escape" && !(lista[n] && lista[n].teclas)) return;
  if (!fim && lista[n].teclas && /^([\d,.]|Backspace)$/.test(e.key)) return;
  if (!fim && lista[n].tipo === "escreva" && livre(e)) {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    if (e.key === "Enter" && pronto()) seguir();
  } else if (livre(e) && (e.key === "Enter" || e.key === " ")) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener("DOMContentLoaded", () => {
  lista = passos(); document.body.append(no); mostrar();
  setInterval(conferir, 120); requestAnimationFrame(quadro);
});
})();
