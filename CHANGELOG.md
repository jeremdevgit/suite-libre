# Historique des versions

## Non publié

- Service worker : la demande « prendre la main » (bouton Recharger) n'est acceptée que depuis une page de la Suite Libre elle-même (vérification de l'origine, alerte CodeQL).

### English

- Service worker: the "take over" request (Reload button) is only accepted from a Suite Libre page itself (origin check, CodeQL alert).

## 2.2.0 — 2026-12-11 — Avis de mise à jour

- **Avis de mise à jour** (`maj.js`). Version en ligne et application installée : quand le service worker a préparé une nouvelle version, un bandeau « Nouvelle version disponible — Recharger » apparaît ; le rechargement n'a lieu qu'après un clic, une seule fois (pas de boucle). Fichiers hors ligne : à l'ouverture, si l'on est en ligne et si le réglage « Rechercher les mises à jour automatiquement » (en bas de page, activé par défaut, enregistré dans le navigateur) est actif, une requête vers `api.github.com/repos/jeremdevgit/suite-libre/releases/latest` ; si la version publiée est plus récente, un bandeau avec un lien vers la release. Rien n'est remplacé automatiquement, aucune donnée n'est envoyée, la réponse est validée et affichée en texte brut. Seule la CSP des fichiers hors ligne ajoute `https://api.github.com` à `connect-src`. Textes en 8 langues, tests de comparaison de versions et d'affichage.
- Première version avec ce système : dernière installation manuelle (les fichiers hors ligne déjà téléchargés ne le contiennent pas).
- Avis de mise à jour : un onglet resté ouvert pendant qu'un autre active la nouvelle version propose lui aussi « Recharger » (sans recharger seul). `construire.py` lit la variable `VERSION` de la release et échoue si elle diffère du premier titre du CHANGELOG.

### English

- **Update notice** (`maj.js`). Online version and installed app: once the service worker has prepared a new version, a "New version available — Reload" banner appears; the reload happens only after a click, once (no loop). Offline files: on opening, if online and the "Check for updates automatically" setting (bottom of the page, on by default, stored in the browser) is on, one request to `api.github.com/repos/jeremdevgit/suite-libre/releases/latest`; if the published version is newer, a banner with a link to the release. Nothing is replaced automatically, no data is sent, the response is validated and shown as plain text. Only the offline files' CSP adds `https://api.github.com` to `connect-src`. Texts in 8 languages, tests for version comparison and display.
- First version with this system: last manual install (offline files already downloaded do not contain it).
- Update notice: a tab left open while another one activates the new version also offers "Reload" (it never reloads by itself). `construire.py` reads the release's `VERSION` variable and fails if it differs from the first CHANGELOG title.

## 2.1.0 — 2026-12-03 — Application hors ligne

- Sécurité : la liste des zones de LibreMedias (Flouter) échappe désormais toutes les valeurs insérées dans la page (alerte CodeQL js/xss-through-dom).
- LibreRR : bibliothèque qr-code-styling mise à jour de 1.8.4 à 1.9.2.
- **Mode hors ligne et application installable (PWA)** : manifeste web (icônes tirées de `suite-libre.svg`) et service worker `sw.js` qui garde toute la suite en cache après une première visite. Un seul cache par version (nom = empreinte du contenu) : une page n'est jamais servie à moitié à jour ; la nouvelle version s'installe à côté, prend la main à la fermeture des onglets ouverts, puis les anciens caches sont supprimés. Aucune requête vers un tiers. `python3 pwa.py` (appelé par `construire.py`) régénère la liste et la version ; un test vérifie que `sw.js` est à jour.

### English

- Security: the LibreMedias (Blur) zone list now escapes every value inserted into the page (CodeQL js/xss-through-dom alert).
- LibreRR: bundled qr-code-styling updated from 1.8.4 to 1.9.2.
- **Offline mode and installable app (PWA)**: web manifest (icons from `suite-libre.svg`) and `sw.js` service worker keeping the whole suite cached after a first visit. One cache per version (named after a content hash), so a page is never served half-updated; a new version installs alongside, takes over once open tabs are closed, then old caches are deleted. No third-party requests. `python3 pwa.py` (run by `construire.py`) regenerates the list and version; a test checks `sw.js` is up to date.

## 2.0.0 — 2026-11-18 — LibreMedias

- **Nouvel outil LibreMedias**, l’outil photo et vidéo tout-en-un. Il **remplace LibreFlou et LibreImage**, qui deviennent ses onglets Flouter et Alléger et convertir. Tout se passe dans le navigateur, sans dépendance ni réseau.
  - **Retoucher** : recadrage (libre ou proportions fixes), rotation, miroir, redressement ; luminosité, contraste, exposition, saturation, température, teinte, netteté, vignette ; filtres (noir et blanc, sépia, vintage, chaud, froid, vif, doux, dramatique, mat) ; texte (5 polices, contour, bandeau, ombre) ; bibliothèque de 36 pictogrammes dessinés pour LibreMedias et logos personnels gardés dans le navigateur ; filigrane répété ; largeur et hauteur en pixels ; annuler / rétablir.
  - **Détourer** : JPEG en PNG ou WEBP transparent ; méthodes Automatique (GrabCut : modèles de couleurs et coupe minimale de graphe), Cadre, Fond uni (pipette, anti-reflet) et Photo du fond ; pinceau et baguette magique ; bords fins, rétrécir / élargir, adoucir, taches, trous, liseré de couleur ; nouveau fond (couleur, dégradé, flou, noir et blanc, image), ombre portée, contour autocollant ; cadrages carré, 4:5, 9:16, 16:9, 3:2 ; masque noir et blanc ; lot en ZIP.
  - **Flouter** (ancien LibreFlou) et **Alléger et convertir** (ancien LibreImage), avec les nouveaux formats.
  - **Vidéo** : sans détourage, fond vert ou uni, caméra fixe avec fond calculé automatiquement ; caméra en direct ; recadrage, largeur et hauteur en pixels, début et fin ; enregistrement WEBM ou MP4 avec le son, GIF animé, suite d’images PNG ou JPEG en ZIP, image actuelle.
  - **Choix du format d’export** partout : PNG, JPEG, WEBP, AVIF (selon le navigateur), GIF, BMP, TIFF, ICO (16 à 256 px) et PDF, sans métadonnées.
  - Passage d’une image d’un onglet à l’autre (détourer puis retoucher, retoucher puis flouter…).
