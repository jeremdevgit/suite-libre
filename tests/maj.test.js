// SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit
// Tests de l'avis de mise à jour (maj.js) : node --test tests/
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const M = require("../maj.js");

// Mini document : suffisant pour compter ce qui est ajouté et lire le texte (jamais interprété comme HTML)
function faux() {
  const el = (t) => ({ tag: t, children: [], style: {}, attrs: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); return c; }, addEventListener() {}, remove() { this.enleve = true; } });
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
