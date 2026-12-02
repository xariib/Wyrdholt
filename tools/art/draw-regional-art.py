"""Build the native stage plates and regional creature cuts using Pillow.

Run from the repository root. Pass --check to verify the packaged pixels.
The drawings preserve the landmark originals and the enemy atlas geometry.
"""
from pathlib import Path
import sys
from PIL import Image, ImageChops, ImageDraw

ART = Path("apps/mobile/public/art")
INK = "#171820"
FEN_SHADOW, FEN_CLOTH, FEN_MOSS, FEN_SILK = "#233d48", "#394d42", "#758253", "#a5ccbd"
CINDER_SHADOW, CINDER_STEEL, CINDER_BRASS, CINDER_EDGE = "#393143", "#535e7a", "#956945", "#d6ac65"
EMBER, IVORY = "#e87a49", "#e0d5bd"

# The same walkable row used in the original zone artwork. The 416px plate
# gives the dedicated boss screens enough sky above the shared footline.
STAGES = {
    "greenfields": (214, (54, 60, 53), .32),
    "ashen": (206, (55, 42, 51), .39),
    "wisp_fen": (216, (43, 58, 59), .40),
    "cinder_spire": (220, (56, 49, 62), .28),
}

REGIONAL_CUTS = {
    "wisp_fen": ("hound", "imp", "warden"),
    "cinder_spire": ("hound", "golem", "warlord"),
}


def save_art(image, path):
    if "--check" not in sys.argv:
        image.save(path, optimize=True)
        return
    with Image.open(path) as packaged:
        if packaged.mode != image.mode or packaged.size != image.size or ImageChops.difference(
            image.convert("RGBA"), packaged.convert("RGBA")
        ).getbbox(alpha_only=False):
            raise ValueError(f"Stale generated asset: {path}")


def combat_plate(region, walk_row, shadow, weight):
    source = Image.open(ART / "scenery" / f"{region}.png").convert("RGB")
    assert source.size == (384, 256)
    footline = 330
    top = footline - walk_row
    result = Image.new("RGB", (384, 416))
    for y in range(result.height):
        row = y - top
        # Give the windmill more headroom on narrow combat canvases. Keep
        # its native rows together and absorb the shift across the open fields.
        offset = round(18 * min(1, max(0, (168 - row) / 72))) if region == "greenfields" else 0
        source_row = row - offset
        src_y = min(255, max(0, source_row, -source_row - 1)) if source_row < 256 else max(0, 511 - source_row)
        # Catch less light on the fighting lane than on the landmark. The
        # edge strips fade into natural sky/earth at larger aspect ratios.
        lane = max(0, 1 - abs(y - footline - 1) / 55)
        bleed = min(1, max(0, -row, row - 255) / 108)
        mix = .095 + lane * weight + bleed * .26
        for x in range(result.width):
            color = source.getpixel((x, src_y))
            result.putpixel((x, y), tuple(
                round((channel * (1 - mix) + floor * mix) / 3) * 3
                for channel, floor in zip(color, shadow)
            ))
    save_art(result, ART / "scenery" / f"{region}-combat.png")


def regional_material(image, fen):
    data = []
    packed = image.tobytes()
    for r, g, b, a in zip(packed[0::4], packed[1::4], packed[2::4], packed[3::4]):
        if not a:
            data.append((0, 0, 0, 0))
            continue
        if a != 255:
            raise ValueError("An atlas sprite has fractional alpha")
        value = (3 * r + 6 * g + b) / 10
        if fen:
            # Distinct wet outer faces, lighter mineral ridges and darker seams.
            damp = (value * .66 + 6, value * 1.04 + 19, value * .92 + 18)
            blend = .56 if r - b > 30 else .42
        else:
            # Keep ember cores on the warmer end of the ramp while the
            # surrounding plates take on a darker fractured basalt surface.
            hot = r - b > 45 and r > 133
            damp = (value * .84 + 24, value * .73 + 9, value * .69 + 7) if hot else (
                value * .76 + 9, value * .80 + 10, value * .90 + 15
            )
            blend = .46 if hot else .55
        data.append(tuple(round((v * (1 - blend) + t * blend) / 3) * 3 for v, t in zip((r, g, b), damp)) + (255,))
    image.putdata(data)


