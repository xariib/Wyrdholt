"""Wet Pixels native rear anatomy. Run python -B tools/art/realm-gestures.py [--ship].
Draw on the 128 px body grid with 16 px wing allowance and 32 px crown allowance.
One crop per creature across every pose, never an independent per-cel centre.
"""
import argparse
import json
import math
import sys
import subprocess
import tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

# Three sets of hinges per realm. The tell starts on the weapon, mandible
# or charged joint and passes to the extended one. Unit here is native 2x.
REALMS = {
    "greenfields": [("boar", (25,94), (15,91)), ("boar_elite",(24,80),(15,76)), ("root_boss",(28,85),(11,58))],
    "darkwood": [("spider",(45,99),(38,80)), ("warden",(34,94),(10,66)), ("matron",(48,57),(11,42))],
    "ashen": [("hound",(28,80),(17,75)), ("warlord",(36,88),(11,55)), ("drake",(24,80),(16,70))],
    "wisp_fen": [("imp",(39,88),(21,78)), ("warden",(34,94),(10,66)), ("matron",(48,57),(11,42))],
    "cinder_spire": [("hound",(28,80),(17,75)), ("golem",(29,89),(15,62)), ("drake",(24,80),(16,70))],
    "frostveil_peaks": [("firn_wolf",(26,83),(14,96)), ("pass_guard",(40,36),(25,58)), ("skadiir",(58,34),(31,45))],
    "sunken_kingdom": [("reef_crab",(48,63),(35,73)), ("reef_warden",(52,57),(45,74)), ("vaelora",(31,11),(8,62))],
    "hollow_realm": [("glass_fox",(42,79),(37,95)), ("veil_knight",(45,17),(14,67)), ("orren",(31,54),(27,66))],
    "worldtree": [("wake_crow",(50,68),(34,80)), ("gallows_knight",(46,44),(23,76)), ("aldren",(33,41),(17,62))],
}

# Additional campaign poses and the unique encounters. Coordinates are
# contacts on attack cells 0 and 1, expressed relative to the 64,120 pivot.
EXTRA = {'greenfields': [('slime', (36, 102), (27, 97)), ('wolf', (28, 80), (17, 85)), ('sprout', (54, 91), (36, 86)), ('harvest_hart', (43, 79), (13, 84))],
    'darkwood': [('brute', (31, 77), (15, 72)), ('wisp', (45, 80), (30, 80)), ('shuttlewidow', (44, 92), (54, 92))],
    'ashen': [('imp', (39, 89), (23, 80)), ('golem', (26, 74), (15, 69)), ('kilnback', (30, 92), (16, 84))],
    'wisp_fen': [('hound', (24, 88), (12, 86)), ('wisp', (45, 80), (30, 80)), ('golem', (26, 74), (15, 69)), ('warlord', (35, 69), (14, 51)), ('marsh_lantern', (40, 83), (15, 81))],
    'cinder_spire': [('imp', (39, 89), (23, 80)), ('warlord', (35, 69), (14, 51)), ('bell_keeper', (42, 77), (16, 82))],
    'frostveil_peaks': [('rime_light', (38, 68), (14, 62)), ('icebound', (44, 82), (18, 80)), ('aurora_stag', (32, 60), (14, 72))],
    'sunken_kingdom': [('tide_lancer', (56, 66), (34, 72)), ('shoal_ray', (50, 56), (42, 60)), ('pearl_nautilus', (38, 74), (16, 82))],
    'hollow_realm': [('shardling', (52, 78), (34, 82)), ('mirror_echo', (54, 72), (34, 76)), ('vesper_moth', (28, 66), (36, 74))],
    'worldtree': [('thorn_rat', (38, 80), (26, 90)), ('briar_squire', (58, 70), (16, 78)), ('golden_hare', (40, 68), (32, 76))]}
for region, poses in EXTRA.items():
    REALMS[region].extend(poses)

def ramp(s):
    return ["#"+ink for ink in s.split()]

BARK = ramp("221624 4b2432 734132 a25735 cc8543 f7c368 fff1a6")
LEAF = ramp("192332 203539 365842 57804b 8fa852 c4cd59 f7e792")
DUSK = ramp("181421 2a263c 423550 69536c 987486 d8ac9a ffe6ae")
MOSS = ramp("182232 253443 38514c 507265 76a67e b5db9d e4ffee")
SILK = ramp("16142d 28213d 423057 654771 9874a8 dba4ca ffe6d0")
LAVA = ramp("23131f 48192c 702237 983239 da5130 ff9b34 ffef97")
COAL = ramp("171626 2c2132 453348 6a4750 905961 c98261 fdc17b")
ICE = ramp("11152e 203263 285483 367caa 49b7ce 93eae4 e7fff0")
COPPER = ramp("1b1730 4c253c 894037 cd5d37 f49642 ffc372 fff3b0")
SEA = ramp("111b35 202d51 22516a 20848a 40aca1 69d4c3 dbfee0")
CORAL = ramp("191630 481c42 7e2756 c34561 ff7151 ffb872 fff0b2")
GLASS = ramp("151533 313252 453772 595397 7c7bc8 b2cbf6 eaffff")
AMETHYST = ramp("1f1230 39174b 61245e 873c98 b163d6 ee93ef ffeaed")
RUBY = ramp("1a1328 371b32 622434 973347 b94245 e07b4a ffe281")

