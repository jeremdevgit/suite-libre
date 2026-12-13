# SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit
import json
import pathlib
import subprocess
import tempfile
import unittest
import pwa

RACINE = pathlib.Path(__file__).resolve().parent.parent

class Pwa(unittest.TestCase):
    def test_sw_a_jour(self):
        self.assertEqual((RACINE / "sw.js").read_text(encoding="utf-8"), pwa.contenu(), "lance : python3 pwa.py")
    def test_toutes_les_pages_et_scripts_sont_listes(self):
        res = set(pwa.urls())
        for d in ("librerr", "libremedias", "libreconvert", "librenotes", "librepass"):
            self.assertIn(f"{d}/", res)
            self.assertIn(f"{d}/index.html", res)
        for f in ("index.html", "suite.css", "langue.js", "textes.js", "manifest.webmanifest", "librerr/qr-code-styling.js", "libremedias/video.js"):
            self.assertIn(f, res)
        self.assertNotIn("sw.js", res)
        self.assertFalse([u for u in res if u.startswith(("http:", "https:", "//"))])
    def test_maj_js_identique_partout_et_charge_apres_langue(self):
        ref = (RACINE / "maj.js").read_text(encoding="utf-8")
        for d in ("librerr", "libremedias", "libreconvert", "librenotes", "librepass"):
            self.assertEqual((RACINE / d / "maj.js").read_text(encoding="utf-8"), ref, d)
        for p in ("index.html", "librerr/index.html", "libremedias/index.html", "libreconvert/index.html", "librenotes/index.html", "librepass/index.html"):
            html = (RACINE / p).read_text(encoding="utf-8")
            self.assertIn('<script src="langue.js"></script>\n<script src="maj.js"></script>', html, p)
    def test_sw_accepte_la_demande_de_rechargement(self):
        sw = (RACINE / "sw.js").read_text(encoding="utf-8")
        self.assertIn("SKIP_WAITING", sw)
        # le gestionnaire « message » refuse toute origine autre que celle de la Suite (alerte CodeQL)
        gestionnaire = sw.split('self.addEventListener("message"', 1)[1].split("});", 1)[0]
        self.assertIn("if (origine !== self.location.origin) return;", gestionnaire)
        self.assertLess(gestionnaire.index("self.location.origin"), gestionnaire.index("skipWaiting"))
    def test_manifeste(self):
        m = json.loads((RACINE / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertEqual(m["display"], "standalone")
        for i in m["icons"]:
            self.assertTrue((RACINE / i["src"]).is_file(), i["src"])
    def test_pages_reliees_au_manifeste(self):
        for p in ("index.html", "librerr/index.html", "libremedias/index.html", "libreconvert/index.html", "librenotes/index.html", "librepass/index.html"):
            html = (RACINE / p).read_text(encoding="utf-8")
            self.assertIn('rel="manifest"', html, p)
    def test_version_change_avec_le_contenu(self):
        self.assertRegex(pwa.version(), r"^[0-9a-f]{12}$")
        with tempfile.TemporaryDirectory() as d:
            r = pathlib.Path(d)
            git(r, "init", "-q")
            (r / "index.html").write_text("<p>a</p>", encoding="utf-8")
            git(r, "add", ".")
            v1 = pwa.version(r)
            self.assertEqual(v1, pwa.version(r))
            (r / "index.html").write_text("<p>b</p>", encoding="utf-8")
            self.assertNotEqual(v1, pwa.version(r))
    def test_fichiers_non_suivis_ignores(self):
        with tempfile.TemporaryDirectory() as d:
            r = pathlib.Path(d)
            git(r, "init", "-q")
            (r / "index.html").write_text("x", encoding="utf-8")
            git(r, "add", ".")
            v1 = pwa.version(r)
            (r / "brouillon.js").write_text("y", encoding="utf-8")
            self.assertEqual(pwa.fichiers(r), ["index.html"])
            self.assertEqual(v1, pwa.version(r))
    def test_hors_depot_git_erreur_claire_et_repli(self):
        with tempfile.TemporaryDirectory() as d:
            r = pathlib.Path(d)
            (r / "index.html").write_text("x", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "git"):
                pwa.fichiers(r)
            self.assertEqual(pwa.fichiers(r, repli=True), ["index.html"])
    def test_icone_tactile_des_pages(self):
        for d in ("librerr", "libremedias", "libreconvert", "librenotes", "librepass"):
            html = (RACINE / d / "index.html").read_text(encoding="utf-8")
            self.assertIn('rel="apple-touch-icon" href="../icones/icone-192.png"', html, d)

def git(r, *a):
    subprocess.run(["git", "-C", str(r), *a], check=True, capture_output=True)

if __name__ == "__main__":
    unittest.main()
