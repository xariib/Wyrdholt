"""Wandering Path / the Beacon Vale, drawn on Wet Pixels cels at 2 CSS px.

python -B tools/art/wandering-map.py [--ship | --check] [--proof PATH]

Run from the checkout with Python, Pillow and Node. The landscape crops at
the sides. The UI places signs and tracks independently for every route.
"""
import argparse
import random
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths"
NEAREST = Image.Resampling.NEAREST


def skyline(b):
    """Twilight at the head of the valley, down through the foothills."""
    for y, shade in [(0, "#394460"), (4, "#59516a"), (10, "#895e73"),
                     (16, "#c77b72"), (22, "#f7a576"), (27, "#fac67e"),
                     (32, "#e2906a"), (40, "#4c4655"), (50, "#344151")]:
        b.rect(shade, 0, y, 219, 179)
    b.ellipse("#ffce88", 60, 12, 73, 25)
    b.ellipse("#ffdf99", 62, 14, 71, 23)
    for x, y, w in [(14, 11, 42), (35, 7, 51), (47, 13, 17), (56, 18, 12),
                    (72, 21, 21), (83, 13, 25), (144, 9, 20), (154, 11, 13)]:
        b.rect("#936377", x, y, x+w, y+1)
        b.line("#eb9679", (x+3, y+2), (x+w+2, y+2))
    b.poly("#634e67", (0, 0), (23, 8), (31, 11), (46, 26), (60, 30),
           (69, 26), (74, 26), (82, 20), (87, 22), (93, 18), (111, 32),
           (127, 24), (131, 24), (151, 9), (159, 16), (165, 12), (171, 15),
           (189, 4), (202, 19), (219, 20), (219, 50), (0, 50))
    for x, y in [(82, 20), (93, 18), (151, 9), (165, 12), (189, 4)]:
        b.poly("#b58685", (x, y), (x+1, y+4), (x-2, y+3), (x-10, y+10), (x-7, y+5))
        b.line("#e99b81", (x-2, y+2), (x, y))
    b.poly("#31374c", (0, 3), (39, 20), (52, 33), (73, 35), (86, 27),
           (115, 38), (130, 32), (148, 18), (158, 26), (179, 10), (208, 35),
           (219, 26), (219, 61), (0, 61))
    b.poly("#3d4653", (0, 13), (29, 42), (66, 39), (81, 51), (107, 38),
           (132, 34), (175, 41), (201, 28), (219, 22), (219, 61), (0, 61))
    b.poly("#3b514c", (0, 39), (23, 50), (91, 56), (130, 43), (174, 47),
           (219, 27), (219, 179), (0, 179))


