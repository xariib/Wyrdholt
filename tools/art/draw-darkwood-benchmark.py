"""Build the Darkwood benchmark sprites and combat plate from native pixel shapes.

Run from the repository root with Pillow. The effects use the logical pixel
scale and the enemy overlays use the existing two-texel atlas grid.
Pass --check to verify packaged images against their drawing source.
"""
from pathlib import Path
import sys
from PIL import Image, ImageChops, ImageDraw

ART = Path("apps/mobile/public/art")
INK, PLUM, IRON, STEEL, SILVER, BONE = (
    "#171820", "#393143", "#39435b", "#7787a7", "#aebccd", "#e0d5bd"
)
CLOTH, TEAL, SILK = "#233d48", "#53797a", "#a5ccbd"
BRASS, GOLD, OXBLOOD = "#956945", "#d6ac65", "#794342"


def save_art(image, path):
    if image.mode == "RGBA" and not all(value in (0, 255) for value in image.getchannel("A").tobytes()):
        raise ValueError(f"Fractional alpha in {path}")
    if "--check" in sys.argv:
        with Image.open(path) as packaged:
            if packaged.size != image.size or packaged.mode != image.mode or ImageChops.difference(
                image.convert("RGBA"), packaged.convert("RGBA")
            ).getbbox(alpha_only=False):
                raise ValueError(f"Packaged image differs from source drawing: {path}")
    else:
        image.save(path, optimize=True)


def refine_spider(image, widow, offset):
    """Retain the articulated eight-leg drawings and rework the material clusters."""
    original = image.copy()
    visible = original.getbbox()
    left, top, right, bottom = visible
    width, height = right - left, bottom - top

    for y in range(top, bottom):
        for x in range(left, right):
            r, g, b, a = original.getpixel((x, y))
            if not a:
                continue
            value = (3 * r + 6 * g + b) / 10
            if widow:
                # The same plum ink holds thin legs together. Shell highlights
                # move to cold nickel, while old copper becomes muted binding.
                mix = min(.72, max(.10, (value - 15) / 190))
                cold = r - b < 34 or value > 158
                tint = (value * .79 + 9, value * .97 + 16, value * 1.08 + 25) if cold \
                    else (value * .92 + 18, value * .89 + 12, value * .84 + 12)
            else:
                # Keep the small abdomen dark, with moss growing over upper
                # carapace plates. Legs retain their higher-contrast joints.
                shell = x > left + .38 * width and y < top + .68 * height
                mix = .46 if shell and value > 55 else .20
                tint = (value * .88 + 3, value * .98 + 10, value * .68 + 12) if shell \
                    else (value * .97 + 8, value * .90 + 5, value * .99 + 9)
            rgb = tuple(round(max(0, min(255, old * (1 - mix) + new * mix)) / 3) * 3
                        for old, new in zip((r, g, b), tint))
            image.putpixel((x, y), (*rgb, a))
    if not widow:
        return image

    # Seek the upper-right body mass to place the shell on each authored key.
    # This excludes extended forelegs, which change the strike bounding box.
    shell_left = right - 29
    top_shell = next(y for y in range(top, bottom) if sum(
        original.getpixel((x, y))[3] > 0 for x in range(shell_left, right)) >= 4)
    shell_right = max(x for x in range(shell_left, right) for y in range(top_shell, min(bottom, top_shell + 15))
                      if original.getpixel((x, y))[3])
    x, y = shell_right - 20, top_shell
    lift = [0, 0, 1, 0, -2, 1, 0, -1, 1, 0, -1, -3, -5, -7][offset]
    d = ImageDraw.Draw(image)

    def p(color, points):
        d.polygon([(x + dx, y + dy) for dx, dy in points], fill=color)

    def l(color, points, width=1):
        d.line([(x + dx, y + dy) for dx, dy in points], fill=color, width=width)

    # Offset, split layers read as a shuttle. The silver rail terminates in
    # two short lugs, with oxidized silk visible in the recess between them.
    p(INK, [(-3,6),(0,1),(4,-4-lift),(8,-6-lift),(11,-1),(15,-3-lift),
            (20,-3-lift),(25,1),(27,8),(25,14),(18,18),(9,17),(4,14)])
    p(IRON, [(-1,6),(2,2),(5,-3-lift),(8,-4-lift),(10,1),(15,-1-lift),
             (20,-2-lift),(24,2),(25,8),(23,13),(17,16),(10,15),(4,12)])
    p(STEEL, [(0,6),(4,1),(6,-3-lift),(8,-3-lift),(9,2),(13,3),
              (17,0-lift),(20,0-lift),(23,3),(23,7),(18,9),(12,9),(6,11),(2,9)])
    p(SILVER, [(2,5),(5,1),(6,-2-lift),(8,-3-lift),(8,1),(7,4),(5,6),(3,7)])
    p(SILVER, [(13,3),(17,0-lift),(20,0-lift),(23,3),(21,4),(18,3),(16,5),(12,6)])
    p(PLUM, [(5,11),(11,9),(18,9),(24,7),(22,12),(17,15),(10,14)])
    l(CLOTH, [(7,6),(11,5),(13,7),(16,7),(19,5),(23,5)], 2)
    l(SILK, [(8,6),(11,6),(13,8),(16,8),(19,6),(22,6)])
    l(BONE, [(5,3),(6,2),(6,0-lift)])
    l(TEAL, [(10,12),(14,11),(18,11),(21,9)])
    return image


