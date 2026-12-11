/* SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit — voir LICENSE */
// Avis de mise à jour. Deux cas, selon la façon dont la page est servie :
//  - version en ligne / application installée : le service worker (sw.js) prépare la nouvelle version à côté ;
//    on propose « Nouvelle version disponible — Recharger » (un seul rechargement, déclenché par l'utilisateur) ;
//  - fichier hors ligne (*-hors-ligne.html) : si le réglage est actif et si l'on est en ligne, une seule requête vers
//    l'API publique de GitHub (releases/latest) ; si la version publiée est plus récente, un bandeau avec un lien
//    vers la release. Rien n'est envoyé (pas de cookie, pas d'identifiant, pas de référent) ; rien ne se remplace seul.
// Toute valeur venue du réseau est validée puis affichée comme texte (jamais comme HTML).
(function (racine) {
  "use strict";
  const DEPOT = "jeremdevgit/suite-libre";
  const CLE_REGLAGE = "maj-auto";
  // Remplacé par construire.py (numéro de la dernière version du CHANGELOG) dans les fichiers hors ligne
  const VERSION_APP = "@@VERSION@@";
  const SEMVER = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/;

  // Retourne [majeur, mineur, correctif] ou null si ce n'est pas un numéro de version valide
  function analyser(v) {
    const m = SEMVER.exec(String(v == null ? "" : v).trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }
  // 1 si a > b, -1 si a < b, 0 si égales ; null si l'une des deux n'est pas valide
  function comparer(a, b) {
    const x = analyser(a), y = analyser(b);
    if (!x || !y) return null;
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
    return 0;
  }
  function reglageActif(stockage) {
    try { return stockage.getItem(CLE_REGLAGE) !== "0"; } catch (e) { return true; }
  }

  // Interroge GitHub ; retourne { version, url } si une version plus récente existe, sinon null. Ne lève jamais.
  async function chercher(env) {
    try {
      if (!env.horsLigne || !env.enLigne || !env.actif || !analyser(env.version)) return null;
      const r = await env.fetch("https://api.github.com/repos/" + DEPOT + "/releases/latest", {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
      });
      if (!r || !r.ok) return null;
      const j = await r.json();
      if (!j || typeof j.tag_name !== "string" || j.draft === true || j.prerelease === true) return null;
      if (comparer(j.tag_name, env.version) !== 1) return null;
      const v = j.tag_name.trim().replace(/^v/, "");
      const prefixe = "https://github.com/" + DEPOT + "/releases/";
      const url = typeof j.html_url === "string" && j.html_url.startsWith(prefixe) && !/[\s"'<>]/.test(j.html_url)
        ? j.html_url : prefixe + "latest";
      return { version: v, url: url };
    } catch (e) { return null; }
  }

  function bandeau(doc, texte, actions) {
    const b = doc.createElement("div");
    b.setAttribute("role", "status");
    b.setAttribute("data-maj", "");
    b.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,560px);" +
      "display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;padding:10px 16px;border-radius:12px;" +
      "background:#1d2140;color:#fff;font:500 14px/1.4 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)";
    const t = doc.createElement("span");
    t.textContent = texte;
    b.appendChild(t);
    for (const a of actions) b.appendChild(a);
    doc.body.appendChild(b);
    return b;
  }
  function bouton(doc, texte, onclick) {
    const x = doc.createElement("button");
    x.type = "button";
    x.textContent = texte;
    x.style.cssText = "font:inherit;cursor:pointer;padding:4px 12px;border-radius:8px;border:1px solid #fff;background:transparent;color:#fff";
    x.addEventListener("click", onclick);
    return x;
  }

  // Bandeau « Version X disponible » + lien vers la release (fichier hors ligne)
  function afficherRelease(doc, trad, info) {
    const a = doc.createElement("a");
    a.textContent = trad("Télécharger la nouvelle version");
    a.href = info.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.cssText = "color:#fff;text-decoration:underline";
    const b = bandeau(doc, trad("Version {v} disponible", { v: info.version }), [a]);
    b.appendChild(bouton(doc, trad("Plus tard"), () => b.remove()));
    return b;
  }

  // Réglage permanent en bas de la page, uniquement dans les fichiers hors ligne
  function afficherReglage(doc, trad, stockage) {
    const l = doc.createElement("label");
    l.setAttribute("data-maj-reglage", "");
    l.style.cssText = "display:block;text-align:center;padding:10px;font:12px/1.4 system-ui,sans-serif;opacity:.7";
    const c = doc.createElement("input");
    c.type = "checkbox";
    c.checked = reglageActif(stockage);
    c.addEventListener("change", () => { try { stockage.setItem(CLE_REGLAGE, c.checked ? "1" : "0"); } catch (e) {} });
    l.appendChild(c);
    l.appendChild(doc.createTextNode(" " + trad("Rechercher les mises à jour automatiquement (contacte GitHub)")));
    doc.body.appendChild(l);
    return l;
  }

  // Fichier hors ligne : réglage, puis vérification
  async function lancerHorsLigne(env) {
    afficherReglage(env.document, env.trad, env.stockage);
    const info = await chercher({
      horsLigne: true, enLigne: env.enLigne, actif: reglageActif(env.stockage), version: env.version, fetch: env.fetch,
    });
    if (info) afficherRelease(env.document, env.trad, info);
    return info;
  }

  // Version en ligne : le service worker télécharge la nouvelle version dans un cache à côté, puis attend.
  function surveillerServiceWorker(env) {
    const sw = env.serviceWorker;
    const avaitUnControleur = !!sw.controller; // sans contrôleur, controllerchange = première installation : rien à proposer
    let demande = false, recharge = false;
    const recharger = () => { if (recharge) return; recharge = true; env.recharger(); };
    function bandeauRecharger(action) {
      if (env.document.querySelector("[data-maj]")) return;
      const b = bandeau(env.document, env.trad("Nouvelle version disponible"), []);
      b.appendChild(bouton(env.document, env.trad("Recharger"), action));
    }
    function proposer(attente) {
      bandeauRecharger(() => { demande = true; attente.postMessage({ type: "SKIP_WAITING" }); });
    }
    // Rechargement une seule fois (jamais de boucle). Si cet onglet l'a demandé : on recharge. Sinon, un autre onglet
    // a activé la nouvelle version : cet onglet garde sa page d'origine et propose de recharger (pas d'écrasement).
    sw.addEventListener("controllerchange", () => {
      if (demande) return recharger();
      if (avaitUnControleur && !recharge) bandeauRecharger(recharger);
    });
    env.inscription.then((reg) => {
      if (!reg) return;
      if (reg.waiting && sw.controller) proposer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const n = reg.installing;
        if (!n) return;
        n.addEventListener("statechange", () => { if (n.state === "installed" && sw.controller) proposer(n); });
      });
      // Vérifie aussi de temps en temps si l'application reste ouverte longtemps
      env.minuteur(() => { reg.update().catch(() => {}); }, 6 * 3600 * 1000);
    });
    return env.inscription;
  }

  const api = { analyser, comparer, reglageActif, chercher, afficherRelease, afficherReglage, lancerHorsLigne, surveillerServiceWorker, CLE_REGLAGE };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------- Navigateur ----------
  if (!racine.document || !racine.trad) return;
  const d = racine.document;
  const horsLigne = !d.querySelector('link[rel="manifest"]');
  const demarrer = () => {
    if (horsLigne) {
      if (!/^\d+\.\d+\.\d+$/.test(VERSION_APP)) return; // fichier non construit par construire.py
      let st = null;
      try { st = racine.localStorage; } catch (e) {}
      if (!st) st = { getItem: () => null, setItem: () => {} };
      lancerHorsLigne({ document: d, trad: racine.trad, stockage: st, version: VERSION_APP, enLigne: racine.navigator.onLine !== false, fetch: racine.fetch.bind(racine) });
    } else if ("serviceWorker" in racine.navigator && /^https?:$/.test(racine.location.protocol)) {
      const m = d.querySelector('link[rel="manifest"]');
      surveillerServiceWorker({
        document: d, trad: racine.trad, serviceWorker: racine.navigator.serviceWorker,
        // même enregistrement que celui de langue.js (le navigateur renvoie le même)
        inscription: racine.navigator.serviceWorker.register(new URL("sw.js", m.href)).catch(() => null),
        recharger: () => racine.location.reload(),
        minuteur: (f, ms) => racine.setInterval(f, ms),
      });
    }
  };
  if (d.readyState === "complete") demarrer(); else racine.addEventListener("load", demarrer);
})(typeof window !== "undefined" ? window : {});