def regional_ornament(image, region, kind, frame):
    left, top, right, bottom = image.getbbox()
    reach = frame in (5, 6)
    # Anchor to the upper body, allowing for the long extension and
    # compressed fall poses. Keep ornament pixels within the clip margins.
    if kind == "hound":
        x, y = left + (38 if reach else 39), top + (18 if reach else 15)
    elif kind == "imp":
        x, y = right - 29, top + 20
    elif kind == "warden":
        x, y = left + (72 if reach else 54), top + 39
    elif kind == "golem":
        x, y = right - 36, top + 27
    else:
        x, y = right - 40, top + 28

    if frame >= 11:
        y -= frame - 10
    x = min(max(19, x), 105)
    y = min(max(19, y), 103)
    draw = ImageDraw.Draw(image)
    detail_scale = .81 if kind in ("hound", "golem", "warlord") else .92

    def put(color, coords, stroke=None):
        pixels = [(x + round(dx * detail_scale), y + round(dy * detail_scale)) for dx, dy in coords]
        if stroke is None:
            draw.polygon(pixels, fill=color)
        else:
            draw.line(pixels, fill=color, width=stroke)

    if region == "wisp_fen" and kind == "hound":
        # Hollow reeds spring back from a dark collar behind the foreleg.
        put(INK, [(-14, 2), (-10, -5), (1, -6), (9, -15), (10, -22),
                  (13, -22), (14, -15), (8, -5), (11, 0), (6, 9), (-7, 10)])
        put(FEN_CLOTH, [(-12, 2), (-9, -3), (0, -5), (8, -10),
                        (7, -4), (9, 0), (5, 7), (-6, 8)])
        put(FEN_MOSS, [(-10, -1), (-5, -3), (2, -4), (7, -1), (6, 2), (-2, 1), (-8, 4)])
        put(FEN_SILK, [(3, -4), (10, -14), (11, -21)], 1)
        put(FEN_MOSS, [(1, -4), (1, -10), (6, -16), (6, -11), (4, -7)])
        put("#546547", [(-9, 3), (-4, 0), (0, 1), (-2, 4), (-7, 6)])
        put(FEN_SILK, [(-8, 1), (-5, -1), (-2, -1)], 1)
    elif kind == "imp":
        # A torn, reed-ribbed membrane gives the fen form a leaf-like wing.
        put(INK, [(-14, -2), (-6, -9), (4, -10), (14, -5), (21, 2),
                  (13, 3), (13, 9), (7, 7), (4, 14), (0, 10), (-5, 12)])
        put(FEN_CLOTH, [(-11, -2), (-5, -7), (4, -8), (12, -4), (17, 1),
                        (11, 2), (11, 7), (6, 5), (3, 11), (0, 8), (-4, 10)])
        put(FEN_MOSS, [(-8, -3), (-3, -6), (3, -7), (7, -5), (1, -2), (-4, 6)], 2)
        put(FEN_SILK, [(-5, -4), (1, -5), (7, -4), (12, -1)], 1)
        put(FEN_MOSS, [(2, -4), (6, 0), (9, 4)], 1)
    elif kind == "warden":
        # A hanging fen-lamp is much more recognizable than another bark tint.
        put(INK, [(-15, -12), (-7, -14), (6, -10), (10, -4),
                  (12, 0), (9, 3), (12, 7), (10, 17), (0, 18), (-4, 11), (-3, 4), (2, 0),
                  (-1, -6), (-9, -8), (-15, -6)])
        put(FEN_MOSS, [(-14, -10), (-7, -12), (4, -8), (7, -3), (4, -1), (1, -5), (-9, -8)], 2)
        put(FEN_CLOTH, [(1, 3), (7, 2), (10, 7), (8, 15), (1, 16), (-2, 10)])
        put(FEN_SILK, [(3, 6), (6, 5), (8, 8), (6, 12), (3, 12), (0, 9)])
        put(IVORY, [(4, 6), (5, 6), (4, 10)], 1)
    elif kind == "hound":
        # A short stepped iron flange marks the Spire hound's shoulders.
        put(INK, [(-12, 3), (-9, -6), (-4, -8), (-3, -15), (6, -16), (7, -10),
                  (14, -7), (17, 2), (11, 10), (-6, 11)])
        put(CINDER_SHADOW, [(-10, 2), (-7, -5), (-1, -7), (0, -13),
                            (4, -13), (5, -8), (12, -5), (14, 2), (9, 7), (-4, 9)])
        put(CINDER_STEEL, [(-6, -4), (1, -8), (3, -12), (5, -8), (11, -5), (12, -2),
                           (5, 0), (-3, 3)])
        put(EMBER, [(-5, 4), (1, 2), (6, 2), (10, -1)], 2)
    elif kind == "golem":
        # A squared furnace shoulder cuts through an otherwise rounded mass.
        # The vent breaks the contour of the underlying round shoulder.
        put(INK, [(12,-14),(16,-23),(20,-24),(20,-29),(26,-28),(26,-19),(30,-16),(28,-10),(21,-7)])
        put(CINDER_SHADOW, [(15,-15),(19,-22),(22,-23),(22,-27),(24,-26),(24,-18),(27,-16),(25,-11),(21,-9)])
        put(CINDER_BRASS, [(21,-25),(24,-25),(24,-21)], 1)
        put(INK, [(-17, -8), (-11, -14), (2, -18), (12, -15), (19, -6), (19, 8),
                  (10, 15), (-4, 11), (-14, 6)])
        put(CINDER_SHADOW, [(-15, -7), (-10, -12), (2, -16), (11, -13), (17, -5),
                            (17, 7), (9, 13), (-4, 10), (-13, 5)])
        put(CINDER_STEEL, [(-13, -7), (-8, -11), (2, -14), (12, -11), (15, -6),
                           (6, -3), (-6, -3)])
        put("#39435b", [(-13, 0), (-8, -3), (-5, 0), (-7, 5), (-11, 5)])
        put("#88749a", [(-9, -9), (-5, -11), (0, -12), (-3, -8), (-7, -7)])
        put("#71676a", [(10, 4), (16, 0), (16, 6), (11, 10), (8, 9)])
        put(CINDER_BRASS, [(-7, 3), (-1, 1), (3, -3), (8, -1), (12, -4)], 2)
        put(EMBER, [(-2, 2), (3, -2), (8, 0), (11, -2)], 1)
    else:
        # The Spire warlord has a bolted stepped collar rather than a fur rim.
        put(INK, [(-18, -6), (-13, -12), (-7, -11), (-5, -17), (4, -18), (7, -13),
                  (15, -10), (20, 1), (15, 11), (8, 10), (-2, 6), (-12, 3)])
        put(CINDER_SHADOW, [(-15, -6), (-12, -10), (-6, -9), (-3, -15), (3, -15),
                            (6, -11), (14, -8), (17, 1), (14, 8), (7, 8), (-3, 4), (-11, 1)])
        put(CINDER_BRASS, [(-14, -6), (-9, -8), (-5, -7), (-2, -13), (3, -13),
                          (6, -8), (13, -7), (16, -2)], 2)
        put(CINDER_EDGE, [(-5, -8), (-2, -14), (2, -14)], 1)
        put("#51484b", [(0, -5), (5, -3), (11, -2), (14, 2), (10, 5), (4, 2), (-2, 0)])
        put(CINDER_BRASS, [(0, -4), (4, -3), (8, -1)], 1)
        put(CINDER_EDGE, [(11, 1), (12, 1), (12, 3)], 1)


def enemy_cut(region, name):
    directory = ART / "refined-pixel" / "enemies"
    source = Image.open(directory / f"{name}-v1.png").convert("RGBA")
    assert source.size == (576, 512)
    atlas = Image.new("RGBA", source.size)
    idle_alpha = None
    for frame in range(15):
        x, y = frame % 4 * 144, frame // 4 * 128
        if frame == 14:
            image = Image.new("RGBA", (128, 128), "#fff5dc")
            image.putalpha(idle_alpha)
        else:
            image = source.crop((x, y, x + 128, y + 128))
            floor = image.getbbox()[3]
            regional_material(image, region == "wisp_fen")
            regional_ornament(image, region, name, frame)
            left, top, right, bottom = image.getbbox()
            assert 2 <= left and 2 <= top and right <= 126 and bottom == floor, (region, name, frame, image.getbbox())
            if frame == 0:
                idle_alpha = image.getchannel("A")
        atlas.paste(image, (x, y))
    save_art(atlas, directory / f"{region}-{name}.png")


if __name__ == "__main__":
    for key, arguments in STAGES.items():
        combat_plate(key, *arguments)
    for key, names in REGIONAL_CUTS.items():
        for name in names:
            enemy_cut(key, name)
