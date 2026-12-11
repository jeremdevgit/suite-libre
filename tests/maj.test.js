// SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit
// Tests de l'avis de mise à jour (maj.js) : node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const M = require("../maj.js");

// Mini document : suffisant pour compter ce qui est ajouté et lire le texte (jamais interprété comme HTML)
function faux() {
  const el = (t) => ({ tag: t, children: [], style: {}, attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); return c; }, addEventListener(ev, f) { this.ecouteurs = this.ecouteurs || {}; this.ecouteurs[ev] = f; }, click() { this.ecouteurs && this.ecouteurs.click && this.ecouteurs.click(); }, remove() { this.enleve = true; } });
  const body = el("body");
  return { body, createElement: el, createTextNode: (t) => ({ texte: t }), querySelector: () => null };
}
const trad = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k]) : s);
const stock = (valeur) => ({ getItem: () => valeur, setItem(k, v) { this.v = v; } });
const rep = (corps, ok = true) => async () => ({ ok, json: async () => corps });
const base = (extra) => Object.assign({ horsLigne: true, enLigne: true, actif: true, version: "2.1.0", fetch: rep({ tag_name: "v2.2.0", html_url: "https://github.com/jeremdevgit/suite-libre/releases/tag/v2.2.0" }) }, extra);

test("comparaison de versions", () => {
  assert.strictEqual(M.comparer("2.2.0", "2.1.0"), 1);
  assert.strictEqual(M.comparer("v2.1.0", "2.1.0"), 0);
  assert.strictEqual(M.comparer("2.1.9", "2.1.10"), -1);
  assert.strictEqual(M.comparer("10.0.0", "9.9.9"), 1);
  assert.strictEqual(M.comparer("2.1", "2.1.0"), null);
  assert.strictEqual(M.comparer("<img>", "2.1.0"), null);
  assert.strictEqual(M.comparer("2.1.0-beta", "2.1.0"), null);
});

test("version plus récente : informations renvoyées", async () => {
  const r = await M.chercher(base());
  assert.deepStrictEqual(r, { version: "2.2.0", url: "https://github.com/jeremdevgit/suite-libre/releases/tag/v2.2.0" });
});

test("pas d'avis : réglage désactivé, hors ligne, version égale ou plus ancienne, page en ligne", async () => {
  let appels = 0;
  const f = async () => { appels++; return { ok: true, json: async () => ({ tag_name: "v2.2.0" }) }; };
  assert.strictEqual(await M.chercher(base({ actif: false, fetch: f })), null);
  assert.strictEqual(await M.chercher(base({ enLigne: false, fetch: f })), null);
  assert.strictEqual(await M.chercher(base({ horsLigne: false, fetch: f })), null);
  assert.strictEqual(appels, 0, "aucune requête dans ces cas");
  assert.strictEqual(await M.chercher(base({ version: "2.2.0" })), null);
  assert.strictEqual(await M.chercher(base({ version: "3.0.0" })), null);
  assert.strictEqual(await M.chercher(base({ version: "@@VERSION@@" })), null);
});

test("réponses invalides ou erreurs réseau : silence", async () => {
  assert.strictEqual(await M.chercher(base({ fetch: rep({}, false) })), null);
  assert.strictEqual(await M.chercher(base({ fetch: rep({ tag_name: 5 }) })), null);
  assert.strictEqual(await M.chercher(base({ fetch: rep({ tag_name: "v9.0.0", prerelease: true }) })), null);
  assert.strictEqual(await M.chercher(base({ fetch: async () => { throw new Error("réseau"); } })), null);
});

test("valeurs hostiles : lien limité au dépôt, version validée", async () => {
  const r = await M.chercher(base({ fetch: rep({ tag_name: "v2.2.0", html_url: "https://evil.example/x" }) }));
  assert.strictEqual(r.url, "https://github.com/jeremdevgit/suite-libre/releases/latest");
  assert.strictEqual(await M.chercher(base({ fetch: rep({ tag_name: "v2.2.0<script>" }) })), null);
});

test("bandeau : texte seulement, jamais de HTML", () => {
  const d = faux();
  const b = M.afficherRelease(d, trad, { version: "2.2.0", url: "https://github.com/jeremdevgit/suite-libre/releases/latest" });
  assert.strictEqual(d.body.children.length, 1);
  assert.strictEqual(b.children[0].textContent, "Version 2.2.0 disponible");
  assert.strictEqual(b.children[1].rel, "noopener noreferrer");
  assert.ok(!("innerHTML" in b) && !("innerHTML" in b.children[0]));
});

