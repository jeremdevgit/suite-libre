# SPDX-License-Identifier: GPL-3.0-or-later — Copyright (C) 2026 jeremdevgit
import json
import pathlib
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

if __name__ == "__main__":
    unittest.main()
