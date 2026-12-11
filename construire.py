#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit — voir LICENSE
"""Construit la version hors ligne de chaque outil : un seul fichier HTML autonome par outil, dans dist/.

Usage : python3 construire.py        (Python 3.8 ou plus récent, aucune dépendance)

Chaque fichier produit embarque son icône, ses polices et ses scripts. Sa politique de sécurité (CSP)
n'autorise que les scripts dont l'empreinte SHA-256 correspond exactement au code de ce dépôt, et
n'autorise qu'une connexion : api.github.com, pour l'avis de mise à jour (maj.js, désactivable) ; l'outil
fonctionne entièrement hors ligne.
"""
import base64
import hashlib
import os
import pathlib
import re
import pwa
from verifier_ressources import ressources_non_integrees

RACINE = pathlib.Path(__file__).resolve().parent
OUTILS = {
    "librerr": "LibreRR",
    "libreconvert": "LibreConvert",
    "librenotes": "LibreNotes",
    "librepass": "LibrePass",
    "libremedias": "LibreMedias",
}


def data_uri(chemin: pathlib.Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(chemin.read_bytes()).decode("ascii")


def empreinte(code: str) -> str:
    return "'sha256-" + base64.b64encode(hashlib.sha256(code.encode("utf-8")).digest()).decode("ascii") + "'"


def version_courante() -> str:
    """Numéro de la dernière version publiée au CHANGELOG (la section « Non publié » est ignorée)."""
    m = re.search(r"^## (\d+\.\d+\.\d+) ", (RACINE / "CHANGELOG.md").read_text(encoding="utf-8"), re.M)
    if not m:
        raise SystemExit("CHANGELOG.md : aucune version trouvée")
    demandee = os.environ.get("VERSION", "").strip()
    if demandee and demandee != m.group(1):
        raise SystemExit(f"VERSION={demandee} diffère du premier titre du CHANGELOG ({m.group(1)})")
    return m.group(1)


def construire(dossier: str, nom: str) -> pathlib.Path:
    d = RACINE / dossier
    html = (d / "index.html").read_text(encoding="utf-8")

    # Icône (favicon et icône d'écran d'accueil)
    html = re.sub(r'href="([a-z0-9-]+\.svg)"', lambda m: f'href="{data_uri(d / m.group(1), "image/svg+xml")}"', html)
    html = re.sub(r'href="(\.\./icones/[a-z0-9-]+\.png)"', lambda m: f'href="{data_uri((d / m.group(1)).resolve(), "image/png")}"', html)
    # Le manifeste et le service worker n'ont pas de sens dans un fichier isolé
    html = re.sub(r'<link rel="manifest"[^>]*>\n?', "", html)
    # Polices
    html = re.sub(r"url\((fonts/[a-z0-9-]+\.woff2)\)", lambda m: f"url({data_uri(d / m.group(1), 'font/woff2')})", html)

    # Scripts : intégrés dans la page, chacun autorisé par son empreinte
    empreintes = []

    def integrer(m):
        code = (d / m.group(1)).read_text(encoding="utf-8").replace("</script", "<\\/script")
        code = code.replace("@@VERSION@@", version_courante())
        empreintes.append(empreinte(code))
        return f"<script>{code}</script>"

    html = re.sub(r'<script src="([a-z0-9-]+\.js)"></script>', integrer, html)
    if not empreintes:
        raise SystemExit(f"{dossier} : aucun script trouvé")

    csp = ("default-src 'none'; script-src " + " ".join(empreintes) + "; style-src 'unsafe-inline'; "
           "img-src data: blob:; font-src data:; connect-src data: blob: https://api.github.com; media-src data: blob:; worker-src blob:; "
           "base-uri 'none'; form-action 'none'; object-src 'none'")
    html, n = re.subn(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">',
                      f'<meta http-equiv="Content-Security-Policy" content="{csp}">', html)
    if n != 1:
        raise SystemExit(f"{dossier} : balise CSP introuvable")

    # Contrôle : plus aucune ressource externe chargée (les liens <a> restent de simples liens)
    restes = ressources_non_integrees(html)
    if restes:
        raise SystemExit(f"{dossier} : ressources non intégrées : {restes}")

    sortie = RACINE / "dist" / f"{nom}-hors-ligne.html"
    sortie.parent.mkdir(exist_ok=True)
    sortie.write_text(html, encoding="utf-8")
    return sortie


def main() -> None:
    if pwa.ecrire():
        print("sw.js mis à jour")
    lignes = []
    for dossier, nom in OUTILS.items():
        f = construire(dossier, nom)
        lignes.append(f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.name}")
        print(f"{f.relative_to(RACINE)}  ({f.stat().st_size // 1024} Ko)")
    (RACINE / "dist" / "SHA256SUMS.txt").write_text("\n".join(lignes) + "\n", encoding="utf-8")
    print("dist/SHA256SUMS.txt")


if __name__ == "__main__":
    main()
