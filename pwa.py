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
import subprocess

RACINE = pathlib.Path(__file__).resolve().parent
DOSSIERS_IGNORES = {".git", ".github", "dist", "tests", "captures", "licences-tiers", "__pycache__", "node_modules"}
EXTENSIONS = {".html", ".js", ".css", ".svg", ".woff2", ".png", ".webmanifest"}
BLOC = re.compile(r"// @@GENERE-DEBUT\n.*?// @@GENERE-FIN", re.S)


def _suivis(racine: pathlib.Path, repli: bool) -> list[str]:
    """Fichiers suivis par git : un fichier non suivi (brouillon, copie locale) n'entre jamais dans le cache."""
    try:
        sortie = subprocess.run(["git", "-C", str(racine), "ls-files", "-z"], check=True, capture_output=True).stdout
    except (OSError, subprocess.CalledProcessError) as e:
        if repli:
            return [f.relative_to(racine).as_posix() for f in racine.rglob("*")]
        raise RuntimeError(
            f"{racine} n'est pas un dépôt git utilisable (git ls-files a échoué) : lance pwa.py depuis un clone, "
            "ou passe repli=True pour lister les fichiers du dossier sans git."
        ) from e
    return [x for x in sortie.decode("utf-8").split("\0") if x]


def fichiers(racine: pathlib.Path = RACINE, repli: bool = False) -> list[str]:
    liste = []
    for rel in sorted(_suivis(racine, repli)):
        p = pathlib.PurePosixPath(rel)
        if DOSSIERS_IGNORES & set(p.parts) or p.suffix not in EXTENSIONS or rel == "sw.js" or not (racine / rel).is_file():
            continue
        liste.append(rel)
    return liste


def urls() -> list[str]:
    """Adresses relatives à sw.js ; chaque page est aussi gardée sous l'adresse de son dossier (« librerr/»)."""
    res = ["./"]
    for f in fichiers():
        res.append(f)
        if f.endswith("/index.html") or f == "index.html":
            res.append(f[: -len("index.html")] or "./")
    return sorted(set(res))


def version(racine: pathlib.Path = RACINE) -> str:
    h = hashlib.sha256()
    for f in fichiers(racine):
        h.update(f.encode() + b"\0" + (racine / f).read_bytes() + b"\0")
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
