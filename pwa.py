#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit — voir LICENSE
"""Écrit dans sw.js la liste des ressources à garder hors ligne et la version du cache.

Usage : python3 pwa.py      (appelé aussi par construire.py ; tests/test_pwa.py vérifie que sw.js est à jour)
La version est l'empreinte du contenu de toutes les ressources : elle change dès qu'un fichier change,
ce qui déclenche la mise à jour du cache chez les utilisateurs.
"""
import hashlib
import pathlib
import re

RACINE = pathlib.Path(__file__).resolve().parent
DOSSIERS_IGNORES = {".git", ".github", "dist", "tests", "captures", "licences-tiers", "__pycache__", "node_modules"}
EXTENSIONS = {".html", ".js", ".css", ".svg", ".woff2", ".png", ".webmanifest"}
BLOC = re.compile(r"// @@GENERE-DEBUT\n.*?// @@GENERE-FIN", re.S)


def fichiers() -> list[str]:
    liste = []
    for f in sorted(RACINE.rglob("*")):
        rel = f.relative_to(RACINE)
        if not f.is_file() or DOSSIERS_IGNORES & set(rel.parts) or f.suffix not in EXTENSIONS or rel.as_posix() == "sw.js":
            continue
        liste.append(rel.as_posix())
    return liste


def urls() -> list[str]:
    """Adresses relatives à sw.js ; chaque page est aussi gardée sous l'adresse de son dossier (« librerr/»)."""
    res = ["./"]
    for f in fichiers():
        res.append(f)
        if f.endswith("/index.html") or f == "index.html":
            res.append(f[: -len("index.html")] or "./")
    return sorted(set(res))


def version() -> str:
    h = hashlib.sha256()
    for f in fichiers():
        h.update(f.encode() + b"\0" + (RACINE / f).read_bytes() + b"\0")
    return h.hexdigest()[:12]


def bloc() -> str:
    import json
    lignes = ",\n".join("  " + json.dumps(u) for u in urls())
    return f'// @@GENERE-DEBUT\nconst VERSION = "{version()}";\nconst RESSOURCES = [\n{lignes},\n];\n// @@GENERE-FIN'


def contenu() -> str:
    return BLOC.sub(lambda m: bloc(), (RACINE / "sw.js").read_text(encoding="utf-8"), count=1)


def ecrire() -> bool:
    nouveau = contenu()
    chemin = RACINE / "sw.js"
    if chemin.read_text(encoding="utf-8") == nouveau:
        return False
    chemin.write_text(nouveau, encoding="utf-8")
    return True


if __name__ == "__main__":
    print("sw.js mis à jour" if ecrire() else "sw.js déjà à jour")
