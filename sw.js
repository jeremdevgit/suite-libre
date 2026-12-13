/* SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit — voir LICENSE */
// Service worker de la suite Libre : fait fonctionner tous les outils hors ligne.
// Les deux lignes entre les repères sont écrites par pwa.py (appelé par construire.py) : ne pas les modifier à la main.
// Principe : toutes les ressources d'une version sont dans UN SEUL cache, nommé d'après la version. Une page n'est
// jamais construite à moitié : ses fichiers viennent tous du même cache (tout ou rien à l'installation). Un onglet resté
// ouvert pendant une mise à jour peut toutefois charger plus tard un fichier de la nouvelle version : maj.js propose
// alors de recharger (bandeau « Nouvelle version disponible »). Une nouvelle version s'installe à
// côté, ne prend la main qu'une fois les anciens onglets fermés, puis supprime les anciens caches.
// @@GENERE-DEBUT
const VERSION = "c6d5c37d9bbf";
const RESSOURCES = [
  "./",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-maskable-512.png",
  "index.html",
  "langue.js",
  "libreconvert/",
  "libreconvert/commun.js",
  "libreconvert/fonts/figtree-latin.woff2",
  "libreconvert/fonts/jetbrains-mono-latin.woff2",
  "libreconvert/index.html",
  "libreconvert/langue.js",
  "libreconvert/libreconvert.js",
  "libreconvert/libreconvert.svg",
  "libreconvert/maj.js",
  "libreconvert/textes.js",
  "libreflou/",
  "libreflou/index.html",
  "libreimage/",
  "libreimage/index.html",
  "libremedias/",
  "libremedias/algos.js",
  "libremedias/alleger.js",
  "libremedias/commun.js",
  "libremedias/flou.js",
  "libremedias/fonts/figtree-latin.woff2",
  "libremedias/fonts/jetbrains-mono-latin.woff2",
  "libremedias/formats.js",
  "libremedias/index.html",
  "libremedias/langue.js",
  "libremedias/libremedias.svg",
  "libremedias/main.js",
  "libremedias/maj.js",
  "libremedias/photo.js",
  "libremedias/retouche.js",
  "libremedias/textes.js",
  "libremedias/video.js",
  "librenotes/",
  "librenotes/commun.js",
  "librenotes/fonts/figtree-latin.woff2",
  "librenotes/fonts/jetbrains-mono-latin.woff2",
  "librenotes/index.html",
  "librenotes/langue.js",
  "librenotes/librenotes.js",
  "librenotes/librenotes.svg",
  "librenotes/maj.js",
  "librenotes/textes.js",
  "librepass/",
  "librepass/commun.js",
  "librepass/fonts/figtree-latin.woff2",
  "librepass/fonts/jetbrains-mono-latin.woff2",
  "librepass/index.html",
  "librepass/langue.js",
  "librepass/librepass.js",
  "librepass/librepass.svg",
  "librepass/maj.js",
  "librepass/textes.js",
  "librerr/",
  "librerr/fonts/figtree-latin.woff2",
  "librerr/fonts/jetbrains-mono-latin.woff2",
  "librerr/index.html",
  "librerr/langue.js",
  "librerr/librerr.js",
  "librerr/librerr.svg",
  "librerr/maj.js",
  "librerr/qr-code-styling.js",
  "librerr/textes.js",
  "maj.js",
  "manifest.webmanifest",
  "suite-libre.svg",
  "suite.css",
  "textes.js",
];
// @@GENERE-FIN
const PREFIXE = "suite-libre-";
const CACHE = PREFIXE + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // « reload » : contourne le cache HTTP, pour ne jamais mélanger deux versions. Tout ou rien : si un fichier
    // manque, l'installation échoue et la version précédente reste en service.
    await cache.addAll(RESSOURCES.map((u) => new Request(u, { cache: "reload" })));
  })());
});

// La page demande à prendre la main (bouton « Recharger » de maj.js) : jamais automatiquement.
self.addEventListener("message", (e) => {
  // Seules les pages de la Suite Libre elle-même (même origine) peuvent le demander.
  const origine = e.origin || (e.source && e.source.url ? new URL(e.source.url).origin : "");
  if (origine !== self.location.origin) return;
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const noms = await caches.keys();
    const anciens = noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE);
    await Promise.all(anciens.map((n) => caches.delete(n)));
    // Première installation : on prend la main tout de suite. Mise à jour : on attend la prochaine ouverture.
    if (!anciens.length) await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  const url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== self.location.origin) return; // jamais de tiers : le navigateur gère
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const trouve = await cache.match(r, { ignoreSearch: true });
    if (trouve) return trouve;
    // Navigation vers un dossier sans « / » final (…/librerr) : on redirige vers …/librerr/, déjà en cache.
    // (Servir l'index tel quel casserait les adresses relatives de la page.)
    if (r.mode === "navigate" && !url.pathname.endsWith("/")) {
      const dossier = new URL(url.pathname + "/", url);
      if (await cache.match(dossier)) return Response.redirect(dossier.href + url.search + url.hash, 302);
    }
    return fetch(r); // hors liste : réseau, sans jamais le garder (pas de mélange de versions)
  })());
});