- LibreFlou et LibreImage sont retirés de la suite et de la page d’accueil. Leurs anciennes adresses (`libreflou/`, `libreimage/`) redirigent vers l’onglet correspondant de LibreMedias.
- Page d’accueil : « Mes autres logiciels » liste désormais les dix logiciels de l’auteur (AutoDex, Carnet de notes, Decklight, JMeca et LJ Hub ajoutés).
- LibreMedias propose le téléchargement de sa version hors ligne, comme LibreRR.
- Publication des versions (fichiers hors ligne et `SHA256SUMS.txt`) par l’action GitHub *Release*, lancée à la main.
- Tests des algorithmes et des encodeurs (`node --test tests/*.test.js`) ajoutés à l’intégration continue.

### English

- **New tool LibreMedias**, the all-in-one photo and video tool, **replacing LibreFlou and LibreImage** (now its Blur and Shrink & convert tabs): retouching (crop, rotate, straighten, adjustments, filters, text, pictogram library and your own logos, watermark, size in pixels), background removal for photos and videos, blurring, batch compression and conversion, video crop/resize/trim with WEBM, MP4, animated GIF or image-sequence export. Export format choice everywhere: PNG, JPEG, WEBP, AVIF, GIF, BMP, TIFF, ICO, PDF.

## 1.1.1 — 2026-11-07 — Sécurité

- Contrôle des ressources hors ligne : analyse HTML structurée avec HTMLParser. Éditeur documenté.

### English

- Parse offline HTML resources structurally. Document publisher identity.


## 1.1.0 — 2026-11-06

**English**

- **8 languages** in all six tools and the home page: English, French, Spanish, German, Italian, Portuguese, Chinese and Japanese. The browser language is picked automatically, a menu at the top of each page lets you switch, and your choice is remembered.
- Numbers, dates and units follow the chosen language (decimal separator, day and month names, MB/Mo symbols…).
- LibrePass: passphrases use English words outside the French interface.
- Offline versions: every language is included in each file.

**Français**

- **8 langues** dans les six outils et la page d'accueil : français, anglais, espagnol, allemand, italien, portugais, chinois et japonais. La langue du navigateur est choisie automatiquement, un menu en haut de chaque page permet d'en changer, et le choix est retenu.
- Nombres, dates et unités affichés selon la langue choisie (séparateur décimal, noms des jours et des mois, symboles Mo/MB…).
- LibrePass : phrases de passe en mots anglais dans les autres langues que le français.
- Versions hors ligne : toutes les langues sont incluses dans chaque fichier.

## 2026-11-05 — Publication open source

- Page d'accueil : section « Mes autres logiciels » ; crédit de chaque outil relié aux autres logiciels de l'auteur.
- Code publié sous licence GNU GPL v3 ou ultérieure.
- Politique de sécurité du contenu (CSP) intégrée à chaque page, y compris hors ligne (scripts autorisés par empreinte SHA-256, aucune connexion réseau).
- LibreRR : message d'erreur échappé avant affichage ; lien de téléchargement de la version hors ligne vers les Releases GitHub.
- Script `construire.py` pour reconstruire les versions hors ligne à partir du code source.

## LibreRR 1.1 — 2026-11-03

- Bouton Télécharger pour enregistrer le QR code directement.
- Lien pour télécharger la version hors ligne depuis la page en ligne.

## LibreRR 1.0, LibreConvert 1.0, LibreImage 1.0, LibreFlou 1.0, LibreNotes 1.0, LibrePass 1.0 — 2026-11-03

- **LibreRR** : huit types de contenu (lien, mail, texte, Wi-Fi, téléphone, SMS, contact, lieu) ; couleurs, dégradés, formes des points et des coins, logo au centre ; export PNG, SVG, JPEG ou WEBP.
- **LibreConvert** : unités, calculs de dates avec jours fériés, fuseaux horaires et bases numériques.
- **LibreImage** : compression, redimensionnement et retrait des métadonnées (GPS, appareil, date) ; téléchargement image par image ou en ZIP.
- **LibreFlou** : rectangles, ellipses et pinceau, avec flou, pixels ou masque pour chaque zone ; zones déplaçables et redimensionnables, annulation, enregistrement à la taille d'origine sans métadonnées.
- **LibreNotes** : moyennes pondérées par matière et par évaluation, mention et note à viser ; export CSV.
- **LibrePass** : mots de passe et phrases de passe aléatoires, test de solidité avec conseils.
