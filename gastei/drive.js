// Armazenamento no aparelho e arquivo no Google Drive.
// Escopo drive: necessário para enxergar o arquivo que a outra pessoa compartilhou.
// O app só grava em arquivos chamados GASTEI.json e só lê esses e os GASTEI-LISTA-2.json.
(() => {
"use strict";
const CFG = window.G_CONFIG;
const QS = new URLSearchParams(location.search), TOUR = QS.get("tour"), VOLTA = QS.has("volta");   // TOUR = treino, com dados inventados à parte
const DEMO = QS.has("demo") || !!TOUR;
const P = TOUR ? "gasteiTour_" : DEMO ? "gasteiDemo_" : "gastei_";
const API = "https://www.googleapis.com/drive/v3/files";
const UP = "https://www.googleapis.com/upload/drive/v3/files";

const loc = {
  ler(k, d) { try { const v = localStorage.getItem(P + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  gravar(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } },
  apagar(k) { try { localStorage.removeItem(P + k); } catch { } }
};
class SemLogin extends Error { }

function token() { const t = loc.ler("token", null); return t && t.exp > Date.now() + 60000 ? t.v : null; }
// quieto = renova o acesso sem mostrar tela (só depois do primeiro login)
function entrar(quieto) {
  const st = crypto.randomUUID();
  loc.gravar("estado", st);
  loc.gravar("tentou", Date.now());
  const p = new URLSearchParams({
    client_id: CFG.CLIENT_ID, redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ""),
    response_type: "token", scope: "https://www.googleapis.com/auth/drive", state: st
  });
  const email = loc.ler("email", "");
  if (email) p.set("login_hint", email);
  if (quieto) p.set("prompt", "none"); else if (!email) p.set("prompt", "select_account");
  location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + p;
}
function podeRenovar() { return !DEMO && navigator.onLine && loc.ler("ligado", false) && !token() && Date.now() - loc.ler("tentou", 0) > 600000; }
function lerRetorno() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has("access_token") && !h.has("error")) return;
  history.replaceState(null, "", location.pathname + location.search);
  const certo = h.get("state") && h.get("state") === loc.ler("estado", "");
  loc.apagar("estado");
  if (!certo || h.has("error")) return;
  loc.gravar("token", { v: h.get("access_token"), exp: Date.now() + Number(h.get("expires_in") || 3600) * 1000 });
  loc.gravar("ligado", true);
}
async function api(url, o = {}) {
  const t = token();
  if (!t) throw new SemLogin();
  const r = await fetch(url, { ...o, headers: { ...(o.headers || {}), Authorization: "Bearer " + t } });
  if (r.status === 401) { loc.apagar("token"); throw new SemLogin(); }
  if (!r.ok) throw Object.assign(new Error("Drive respondeu " + r.status), { status: r.status });
  return r;
}
const JS = { "Content-Type": "application/json; charset=UTF-8" };
// Escolhe o arquivo: o já usado neste aparelho; senão, o próprio mais antigo.
// Arquivo de outra pessoa só entra se o usuário aceitar (convite).
async function achar() {
  const q = encodeURIComponent("name = '" + CFG.ARQUIVO + "' and trashed = false");
  const j = await (await api(API + "?q=" + q + "&orderBy=createdTime&pageSize=50&fields=files(id,ownedByMe,owners(displayName,emailAddress))")).json();
  const l = j.files || [], usado = loc.ler("arq", null), nao = loc.ler("recusados", []);
  let f = usado && l.find(x => x.id === usado);
  if (usado && !f) {   // a busca do Drive pode atrasar: confirma direto antes de desistir do arquivo
    try { const m = await (await api(API + "/" + usado + "?fields=id,trashed,ownedByMe")).json(); if (!m.trashed) f = m; }
    catch (e) { if (e.status !== 404) throw e; }
  }
  f = f || l.find(x => x.ownedByMe);
  const c = !f || f.ownedByMe ? l.find(x => !x.ownedByMe && !nao.includes(x.id)) : null;
  const o = c && (c.owners || [])[0] || {};
  return { id: f ? f.id : null, meu: !f || !!f.ownedByMe, convite: c ? { id: c.id, dono: o.displayName || "", email: o.emailAddress || "" } : null };
}
async function compartilhar(id, email) {
  await api(API + "/" + id + "/permissions?sendNotificationEmail=true&fields=id", { method: "POST", headers: JS, body: JSON.stringify({ role: "writer", type: "user", emailAddress: email }) });
}
async function quemSou() {
  if (loc.ler("email", "")) return;
  const j = await (await api("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)")).json();
  if (j.user && j.user.emailAddress) loc.gravar("email", j.user.emailAddress);
}
async function criar() {
  return (await (await api(API + "?fields=id", { method: "POST", headers: JS, body: JSON.stringify({ name: CFG.ARQUIVO, mimeType: "application/json" }) })).json()).id;
}
// Lista pronta para entrar no Gastei. Só vale arquivo do próprio usuário: um compartilhado por outra pessoa é ignorado.
async function entradas() {
  const q = encodeURIComponent("name = '" + CFG.ENTRADA + "' and 'me' in owners and trashed = false");
  return (await (await api(API + "?q=" + q + "&orderBy=createdTime&pageSize=20&fields=files(id,ownedByMe)")).json()).files.filter(f => f.ownedByMe).map(f => f.id);
}
async function baixar(id) {
  const t = await (await api(API + "/" + id + "?alt=media")).text();
  return t.trim() ? JSON.parse(t).registros || {} : {};   // arquivo estragado dá erro e nunca é sobrescrito
}
async function subir(id, registros) {
  await api(UP + "/" + id + "?uploadType=media", { method: "PATCH", headers: JS, body: JSON.stringify({ formato: "gastei-1", registros }) });
}
window.G = { DEMO, TOUR, VOLTA, loc, SemLogin, token, entrar, podeRenovar, lerRetorno, achar, entradas, criar, baixar, subir, compartilhar, quemSou };
})();
