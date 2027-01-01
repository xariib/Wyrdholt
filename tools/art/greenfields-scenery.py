"""Harvest Light · Greenfields combat stage and quarter-turn mill animation.

python -B tools/art/greenfields-scenery.py [--ship | --check] [--proof PATH]

Builds in a new ignored review folder by default. Keep the 112,330 trail
anchor and 2 CSS px pitch. The narrower Adventure crop conceals part of the
sky, so the sails turn on (132,246), below the short-phone activity banner.
The atmospheric blues and late wheat light leave a quiet lane at y=280–330.
"""

import argparse
import math
import random
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/greenfields-reference"
MILL = (100, 214)
SIZE = (384, 416)
ANCHOR = (112, 330)
NEAREST = Image.Resampling.NEAREST


def dusk(b):
    """Broken apricot clouds climbing above the setting sun."""
    rng = random.Random(609)
    colors = [
        (0, "#25304a"), (57, "#35435d"), (96, "#475474"),
        (132, "#626888"), (157, "#817993"), (179, "#a7858e"),
        (194, "#bb8b89"), (210, "#d59887"), (221, "#edac82"),
        (230, "#ffbe80"), (239, "#ffd690"), (247, "#ffe8a6"),
    ]
    for (a, c), (d, t) in zip(colors, colors[1:]):
        b.rect(c, 0, a, 383, d)
        edge = tuple((p+q)//2 for p, q in zip(bytes.fromhex(c[1:]), bytes.fromhex(t[1:])))
        b.rect(edge, 0, (a+d)//2, 383, d)
    b.rect(colors[-1][1], 0, 247, 383, 300)
    for x, y, w, h, shade, glint in [
        (46, 103, 91, 13, "#3d4968", "#b58b91"),
        (270, 125, 117, 13, "#454c6a", "#c2938a"),
        (39, 160, 95, 10, "#6a617d", "#e7a58d"),
        (245, 180, 95, 7, "#7f6780", "#f7b478"),
        (78, 196, 70, 5, "#a07880", "#ffc889"),
        (290, 207, 100, 6, "#a5757d", "#ffcb81"),
        (103, 218, 66, 3, "#e29c7b", "#ffd987"),
        (245, 229, 66, 2, "#f7b679", "#ffe795"),
    ]:
        flecks = []
        for _ in range(58):
            u = rng.randrange(x-w, x+w)
            v = y + (u-x)//12 + rng.randint(-h,h) // 2
            span = rng.randint(2, 4 + (w-abs(u-x))//4)
            r = rng.randint(0, max(1, (span*h)//20))
            flecks.append((u,v,span,r))
        for u,v,span,r in flecks:
            if span > 3:
                b.rect(glint, u-span+1, v+r, u+span+3, v+r+1)
        for u,v,span,r in flecks:
            b.rect(shade, u-span, v-r, u+span, v+r)
            b.rect(shade, u-span//2, v-2*r, u+span//2, v)
    b.ellipse("#ffde90", 152, 219, 180, 247)
    b.ellipse("#ffeb9c", 156, 223, 176, 243)
    b.ellipse("#fff4be", 158, 225, 174, 241)
    b.line("#ffdc8d", (146,238),(170,238))
    b.line("#ffe79b", (163,231),(188,231))


def pine(b,x,y,h,c,rng,light=None):
    b.line(c,(x,y-h),(x,y))
    for j in range(2,h):
        radius = round(j * .17)
        u = x-radius+rng.randint(-1,1)
        v = x+radius+rng.randint(-1,1)
        if u < v:
            b.line(c, (u,y-h+j),(v,y-h+j))
            if light and rng.random()<.42:
                b.line(light,(v-radius//2,y-h+j),(v,y-h+j))


def ridges(b):
    """A pale distant mountain chain, three nearer ridges and a winding inlet."""
    rng = random.Random(117)
    b.poly("#d78d73", (0,253),(0,185),(37,202),(56,195),(117,237),(126,231),
           (146,243),(164,245),(184,237),(190,238),(211,223),(225,227),(255,202),
           (280,216),(296,212),(311,207),(350,222),(383,210),(383,260))
    b.poly("#a37179", (0,192),(74,226),(96,221),(119,234),(164,251),
           (179,244),(201,241),(233,223),(255,230),(292,211),(345,230),(383,220),
           (383,273),(0,273))
    b.poly("#795f73", (0,222),(36,214),(58,205),(67,214),(97,232),
           (123,240),(143,248),(159,261),(189,248),(205,242),(216,234),(222,236),
           (246,221),(254,231),(283,240),(327,221),(366,223),(383,235),
           (383,271),(0,271))
    b.poly("#e79a7b", (184,250),(216,234),(208,242),(210,242),(199,246),
           (205,241),(195,247))
    b.poly("#bd7f74", (237,227),(246,221),(242,230),(238,230),(232,238),
           (235,230),(217,240))
    b.poly("#955f6b", (246,221),(249,229),(260,234),(248,232))
    b.poly("#59556a", (0,238),(77,227),(122,250),(159,264),(201,254),
           (241,232),(306,251),(354,223),(383,230),(383,280),(0,280))
    b.poly("#40505c", (0,267),(36,225),(68,232),(88,242),(96,242),
           (126,256),(151,265),(188,270),(220,258),(231,247),(258,255),
           (280,249),(301,256),(356,234),(383,259),(383,280),(0,280))
    for _ in range(160):
        x,y = rng.randrange(384),rng.randrange(216,263)
        old = b.at(x,y)
        if old[3]:
            b.rect(old,x,y,x+rng.randrange(1,7),y+rng.randrange(1,4))
    for x,y,size,tone in [(160,257,10,"#f89d68"),(189,248,14,"#d1866e"),
                          (96,234,25,"#b77f79"),(221,240,13,"#b6796c")]:
        for _ in range(14):
            u,v=x+rng.randint(-size,size),y+rng.randint(-2,3)
            b.line(tone,(u,v),(u+rng.randint(0,13),v))
    for x in range(0,384,2):
        y = 266 - min(19, round(abs(x-169) * .31)) + round(2*math.cos(x/6))
        pine(b,x,y,rng.randrange(3,10),"#59556a",rng)
    for x in range(384):
        y = 267 - min(13, round(abs(x-169) * .22)) + round(1.7*math.sin(x/8))
        b.line("#40505c", (x,y),(x,273))
        if rng.random()<.42:
            pine(b,x,y,rng.randrange(2,8),"#40505c",rng)
    b.rect("#ca8c71", 0, 264, 383, 279)
    for x, y, w in [(141,265,54),(156,266,16), (173,268,22), (148,269,41),(165,271,17)]:
        b.line("#ffd486", (x,y),(x+w,y))


def sails():
    """Four cloth sails a quarter turn apart. Match cel 16 to 0 exactly."""
    rotor = Drawing(64, 64, count=16, ms=150, pivot=(32,32), clip="mill")
    for i, frame in enumerate(rotor.frames):
        frame.sockets["spindle"] = (32,32)
        b = rotor.cel(i=i)
        for blade in range(4):
            angle = (blade + (i+6) / 16) * math.pi / 2
            c, s = math.cos(angle), math.sin(angle)

            def at(u, v):
                return (round(32+u*c-v*s), round(32+u*s+v*c))

            b.poly("#45344a", at(8,0),at(24,0),at(24,6),at(9,4))
            b.poly("#d28a56", at(9,1),at(23,1),at(23,5),at(11,3))
            b.line("#ffd789", at(12,2),at(23,2),width=2)
            b.line("#332b3e", at(0,0),at(25,0),width=2)
            for u in (10,14,18,22):
                b.line("#684047",at(u,1),at(u,4))
            b.line("#4b3140",at(12,4),at(24,6))
        b.ellipse("#272339", 30,30,34,34)
        b.rect("#b77848",31,31,32,32)
        b.dot("#fad77c",(32,31))
    return rotor


def hill(b):
    """Cool pines framing a gold crest, shaded meadow below the mill."""
    rng = random.Random(681)
    slopes = [(0,246),(66,250),(93,263),(112,271),(132,273),(148,272),
              (167,277),(193,276),(233,262),(270,262),(295,256),(383,270)]
    b.poly("#38464a", *slopes,(383,340),(0,340))
    for (x,y),(u,v) in zip(slopes,slopes[1:]):
        for i in range(x,u):
            j = round(y + (v-y)*(i-x)/(u-x))
            b.line("#797542",(i,j),(i,j+9))
            b.line("#b9a159",(i,j),(i,j+rng.randint(1,4)))
            if rng.random()<.4:
                b.line("#dec174",(i,j-rng.randint(0,2)),(i+2,j))
            if not 107<i<201 and rng.random()<.54:
                depth = min(22,abs(i-(107 if i<=107 else 201)))
                pine(b,i,j,rng.randint(3,10+depth),"#273d48",rng,"#6b5b54")
    b.poly("#47604f", (0,280),(70,272),(132,284),(190,282),(246,270),
           (291,265),(383,294),(383,326),(0,326))
    b.poly("#96764f", (126,272),(130,272),(140,275),(175,278),(179,280),
           (164,284),(199,292),(185,295),(152,284),(172,279),(139,277))
    b.poly("#364e47", (0,286),(70,284),(130,297),(174,290),(230,280),
           (279,292),(383,277),(383,313),(0,313))
    for _ in range(310):
        x,y = rng.randrange(384),rng.randrange(277,297)
        b.line(rng.choice(["#3b5344","#545e43","#5a6c4a","#3c5549"]),(x,y),(x+rng.randrange(1,6),y))
    for x in range(0,384,4):
        y = 282 + round(5*math.sin(x/16))
        if x<122 or x>210:
            pine(b,x,y,rng.randint(7,21),"#273f41",rng,"#536349")
    for x,y,h in [(88,278,36),(96,279,28),(107,276,24),
                  (218,276,31),(227,278,46),(247,273,38),(265,275,39)]:
        pine(b,x,y,h,"#273c42",rng,"#536048")
    for x in range(104,156,6):
        y = 275 + abs(x-132)//11
        b.line("#4a383a",(x,y-3),(x,y))
        b.line("#ddab5f",(x,y-3),(x+1,y-3))
        if x not in (122,128,134,152):
            b.line("#61433a",(x,y-2),(x+6,y-2))


def mill(b):
    """Three-quarter timber mill on a mossy stone foundation."""
    b.poly("#302c40", (119,266),(123,248),(132,233),(148,235),(155,266))
    b.poly("#6c4447", (121,265),(126,249),(143,246),(150,265))
    b.poly("#433143", (138,252),(152,250),(155,265),(138,265))
    b.poly("#8e604d", (140,254),(150,250),(153,265),(140,265))
    b.poly("#302c40", (132,233),(148,233),(161,249),(140,252))
    b.poly("#755148", (134,234),(146,234),(158,247),(142,248))
    b.line("#d39559", (133,233),(147,233),(151,239))
    b.line("#ad6b42",(142,245),(153,244))
    b.line("#423346",(142,246),(155,245))
    b.line("#ae6d48",(140,242),(151,241))
    b.line("#3e3143",(140,243),(152,242))
    b.line("#31293b", (116,253),(132,234),(145,252), width=3)
    b.line("#bc7949", (130,232),(144,249),(149,248))
    b.line("#443145", (148,231),(143,235))
    b.line("#2e2a38", (121,251),(143,251),(161,249), width=2)
    b.line("#2e2a38", (124,252),(120,265))
    b.line("#2e2a38", (138,252),(139,265))
    b.line("#2e2a38", (150,250),(153,264))
    b.rect("#352b3c",126,255,133,265)
    b.rect("#d27640",128,256,132,265)
    b.rect("#ffcc72",128,257,131,264)
    b.line("#fff09d",(128,257),(128,264))
    b.rect("#433243",142,254,148,259)
    b.rect("#ffd577",143,255,147,258)
    b.line("#744244",(145,255),(145,258))
    b.line("#e89a52",(142,260),(148,260))
    b.poly("#463438", (120,264),(155,264),(158,271),(154,272),(118,272))
    b.line("#2e293a", (119,265),(155,265),width=2)
    b.line("#9f644a", (137,266),(153,266))
    for x,y in [(121,267),(136,269),(143,268),(151,270),(148,267),(155,269)]:
        b.line("#75514a",(x,y),(x+3,y))
        b.line("#2e293a",(x+1,y+1),(x+2,y+1))
    for i in range(4):
        b.line("#a06941",(127-i,265+2*i),(132+i,265+2*i))
        b.line("#d99b55",(128-i,265+2*i),(131,265+2*i))
    b.line("#ffc25b",(143,256),(147,256))
    b.rect("#2e293a", 148,226,151,234)
    b.rect("#c18455",151,225,151,232)
    b.rect("#2e293a",147,225,152,227)
    b.line("#b27743",(150,225),(152,225))


def stones(b,x,y,w,h,ramp,rng):
    a,z,rim,edge = ramp
    j = rng.randrange(1,w//3)
    b.poly(a,(x,y+h-1),(x+j,y+1),(x+w-3,y),(x+w,y+2),(x+w-1,y+h-1))
    b.poly(z,(x+1,y+h-2),(x+j,y+1),(x+w-4,y),(x+w-2,y+2),
           (x+w-4,y+h-2),(x+3,y+h-1))
    b.poly(rim,(x+j,y+1),(x+w-4,y),(x+w-3,y+1),(x+w-6,y+2),
           (x+w-8,y+1),(x+1,y+3))
    b.line(edge,(x+j+1,y),(x+w-5,y))
    if w>11:
        b.line(a,(x+w-5,y+h-2),(x+w-6,y+h-4),(x+w-4,y+h-5))


def grass(b,x,y,h,rng,ramp):
    shade, base, tip = ramp
    for sign in (-1,1):
        length = rng.randrange(h//2,h+1)
        dx = sign*rng.randint(1,h//2)
        b.poly(shade,(x,y),(x+dx//2,y-length+3),(x+dx,y-length),(x+sign*2,y))
        b.line(base,(x,y),(x+dx//2,y-length+3),(x+dx,y-length))
        b.dot(tip,(x+dx,y-length))
        b.line(base,(x+sign*2,y),(x+dx+sign*2,y-2))
    b.line(base,(x,y),(x+1,y-h//2),(x+1,y-h+1))


def trail(b):
    """Broken dry-stone wall, slatelit causeway and the near bank."""
    rng = random.Random(305)
    moss = ["#1e3437","#325149","#54673f"]
    slate = ["#25383e","#35504d","#53604e","#7c8053"]
    b.rect("#21383b",0,298,383,415)
    for z in range(3):
        x = -6
        while x<384:
            w = rng.randrange(10,21)
            y = round(294+math.sin(x/22)*2)+z*7
            if x+w<147 or x>184:
                stones(b,x,y,w,8,slate if z==0 else ["#233638","#304642","#405549","#4c604c"],rng)
                if z == 0:
                    grass(b,x+w-2,y+4,rng.randint(4,8),rng,moss)
            else:
                b.rect("#4b5c45",x,y,x+w,y+7)
            x += w-1
    b.poly("#655749",(167,290),(171,291),(158,300),(177,306),(185,315),
           (154,314),(158,308),(150,302))
    for _ in range(216):
        x,y = rng.randrange(384),rng.randrange(312,320)
        if not 154<x<180:
            grass(b,x,y,rng.randint(4,8),rng,moss)
    for y,c in [(315,"#494742"),(318,"#564d43"),(322,"#645448"),
                (326,"#765f4c"),(332,"#645448"),(337,"#574841"),(342,"#433e3e")]:
        b.rect(c,0,y,383,355)
    for _ in range(420):
        x,y = rng.randrange(384),rng.randrange(318,349)
        tone = rng.choice(["#635046","#5e5045","#50453f","#80654c"])
        if y >= 338:
            tone = rng.choice(["#453e3d","#50453f","#403739"])
        b.line(tone,(x,y),(x+rng.randint(1,12),y))
    for _ in range(104):
        x,y = rng.randrange(384),rng.choice([315,316,317,341,342,343])
        w = rng.randrange(4,18)
        b.line("#3a4039",(x,y+1),(x+w,y+1))
        b.line("#575442",(x+1,y),(x+w-1,y))
        if y<320:
            b.line("#84724c",(x+2,y),(x+w-2,y))
    for _ in range(30):
        x,y = rng.randrange(384),rng.randrange(317,321)
        grass(b,x,y,5,rng,["#394136","#526142","#939257"])
    for x in range(-10,384,13):
        y = 350+round(math.cos(x/27)*5)
        stones(b,x,y,rng.randint(13,21),rng.randint(6,10),slate,rng)
    for _ in range(224):
        x,y = rng.randrange(384),rng.randrange(350,375)
        grass(b,x,y,rng.randint(5,14),rng,moss)
    b.rect("#162d34",0,376,383,415)
    for _ in range(200):
        x,y = rng.randrange(384),rng.randrange(373,401)
        grass(b,x,y,rng.randint(5,24),rng,["#162d34","#243e3d","#38524b"])


def leaves(b,x,y,w,h,rng,colors):
    """Clustered planes with a scalloped edge. Only the leaf tips catch light."""
    b.ellipse(colors[0],x-w,y-h,x+w,y+h)
    for level, tone in enumerate(colors):
        x += 2
        y -= min(3,h)
        n = 5 if level == len(colors)-1 else 18
        for _ in range(n):
            u,v = rng.randint(-w,w),rng.randrange(-h,h+1)
            if u*u*h*h+v*v*w*w > w*w*h*h:
                continue
            u += x
            v += y
            s = min(h//2, len(colors)-level-1)
            b.poly(tone,(u-2*s,v),(u+s,v-s),(u+3*s,v),(u+2*s,v+s),(u,v+2*s))
            for dx,dy in [(0,2),(4,1),(3,-2)]:
                dx += rng.randint(-1,1)
                b.line(tone,(u+dx,v+dy),(u+dx+1,v+dy-rng.randrange(2)))


def oak(b):
    rng = random.Random(21)
    dark = ["#142837","#213939","#304c42","#526248"]
    rim = ["#183038","#2b4641","#566448","#b08a4d"]
    bark = "#172633"
    # Shelter the near verge from both sides. The split in the bough points at the mill.
    b.poly(bark,(0,0),(384,0),(384,115),(285,128),(220,116),(151,96),(68,153),(0,158))
    for x,y,w,h in [(16,154,52,32),(77,163,45,19),(40,198,49,26),(16,228,60,28),
                    (269,150,29,25),(310,171,66,23),(386,218,58,43),(303,104,86,36)]:
        leaves(b,x,y,w,h,rng,dark)
    for x in range(0,384,13):
        y = round(102+20*math.sin(x/30))
        leaves(b,x,y,27,19,rng,dark)
    for x in range(0,384,21):
        y = round(73+23*math.sin(x/32))
        leaves(b,x,y,33,19,rng,["#11202b","#162731","#263a3a"])
    b.poly(bark,(0,55),(55,171),(52,197),(78,219),(69,216),(47,215),(58,244),
           (53,279),(66,314),(77,318),(71,321),(13,319),(25,309),(30,297),
           (38,246),(22,199),(29,184),(0,162))
    b.poly(bark,(43,235),(58,218),(80,202),(84,190),(110,178),(129,156),
           (115,177),(99,188),(90,194),(84,207),(61,224),(51,244))
    b.poly(bark,(339,118),(316,148),(290,163),(278,183),(245,191),(215,176),
           (243,196),(276,189),(290,181),(306,169),(334,217),(346,321),
           (382,320),(384,229),(339,170),(377,136))
    b.line("#443635",(46,243),(55,221),(77,205),(85,195),width=4)
    b.line("#3f3538",(34,311),(43,277),(39,248),(42,220),(31,185),width=4)
    b.line("#36403e",(33,307),(42,273),(41,253),width=2)
    b.line("#2e3036",(22,317),(40,300),(44,286),(51,299),(66,314),width=3)
    b.line("#5c3c39",(349,311),(360,297),(345,238),(350,217),(335,204),width=4)
    b.line("#483638",(346,282),(342,224),(329,199),(307,167),width=7)
    b.line("#926040",(339,241),(334,217),(316,188))
    b.line("#82513b",(57,226),(71,214),(83,207),(87,199))
    b.line("#374443",(52,279),(55,250),(51,248),(56,242),width=3)
    b.line("#b38144",(54,269),(57,251))
    b.line("#70493a",(53,271),(51,279),(60,302),width=3)
    for x,y,w,h in [(0,130,45,41),(46,144,44,36),(96,154,35,19),(124,148,19,10),
                    (99,192,23,11),(64,206,25,12),(30,241,26,17),(38,266,25,12),
                    (227,162,28,21),(276,162,33,18),(354,137,45,38),
                    (303,163,43,23),(284,209,35,15),(247,180,26,17),(196,166,43,15),
                    (311,244,28,12),(372,190,57,43)]:
        leaves(b,x,y,w,h,rng,rim)
    for x,y in [(96,193),(84,213),(249,188),(273,214)]:
        b.line("#253b3a",(x,y),(x+1,y+7),(x-2,y+18),(x-2,y+22))
        for j in range(5):
            u = x if j<3 else x-2
            v = y+6+j*3
            d = (-1)**j
            b.poly("#32483b",(u,v),(u+3*d,v-1),(u+2*d,v+3))
    # Break the edge into small pendant tips and a tapering branch.
    b.poly(bark,(241,175),(213,178),(194,173),(179,171),(166,164),(181,168),
           (194,169),(193,162),(197,170),(216,173))
    b.line(bark,(179,169),(172,166),(169,159),(161,155))
    b.line(bark,(169,159),(168,151))
    b.line(bark,(181,170),(174,173),(162,174))
    for x,y,w,h in [(139,139,14,8),(163,157,6,4),(179,165,5,4),
                    (230,191,10,5),(207,183,16,6),(191,178,10,6),
                    (214,171,13,6),(241,196,7,4),(114,194,12,6),
                    (201,117,43,20),(164,110,24,7),(131,119,23,10)]:
        leaves(b,x,y,w,h,rng,["#1b3037","#28443c","#4f6045"])
    b.line(bark,(218,177),(201,178),(182,175),(170,180),(157,182),width=2)
    b.line(bark,(173,178),(167,177),(164,171),(158,168))
    for x,y in [(166,179),(175,183),(182,179),(194,186),(205,190),
                (214,194),(226,193),(129,188),(114,196),(141,144)]:
        b.line("#20353a",(x,y-6),(x-4,y),(x-3,y+4))
        for dx,dy in [(0,0),(-6,1),(-3,4),(-4,-2)]:
            u,v = x+dx,y+dy
            b.poly("#354941",(u,v),(u-4,v+1),(u-5,v+3),(u-2,v+2))
            b.dot("#826c45",(u-4,v+3),(u-3,v+2))
    for x,y,w,h in [(48,283,31,12),(76,291,18,8),(252,284,17,9),
                    (289,290,38,12),(323,289,41,12),(368,287,36,13)]:
        leaves(b,x,y,w,h,rng,["#203638","#29443e","#455641","#796942"])


def monoliths(b):
    """The broken frame of a former gate. Repeat the fork on the east jamb."""
    rng = random.Random(70)
    for x,h in [(71,62),(238,47)]:
        top = 313-h
        b.poly("#152833",(x-12,311),(x-9,top+8),(x-1,top),(x+8,top+5),
               (x+10,298),(x+14,312))
        b.poly("#26383e",(x-8,311),(x-6,top+9),(x+1,top+2),(x+6,top+8),
               (x+8,300),(x+10,310))
        b.poly("#3a4b4d",(x+1,top+2),(x+7,top+5),(x+8,297),(x+5,291))
        b.line("#aa7653",(x+1,top+2),(x+7,top+6),(x+7,top+17))
        b.line("#263438",(x-5,top+34),(x+4,top+34),(x+7,top+30))
        b.line("#1d2c37",(x-4,top+13),(x,top+16),(x+5,top+11),width=2)
        b.line("#b37643",(x-3,top+12),(x,top+15),(x+4,top+11))
        b.line("#c58948",(x,top+10),(x,top+28))
        b.line("#d59d57",(x-3,top+17),(x,top+20),(x+3,top+17))
        b.line("#ffdc7f",(x,top+13),(x,top+16))
        rocks = ["#192d36","#2f4244","#485850","#838053"]
        stones(b,x-11,top+5,22,5,rocks,rng)
        stones(b,x-13,303,25,9,rocks,rng)
        leaves(b,x-9,top+11,8,2,rng,["#304335","#576341","#898143"])
        leaves(b,x-4,316,10,5,rng,["#213734","#3b4e3a","#686238"])


def flowers(b):
    rng = random.Random(81)
    for x,y in [(72,319),(86,311),(99,316),(199,317),(226,309),(264,316),
                (72,354),(90,350),(152,358),(188,365),(237,355),(301,353),
                (20,368),(47,360),(317,313),(369,311)]:
        leaves(b,x-6,y+1,10,3,rng,["#193036","#384e3c","#596641"])
        for j in range(rng.randint(3,6)):
            u = x+rng.randint(-9,9)
            v = y-rng.randint(3,12)
            b.line("#788049",(u+2,y),(u+1,v+3),(u,v))
            petal, heart = rng.choice([("#c18457","#edb960"),("#b0aa83","#e0c184"),
                                       ("#815564","#c68481")])
            b.rect("#545447",u-2,v,u+1,v+1)
            b.dot(petal,(u-1,v),(u+1,v),(u,v+1),(u-1,v-1))
            b.dot(heart,(u,v),(u+1,v-1))


def light(plate):
    """Five broad value planes, shading the trees and catching the lake mist."""
    src = plate.flatten()
    b = plate.add_layer("light").images[0]
    for y in range(416):
        for x in range(384):
            d = math.hypot((x-166)*.73, y-234)
            haze = max(0, 4-int(d/14)) * .055
            edge = min(7,round(max(0,(abs(x-156)-46)/15))) * .048
            edge += .05*max(0,min(7,(172-y)//9,(y+8)//10))
            if y>330:
                edge += .055*min(8,(y-330)//7)
            if haze == edge == 0:
                continue
            edge = min(.68,edge)
            rgb = src.getpixel((x,y))[:3]
            b.putpixel((x,y), tuple(round(c*(1-edge-haze)+sun*haze+shade*edge)
                        for c,sun,shade in zip(rgb,(255,193,111),(9,20,37)))+(255,))


def landscape():
    plate = Drawing(*SIZE, pivot=ANCHOR, clip="meadow", loop=False)
    dusk(plate.cel())
    for draw in (ridges, hill, mill, trail, oak, monoliths, flowers):
        plate.add_layer(draw.__name__)
        draw(plate.cel(draw.__name__))
    light(plate)
    return plate


def render(plate, rotor, out):
    plate.save(out / "landscape")
    rotor.save(out / "rotor", sheets=(16,1))
    meta = export(rotor, out / "wet", columns=16, godot=False)
    frames = meta["clips"]["mill"]["frames"]
    assert tuple(meta["pivot"]) == (32,32) and len(frames) == 16
    base = plate.flatten()
    assert base.getchannel("A").getextrema() == (255,255)
    with Image.open(out / "wet/mill.png") as atlas:
        sheet = atlas.convert("RGBA")
    assert sheet.size == (1024,64)
    assert not any(sheet.getchannel("A").histogram()[1:-1])
    animation = []
    for i, frame in enumerate(frames):
        assert frame["rect"] == [64*i,0,64,64] and frame["ms"] == 150
        sail = sheet.crop((64*i,0,64*i+64,64))
        assert sail.getpixel((32,32))[3] == 255
        visible = base.copy()
        visible.alpha_composite(sail, MILL)
        animation.append(visible)
    animation[0].save(out / "combined.png")
    for css, high in ((320,170),(360,170),(390,228),(412,253)):
        w = css // 2
        x = round((SIZE[0]-w) * ANCHOR[0]/SIZE[0])
        y = ANCHOR[1] - (high - round(high*.2) + 1)
        views = [image.crop((x,y,x+w,y+high)).resize((css,2*high),NEAREST) for image in animation]
        views[0].save(out / f"{css}.png")
        if css == 390:
            ImageOps.grayscale(views[0]).save(out / "value.png")
            views[0].save(out / "breeze.webp", save_all=True, append_images=views[1:],
                          duration=[f.ms for f in rotor.frames], loop=0, lossless=True)
    return {"mill.png": sheet, "meadow.png": base}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    output = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="meadow-"))
    print(output)
    for name, image in render(landscape(), sails(), output).items():
        image.save(output / name)
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / name, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / name) as other:
                assert other.size == image.size and other.convert("RGBA").tobytes() == image.tobytes(), name
    print("901,120 decoded RGBA bytes")


if __name__ == "__main__":
    main()