# Four breaths, four attack phases with two physical keys each, two recoil
# keys and four stages of collapse. A blade leads and cloth trails by a key.
PULL = [0,1,2,1, 4,9,-9,-12,-6,-2,2,1, 6,3, 5,0,-6,-9]
PITCH = [0,-1,-2,-1, -3,-7,3,7,10,6,3,1, -6,-2, -3,7,14,20]
REACH = [0,1,0,-1, -4,-8,13,16,10,7,3,0, -6,-1, -3,-5,-9,-12]
BODY_X = [0,0,1,1, 3,3,-6,-6,-4,-4,-1,-1, 5,2, 4,3,2,1]
BODY_Y = [0,-1,-2,-1, 1,1,2,2,2,2,0,0, -1,1, 0,7,19,31]

class Pen:
    """Draw in local shoulder coordinates. Translate or reflect in whole pixels."""
    def __init__(self, brush, x, y, d=1):
        self.b,self.x,self.y,self.d = brush,x,y,d

    def at(self,x,y):
        return round(self.x+self.d*x+16),round(self.y+y+32)

    def edge(self,c,*points,w=1):
        self.b.line(c,*(self.at(*p) for p in points),width=w)

    def fill(self,c,*points):
        self.b.poly(c,*(self.at(*p) for p in points))

    def plane(self,colors,shade,*points):
        self.fill(colors[shade],*points)
        self.edge(colors[0],*points,points[0])

    def joint(self,r,x,y,w=4):
        # Hard, asymmetric plate. One step of the light wraps over the top.
        self.plane(r,2,(x-w,y-1),(x-2,y-w),(x+2,y-w),(x+w,y-1),(x+w-1,y+2),(x,y+w),(x-3,y+2))
        self.fill(r[4],(x-w+2,y-1),(x-1,y-w+1),(x+2,y-w+1),(x+1,y),(x-1,y+1))
        self.edge(r[6],(x-2,y-2),(x,y-w+1),(x+1,y-w+1))

    def band(self,r,width,*path):
        self.edge(r[0],*path,w=width+2)
        self.edge(r[1],*path,w=width)
        self.edge(r[3],*((x,y-1) for x,y in path),w=max(1,width-2))
        self.edge(r[4],*((x,y-width//2+1) for x,y in path))

    def blade(self,r,base,tip,width=4):
        # A tapered facet with a broken glint along the outer bevel.
        x,y=base
        u,v=tip
        l=max(1,math.hypot(u-x,v-y))
        a,b=width*(v-y)/l,width*(x-u)/l
        ox,oy=x+(u-x)*.43,y+(v-y)*.43
        self.plane(r,2,(x-a*.6,y-b*.6),(ox-a,oy-b),(u,v),(ox+a*.7,oy+b*.7),(x+a,y+b))
        self.fill(r[4],(x,y),(ox-a*.75,oy-b*.75),(u+(x-u)*.13,v+(y-v)*.13),(ox,oy))
        self.edge(r[5],(ox-a*.6,oy-b*.6),(u+(x-u)*.17,v+(y-v)*.17))
        self.edge(r[6],(ox,oy),(ox+(u-x)*.11,oy+(v-y)*.11))

    def leaf(self,r,x,y,u,v):
        self.plane(r,2,(x,y),(x+u*.44,y+v*.45-4),(x+u,y+v),(x+u*.62,y+v*.6+3))
        self.fill(r[4],(x+2,y),(x+u*.44,y+v*.45-3),(x+u-2,y+v))
        self.edge(r[5],(x+2,y-1),(x+u*.5,y+v*.5-2))

    def chain(self,r,x,y,n,bend):
        for j in range(n):
            t=round(x+bend*j*j/(n*n))
            a=y+4*j
            if j%2==0:
                self.plane(r,2,(t-2,a),(t,a-2),(t+2,a),(t+2,a+3),(t,a+5),(t-2,a+3))
                self.edge(r[5],(t-1,a),(t,a-1))
            else:
                self.edge(r[0],(t,a),(t+1,a+4),w=3)
                self.edge(r[4],(t,a),(t,a+3))

def growth(p,x,y,f,leaves):
    """Elder Root's outside branch has a reaching claw and an independent crown."""
    r=BARK
    u=x+14+f
    v=y-19+f//2
    p.band(r,10,(0,0),(x-12,y+16),(x,y),(u,v))
    p.joint(r,x-1,y,6)
    p.blade(r,(x-8,y+9),(x+13,y+1),4)
    p.blade(r,(u-5,v+6),(u+6,v-13),4)
    p.band(r,5,(u-8,v+8),(u-15,v-6),(u-12,v-14))
    p.edge(r[5],(x-8,y+10),(x-3,y+7),(x-1,y+8))
    if leaves:
        for i in range(3):
            p.leaf(LEAF,u-12+i*4,v-3-i*2,-10+i*8,-7+i*2)
        p.edge(LEAF[3],(x+2,y),(x+5,y+7),(x+4,y+12))
    else:
        p.blade(r,(u-4,v+4),(u+12,v+3),3)

def wing(p,r,x,y,f):
    """High wrist and uneven membrane scallops, folding back around the elbow."""
    end=x+20+f
    mid=y+19-f
    p.plane(r,2,(1,0),(x-8,y+1),(x,y),(end,mid),(end-13,mid-3),(end-4,mid+14),
            (end-14,mid+9),(end-21,mid+10),(end-24,mid+17),(12,4))
    p.fill(r[3],(x-4,y+4),(x+4,y+6),(end-3,mid-3),(end-13,mid-6))
    p.fill(r[3],(x-6,y+6),(end-14,mid-1),(end-9,mid+10),(end-18,mid+6))
    p.edge(r[1],(end-5,mid+11),(x-4,y+6),(end-20,mid+9),w=2)
    p.edge(r[4],(x-4,y+7),(end-12,mid+6))
    p.band(r,6,(0,0),(x-9,y+3),(x,y),(x+10,y+6),(end,mid))
    p.blade(COPPER,(x-1,y+1),(x+7,y-14),4)
    p.joint(r,x,y,4)

def pennant(p,r,end,tip,slack):
    """Split hem, turned-over lining and a stitched border."""
    j=tip+slack
    p.plane(r,3,(1,0),(14,-13),(32,-9),(end,tip),(end-11,tip+4),(end-3,j+11),
            (end-25,j+6),(end-18,j+15),(21,j+9),(8,8))
    p.fill(r[2],(8,3),(18,-4),(30,-4),(end-7,tip+1),(end-13,tip+2),(end-7,j+8),(26,j+4))
    p.fill(r[4],(12,-7),(19,-11),(29,-9),(23,-8),(20,-6))
    p.edge(r[5],(15,-11),(31,-8),(end-6,tip),(end-13,tip+2))
    p.edge(COPPER[4],(11,4),(24,j+6),(end-22,j+11))
    p.edge(r[0],(24,0),(33,1),(end-14,tip+3))
    p.joint(COPPER,11,0,5)

def paint(b,z,name,role,k):
    pull,pitch,reach=PULL[k],PITCH[k],REACH[k]
    forward=BODY_X[k]
    dy=BODY_Y[k]
    fall=max(0,k-14)
    if fall:
        pitch = min(pitch, 5)
        dy = min(dy, 10 if role==0 else 16)
    def hand(x,y,d=1):
        return Pen(b,x+forward,y+dy,d)
    if name=="slime":
        p=hand(68,99)
        for j in range(3):
            p.leaf(LEAF,j*4,1,-17+21*j+pull,-26-j*4+pitch)
        p.band(BARK,4,(1,0),(2,-21),(10+pull,-33+pitch))
        p.joint(COPPER,10+pull,-33+pitch,4)
    elif name=="wolf":
        p=hand(81,88)
        for j in range(4):
            p.blade(DUSK,(0,3+j*3),(29+j*4+pull//2,-36+j*7+pitch),7)
        p.blade(MOSS,(8,-2),(39+pull//2,-19+pitch),4)
    elif name=="sprout":
        for d in (-1,1):
            p=hand(65,92,d)
            p.band(BARK,5,(0,0),(22,-3),(32+pull,-21+pitch))
            for i in range(3):
                p.leaf(LEAF,26+pull,-14+pitch,6+i*7,-18+i*9)
    elif name in ("harvest_hart","aurora_stag"):
        r=COPPER if name=="harvest_hart" else ICE
        for d in (-1,1):
            p=hand(51,58,d)
            p.band(r,6,(0,0),(19,-24),(35+pull//3,-31+pitch))
            for i in range(3):
                p.blade(r,(13+9*i,-18-i*5),(11+15*i+pull//2,-39-i*4+pitch),4)
                p.leaf(LEAF if r==COPPER else GLASS,18+i*8,-23-i*4,12,pitch-8)
    elif name=="brute":
        p=hand(78,66)
        growth(p,31,-44+pitch,pull//2,True)
        p.chain(COPPER,47,-43+pitch,5,pull)
    elif name=="wisp":
        for d in (-1,1):
            p=hand(65,70,d)
            r=AMETHYST if z=="darkwood" else SEA
            for i in range(3):
                u=34+i*6+pull//2
                v=-34+i*22+pitch
                p.band(r,4,(1,3),(18,v//2),(u,v),(u-7,v-11))
                p.joint(r,u-7,v-11,4-i)
    elif name=="shuttlewidow":
        for d in (-1,1):
            p=hand(71,86,d)
            for i in range(2):
                u=34+9*i+pull//3
                v=-46+i*18+pitch
                p.band(SILK,6,(0,0),(u-14,v+4),(u,v))
                p.blade(MOSS,(u,v),(u+8,v+30+reach),5)
    elif name=="kilnback":
        p=hand(75,77)
        for j in range(4):
            x=-21+j*16
            p.blade(COAL,(x,2),(x+11+pull,-37+pitch+j*3),10)
            p.blade(LAVA,(x+3,1),(x+15+pull,-44+pitch+j*3),4)
    elif name=="marsh_lantern":
        p=hand(54,73)
        for d in (-1,1):
            p=hand(54,73,d)
            p.band(SEA,5,(0,5),(21,-24),(34+pull//2,-31+pitch))
            p.chain(MOSS,34+pull//2,-31+pitch,7,reach//2)
            p.joint(SEA,34+pull//2+reach//2,-1+pitch,6)
    elif name=="bell_keeper":
        p=hand(64,68)
        for j in range(3):
            x=24+j*11
            y=-30-j*7+pitch
            p.band(COPPER,6,(3,6),(x,y+5),(x+3,y))
            p.chain(COPPER,x+3,y,5,reach//2)
            p.joint(COPPER,x+3+reach//2,y+22,6)
    elif name in ("rime_light","shardling"):
        r=ICE if name=="rime_light" else GLASS
        for d in (-1,1):
            p=hand(64,71,d)
            for j in range(3):
                p.blade(r,(3,2+j*4),(22+j*11+pull//2,-42+pitch+j*23),7)
            p.joint(r,38+pull//2,-32+pitch,4)
    elif name=="icebound":
        p=hand(67,73)
        for j in range(5):
            p.blade(ICE,(j*7,8),(-9+j*14+pull//2,-48+j*4+pitch),9)
    elif name=="tide_lancer":
        p=hand(75,70)
        pennant(p,SEA,46,-28+pitch,pull)
        p.blade(CORAL,(0,1),(22+pull,-52+pitch),6)
    elif name=="shoal_ray":
        for d in (-1,1):
            p=hand(64,64,d)
            wing(p,SEA,25,-25+pitch,reach//3)
    elif name=="pearl_nautilus":
        p=hand(54,76)
        for j in range(4):
            x=-35+j*6+pull
            y=-24+j*13+pitch//2
            p.band(CORAL,6,(4,2),(x+9,y-6),(x-4,y),(x-1,y+7))
            p.joint(SEA,x-1,y+7,3)
    elif name=="mirror_echo":
        for d in (-1,1):
            p=hand(64,74,d)
            pennant(p,AMETHYST,43,-14+pitch,reach//2)
            p.blade(GLASS,(4,0),(29+pull,-53+pitch),5)
    elif name=="vesper_moth":
        for d in (-1,1):
            p=hand(62,76,d)
            for j in range(3):
                p.blade(AMETHYST,(3,3),(50-j*6+pull//3,-47+j*31+pitch),10)
                p.joint(GLASS,46-j*6+pull//3,-43+j*31+pitch,4)
    elif name=="thorn_rat":
        p=hand(83,86)
        p.band(RUBY,5,(0,5),(22,-4),(31+pull//2,-19+pitch))
        for j in range(4):
            p.blade(RUBY,(j*8,1-j*4),(6+j*10+pull//2,-23-j*5+pitch),4)
    elif name=="briar_squire":
        p=hand(68,65)
        pennant(p,RUBY,49,-18+pitch,reach//2)
        p.blade(BARK,(8,2),(26+pull,-53+pitch),6)
        for i in range(3):
            p.leaf(LEAF,16+i*3,-24-i*7,12+pull,-8+pitch)
    elif name=="golden_hare":
        p=hand(79,78)
        for j in range(4):
            p.blade(COPPER,(0,3+j*3),(22+j*8+pull//2,-45+j*12+pitch),7)
        p.joint(LEAF,36+pull//2,-31+pitch,5)
    elif z=="wisp_fen" and name=="hound":
        p=hand(78,83)
        for j in range(4):
            p.blade(SEA,(j*4,2),(22+j*6+pull//3,-34+j*5+pitch),6)
            p.leaf(LEAF,16+j*4,-19+j*3,11+pull//3,-11+pitch)
    elif z=="wisp_fen" and name=="golem":
        for d in (-1,1):
            p=hand(65,64,d)
            p.band(MOSS,10,(5,0),(24,-28),(29+pull//3,-40+pitch))
            for j in range(3):
                p.leaf(LEAF,24,-29,6+j*7,-19+j*7+pitch)
            p.joint(SEA,29+pull//3,-41+pitch,6)
    elif z=="wisp_fen" and name=="warlord":
        p=hand(69,60)
        for j in range(3):
            u,v=15+j*11+pull//2,-46+j*4+pitch
            p.band(MOSS,6,(1,6),(u-8,-10),(u,v))
            p.leaf(LEAF,u,v,13,-12)
            p.leaf(SEA,u,v,-13,-10)
            p.chain(SEA,u,v+3,3+j,reach//2)
    elif z=="cinder_spire" and name in ("imp","warlord"):
        p=hand(73,71)
        wing(p,LAVA,28,-34+pitch,reach//3)
        p.chain(COPPER,37,-12+pitch,6,pull//2)
    elif name=="root_boss":
        for d in (-1,1):
            p=hand(65,62,d)
            growth(p,33+(reach//2 if d<0 else -pull//3),-40+pitch,reach//4,True)
            p.blade(BARK,(18,1),(37,5+pitch),5)
            p.leaf(LEAF,29,-36+pitch,16,-7)
            p.leaf(LEAF,25,-30+pitch,14,2)
            p.leaf(LEAF,26,-32+pitch,-13,-5)
    elif name=="matron" and z=="darkwood":
        # Two high scythe legs run above the four weight-bearing pairs.
        for d in (-1,1):
            p=hand(64,68,d)
            u=38+(-reach//4 if d<0 else pull//3)
            v=-66+pitch
            a=u+9+(-pull//3 if d<0 else 0)
            h=v+19+reach//3
            p.band(SILK,8,(0,3),(18,-3),(u,v))
            p.blade(SILK,(21,-12),(21,-35+pitch),4)
            p.joint(SILK,25,-24+pitch//2,5)
            p.blade(SILK,(u-8,v+27),(u+6,v+11),4)
            p.band(SILK,5,(u,v),(a,h))
            p.blade(SILK,(a,h-4),(a+7+reach//3,h+24+pitch//2),4)
            p.blade(SILK,(u-8,v+13),(u+3,v-12),5)
            p.joint(SILK,u,v)
            p.edge(SILK[5],(u-4,v+5),(u-10,v+15))
            p.edge(SILK[4],(a-2,h-2),(a+1,h+3))
            if not fall:
                p.edge(SILK[3],(u-4,v+5),(u-17,v+11),(10,-21))
                p.edge(SILK[3],(u-7,v+11),(u-19,v+14),(14,-14))
    elif name=="matron":
        # Marsh silk bears lanterns, each suspended from a hooked reed.
        for d in (-1,1):
            p=hand(64,69,d)
            y=-78+pitch+(7 if d<0 else 0)
            x=38+reach//4
            p.band(MOSS,6,(0,1),(20,-7),(29,y+15),(x,y),(x+6,y+3))
            p.blade(MOSS,(18,1),(47+reach//2,-32+pitch),6)
            p.leaf(MOSS,26,y+16,-13,-10)
            p.leaf(MOSS,22,y+35,-10,-14)
            p.leaf(MOSS,22,y+41,13,-13)
            p.joint(MOSS,26,y+30,4)
            p.leaf(MOSS,31,y+20,17,-1)
            p.chain(MOSS,x+6,y+5,3,pull//2)
            v=y+21
            a=x+6+pull//2
            p.plane(MOSS,2,(a-6,v),(a-2,v-5),(a+1,v-5),(a+6,v+1),(a+4,v+6),(a,v+11),(a-4,v+6))
            p.fill(MOSS[4],(a-4,v),(a,v-3),(a+4,v+1),(a,v+8),(a-3,v+4))
            p.fill(MOSS[6],(a-3,v),(a+1,v-2),(a+1,v+2),(a-1,v+5))
            p.edge(MOSS[4],(a,v+12),(a-2,v+17))
            p.joint(MOSS,x,y,4)
    elif name=="drake" and z=="ashen":
        # The far wing is seen above the leading shoulder, closing on the exhale.
        p=hand(60,73,-1)
        u,v=23-pull//2,-74+pitch*2
        wing(p,COAL,u,v,reach//3)
        # Lower membrane with a scalloped edge and broken lines of molten light.
        p.plane(COAL,2,(4,-3),(u-10,v+4),(u+10,v+9),(u+26,v+19),(u+17,v+21),(u+28,v+33),
                (u+15,v+33),(u+21,v+44),(u+12,v+41),(u+6,v+44),(4,-4))
        for x,y in [(u+26,v+19),(u+28,v+33),(u+21,v+44)]:
            p.fill(LAVA[2],(u-6,v+8),(x-4,y),(x-14,y+3))
            p.edge(LAVA[3],(u-4,v+12),(x-10,y),(x-14,y+1))
            p.edge(COAL[1],(u-6,v+6),(x-6,y-2),(x,y),w=2)
            p.edge(COAL[4],(u-2,v+6),(x-6,y-4))
        p.band(COAL,4,(3,-3),(u-10,v+11),(u-4,v+4),(u+10,v+8),(u+26,v+19))
        p.joint(COAL,u-4,v+5)
        p.edge(COPPER[4],(2,-32),(u-10,v+15),(u-4,v+6))
        p.blade(COAL,(7,-12),(19+pull//3,-39+pitch),4)
        p.blade(COAL,(7,-6),(21+reach//3,-26+pitch),6)
    elif name=="drake":
        p=hand(56,73)
        # Spire chimneys, riveted at the shoulder and driven by the breath.
        for x,y in [(16,-74),(32,-58),(47,-45)]:
            v=y+pitch
            u=x+pull//2
            p.plane(COAL,2,(x-18,-4),(u-7,v+8),(u-2,v),(u+6,v+7),(u+12,v+26),(x-2,1))
            p.fill(COAL[3],(u-6,v+8),(u-2,v+1),(u+2,v+36),(u-6,v+37))
            p.edge(LAVA[4],(u-3,v+6),(u,v+14),(u-1,v+22))
            p.edge(COPPER[4],(u-6,v+14),(u+5,v+12),w=2)
            p.edge(LAVA[4],(u+3,v+29),(u+1,v+22),(u+6,v+17),(u+4,v+8))
            p.edge(COAL[1],(u-9,v+21),(u-4,v+24),(u,v+24))
            p.plane(COPPER,2,(u-7,v+7),(u-5,v-4),(u+5,v-6),(u+7,v+5),(u-6,v+10))
            p.edge(COPPER[5],(u-6,v-3),(u+3,v-5))
            p.edge(COAL[0],(u-5,v-1),(u+3,v-3),w=2)
            if not fall:
                p.fill(LAVA[3],(u-4,v-3),(u-4,v-9),(u+pull//2,v-16),(u+1,v-9),(u+6,v-11),(u+2,v-5))
                p.edge(LAVA[5],(u-1,v-4),(u+1,v-7),(u,v-10))
    elif name=="skadiir":
        for d in (-1,1):
            p=hand(64,59,d)
            # Fan of overlapping ice splinters bolted to a heavy pauldron.
            for j in (3,2,1,0):
                tip=25+j*10+(reach//4 if d<0 else -pull//3)
                p.blade(ICE,(10+j*3,-1+j*4),(tip,-74+j*22+pitch),8-j)
            p.band(GLASS,7,(13,6),(26,-1),(44,10+pitch//3))
            p.blade(ICE,(31,6),(39,32+pull),6)
            p.joint(COPPER,36,5,5)
    elif name=="vaelora":
        for d in (-1,1):
            p=hand(64,65,d)
            # Four thin ribs stretch a lionfish sail. The leading edge coils.
            ribs=[(17,-75),(43,-59),(58,-36),(60,-6),(49,13)]
            ribs=[(x+reach//5,y+pitch+j*pull//3) for j,(x,y) in enumerate(ribs)]
            for j,((x,y),(u,v)) in enumerate(zip(ribs,ribs[1:])):
                a=(x+u)//2-10
                h=(y+v)//2+3
                p.plane(SEA,3,(0,2),(x,y),(a,h),(u,v))
                p.fill(SEA[2],(5,1),(a-2,h+2),(u-5,v+1))
                p.edge(SEA[5],(x-3,y+6),(a,h+2),(u-5,v+2))
                p.band(CORAL,3,(8,0),(x//2,y//2-3),(x,y))
                p.edge(SEA[4],(x//2+2,y//2),(u//2,v//2-2))
                p.joint(COPPER,x//2,y//2-3,3)
            p.band(CORAL,3,(7,2),ribs[-1])
            p.edge(CORAL[5],ribs[0],(ribs[0][0]+2,ribs[0][1]+6))
    elif name=="orren":
        # A hinged frame breaks into unequal reflecting panes on the recoil.
        for d in (-1,1):
            p=hand(64,56,d)
            x=52+reach//3
            y=-24+pitch
            p.band(GLASS,5,(6,18),(42,23),(x,3),(x-2,y),(12,-53+pitch))
            for j,(u,v,r) in enumerate([(14,-60,9),(35,-49,10),(x,-17,7),(x-4,9,6)]):
                v+=pitch+j*pull//3
                if k==12: u+=5
                p.plane(GLASS,2,(u-r,v-4),(u+3,v-r-9),(u+r,v),(u-4,v+r+7))
                p.fill(AMETHYST[4],(u-r+2,v-4),(u+3,v-r-6),(u-4,v+r+3))
                p.fill(GLASS[4],(u-2,v+3),(u+3,v-r-4),(u+r-2,v))
                p.edge(GLASS[6],(u-r+2,v-4),(u+2,v-r-6))
                p.edge(GLASS[5],(u-4,v+1),(u+3,v-3))
    elif name=="aldren":
        for d in (-1,1):
            p=hand(64,57,d)
            growth(p,31+reach//4,-30+pitch,reach//4,False)
            pennant(p,RUBY,53+reach//2,13+pitch,5+pull//3)
            p.chain(COPPER,34,11,6-fall,pull)
            p.blade(COPPER,(22,3),(43,1+pitch),5)

    elif name=="boar_elite":
        p=hand(54,76,-1)
        p.band(BARK,8,(0,-5),(17,-1),(27,7),(39,7+pitch),(44,-2+pitch))
        p.blade(COPPER,(39,10+pitch),(45+reach//3,-10+pitch),4)
        p.edge(COPPER[6],(29,6+pitch),(36,5+pitch),(40,3+pitch))
        p=hand(64,68)
        for j in range(3):
            p.blade(LEAF,(4+j*9,-3+j*5),(9+j*16+pull,-51+pitch+j*16),7)
    elif name=="warden" and z=="darkwood":
        for d in (-1,1):
            p=hand(68,55,d)
            x=29+(reach if d<0 else -pull)//3
            p.band(DUSK,5,(1,1),(18,-9),(x,-31+pitch),(x+8,-32+pitch))
            p.blade(BARK,(x,-26+pitch),(x+12,-42+pitch),5)
            p.blade(SILK,(17,-8),(x+9,-21+pitch),4)
            p.blade(BARK,(16,-9),(x-10,-30+pitch),4)
            p.leaf(LEAF,x-4,-23+pitch,12,-2)
    elif name=="warden":
        p=hand(72,59)
        # Reeds bow beneath two beads of fen light.
        for j in range(4):
            u,v=15+j*8+pull//2,-44+j*10+pitch
            p.band(MOSS,4,(3,6),(15,0),(u-6,v+11),(u,v))
            p.leaf(MOSS,u-9,v+18,15,-9)
            p.leaf(LEAF,u-9,v+23,-9,-11)
            p.joint(MOSS,u,v,5)
            p.edge(MOSS[6],(u-1,v),(u,v+2))
            if j%2==0:
                p.chain(COPPER,u+3,v+3,4,0)
                p.blade(MOSS,(u+3,v+17),(u+6,v+31),4)
    elif name=="warlord":
        p=hand(71,59)
        pennant(p,LAVA,49+reach//3,3+pitch,3-pull//3)
        p.band(COAL,5,(4,2),(22,-19),(21+pull,-38+pitch))
        p.blade(COPPER,(21,-27),(22+pull,-48+pitch),4)
        p.joint(COPPER,22,-19,5)
        p.chain(COPPER,29,-1,6,pull)
    elif name=="golem":
        p=hand(63,57)
        for x,y in [(-23,-35),(-4,-39),(28,-32)]:
            v=y+pitch
            u=x+pull//3
            p.plane(COAL,3,(x-8,8),(u-8,v+8),(u-3,v-4),(u+4,v-5),(u+10,v+4),(x+4,10))
            p.fill(COAL[1],(x+2,6),(u+3,v-2),(u+9,v+4),(x+4,8))
            p.edge(LAVA[4],(u-3,v-2),(u+2,v+6),(u-3,v+14),(u,v+20),w=2)
            p.edge(COAL[5],(u-8,v+9),(u-3,v-3),(u+3,v-4))
            p.edge(COPPER[5],(u-2,v),(u+1,v+5))
    elif name=="pass_guard":
        p=hand(67,55)
        # The pass-guard's shouldered buckler is cut from blue ice.
        x=32+pull//2
        y=-5+pitch
        p.plane(ICE,2,(1,15),(12,y-10),(x,y-11),(x+10,y-4),(x+7,y+16),(x-4,y+29),(14,20))
        p.band(GLASS,4,(x-14,y-6),(x,y-10),(x+8,y-5),(x+6,y+14),(x-4,y+28))
        for j in (0,1,2):
            p.blade(ICE,(13+j*4,4+j*5),(x+j*7,-35+j*9+pitch),5)
        p.joint(COPPER,x,y+7,5)
    elif name=="reef_warden":
        p=hand(70,60)
        # Nautical diving helmet with a curved vent, flukes and looped hose.
        p.band(SEA,8,(5,-18),(21,-24),(35,-15+pitch),(39,9+pitch),(23,19),(8,18))
        p.edge(COPPER[4],(21,-26),(28,-23+pitch),(33,-15+pitch))
        p.plane(COPPER,2,(12,-25),(26,-28),(30,14),(25,23),(14,21))
        for j in range(3):
            p.band(COPPER,4,(12,-18+j*13),(28,-19+j*13))
        p.joint(SEA,24,1,6)
        p.blade(CORAL,(18,-14),(26+pull//2,-43+pitch),5)
        p.blade(CORAL,(27,-5),(40+pull//2,-26+pitch),4)
    elif name=="veil_knight":
        p=hand(67,61)
        x=31+pull//2
        y=-14+pitch
        p.plane(GLASS,2,(5,-10),(21,y-11),(x+9,y-7),(x-1,y),(x-6,y+14),(x+4,y+25),(x+8,y+28),(17,26),(8,17))
        p.edge(GLASS[5],(11,-13),(21,y-9),(x+5,y-6),(x-3,y+1))
        p.edge(AMETHYST[4],(x-3,y+2),(x-9,y+15),(x+3,y+26),w=2)
        p.joint(AMETHYST,x-9,y-2,5)
        p.blade(GLASS,(19,-14),(36+pull,-42+pitch),5)
    elif name=="gallows_knight":
        p=hand(61,56)
        pennant(p,RUBY,46+reach//3,-7+pitch,10)
        p.band(BARK,6,(9,16),(22,-32),(41,-27+pitch))
        p.chain(COPPER,36,-30+pitch,4,pull)
        p.blade(COPPER,(36+pull,-17+pitch),(39+pull,1+pitch),5)
    elif name=="boar":
        p=hand(50,85,-1)
        p.band(BARK,6,(0,0),(14,8),(29,9+pitch))
        p.blade(COPPER,(26,9+pitch),(34+reach//4,-7+pitch),4)
        p.edge(COPPER[6],(20,7+pitch),(28,6+pitch))
        p=hand(69,78)
        for j in range(3):
            p.blade(BARK,(2+j*4,j*3),(13+j*8+pull,-32+j*8+pitch),5)
    elif name=="spider":
        for d in (-1,1):
            p=hand(66,94,d)
            x=27+reach//3
            y=-28+pitch
            p.band(DUSK,4,(0,1),(12,-4),(x,y),(x+7,y+5))
            p.blade(DUSK,(x+6,y+3),(x+11,y+25+pull//2),3)
            p.joint(SILK,x,y,3)
    elif name=="hound":
        p=hand(62,78)
        if z=="ashen":
            for j in range(4):
                p.blade(LAVA,(j*7,-4+j*2),(8+j*10+pull//2,-33+j*7+pitch),4)
        else:
            p.chain(COPPER,23,-12,7-fall,pull)
            p.blade(COAL,(10,-4),(22+pull,-34+pitch),6)
            p.band(COAL,5,(6,-1),(28+pull//2,-15+pitch))
            p.blade(COPPER,(19,-3),(36+pull,-24+pitch),4)
            p.joint(COPPER,28+pull//2,-15+pitch,5)
    elif name=="imp":
        wing(hand(62,81,-1),MOSS,27,-37+pitch,reach//3)
    elif name=="firn_wolf":
        p=hand(75,90)
        p.band(ICE,8,(2,-2),(18,-3),(30,-9+pitch),(32+pull//2,-21+pitch))
        p.blade(ICE,(27,-13+pitch),(40+pull//2,-39+pitch),6)
        p.blade(GLASS,(21,-9+pitch),(20+pull,-33+pitch),5)
    elif name=="reef_crab":
        for d in (-1,1):
            p=hand(64,90,d)
            x=27+reach//4
            y=-9+pitch
            p.band(CORAL,4,(0,1),(15,-3),(x,y))
            p.blade(CORAL,(x-2,y),(x+12,y-12+pull//2),5)
            p.blade(COPPER,(x-1,y),(x+9,y-18-pull//3),4)
            p.joint(CORAL,x-1,y,4)
    elif name=="glass_fox":
        p=hand(78,89)
        for j,r in enumerate((GLASS,AMETHYST)):
            u=19+16*j+pull//2
            v=-16+13*j+pitch
            p.band(r,7,(1,3),(10+j*5,5+j*3),(u,v))
            p.blade(r,(u-6,v+4),(u+4,v-22+pull//2),7)
    elif name=="wake_crow":
        for d in (-1,1):
            p=hand(63,72,d)
            for j in range(4):
                p.blade(DUSK,(4,-6+j*4),(46-j*4+reach//2,-34+j*11+pitch*2),6)
            p.blade(COPPER,(3,3),(19,-14+pitch),3)

def cut(z,name,role,windup,contact,clips,temp):
    layers=[]
    for i in range(18):
        brush=Drawing(160,160).cel("ink",0)
        paint(brush,z,name,role,i)
        l,t,r,b=brush.image.getbbox()
        assert min(l,t)>=2 and r<=158 and b<=153,(z,name,i,l,t,r,b)
        layers.append(brush.image)
    # Hold a single even crop across the 18 drawings, including the ground pivot.
    l,t,r=80,152,80
    for layer in layers:
        x,y,u,_=layer.getbbox()
        l,t,r=min(l,x),min(t,y),max(r,u)
    l,t,r=l-l%2-2,t-t%2-2,r+r%2+2
    w,h=r-l,156-t
    pivot=(80-l,152-t)
    clip=z+"-"+name
    doc=Drawing(w,h,count=18,clip=clip,ms=100,pivot=pivot)
    attack=[dt for m in clips["attack"] for dt in (m//2,m-m//2)]
    # Enemy death is sampled over four evenly-spaced keys by animateProduction.
    timings=clips["idle"]+attack+clips["hit"]+[90]*4
    assert len(timings)==18
    for k,layer in enumerate(layers):
        doc.frames[k].ms=timings[k]
        doc.frames[k].sockets.update({"feet":pivot})
        doc.cel("ink",k).image.paste(layer.crop((l,t,r,156)))
    location=temp/clip
    meta=export(doc,location,columns=6,godot=False)["clips"][doc.clip]
    assert list(meta["pivot"])==list(pivot)
    assert [f["ms"] for f in meta["frames"]]==timings
    path=location/meta["sheets"]["paint"]
    out=Image.open(path).convert("RGBA")
    assert out.size==(w*6,h*3)
    assert not sum(out.getchannel("A").histogram()[1:-1])
    for n,f in enumerate(meta["frames"]):
        x,y,cw,ch=f["rect"]
        assert out.crop((x,y,x+cw,y+ch)).tobytes()==doc.cel("ink",n).image.tobytes()
    # Pixi coordinates are relative to the feet and expressed in logical pixels.
    def local(p):
        return [round((p[0]-64)/2),round((p[1]-120)/2)]
    cfg=dict(region=z,sprite=name,width=w,height=h,anchorX=pivot[0],anchorY=pivot[1],
             windup=local(windup),contact=local(contact))
    return cfg,path

def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--ship",action="store_true")
    mode.add_argument("--preview",action="store_true")
    args=parser.parse_args()
    base=ROOT/"artifacts/finish/realm"
    base.mkdir(exist_ok=True,parents=True)
    temp=Path(tempfile.mkdtemp(dir=base))
    app=ROOT/"apps/mobile"
    art=app/"public/art/realm-gestures"
    ts=app/"src/art/realmCuts.ts"
    if args.preview:
        art=temp/"png"
        ts=temp/"realmCuts.ts"
    if args.preview or args.ship:
        art.mkdir(exist_ok=True,parents=True)
    source="""import {refinedEnemyActors} from './apps/mobile/src/art/refinedEnemies.ts';
console.log(JSON.stringify(Object.fromEntries(Object.entries(refinedEnemyActors).map(([name,a])=>
  [name,Object.fromEntries(Object.entries(a.animations).map(([pose,clip])=>[pose,clip.ms]))]))));"""
    actors=json.loads(subprocess.check_output(
        ["node","--import","tsx","--input-type=module","-e",source],cwd=ROOT,text=True))
    lines=["// Generated with python -B tools/art/realm-gestures.py --ship.",
           "export const realmCuts = ["]
    for z,group in REALMS.items():
        for role,(name,windup,contact) in enumerate(group):
            cfg,path=cut(z,name,role,windup,contact,actors[name],temp)
            lines.append("  "+json.dumps(cfg,separators=(",",":"))+",")
            dest=art/(z+"-"+name+".png")
            if args.preview or args.ship:
                dest.write_bytes(path.read_bytes())
            with Image.open(dest) as disk, Image.open(path) as source:
                assert disk.mode=="RGBA" and disk.size==source.size and disk.tobytes()==source.tobytes(),dest
    lines.append("] as const;")
    code="\n".join(lines)+"\n"
    if args.preview or args.ship:
        ts.write_text(code,encoding="utf-8")
    assert ts.read_text(encoding="utf-8")==code
    print(f"{len(lines)-3} atlases × 18 keys verified, proofs in {temp}")

if __name__=="__main__":
    main()