def enemy_atlas(name, widow):
    directory = ART / "refined-pixel" / "enemies"
    source = Image.open(directory / f"{name}-v1.png").convert("RGBA")
    atlas = Image.new("RGBA", source.size)
    idle = None
    for offset in range(15):
        size = (128, 128) if widow else (112, 96)
        x, y = offset % 4 * 144, offset // 4 * 128
        frame = source.crop((x, y, x + size[0], y + size[1]))
        if offset == 14:
            frame = Image.new("RGBA", size, "#fff5dc")
            frame.putalpha(idle.getchannel("A"))
        else:
            frame = refine_spider(frame, widow, offset)
        if offset == 0:
            idle = frame
        atlas.paste(frame, (x, y))
    save_art(atlas, directory / f"{name}-darkwood.png")


def equipment():
    atlas = Image.new("RGBA", (384, 64))
    for index in range(6):
        cell = Image.new("RGBA", (64, 64))
        d = ImageDraw.Draw(cell)

        def p(color, points):
            d.polygon(points, fill=color)

        def l(color, points, width=1):
            d.line(points, fill=color, width=width)

        if index == 0:  # Iron Vow. Square rain guard and a broad, forged fuller.
            p(INK, [(31,2),(39,10),(39,33),(42,42),(40,47),(35,46),(35,58),(38,60),(34,63),(27,63),(24,60),(27,56),(27,46),(22,49),(19,46),(20,41),(25,33),(25,12)])
            p(STEEL, [(31,4),(37,11),(37,33),(39,40),(23,43),(27,32),(27,12)])
            p(SILVER, [(31,4),(33,7),(30,14),(30,33),(27,39),(23,43),(27,32),(27,12)])
            p(IRON, [(34,12),(37,10),(37,34),(39,40),(34,40),(33,33)])
            l(INK, [(32,15),(32,30),(31,34)], 2)
            l(BONE, [(27,16),(27,31),(25,36)])
            p(BRASS, [(21,42),(38,40),(40,44),(33,46),(26,45),(21,47)])
            l(GOLD, [(22,42),(30,42),(37,41)], 2)
            d.rectangle((29,46,33,57), fill=OXBLOOD)
            for y in (47,50,53,56):
                l(BRASS, [(29,y+1),(33,y)])
            p(STEEL, [(28,57),(34,57),(36,60),(33,62),(28,62),(26,60)])
        elif index == 1:  # Silkshroud. Hood profile, silk seam, jaw kept open.
            p(INK, [(12,35),(12,23),(17,12),(25,7),(37,7),(47,11),(55,20),(50,26),(52,35),(58,48),(50,53),(20,53),(8,46)])
            p(CLOTH, [(14,34),(14,24),(20,13),(27,9),(38,9),(47,14),(51,21),(47,27),(49,39),(54,47),(49,51),(21,51),(10,45)])
            p(TEAL, [(14,27),(20,15),(28,10),(38,10),(45,14),(37,15),(30,20),(24,28),(22,39),(19,41),(15,36)])
            p(IRON, [(23,44),(29,30),(39,19),(45,19),(47,28),(49,38),(53,46),(47,49),(31,50)])
            l(SILK, [(24,43),(27,32),(33,25),(40,20),(48,19)], 2)
            p(INK, [(29,40),(33,30),(39,24),(47,22),(49,36),(52,44),(45,46),(35,46)])
            l(BRASS, [(12,45),(21,50),(34,51),(48,51),(53,47)])
            l(SILVER, [(25,13),(32,11),(37,11)])
        elif index == 2:  # Broodveil. Scalloped shoulders and a folded front.
            p(INK, [(5,18),(14,8),(23,6),(30,11),(38,7),(49,10),(58,18),(57,30),(48,33),(46,42),(53,53),(42,59),(31,55),(21,59),(10,53),(17,42),(14,33),(6,30)])
            p(CLOTH, [(8,19),(16,10),(23,8),(30,13),(39,9),(48,12),(55,19),(55,28),(46,31),(44,42),(49,52),(42,56),(31,53),(21,56),(13,52),(19,42),(16,31),(8,28)])
            p(IRON, [(16,15),(23,12),(30,17),(39,13),(46,16),(45,35),(37,44),(23,44),(18,35)])
            p(TEAL, [(11,18),(17,12),(24,11),(29,16),(25,25),(17,29),(11,27)])
            p(STEEL, [(37,15),(42,12),(49,15),(53,19),(50,25),(40,27),(36,23)])
            p(TEAL, [(23,28),(30,20),(37,23),(41,38),(31,42),(23,38)])
            p(SILK, [(24,30),(30,25),(37,28),(39,31),(32,28),(27,31),(24,37)])
            l(SILVER, [(12,20),(16,17),(21,15),(25,15)], 2)
            l(SILVER, [(38,17),(42,15),(47,16),(51,20)], 2)
            l(INK, [(15,26),(21,23),(27,22),(33,18),(38,22),(46,25),(52,26)], 2)
            p(INK, [(18,40),(32,41),(45,38),(46,44),(32,47),(17,46)])
            l(BRASS, [(19,42),(32,43),(44,40)], 2)
            d.rectangle((29,40,34,45), fill=GOLD)
            d.rectangle((30,41,33,44), fill=INK)
            l(TEAL, [(16,51),(22,53),(29,50),(32,47)])
            l(STEEL, [(34,49),(41,54),(46,52)], 2)
        elif index == 3:  # Shuttlegrips. Ribbed leather, silver shuttle rails.
            p(INK, [(13,51),(12,40),(19,27),(18,13),(24,8),(39,8),(47,13),(46,22),(53,26),(52,34),(45,37),(45,53),(34,58),(18,56)])
            p(IRON, [(15,50),(14,42),(21,28),(21,14),(25,10),(38,10),(45,14),(44,23),(50,27),(49,33),(43,35),(43,52),(34,55),(19,54)])
            p(CLOTH, [(18,46),(23,33),(29,25),(40,30),(40,51),(33,54),(20,51)])
            p(STEEL, [(22,14),(26,11),(38,11),(43,15),(40,23),(31,24),(23,20)])
            l(SILVER, [(23,15),(27,13),(37,13),(42,16)], 2)
            for y in (31, 37, 43):
                l(SILK, [(22,y+4),(30,y),(39,y+2)], 2)
            l(GOLD, [(19,50),(33,53),(41,50)], 2)
        elif index == 4:  # Spindlewalk. High lacing and a curled heel cap.
            p(INK, [(15,9),(25,6),(44,9),(46,15),(41,29),(41,40),(50,46),(58,49),(59,55),(51,59),(16,59),(10,55),(11,43),(16,34)])
            p(CLOTH, [(17,11),(26,8),(43,11),(44,15),(39,30),(39,41),(49,48),(56,50),(57,54),(50,57),(16,57),(12,54),(13,44),(18,34)])
            p(IRON, [(19,12),(26,10),(40,12),(38,24),(33,39),(26,45),(18,43)])
            p(TEAL, [(19,14),(23,12),(26,14),(24,34),(20,41),(17,42),(20,27)])
            l(SILK, [(27,14),(34,17),(27,22),(33,25),(26,31),(31,34),(24,39)], 2)
            p(STEEL, [(32,44),(37,42),(47,48),(55,50),(55,53),(43,53),(35,50)])
            l(SILVER, [(40,46),(47,50),(53,50)])
            l(BRASS, [(13,53),(17,56),(48,56),(55,54)], 2)
        else:  # Loomstone. Offset stone held under a square silver tension frame.
            p(INK, [(12,30),(18,20),(23,17),(23,11),(30,7),(43,7),(52,15),(51,26),(55,33),(55,48),(47,55),(25,57),(13,49)])
            p(STEEL, [(14,31),(20,21),(28,19),(38,21),(48,26),(53,34),(53,47),(46,53),(26,55),(15,48)])
            p(SILVER, [(15,30),(21,23),(26,22),(30,25),(25,29),(23,36),(23,44),(28,50),(24,52),(16,46)])
            p(INK, [(36,28),(45,30),(49,36),(48,45),(42,49),(32,49),(27,44),(27,37),(30,31)])
            p(BRASS, [(25,12),(32,9),(42,9),(50,16),(49,24),(42,30),(29,27),(24,21)])
            p(SILK, [(28,13),(34,10),(41,11),(47,16),(46,22),(40,26),(30,24),(27,20)])
            p(TEAL, [(35,11),(41,12),(45,16),(43,22),(38,24),(33,21),(36,17)])
            l(BONE, [(26,17),(29,13),(34,11),(39,11)], 2)
            l(SILVER, [(23,51),(28,54),(45,52),(51,48)])
        atlas.paste(cell, (index * 64, 0))
    save_art(atlas, ART / "refined-pixel" / "warrior-darkwood-kit.png")