test("lancement : bandeau affiché seulement si plus récent, actif et en ligne", async () => {
  const cas = async (o) => {
    const d = faux();
    await M.lancerHorsLigne(Object.assign({ document: d, trad, stockage: stock(null), version: "2.1.0", enLigne: true, fetch: base().fetch }, o));
    return d.body.children.filter((c) => c.attrs && "data-maj" in c.attrs).length;
  };
  assert.strictEqual(await cas({}), 1);
  assert.strictEqual(await cas({ stockage: stock("0") }), 0);
  assert.strictEqual(await cas({ enLigne: false }), 0);
  assert.strictEqual(await cas({ version: "2.2.0" }), 0);
});

test("réglage : actif par défaut, désactivé par « 0 », enregistré", () => {
  assert.strictEqual(M.reglageActif(stock(null)), true);
  assert.strictEqual(M.reglageActif(stock("1")), true);
  assert.strictEqual(M.reglageActif(stock("0")), false);
  assert.strictEqual(M.reglageActif({ getItem() { throw new Error("refusé"); } }), true);
});

// Faux service worker : écouteurs enregistrés, déclenchables à la main
function fauxSW(controleur) {
  const ecout = {};
  const attente = { messages: [], postMessage(m) { this.messages.push(m); }, state: "installed", addEventListener() {} };
  const reg = { waiting: null, installing: null, ecout: {}, addEventListener(t, f) { this.ecout[t] = f; }, update: async () => {} };
  const sw = { controller: controleur ? {} : null, addEventListener(t, f) { ecout[t] = f; }, declencher: (t) => ecout[t]() };
  return { sw, reg, attente };
}
function fauxDocAvecBandeaux() {
  const d = faux();
  d.querySelector = () => d.body.children.find((c) => c.attrs && "data-maj" in c.attrs) || null;
  d.bandeaux = () => d.body.children.filter((c) => c.attrs && "data-maj" in c.attrs);
  return d;
}
function lancerSW(f, d, opts = {}) {
  const sortie = { rechargements: 0, minuteurs: 0 };
  const p = M.surveillerServiceWorker({ document: d, trad, serviceWorker: f.sw, inscription: Promise.resolve(f.reg),
    recharger: () => { sortie.rechargements++; }, minuteur: () => { sortie.minuteurs++; } });
  sortie.p = p;
  return sortie;
}
test("service worker : nouvelle version prête -> bandeau ; un clic demande la prise en main, un seul rechargement", async () => {
  const f = fauxSW(true), d = fauxDocAvecBandeaux();
  const s = lancerSW(f, d);
  await s.p;
  f.reg.installing = f.attente;
  const etat = { cb: null };
  f.attente.addEventListener = (t, cb) => { etat.cb = cb; };
  f.reg.ecout.updatefound();
  etat.cb(); // statechange : installed, avec un contrôleur existant
  assert.strictEqual(d.bandeaux().length, 1);
  assert.strictEqual(d.bandeaux()[0].children[0].textContent, "Nouvelle version disponible");
  // pas de rechargement avant le clic
  f.sw.declencher("controllerchange");
  assert.strictEqual(s.rechargements, 0);
  d.bandeaux()[0].children[1].click();
  assert.deepStrictEqual(f.attente.messages, [{ type: "SKIP_WAITING" }]);
  f.sw.declencher("controllerchange");
  f.sw.declencher("controllerchange");
  assert.strictEqual(s.rechargements, 1, "un seul rechargement, pas de boucle");
});

test("service worker : première installation (aucun contrôleur) -> aucun bandeau ni rechargement", async () => {
  const f = fauxSW(false), d = fauxDocAvecBandeaux();
  const s = lancerSW(f, d);
  await s.p;
  f.sw.declencher("controllerchange");
  assert.strictEqual(d.bandeaux().length, 0);
  assert.strictEqual(s.rechargements, 0);
});

test("service worker : onglet passif (autre onglet a activé la version) -> bandeau, rechargement seulement après clic, une fois", async () => {
  const f = fauxSW(true), d = fauxDocAvecBandeaux();
  const s = lancerSW(f, d);
  await s.p;
  f.sw.declencher("controllerchange");
  assert.strictEqual(d.bandeaux().length, 1);
  assert.strictEqual(s.rechargements, 0);
  f.sw.declencher("controllerchange"); // pas de second bandeau
  assert.strictEqual(d.bandeaux().length, 1);
  d.bandeaux()[0].children[1].click();
  d.bandeaux()[0].children[1].click();
  assert.strictEqual(s.rechargements, 1);
});

test("service worker : version déjà en attente au chargement -> bandeau", async () => {
  const f = fauxSW(true), d = fauxDocAvecBandeaux();
  f.reg.waiting = f.attente;
  const s = lancerSW(f, d);
  await s.p;
  assert.strictEqual(d.bandeaux().length, 1);
  assert.strictEqual(s.minuteurs, 1);
});