def cliffs(b, rng, x, y, count, h):
    """Stacked, moss-capped slates."""
    for i in range(count):
        u, v = x+rng.randint(-6, 6), y+i*4
        w = rng.randint(8, 24)
        b.poly("#162b36", (u-w, v+h//2), (u-w+3, v+1), (u+w-2, v-2),
               (u+w+6, v+h-4), (u+w+3, v+h), (u-w, v+h))
        for j in range(5):
            l = rng.randint(u-w+1, u+w-2)
            b.rect(rng.choice(["#263440", "#30414a", "#21313e"]), l, v+1,
                   l+rng.randrange(1, 5), v+rng.randint(3, h))
        b.poly("#445454", (u-w+2, v), (u-w+5, v-3), (u+6, v-4), (u+w, v),
               (u+w-1, v+2), (u-w, v+3))
        b.line("#6b6654", (u+2, v-3), (u+w-1, v))
        b.line("#344b41", (u-w+6, v+3), (u, v+2))


def inlet(b):
    rng = random.Random(551)
    for _ in range(185):
        x, y = rng.randrange(220), rng.randrange(54, 180)
        w = rng.randint(3, 26)
        b.poly(rng.choice(["#354940", "#435446", "#354c47", "#374747"]),
               (x-w, y), (x-w//2, y-3), (x+w, y-4), (x+5, y+2))
    river = [(68, 38, 15), (88, 42, 18), (85, 47, 22), (56, 53, 6),
             (55, 59, 5), (72, 67, 9), (137, 83, 8), (148, 90, 12),
             (132, 100, 19), (79, 112, 11), (67, 123, 10), (77, 132, 16),
             (161, 154, 18), (172, 168, 24), (171, 180, 34)]
    for (x, y, w), (u, v, r) in zip(river, river[1:]):
        for j in range(y, v):
            t = (j-y)/(v-y)
            cx, a = round(x+(u-x)*t), round(w+(r-w)*t)
            shore = a+rng.randint(0, 2)
            b.line("#213342", (cx-shore-2, j), (cx+shore+3, j))
            b.line("#456060", (cx-shore, j), (cx+shore, j))
            b.line("#295565", (cx-a, j), (cx+a, j))
            b.line("#294652", (cx-a, j), (cx-a//2, j))
            if j < 52:
                b.line("#76616a", (cx-a, j), (cx+a, j))
            if rng.randrange(3):
                l = rng.randint(cx-a, cx+a-2)
                b.line("#c08468" if j < 56 else "#48777a", (l, j), (l+rng.randint(1, 6), j))
    for x, y, n in [(19, 34, 3), (162, 30, 5), (202, 59, 5), (27, 85, 4),
                    (169, 99, 5), (30, 132, 5), (217, 152, 5)]:
        cliffs(b, rng, x, y, n, 8)
    for _ in range(300):
        x, y = rng.randrange(220), rng.randint(56, 179)
        if b.at(x, y)[:3] in [(59, 81, 76), (67, 84, 70), (53, 73, 64)]:
            b.line("#606448", (x, y), (x+2, y-1))
            b.dot("#766c4a", (x+4, y-1))
    # A little plank bridge. The map tracks are a separate layer.
    for x in range(52, 83, 3):
        y = 120 + abs(x-67)//7
        b.rect("#1c2a30", x, y-4, x+3, y+6)
        b.rect("#775440", x, y-3, x+1, y+3)
        b.line("#996e4b", (x, y-3), (x, y+2))
    for y in (119, 125):
        for x in (51, 56, 78, 82):
            b.rect("#211e2c", x, y-2, x+1, y+2)
            b.dot("#c38d51", (x, y-2))


def fir(b, x, y, h, light):
    ink, mid, tip = (("#172b32", "#254136", "#476245") if light else
                     ("#10212c", "#1a3435", "#345043"))
    w = max(1, h//4)
    b.ellipse("#1e3132", x-w-1, y-2, x+w+1, y)
    b.line(ink, (x, y-h), (x, y))
    for j in range(3, h-1, 3):
        r, v = max(1, round(j*.27)), y-h+j
        b.poly(ink, (x-r, v+1), (x, v-r-1), (x+r, v+1), (x+1, v), (x, v+1))
        b.line(mid, (x, v-r), (x+r-1, v))
        b.line(tip, (x, v-r-1), (x-r, v))


def grove(b):
    rng = random.Random(728)
    for x, y, w, h, n, k in [
        (21, 37, 28, 8, 35, 10), (110, 39, 30, 6, 22, 6), (199, 39, 29, 11, 42, 16),
        (39, 72, 20, 7, 18, 16), (128, 62, 13, 5, 11, 8), (196, 81, 40, 6, 37, 16),
        (55, 100, 20, 9, 15, 11), (158, 122, 18, 5, 16, 11), (191, 131, 16, 6, 16, 15),
        (22, 136, 24, 10, 28, 20), (42, 166, 28, 8, 22, 19), (132, 174, 16, 4, 12, 15),
        (207, 165, 15, 17, 18, 26), (27, 181, 66, 4, 27, 22),
    ]:
        trees = [(rng.randint(y-h, y+h), rng.randint(x-w, x+w), rng.randint(k//2, k)) for _ in range(n)]
        for v, u, size in sorted(trees):
            fir(b, u, v, size, rng.random() < .55)


def beacon(b):
    """A broken watchtower at the pass, with a pennant in the last light."""
    b.poly("#1a2636", (141, 36), (143, 13), (154, 13), (156, 36))
    b.rect("#35414c", 144, 13, 148, 34)
    b.rect("#2b3042", 149, 13, 152, 34)
    for j in range(16, 33, 3):
        b.line("#856158", (143, j), (144+(j % 2), j))
        b.dot("#4b5053", (146+j%4, j-1))
    for x in range(146, 153, 4):
        b.rect("#121e2c", x-1, 17, x+1, 21)
        b.line("#d86a3b", (x, 18), (x, 20))
        b.dot("#ffe084", (x, 19))
    b.rect("#212738", 141, 12, 155, 15)
    b.line("#975752", (141, 14), (149, 14))
    for x in range(141, 156, 4):
        b.rect("#242735", x, 10, x+2, 12)
        b.line("#82605c", (x, 10), (x, 12))
    b.line("#233144", (147, 2), (147, 11))
    b.poly("#8e3b46", (146, 3), (140, 3), (137, 6), (132, 6), (137, 8), (143, 6), (146, 7))
    b.line("#fe925a", (139, 5), (141, 3), (146, 3))
    b.dot("#ffda77", (147, 2), (144, 5))
    for x, y in [(145, 39), (159, 43), (180, 101), (154, 137), (56, 90), (43, 149)]:
        b.poly("#262c35", (x-4, y), (x-3, y-7), (x-1, y-9), (x+1, y-9), (x+3, y))
        b.line("#616259", (x-2, y-2), (x-2, y-7), (x, y-9))
        b.dot("#68928a", (x, y-6), (x-1, y-5), (x, y-4), (x, y-3), (x+1, y-5))


def vale():
    d = Drawing(220, 180, pivot=(110, 90), clip="vale")
    for layer in (skyline, inlet, grove, beacon):
        d.add_layer(layer.__name__)
        layer(d.cel(layer.__name__))
    return d


def signs():
    """Successive cels form a static icon strip, keyed by kind in the UI."""
    d = Drawing(18, 18, count=6, pivot=(9, 9), clip="signs", loop=False)
    for i in range(d.count):
        b = d.cel("ink", i)
        edge = ["#92a7b3", "#f0ac62", "#de9465", "#68bdc3", "#b799db", "#ed7961"][i]
        b.poly("#101623", (4, 0), (13, 0), (17, 4), (17, 13), (13, 17), (4, 17), (0, 13), (0, 4))
        b.line("#675441", (1, 12), (5, 16), (12, 16), (16, 12), (16, 5))
        b.line(edge, (1, 11), (1, 5), (5, 1), (12, 1), (15, 4))
        b.line("#d6ccb3", (2, 4), (4, 2))
        b.poly("#202737", (5, 2), (12, 2), (15, 5), (15, 12), (12, 15), (5, 15), (2, 12), (2, 5))
        b.dot(edge, (14, 14), (3, 14))
    d.add_layer("emblems")
    # Steel edge, leather grip and oxblood tassel.
    b = d.cel("emblems", 0)
    b.poly("#657a9a", (6, 9), (11, 4), (14, 3), (13, 6), (8, 11))
    b.poly("#c5dbe6", (6, 9), (11, 4), (14, 3), (7, 10))
    b.line("#fff4d7", (8, 7), (11, 4))
    b.line("#a65343", (4, 14), (8, 10))
    b.line("#c09355", (4, 9), (5, 9), (8, 12), (8, 13))
    b.dot("#ffdf92", (5, 8), (6, 10), (4, 13), (9, 12))
    b.dot("#ed704d", (9, 10), (10, 11), (11, 11), (12, 12), (13, 12))
    # Antlered iron helm.
    b = d.cel("emblems", 1)
    b.rows(2, 3, """
..p........p..
.pk...gg...kp.
.pk..kyyk..kp.
.ykkkmggmkkky.
..ykmmggmmyy..
...kmmyymmk...
...yyyyyyyy...
...mkkggkkm...
...mpkggrrm...
...mmkggkmm...
...kyk..kyk...
....k....k....
""", key=dict(p="#ffdf91", y="#d99046", k="#0c121d", m="#7e7380", g="#b38454", r="#f06439"))
    # Lapped flame over pine logs.
    b = d.cel("emblems", 2)
    b.rows(3, 2, """
.....r......
.....rr.....
....rry..y..
....ryrr....
..r.ryyr.r..
..rryyry.r..
.rryypyyror.
.roypppyyor.
..ooppypor..
...rryyr....
..bpmmmmmb..
.ppb....bpp.
""", key=dict(r="#ca4536", o="#f57830", y="#ffc452", p="#fff1b2", b="#784331", m="#c27f49"))
    # Rune stone with split lintel, lichen and turquoise cut.
    b = d.cel("emblems", 3)
    b.poly("#46767a", (5, 12), (6, 5), (9, 3), (12, 5), (12, 12))
    b.line("#bed6b8", (5, 11), (6, 5), (9, 3))
    b.line("#173648", (11, 5), (11, 12))
    b.line("#96fff2", (8, 11), (8, 6), (10, 8), (8, 9))
    b.rect("#658a82", 4, 12, 13, 13)
    b.line("#9fb883", (5, 12), (8, 12))
    b.dot("#87edc3", (13, 6), (14, 9), (3, 9), (4, 6))
    # A violet doorway with a warm keyhole.
    b = d.cel("emblems", 4)
    b.rows(3, 3, """
....pppp....
..ppvvvvp...
.pvb....bv..
.pb..gg..b..
.vb.gyyg.bv.
.vb.gyyg.bv.
.pb..gg..bv.
.vb..gg..bp.
.bb.gyyg.bv.
.vb......bv.
bbvvvvvvvvbb
""", key=dict(p="#e8bcf4", v="#ab80d9", b="#5b4e89", y="#fff3ac", g="#f9b951"))
    # The crownless king.
    b = d.cel("emblems", 5)
    b.rows(2, 2, """
..g...gg...g..
..gr.ryyr.rg..
..rrgrrrrgrr..
...yyyyyyyy...
..kppppppppk..
..kppppppmmk..
..kpkpppmkmk..
..kkrrpprrkk..
..kkrrmmrrkk..
...ppykkymm...
....mmpmmm....
....mkmkmk....
""", key=dict(p="#ffe4ba", y="#ffbb62", g="#ffdd86", r="#e95841", k="#110e20", m="#bb8474"))
    return d


def marker():
    """Glints on a pair of bronze route pointers. Bake PixelFX once, off device."""
    d = Drawing(34, 22, count=16, ms=100, pivot=(17, 11), clip="beacon")
    for i in range(d.count):
        b = d.cel("ink", i)
        for side in (-1, 1):
            x = (1 if side == 1 else 32) + side * (i in range(5, 10))
            b.poly("#401f22", (x-side, 5), (x+6*side, 11), (x-side, 17), (x, 11))
            b.poly("#c37130", (x, 7), (x+5*side, 11), (x, 15), (x+side, 11))
            b.line("#ffdc61", (x, 7), (x+4*side, 11), (x+side, 14))
            b.line("#fff4b6", (x+2*side, 9), (x+4*side, 11))
            b.dot("#fff7c0", (x+2*side, 11))
        b.line("#efb54b", (10, 5), (13, 2), (20, 2), (23, 5))
        b.line("#d69339", (10, 16), (13, 19), (20, 19), (23, 16))
    script = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for (let i=0; i<16; i++) {
  const frame = createFrame(34,22);
  const painter = painterFor(frame);
  const size = [0,1,2,3,2,1,1,0];
  sparkle(painter, i<8 ? 11 : 23, i<8 ? 4 : 17, size[i%8], hex("#fff7be"), hex("#ffd067"), 0);
  process.stdout.write(new Uint8Array(frame.color.buffer));
}"""
    data = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT)
    area = d.width*d.height*4
    assert len(data) == area*d.count
    glints = d.add_layer("glints")
    for i, image in enumerate(glints.images):
        image.frombytes(data[i*area:(i+1)*area])
    return d


def generate(out):
    results = {}
    for doc in (vale(), signs(), marker()):
        doc.save(out / doc.clip, sheets=(doc.count, 1))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=doc.count, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = doc.clip+".png"
        with Image.open(dest / file) as png:
            results[file] = image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*i, 0, doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        image.resize((image.width*2, image.height*2), NEAREST).save(out / file)
    icons = results["signs.png"]
    frames = []
    for i in range(16):
        cel = results["beacon.png"].crop((34*i, 0, 34*(i+1), 22))
        frame = Image.new("RGBA", (204, 22), "#203738")
        for col in range(6):
            frame.alpha_composite(icons.crop((18*col, 0, 18*(col+1), 18)), (col*34+8, 2))
            frame.alpha_composite(cel, (34*col, 0))
        frames.append(frame.resize((408, 44), NEAREST))
    frames[0].save(out / "choices.webp", save_all=True, append_images=frames[1:],
                   duration=100, lossless=True, loop=0)
    sheet = Image.new("RGBA", (408, 44*16))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (0, i*44))
    sheet.save(out / "motion.png")
    ImageOps.grayscale(sheet.crop((0, 0, 408, 44))).save(out / "value.png")
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="trail-"))
    print(out)
    size = 0
    for file, image in generate(out).items():
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / file, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / file) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), file
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
