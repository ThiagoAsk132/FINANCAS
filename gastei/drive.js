// Armazenamento no aparelho e arquivo no Google Drive.
// Escopo drive.file: o app só enxerga o arquivo que ele mesmo criou.
(() => {
"use strict";
const CFG = window.G_CONFIG;
const DEMO = new URLSearchParams(location.search).has("demo");
const P = DEMO ? "gasteiDemo_" : "gastei_";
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
    response_type: "token", scope: "https://www.googleapis.com/auth/drive.file", state: st
  });
  if (quieto) p.set("prompt", "none");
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
  if (!r.ok) throw new Error("Drive respondeu " + r.status);
  return r;
}
const JS = { "Content-Type": "application/json; charset=UTF-8" };
// Sempre o arquivo mais antigo: se dois aparelhos criarem ao mesmo tempo, todos acabam no mesmo.
async function achar() {
  const q = encodeURIComponent("name = '" + CFG.ARQUIVO + "' and trashed = false");
  const j = await (await api(API + "?q=" + q + "&orderBy=createdTime&pageSize=1&fields=files(id)")).json();
  return j.files && j.files[0] ? j.files[0].id : null;
}
async function criar() {
  return (await (await api(API + "?fields=id", { method: "POST", headers: JS, body: JSON.stringify({ name: CFG.ARQUIVO, mimeType: "application/json" }) })).json()).id;
}
async function baixar(id) {
  const t = await (await api(API + "/" + id + "?alt=media")).text();
  return t.trim() ? JSON.parse(t).registros || {} : {};   // arquivo estragado dá erro e nunca é sobrescrito
}
async function subir(id, registros) {
  await api(UP + "/" + id + "?uploadType=media", { method: "PATCH", headers: JS, body: JSON.stringify({ formato: "gastei-1", registros }) });
}
window.G = { DEMO, loc, SemLogin, token, entrar, podeRenovar, lerRetorno, achar, criar, baixar, subir };
})();
