"""Rooted plants with delayed tips, plus one lit feature of each existing plate.

python -B tools/art/trail-wind.py [--ship | --check] [--proof PATH]
Wet Pixels wind banks preserve the holes inside each cluster and the root at
(24,40). The PixelFX row uses (24,24) on the original 384x416 illustration.
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels import wind
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art"
NEAREST = Image.Resampling.NEAREST
GUST = [0, 1, 2, 3, 3, 2, 1, 0, -1, -2, -2, -1, 0, 1, 1, 0]
SITES = json.loads((ROOT / "apps/mobile/src/art/trailSites.json").read_text())
# Original combat plate crop for the authoring preview only.
GROUND = {
    "greenfields": (112, 330), "darkwood": (192, 342), "ashen": (102, 330),
    "wisp_fen": (119, 330), "cinder_spire": (296, 330), "frostveil_peaks": (204, 330),
    "sunken_kingdom": (199, 312), "hollow_realm": (192, 298), "worldtree": (192, 285),
}

# Each plant has a separate pigment ramp. Keep the highest values confined to
# a petal, a crystal edge or a few upper snow caps.
SWATCHES = {
    "greenfields": "172832 273e36 496040 788146 b69c58 b55943 de9858 ffdb88",
    "darkwood": "141d2a 183437 31574b 497466 93b88b 85474a c37153 efb874",
    "ashen": "251f2d 473142 764153 a3544e c48556 702f31 b55532 f5b966",
    "wisp_fen": "141d2d 1f3940 3a5b53 678269 94a16b 704039 b57643 d7ab62",
    "cinder_spire": "191723 322338 583245 894443 c77950 8f302d de5424 ffad4a",
    "frostveil_peaks": "16243f 1b3853 2b5665 578b96 a0ced1 547398 8fb5ce cfe7ec",
    "sunken_kingdom": "102139 153752 205661 398d80 7ac098 8c3950 d85c5b ffaa75",
    "hollow_realm": "1c1029 37203c 572e57 8e5683 c089a7 7b396d c96989 f9bf8c",
    "worldtree": "1e101e 3d1f2c 703035 9d4333 c56c37 923123 d96121 ffba4c",
}


def stamp(b, x, y, *rows, flip=False):
    b.rows(x, y, [r[::-1] if flip else r for r in rows])


def blades(b, x, y, direction, length):
    """A pair of folded blades diverging from a shared dark sheath."""
    for d, h in ((direction, length), (-direction, length - 4)):
        b.poly("1", (x - 2, y), (x + d, y - h + 4), (x + d * 6, y - h), (x + d * 3, y - h + 5), (x + 1, y))
        b.line("3", (x, y - 2), (x + d * 2, y - h + 4), (x + d * 5, y - h + 1))
        b.line("2", (x - 1, y - 1), (x - 1, y - 5))


def greenfields(root, stem, left, crown, right):
    # Corn poppies nesting under the split-oak fence.
    blades(root, 23, 40, -1, 10)
    blades(root, 28, 40, 1, 9)
    stem.line("2", (24, 39), (25, 30), (23, 25), width=3)
    stem.line("3", (24, 38), (24, 30), (22, 26))
    for b, x, y, direction in [(left, 16, 25, 1), (right, 31, 26, -1), (crown, 20, 19, 1)]:
        b.line("2", (x + 2, y + 3), (x + 2, y + 7), (x + 2 + direction * 3, y + 12), width=2)
        b.line("3", (x + 1, y + 4), (x + 1, y + 7), (x + 1 + direction * 3, y + 11))
        stamp(b, x - 1, y, ".66.65.", "6556555", ".55755.", "..414..", "...1...")
    stamp(stem, 15, 30, "43......", ".332....", ".2322...", "..2122..", "....12..")
    stamp(stem, 27, 32, ".....4", "...432", ".3322.", "222...", "1.....")


def darkwood(root, stem, left, crown, right):
    # Three crooked fronds, with a bright curled fiddlehead.
    stem.line("2", (24, 38), (25, 30), (23, 24), width=4)
    stem.line("3", (23, 38), (24, 31), (22, 25))
    stamp(crown, 18, 15, "..4443..", ".431133.", ".313213.", ".322313.", "..11.13.", ".....13.",
          ".....23.", "....132.", ".....23.", "....232.", "....12..")
    for b, x, y, flip in [(left, 11, 24, False), (right, 24, 21, True)]:
        stamp(b, x, y, "..433...3....", ".33223.33....", "32..23332.3..",
              ".....323.23..", "...4323232...", "......231.32.", ".....332232..",
              ".......122...", "......3322...", "........12...", ".........21..",
              ".........121.", "..........12.", flip=flip)
    for x, y in ((16, 36), (25, 33)):
        stamp(root, x, y, ".6665.", "677665", "555155", "..2...", "..12..", "...1..")
    root.line("2", (27, 36), (26, 40))


def ashen(root, stem, left, crown, right):
    # Charred hillside teazels. The heavy dry heads lag behind the stems.
    blades(root, 24, 40, 1, 11)
    stem.line("1", (23, 39), (24, 29), (20, 23), width=3)
    stem.line("3", (22, 38), (23, 29), (19, 22))
    for b, x, y, d in [(left, 15, 26, 1), (right, 29, 22, -1), (crown, 17, 16, 1)]:
        b.line("2", (x, y + 3), (x + d * 2, y + 8), (x + d * 5, y + 12), width=2)
        b.line("4", (x - 1, y + 3), (x + d * 2 - 1, y + 8))
        stamp(b, x - 2, y, "3.4.3", ".434.", "24252", ".636.", "32352", ".231.", "..2..")
    stamp(root, 26, 34, "....43", "...32.", "..422.", ".321..", ".22...", "21....")


def wisp_fen(root, stem, left, crown, right):
    blades(root, 22, 40, -1, 13)
    blades(root, 27, 40, 1, 15)
    blades(stem, 23, 37, 1, 20)
    for b, x, y, d in [(left, 16, 17, 1), (right, 32, 21, -1), (crown, 23, 11, 0)]:
        b.line("2", (x, y + 5), (x + d, y + 10), (x + 3 * d, y + 16), width=2)
        b.line("3", (x, y + 6), (x + d, y + 10))
        stem.line("2", (x + 2 * d, y + 11), (23, 38), width=2)
        stem.line("3", (x + 2 * d, y + 12), (23, 37))
        stamp(b, x - 1, y, ".4.", ".7.", "765", "665", "655", "655", "555", ".5.")


def cinder_spire(root, stem, left, crown, right):
    # Soot-black blades and split petals lined with orange resin.
    for x, d in ((16, 1), (25, -1)):
        stamp(root, x, 30, "2........", "13.......", ".12.2....", ".1321....", "..1321...",
              "..13321..", "...14221.", "...12221.", "....1111.", ".....010.", flip=d < 0)
    stem.poly("2", (21, 39), (23, 23), (27, 24), (25, 39))
    stem.line("3", (23, 37), (24, 26))
    stem.line("3", (16, 31), (22, 35), (24, 35), (30, 30))
    stem.line("5", (24, 30), (23, 32), (23, 35))
    for b, x, y, flip in [(left, 13, 24, False), (right, 26, 22, True)]:
        stamp(b, x, y, ".3.......", "35.......", ".46.3....", ".5721....", "..5621...",
              "..1262...", "...1522..", "....112..", ".....123.", "......12.", ".......2.", flip=flip)
    stamp(crown, 20, 15, "....3....", "...56...3", ".3.27..3.", ".56176.5.", "..671655.",
          "..16763..", "...266...", "...152...", "....22...", "....21...", "....21...")


def frostveil_peaks(root, stem, left, crown, right):
    root.line("1", (24, 40), (24, 24), width=4)
    stem.line("2", (23, 36), (24, 20), width=3)
    for b, x, y, flip in [(left, 11, 25, False), (right, 24, 23, True), (stem, 17, 31, False)]:
        stamp(b, x, y, "..........67.", "......77.7676", ".....76666655", "...7765655221",
              ".77666522321.", "766552321.21.", "55.12.221....", "...1....1....", flip=flip)
    stamp(crown, 18, 14, "......7......", ".....76......", ".....65......", "....7656.....",
          "....66655....", "...651121....", "..551..21....", ".....776.....", "...776665....",
          "..66555566...", ".55.1121.55..", "......1......")
    stamp(root, 17, 36, "...7777...7..", ".77666677767.", "7666556666556", "5555.15555555")


def sunken_kingdom(root, stem, left, crown, right):
    # Kelp fronds carry the surge from the lower bend to the hooked tips.
    for x, d in [(19, -1), (26, 1)]:
        root.line("1", (24, 40), (x, 34), (x + 3 * d, 25), width=4)
        stem.line("3", (24, 38), (x, 34), (x + 2 * d, 25), width=2)
    stem.line("2", (24, 39), (22, 29), (25, 21), width=5)
    stem.line("3", (22, 35), (21, 29), (24, 21))
    stem.line("2", (26, 35), (29, 32), (32, 27), width=4)
    for b, x, y, flip in [(left, 13, 17, False), (crown, 21, 10, True), (right, 28, 19, True)]:
        stamp(b, x, y, "....3..", "...43..", "..432..", ".432...", ".321...", "4321...",
              "4322...", "32211..", ".3211..", ".2321..", "..322..", "..2321.", "..132..",
              "..122..", "...2...", flip=flip)
    stamp(root, 15, 33, "..6..7.", ".66.66.", "..656..", "76665..", ".5566..", "....55.")


def hollow_realm(root, stem, left, crown, right):
    # The glass lily opens around a suspended shard.
    root.poly("1", (14, 33), (20, 35), (24, 39), (32, 30), (30, 39), (23, 40), (19, 39))
    stem.line("2", (24, 37), (24, 26), width=3)
    stem.line("3", (23, 37), (23, 26))
    for b, x, y, flip in [(left, 13, 21, False), (right, 24, 21, True)]:
        stamp(b, x, y, "3.........", "13........", ".142......", ".1242.....", ".12332....",
              "..123421..", "..123321..", "...123211.", "....12321.", ".....1211.", ".......11.", flip=flip)
    stamp(crown, 20, 13, "....4....", "...43....", "...432...", "..4332...", "..43321..", ".433221..",
          ".322211..", "..2321...", "..1211...", "...11....", "....1....", ".........", "....7....")
    stamp(stem, 19, 28, "5.676..5.", ".566665..", "..2551...", "...11....")


def worldtree(root, stem, left, crown, right):
    # A copper sapling echoes the hanging heart above the altar.
    root.line("1", (17, 40), (23, 37), (28, 39), width=3)
    root.line("2", (24, 40), (22, 33), (24, 28), width=3)
    stem.line("2", (23, 34), (25, 24), (23, 20), width=3)
    stem.line("4", (22, 33), (24, 24), (22, 20))
    stem.line("3", (17, 30), (22, 33), (30, 26))
    stamp(root, 23, 32, ".......3.", "......63.", "....4432.", "...3431..", "..321....", ".11......")
    for b, x, y, flip in [(left, 11, 22, False), (right, 23, 19, True)]:
        stamp(b, x, y, "4......46....", "466....666...", ".764...364...", ".466...244...", "..245..12....",
              "....24.2.....", ".....223.....", "..664..24....", "466653..24...", ".5532122223..", ".......1.223.",
              "..........12.", "...........2.", flip=flip)
    stamp(crown, 19, 13, "....4...", "...664..", "...7664.", "..46664.", "...664..", "...252..", "....2...", "....3...")


PLANTS = {fn.__name__: fn for fn in (greenfields, darkwood, ashen, wisp_fen, cinder_spire,
                                     frostveil_peaks, sunken_kingdom, hollow_realm, worldtree)}


def foliage(zone):
    colors = {str(i): "#" + c for i, c in enumerate(SWATCHES[zone].split())}
    art = Drawing(48, 48, pivot=(24, 40), palette=colors)
    tracks = {}
    for name, strength, lag in [("stem", 1, 0), ("left", 2, 1), ("crown", 3, 1), ("right", 2, 2)]:
        art.add_layer(name)
        sign = -1 if zone in ("ashen", "frostveil_peaks", "worldtree") else 1
        tracks[name] = [(sign * round(GUST[f-lag] * strength / 3), int(abs(GUST[f-lag]) * strength >= 6))
                        for f in range(16)]
    PLANTS[zone](art.cel(), *(art.cel(name) for name in tracks))
    art.cel().line("0", (17, 40), (22, 39), (24, 40), (29, 40), (32, 39))
    art.cel().line("1", (19, 39), (20, 38), (23, 39), (28, 38), (29, 39))
    poses = wind.clusters(art, tracks, levels=1, ms=250)
    result = Drawing(48, 48, count=16, pivot=art.pivot, ms=250, clip="bank")
    # Full wind in world direction. The individual tracks already include the return.
    for f in range(16):
        image = poses.flatten(32 + f)
        assert image.getpixel((24, 40))[3] == 255
        result.cel(i=f).image.paste(image)
        rooted = result.cel(i=f).cluster(24, 40, opaque=True, diagonal=True).mask.histogram()[255]
        # The glass lily holds one deliberately floating shard above the petals.
        free = image.getchannel("A").histogram()[255] - rooted
        assert free == (38 if zone == "hollow_realm" else 0), (zone, f, free)
    return art, result


def render(zone, out):
    source, bank = foliage(zone)
    source.save(out / zone / "layers")
    bank.save(out / zone / "bank", sheets=(16, 1))
    meta = export(bank, out / zone / "wet", columns=16, godot=False)
    assert tuple(meta["pivot"]) == bank.pivot
    for i, frame in enumerate(meta["clips"]["bank"]["frames"]):
        assert frame["rect"] == [48 * i, 0, 48, 48] and frame["ms"] == 250
    atlas = Image.new("RGBA", (768, 96))
    with Image.open(out / zone / "wet/bank.png") as strip:
        atlas.paste(strip)
    with Image.open(out / "lamps" / (zone + ".png")) as strip:
        atlas.paste(strip, (0, 48))
    for y in (0, 48):
        cells = [atlas.crop((i * 48, y, (i + 1) * 48, y + 48)) for i in range(16)]
        assert len({c.tobytes() for c in cells}) >= 8
        for cell in cells:
            x0, y0, x1, y1 = cell.getbbox()
            assert 0 < min(x0, y0) and max(x1, y1) < 48
    return atlas


def proof(pages, out):
    sheet = Image.new("RGB", (4 * 112, 9 * 52), "#303142")
    views = [Image.new("RGB", (3 * 195, 3 * 170)) for _ in range(32)]
    for row, (zone, atlas) in enumerate(pages.items()):
        ax, ay = GROUND[zone]
        site = SITES[zone]
        lx, ly, root = site["x"], site["y"], site["root"]
        src = PUBLIC / ("greenfields-reference/meadow.png" if zone == "greenfields" else f"scenery/{zone}-combat.png")
        x = round((384 - 195) * ax / 384)
        y = ay - (120 if zone == "darkwood" else 137)
        with Image.open(src) as plate:
            base = plate.convert("RGBA")
        for f, frame in enumerate(views):
            image = base.copy()
            if zone == "greenfields":
                with Image.open(PUBLIC / "greenfields-reference/mill.png") as mill:
                    u = (f * 125 // 150 % 16) * 64
                    image.alpha_composite(mill.crop((u, 0, u + 64, 64)).convert("RGBA"), (100, 214))
            u, v = f // 2 * 48, f % 16 * 48
            plant = atlas.crop((u, 0, u + 48, 48))
            lit = atlas.crop((v, 48, v + 48, 96))
            image.alpha_composite(plant, (x + root - 24, ay - 42))
            image.alpha_composite(lit, (lx - 24, ly - 24))
            frame.paste(image.crop((x, y, x + 195, y + 170)), (row % 3 * 195, row // 3 * 170))
            if f in (0, 8, 20, 28):
                j = (0, 8, 20, 28).index(f)
                sheet.paste(plant, (j * 112 + 4, row * 52), plant)
                sheet.paste(image.crop((lx - 24, ly - 24, lx + 24, ly + 24)), (j * 112 + 53, row * 52))
    sheet.resize((sheet.width * 2, sheet.height * 2), NEAREST).save(out / "contact.png")
    movie = [v.resize((v.width * 2, v.height * 2), NEAREST) for v in views]
    movie[0].save(out / "trails.png")
    ImageOps.grayscale(movie[0]).save(out / "values.png")
    movie[0].save(out / "wind.webp", append_images=movie[1:], save_all=True, duration=125, loop=0, lossless=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    folder = ROOT / "artifacts/trail-wind"
    folder.mkdir(exist_ok=True, parents=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=folder, prefix="study-"))
    print(out)
    subprocess.run(["node", str(ROOT / "tools/art/trail-water.mjs"), str(out / "lamps")], check=True)
    atlases = {zone: render(zone, out) for zone in GROUND}
    proof(atlases, out)
    for zone, atlas in atlases.items():
        target = PUBLIC / "trails" / (zone + ".png")
        atlas.save(out / (zone + ".png"))
        if args.ship:
            target.parent.mkdir(exist_ok=True)
            atlas.save(target, optimize=True)
        if args.ship or args.check:
            with Image.open(target) as old:
                assert old.size == atlas.size and old.convert("RGBA").tobytes() == atlas.tobytes(), zone
    print("9 trails, 288 KiB decoded per scene")


if __name__ == "__main__":
    main()
