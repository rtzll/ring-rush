# /// script
# requires-python = ">=3.13,<3.14"
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1"]
#
# [tool.uv]
# exclude-newer = "3d"
# no-build = true
# ///
"""Regenerate the two embedded WOFF2 subsets after a font or copy change."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

here = Path(__file__).parent
packages = here.parent / "node_modules"


def build(source, name, characters):
    font = TTFont(packages / source, recalcTimestamp=False, recalcBBoxes=False)
    options = subset.Options()
    options.name_IDs += [13, 14]  # Keep the license and URL in the font, too.
    options.layout_features.append("tnum")
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=characters)
    subsetter.subset(font)

    # Give the modified fonts their own family names, including the PostScript names.
    names = font["name"]
    for entry in list(names.names):
        if entry.nameID in (1, 3, 4, 6, 16, 21, 25):
            names.setName(name, entry.nameID, entry.platformID, entry.platEncID, entry.langID)
    font.save(here / (name + ".woff2"))


build("@fontsource/titan-one/files/titan-one-latin-400-normal.woff2",
      "RushDisplay", "Ring Rush Play again All caught! How to play 0123456789:.+×")
build("@fontsource-variable/google-sans/files/google-sans-latin-wght-normal.woff2",
      "RushInterface", "".join(map(chr, range(32, 127))) + "–×…·←→")