def background():
    # Keep the existing tree landmark and ground anchor as source composition.
    # The combat plate has its own native grid and a quieter floor. The regional
    # card still uses the original uncropped landscape.
    source = Image.open(ART / "scenery" / "darkwood.png").convert("RGB")
    scene = source
    result = Image.new("RGB", (384, 256))
    for y in range(scene.height):
        ground_mask = max(0, 1 - abs(y - 208) / 32)
        base = (26 + ground_mask * 16, 36 + ground_mask * 5, 43)
        weight = .74 - .24 * ground_mask
        for x in range(scene.width):
            r, g, b = scene.getpixel((x, y))
            # Grade by depth, then use discrete stepped values to reduce
            # tonal churn in resampled texture clusters.
            edge = max(0, abs(x - 190) - 74) / 230
            rgb = [round((c * weight + floor * (1 - weight)) * (1 - edge) / 4) * 4
                   for c, floor in zip((r, g, b), base)]
            result.putpixel((x, y), tuple(rgb))
    # A quiet combat crop within the authored landmark. The local y=198
    # footline stays fixed when the tall encounter receives extra canopy.
    result = result.crop((0, 9, 384, 256))
    plate = Image.new("RGB", (384, 272), "#20282a")
    plate.paste(result, (0, 0))

    d = ImageDraw.Draw(plate)
    # Off-center silk catches a small amount of light. Wider gaps near the
    # actor lanes keep the landmarks, combat silhouettes and UI distinct.
    hub = (271, 88)
    spokes = [(233,52),(251,37),(280,40),(303,61),(313,91),(300,112)]
    for endpoint in spokes:
        d.line([hub, endpoint], fill="#455b5e")
    for row in [
        [(243,62),(255,53),(277,53),(295,66),(302,89),(292,106)],
        [(252,71),(261,64),(275,64),(287,73),(293,89),(285,100)],
        [(261,80),(266,75),(273,75),(279,81),(283,89),(279,94)],
    ]:
        d.line(row, fill="#647b79")
    d.line([(271,88),(274,108),(274,126),(277,145)], fill="#4a6362")
    d.line([(251,37),(244,29),(233,27)], fill="#556763")
    d.line([(303,61),(308,57),(318,56)], fill="#556763")
    d.line([(275,76),(278,80),(280,84)], fill="#819591")
    # Extend the upper tree and clearing tones above the normal viewport.
    # Taller encounter canvases use these rows at the same native scale.
    bleed = 144
    canopy = result.crop((0, 0, plate.width, bleed)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    for y in range(bleed):
        value = .56 + .44 * y / (bleed - 1)
        for x in range(canopy.width):
            canopy.putpixel((x, y), tuple(round(c * value / 4) * 4 for c in canopy.getpixel((x, y))))
    tall_plate = Image.new("RGB", (plate.width, plate.height + bleed))
    tall_plate.paste(canopy, (0, 0))
    tall_plate.paste(plate, (0, bleed))
    save_art(tall_plate, ART / "scenery" / "darkwood-combat.png")


def impacts():
    directory = ART / "refined-pixel" / "vfx"
    directory.mkdir(exist_ok=True)
    for critical, size in ((False, 20), (True, 28)):
        strip = Image.new("RGBA", (size * 3, size))
        center = size // 2
        for frame in range(3):
            cell = Image.new("RGBA", (size, size))
            d = ImageDraw.Draw(cell)
            def mark(color, points):
                d.polygon([(center + x, center + y) for x, y in points], fill=color)
            if frame < 2:
                p = frame * 2
                mark(BRASS, [(-7-p,4+p),(-3,0),(2,-2),(7+p,-7-p),(4+p,-1),(0,3),(-4-p,5+p)])
                mark(SILVER, [(-6-p,4+p),(-2,0),(2,-3),(7+p,-7-p),(4,-2),(0,2)])
                mark(BONE, [(-3,2),(0,-1),(3,-3),(1,0)])
                if critical:
                    mark(GOLD, [(-3,-8-p),(-1,-5),(-2,-2),(-4,-5)])
                    mark(GOLD, [(4,2),(6+p,3+p),(7+p,7+p),(5,5)])
            for j, (x, y) in enumerate([(-7,1), (6,-2), (0,-5), (-1,5), (7,2), (-4,-5)] if critical else [(-5,1), (5,-2), (0,4)]):
                x += frame * (1 if x >= 0 else -1)
                y += frame * (1 if y >= 0 else -1)
                mark(GOLD if frame == 0 else BRASS if j % 2 else STEEL, [(x,y),(x+1,y),(x,y+1)])
            strip.paste(cell, (frame * size, 0))
        suffix = "-crit" if critical else ""
        save_art(strip, directory / f"iron-impact{suffix}.png")


if __name__ == "__main__":
    enemy_atlas("spider", False)
    enemy_atlas("shuttlewidow", True)
    equipment()
    background()
    impacts()
