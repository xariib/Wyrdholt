"""Twenty-four Delve actors. Native two-texel cells. Motion follows five attack beats.

python -B tools/art/delve-actors.py [--ship | --check] [--proof PATH]
"""
import argparse
import math
from pathlib import Path
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art"
INK, EDGE, SLATE = "#111926", "#222740", "#404461"
ASH, OAK, RUST, BRASS = "#392434", "#68333a", "#995040", "#cb7c48"
GOLD, LIGHT, WHITE = "#f4ad52", "#ffcf70", "#fff4b6"
SEA = "#4d97c4"
POOL, TIDE, WASH, ICE, GLASS = "#1d3145", "#22536a", "#33899b", "#79d7d1", "#d9ffff"
COAL, SUN = "#871f32", "#ffec82"
FERN = "#3a5549"
WINE = "#702039"
GREEN, MINT = "#338462", "#efffa9"
BLUE, PINK = "#544688", "#fcceff"
BLOOD, BLUSH = "#ac294a", "#ff8c79"
STEEL, SILVER = "#7189ac", "#c5e1f1"
GRAY, SNOW, SKY = "#6883b3", "#f7f3e8", "#86d9f3"
LIME, MOSS, LEAF = "#c4de67", "#72863b", "#9db251"
RED, FIRE, MAGMA, LAVA = "#bc3032","#ffe37f","#ff7839","#e44621"
ORCHID, IRIS, LILAC, MAUVE = "#faa8fe","#c37be6","#a89fea","#7566aa"
DELVES = ("forgotten_watch","silent_kiln","drowned_lanterns","broken_crown",
          "white_silence","city_below","mirror_kingdom","first_root")
KINDS = ("scout","guard","boss")
# Cloak shadow, weave, facing, rim and light. The guardian's own ink always stays dark.
DYES = (
    ("#252631","#2d5542","#57824d","#b5ca65","#e7ffc7"),
    ("#3b1b2b","#893329","#d35c29","#ffa838","#fff396"),
    ("#1e2c36","#235061","#218786","#79cfab","#daffbc"),
    ("#371628","#7d1631","#c23c36","#ed8b41","#ffdc84"),
    ("#182539","#245286","#4b9fc5","#9de4ee","#ffffff"),
    ("#1a1b37","#43406e","#496db6","#6cd4db","#e6ffec"),
    ("#28213b","#66396e","#a356aa","#fc9bdf","#fff5fd"),
    ("#301c2d","#613340","#936844","#e6ae4b","#fff19c"),
)
# Four breaths, wind-up, load, contact, follow-through, recover, hit/settle, four gravity beats.
DX = (0,0,-1,-1,2,4,-5,-4,0,6,2,5,7,5,3)
DY = (0,-2,-1,1,3,-2,3,6,1,2,1,7,15,20,23)
FLOAT = (0,-3,-5,-2,1,-7,-2,1,1,0,1,7,14,20,25)
SWING = (0,-1,-1,0,-4,-9,12,10,3,-4,-2,-5,-5,-5,-4)


def spark(b,x,y,c=LIGHT,radius=1):
    b.line(c,(x-radius,y),(x+radius,y))
    b.line(c,(x,y-radius),(x,y+radius))
    b.dot(GLASS,(x,y))


def jewel(b,x,y,w,h,body,gem,rim):
    b.poly(body,(x-w,y),(x,y-h),(x+w,y),(x,y+h))
    b.poly(gem,(x-w+1,y),(x,y-h+1),(x,y+h-1))
    b.line(rim,(x-w+1,y),(x,y-h+1),(x+w-1,y))
    b.line(rim,(x,y),(x,y+h-1))
    b.dot(GLASS,(x,y-h+1))


def plate(b,points,base,edge,width=2):
    b.line(INK,*points,points[0],width=width+3)
    b.poly(base,*points)
    b.line(edge,*points[:3],width=width)


def trace(b,points,cols,n=7):
    b.line(INK,*points,width=n+4)
    b.line(cols[0],*points,width=n)
    b.line(cols[1],*[(x-1,y-1) for x,y in points],width=max(1,n-3))
    b.line(cols[2],*[(x-2,y-2) for x,y in points],width=max(1,n//4))


def light(b,x,y,c):
    b.ellipse(INK,x-3,y-3,x+3,y+3)
    b.ellipse(c,x-2,y-2,x+2,y+2)
    b.dot(GLASS,(x,y-1),(x-1,y))


def wing(b,x,y,k,v,z,f,c):
    # The leading edge is a strut. Membrane tips lag the wrist by one key.
    u=x+k*(22-abs(v)//2)
    a=x+k*27
    w=y+v
    tip=y+(v+z)//2+2
    if f>11:
        u=x+k*(14+f-11)
        a=x+k*(23-f+11)
        w=y+max(-22,-7-f+11)
        tip=w+4
    if c==1:
        points=[(x,y),(u,w-4),(a,tip),(a-k*5,tip+3),(a-k*4,tip+8),
                (a-k*12,tip+8),(u-k*8,w+13),(x+k*4,y+11)]
        plate(b,points,WINE,BRASS)
        b.line(RED,(u,w-2),(x+k*12,y+4),(x+k*7,y+6),width=2)
        b.line(BLUSH,(u,w-3),(a-k*5,tip+1))
        b.line(GOLD,(x,y),(u,w-4))
    else:
        body,edge,lip=DYES[c][1:4]
        points=[(x,y+5),(u-k*5,w-7),(a,tip-6),(a-k*5,tip+10),(x+k*4,y+10)]
        plate(b,points,body,lip)
        b.poly(edge,(x+k*6,y+4),(u-k*4,w-2),(a-k,tip-4),(a-k*6,tip+6))
        b.line(lip,(x+k*5,y+5),(a-k*2,tip-3))
        if c==2:
            b.ellipse(INK,a-k*7-4,tip-3,a-k*7+4,tip+5)
            light(b,a-k*7,tip+1,FIRE)
            b.ellipse(body,x+k*10-6,y+7,x+k*10+6,y+17)
            b.line(ICE,(x+k*10,y+9),(x+k*12,y+13))
        else:
            b.line(PINK,(a-k*4,tip-5),(u-k*6,w+6),(x+k*14,y+3))
            jewel(b,x+k*10,y+9,4,10,BLUE,IRIS,PINK)
            b.line(LILAC,(x+k*4,y+4),(x+k*9,y+8))


def flying(b,f,c,d):
    x=63+DX[f]-SWING[f]//2
    y=74+FLOAT[f]
    wave=(-7,-14,0,12,9,-18,-2,14,3,-8,3,3,4,5,6)
    u=wave[f]
    v=wave[f-1 if f else 3]
    for k in (1,-1):
        wing(b,x,y,k,u,v,f,c)
    glow=d[4]
    # The body turns its sternum left to expel a small bolt.
    b.ellipse(INK,x-10,y-6,x+9,y+18)
    b.ellipse(d[1],x-8,y-5,x+7,y+16)
    for n in (5,10,15):
        b.line(d[2],(x-6,y+n-1),(x,y+n+1),(x+6,y+n-1),width=2)
    for k in (-1,1):
        if c==1:
            b.poly(RUST,(x+k*5,y),(x+k*12,y-17),(x+k*8,y+1))
            b.line(GOLD,(x+k*5,y),(x+k*12,y-17))
        else:
            v=y-13+(1 if f%2 else 0)
            b.line(INK,(x+k*2,y),(x+k*8,v),(x+k*15,v-2),width=3)
            b.line(d[3],(x+k*2,y),(x+k*8,v),(x+k*15,v-2))
            b.dot(glow,(x+k*16,v-2))
    t=x-4-SWING[f]//4
    b.ellipse(INK,t-10,y-9,t+9,y+4)
    b.line(d[2],(t-9,y-4),(t-5,y-8),(t+5,y-8),(t+8,y-4),width=2)
    for a in (-7,2):
        b.line(d[3],(t+a,y-4),(t+a+3,y-3),width=2)
        b.dot(glow,(t+a+1,y-3))
    if c==1:
        b.poly(BRASS,(t-5,y+6),(t+3,y+6),(t+6,y+14),(t-8,y+14))
        b.line(GOLD,(t-4,y+6),(t-6,y+13),(t+4,y+13))
        b.dot(WHITE,(t,y+15))
    else:
        jewel(b,x-1,y+8,5,7,d[1],d[3],glow)
    if f in (4,5,6,7):
        a=(10,15,17,18)[f-4]
        jewel(b,x-a,y+3,4,6,d[1],d[3],glow)
        spark(b,x-a,y+2,glow,2)


def runner(b,f,c,d):
    fox=c==4
    x=65+DX[f]-(3 if f==6 else 0)
    y=93+DY[f]//2
    y=min(101,y)
    if f in (6,7): y-=2
    # Left forepaw kicks outward, hind heels stay anchored in the lunge.
    for k in (1,-1):
        u=x+k*9
        toe=65+k*12-(8 if k<0 and f in (6,7) else 0)
        trace(b,[(u,y+3),(u-k*3,111),(toe,115)],d[1:4],4)
        b.line(INK,(toe-4,119),(toe+2,119))
        b.line(d[3],(toe-4,117),(toe+1,117),width=2)
    # Tail follows the spine, with a different end mass and path for each creature.
    lift=(0,2,3,1,-2,5,8,6,2,-3,0,-4,-6,-8,-10)[f]
    if fox:
        plate(b,[(x+6,y+5),(x+11,y-11),(x+25,y-18-lift),(x+22,y+3),(x+15,y+9)],d[2],d[3])
        b.poly(SNOW,(x+13,y-12),(x+24,y-17-lift),(x+22,y-11),(x+19,y-5))
        b.line(GRAY,(x+13,y+1),(x+18,y-5))
    elif c==3:
        trace(b,[(x+8,y+1),(x+19,y+6),(x+23,y+2),(x+24,y-10-lift),(x+17,y-13-lift)],(OAK,BRASS,GOLD),3)
    else:
        for i in range(3):
            u=x+6+i*6
            b.line(OAK,(x+4,y),(u,y-12-lift),(u+3,y-15-lift),width=4)
            b.line(GOLD,(x+4,y),(u,y-12-lift),(u+3,y-15-lift))
            b.line(LIME,(u,y-13-lift),(u+1,y-19-lift))
    b.ellipse(INK,x-17,y-10,x+14,y+12)
    b.ellipse(d[1],x-15,y-8,x+13,y+10)
    if c==3:
        b.ellipse(RUST,x-8,y-10,x+12,y+5)
        b.ellipse(BRASS,x-7,y-10,x+10,y-2)
        b.line(GOLD,(x-8,y-6),(x+1,y-9),(x+9,y-7))
    b.line(d[3],(x-7,y-6),(x+6,y-8),(x+11,y-4),width=3)
    # Rear foot and nearer paw turn through the strike on separate keys.
    u=x-8-SWING[f]//2
    v=116 if f not in (5,6,7) else (103,100,111)[f-5]
    trace(b,[(x+5,y+6),(x+10,110),(x+4,115)],d[1:4],6)
    trace(b,[(x-5,y),(x-2,y+7),(u-4,min(v,115))],d[1:4],5)
    b.line(d[4],(u-8,v+1),(u-4,v+1),width=2)
    u=x-12-SWING[f]//3
    v=y-2+(4 if f in (6,7) else 0)
    if c==3:
        b.ellipse(INK,u-6,v-18,u+10,v-2)
        b.ellipse(BRASS,u-4,v-16,u+8,v-3)
        b.ellipse(BLOOD,u-2,v-13,u+6,v-5)
    else:
        plate(b,[(u-5,v-2),(u-5,v-15),(u+3,v-8),(u+8,v-16),(u+7,v+1)],d[1],d[3])
    plate(b,[(u-13,v+3),(u-6,v-6),(u+4,v-8),(u+9,v),(u+6,v+7),(u-5,v+9)],d[2],d[3])
    b.line(d[4],(u-11,v+4),(u-2,v+7),(u+5,v+3),width=2)
    b.line(INK,(u-12,v+3),(u-10,v+4),width=3)
    light(b,u-4,v,d[4])
    b.line(INK,(u-8,v-3),(u-3,v-2),(u,v-4))
    if c==3:
        b.poly(BRASS,(u-18,v+5),(u-10,v),(u-4,v+5))
        b.line(SILVER,(u-14,v+4),(u-7,v+1))
        b.line(PINK,(u-14,v+4),(u-5,v+6))
    if f in (5,6,7): b.line(INK,(u-10,v+5),(u-5,v+4),width=2)
    if c==0:
        jewel(b,u+7,v+7,4,7,TIDE,ICE,GLASS)
        b.poly(LEAF,(u+6,v-8),(u+6,v-23),(u+12,v-15))
        b.line(LIME,(u+6,v-8),(u+6,v-22),(u+11,v-14))
    if fox:
        b.line(SNOW,(u-8,v+6),(u,v+9),(u+10,v+7),width=3)
        b.line(GRAY,(u+6,v),(u+11,v+6),(u+9,v+12))
        b.line(SNOW,(u+6,v-10),(u+8,v-16))
    if c==3:
        b.line(GOLD,(x+4,y-8),(x+3,y+6),width=3)
        b.dot(BRASS,(x+6,y),(x+8,y+1))


def woodling(b,f,d):
    x=66+DX[f]
    y=87+DY[f]//2
    for k in (-1,1):
        a=65+k*10
        b.line(INK,(x+k*3,y+8),(a,110),(a-3,117),width=7)
        b.line(RUST,(x+k*3,y+8),(a,110),(a-3,117),width=4)
        b.line(GOLD,(a,113),(a-7,118))
        b.line(INK,(a-8,119),(a+2,119))
        z=x+k*(18+SWING[f]//2)
        v=y-7+k*SWING[f]
        trace(b,[(x,y+8),(x+k*16,y+13),(z,v)],d[1:4],4)
        for n in (-5,1,6):
            b.line(d[2],(z,v),(z+n,v-6),width=2)
            b.dot(d[4],(z+n,v-7))
    plate(b,[(x-13,y-12),(x-3,y-9),(x+12,y-17),(x+10,y+11),(x+3,y+18),(x-11,y+13)],d[1],d[3])
    for j in range(3):
        v=x-9+j*8
        b.line(d[2],(v,y-7),(v+1,y+7),(v-1,y+11),width=3)
    b.line(INK,(x-11,y-3),(x+5,y-3),width=4)
    for u in (-8,2): light(b,x+u,y-3,d[4])
    b.line(INK,(x-9,y+6),(x-3,y+8),(x+1,y+5))
    jewel(b,x-1,y+13,3,4,INK,GOLD,d[4])
    for j,k in enumerate((-1,1,-1)):
        u=x-10+j*10
        v=y-12-(3 if j==1 else 0)
        b.line(GREEN,(u,v),(u+k*3,v-8),(u+k*8,v-10),width=3)
        b.poly(LEAF,(u+k*3,v-8),(u+k*15,v-13),(u+k*9,v-6))
        b.line(LIME,(u+k*4,v-8),(u+k*14,v-13))


def serpent(b,f,d,large):
    # A two-bend spine coils back around the tail. Jaw and gill recoil lag behind.
    sway=(0,2,1,-2,-4,-7,4,5,0,-6,-2,-3,-5,-4,-4)[f]
    x=66+DX[f]
    y=(43+DY[f] if large else 88+DY[f]//2)
    u=62-(20 if large else 10)-SWING[f]//2+DX[f]
    span=31 if large else 15
    far=100 if large else 82
    tail=28 if large else 51
    path=[(tail,95+sway),(tail+4,104),(x,107),(far,95),(far-3+sway,y+25),(x+15,y+7),(u,y)]
    if not large:
        path=[(tail,104+sway),(64,113),(79,109),(84+sway,101),(78,y),(u,y)]
    for j,(a,h) in enumerate(path[:4]):
        b.poly(INK,(a-4,h),(a-8,h-span),(a+10,h-span//2),(a+10,h+5))
        b.line(d[3],(a-5,h-3),(a-7,h-span+1),(a+8,h-span//2+1),width=2)
    for j,p in enumerate(path[1:]):
        r=(8+j*4 if large else 4+j*2)
        trace(b,[path[j],p],d[1:4],r)
        a,h=p
        b.ellipse(d[1],a-r//2,h-r//2,a+r//2,h+r//2)
        b.line(d[3],(a-r//3,h-r//3),(a-1,h),(a+r//3,h-r//3),width=2)
    if large:
        b.ellipse(INK,43,102,83,119)
        b.ellipse(d[1],43,103,81,117)
        b.line(d[2],(44,110),(62,114),(78,112),width=5)
        for j in range(5):
            a=45+j*8
            b.line(d[3],(a,107),(a+4,111),(a+8,108),width=2)
        # Frilled gills and bony head. Forejaw swings from its far hinge.
        y+=2
        for j in range(4):
            a=u+22+j*6
            v=y+3+j*5
            plate(b,[(a,v),(a+16,v-25),(a+21,v-13),(a+14,v+4)],d[2],d[3])
            b.line(d[4],(a+6,v-3),(a+16,v-20))
        plate(b,[(u-25,y-1),(u-11,y-16),(u+14,y-20),(u+25,y-12),(u+27,y+7),(u+14,y+16),(u-20,y+10)],d[1],d[3])
        b.poly(d[2],(u-22,y),(u-8,y-11),(u+14,y-17),(u+6,y-1),(u-2,y+5))
        b.line(d[3],(u-20,y),(u-7,y-14),(u+5,y-17),width=3)
        for j in range(3):
            a=u+1+j*8
            b.line(BLUE,(a,y-16),(a+3,y-26),(a+9,y-30),width=5)
            b.line(SKY,(a,y-17),(a+3,y-26),(a+9,y-30),width=2)
        for j in range(2):
            a=u-5+j*13
            b.ellipse(INK,a-5,y-11,a+5,y+1)
            light(b,a,y-5,MAGMA)
            b.line(d[4],(a-7,y-13),(a-1,y-10),(a+6,y-14),width=2)
        gape=(5,6,6,4,10,19,3,4,7,9,8,7,6,3,3)[f]
        b.poly(INK,(u-24,y+4),(u+8,y+7),(u+14,y+9),(u-18,y+11+gape))
        plate(b,[(u-19,y+10+gape),(u+12,y+5),(u+6,y+14),(u-13,y+15+gape)],d[1],d[3])
        for j in range(6):
            a=u-22+j*5
            b.poly(SILVER,(a,y+4),(a+4,y+5),(a+2,y+9+(j%2)*3))
            b.line(GLASS,(a,y+4),(a+1,y+8))
        for j in range(3):
            b.line(ICE,(u+12,y+j*4),(u+19,y-5+j*4),width=2)
        b.line(ICE,(u-17,y),(u-26,y-3),(u-29,y-12),(u-27,y-16),width=2)
        light(b,u-27,y-16,d[4])
    else:
        b.line(INK,(60,119),(67,119))
        plate(b,[(u-15,y-2),(u-5,y-9),(u+6,y-7),(u+10,y+5),(u-12,y+6)],d[2],d[3])
        b.line(INK,(u-13,y+1),(u-3,y+3),(u+4,y),width=3)
        b.poly(SNOW,(u-12,y+2),(u-10,y+8),(u-8,y+2))
        light(b,u-5,y-4,FIRE)
        b.line(d[3],(u+6,y-4),(u+15,y-12),(u+14,y-6))
        b.line(d[3],(u+4,y-6),(u+8,y-11),(u+6,y-16))
        light(b,u+6,y-16,SKY)


def scout(b,f,c,d):
    if c in (0,3,4): runner(b,f,c,d)
    elif c in (1,2,6): flying(b,f,c,d)
    elif c==5: serpent(b,f,d,False)
    else: woodling(b,f,d)


def visor(b,x,y,c,d,boss):
    shadow,base,field,edge,glow=d
    # Diving bell, shell crest, gate helm and bark mask follow the same brow line.
    r=14 if boss else 11
    if c==2 and not boss:
        for i,col in ((16,INK),(14,BRASS),(12,RUST),(10,TIDE),(8,POOL)):
            b.ellipse(col,x-i,y-i,x+i,y+i)
        b.line(GOLD,(x-12,y-6),(x-7,y-12),(x,y-13),width=2)
        for u in (-5,0,5):
            b.line(BRASS,(x+u,y-8),(x+u,y+8))
        b.line(ICE,(x-8,y+1),(x+4,y+1),width=2)
        b.line(WASH,(x+3,y-2),(x+7,y-5))
        b.line(BRASS,(x+6,y+13),(x+13,y+4),(x+18,y+15),width=3)
        return
    if c in (4,6,2):
        plate(b,[(x-r-3,y-4),(x-r+6,y-r),(x+r+2,y-r+2),(x+r+5,y+7),
                 (x+r-4,y+r),(x-2,y+r),(x-r-2,y+5)],base,edge)
        b.poly(INK,(x-r+1,y-4),(x-4,y-r+5),(x+r-3,y-2),(x+4,y+r),(x-r+3,y+6))
        if c==6:
            b.poly(LILAC,(x-r+1,y-6),(x-2,y-9),(x+r-5,y),(x-2,y+r),(x-r+4,y+5))
            b.poly(SNOW,(x-r+1,y-6),(x-2,y-9),(x-2,y+r),(x-r+4,y+5))
            b.line(BLUE,(x-1,y-8),(x-5,y+1),(x+1,y+4),(x-2,y+r))
            b.ellipse(INK,x-r+4,y-4,x-5,y+1)
            b.ellipse(INK,x,y-3,x+5,y+2)
            b.line(BLOOD,(x-8,y+4),(x-4,y+6),(x+1,y+5))
        elif c==4:
            b.line(SILVER,(x-r+1,y),(x-r+6,y-r+2),(x+8,y-r+3),width=3)
            b.line(d[3],(x+6,y-6),(x+13,y+8),(x+6,y+22),width=3)
            b.line(SNOW,(x+13,y+5),(x+13,y+19))
            b.line(ICE,(x+14,y+7),(x+18,y+17))
            b.line(WASH,(x-13,y+4),(x+2,y+7),width=4)
        else:
            b.line(WASH,(x-r-1,y-3),(x-6,y-11),(x+12,y-9),width=3)
            for k in (-1,1,3):
                b.line(edge,(x+k*3,y+7),(x-6+k,y+14),(x-3+k*2,y+19))
    elif c==7:
        plate(b,[(x-r,y-9),(x-4,y-7),(x+r,y-r),(x+r-2,y+6),(x-2,y+r),(x-r,y+6)],base,edge)
        for u in (-10,-4,4,10):
            b.line(field,(x+u,y-6),(x+u,y+6),(x-3,y+11),width=3)
        b.line(GOLD,(x-r,y+1),(x-4,y+7),(x+6,y+4))
        for k in (-1,1):
            u=x+k*(r-5)
            b.line(INK,(u,y-4),(u+6*k,y-16),(u+3*k,y-24),width=5)
            b.line(BRASS,(u,y-4),(u+6*k,y-16),(u+3*k,y-24),width=3)
            b.line(LIGHT,(u+6*k,y-15),(u+13*k,y-18),(u+16*k,y-24),width=2)
            b.line(LEAF,(u+9*k,y-18),(u+9*k,y-24))
    else:
        plate(b,[(x-r,y-6),(x-4,y-r),(x+r-3,y-r+4),(x+r,y-3),
                 (x+r-2,y+9),(x-3,y+r),(x-r,y+6)],SLATE,STEEL)
        b.poly(EDGE,(x-3,y-9),(x+r-3,y-6),(x+r-2,y+7),(x-3,y+r))
        b.line(SILVER,(x-r+1,y-5),(x-4,y-r+1),(x+4,y-r+4),width=2)
        b.line(BRASS,(x-5,y-9),(x-6,y+r),width=3)
        for u in (-8,-1,3):
            b.line(STEEL,(x+u,y+4),(x+u,y+r-3))
        if c in (0,3):
            k=8 if boss else 4
            for u in (-r+2,0,r-2):
                b.poly(BRASS,(x+u-5,y-6),(x+u-3,y-r-k),(x+u+4,y-6))
                b.line(GOLD,(x+u-5,y-6),(x+u-3,y-r-k))
            b.line(LIGHT,(x-r,y-6),(x+r,y-6))
            jewel(b,x-4,y-7,3,5,base,edge,glow)
        elif c==1:
            b.line(BRASS,(x-r-3,y-4),(x+r+3,y-4),width=4)
            b.line(GOLD,(x-r-3,y-5),(x+r+3,y-5))
            b.line(MAGMA,(x+4,y-6),(x-1,y-12),(x+7,y-18),(x+5,y-22),width=3)
        else:
            for j in range(4):
                u=x-11+j*6
                b.line(ICE,(u,y-7),(u+7,y-17),(u+5,y-7),width=2)
    if boss and c==0:
        # The twin antlers mark the Sixth Watch's oath to the Darkwood.
        for k in (-1,1):
            u=x+k*10
            b.line(INK,(u,y-3),(u+k*9,y-9),(u+k*15,y-20),width=6)
            b.line(BRASS,(u,y-3),(u+k*9,y-9),(u+k*15,y-20),width=4)
            b.line(LIGHT,(u,y-4),(u+k*9,y-10),(u+k*15,y-21))
            b.line(GOLD,(u+k*10,y-11),(u+k*9,y-19),width=2)
            b.line(LIME,(u+k*12,y-15),(u+k*20,y-16),width=2)
            b.dot(MINT,(u+k*21,y-16))
    if boss and c==1:
        # An inverted bell forms the visor, its mouth becomes a molten jaw.
        plate(b,[(x-18,y+4),(x-11,y-15),(x-3,y-20),(x+12,y-13),(x+16,y+5)],RUST,GOLD)
        b.poly(BRASS,(x-16,y+1),(x-9,y-15),(x-2,y-18),(x+1,y+1))
        b.line(FIRE,(x-12,y-7),(x-8,y-15),(x-3,y-17),width=2)
        b.line(ASH,(x-17,y+2),(x+16,y+2),width=4)
        b.line(GOLD,(x-16,y+4),(x+17,y+4),width=2)
        b.line(MAGMA,(x-8,y+7),(x-2,y+12),(x+6,y+7),width=3)
    if c!=6:
        b.line(INK,(x-11,y-1),(x-6,y+1),(x+6,y-3),width=5)
        b.line(glow,(x-10,y-1),(x-6,y+1),(x+4,y-3),width=2)
    else:
        b.dot(edge,(x-7,y),(x+2,y))
    b.dot(WHITE,(x-9,y),(x,y))


def boot(b,x,y,hip,k,d,low):
    s=4 if k==1 else 0
    knee=(x-4+s,y-15+(4 if low else 0))
    trace(b,[hip,knee,(x,y-7)],(EDGE,SLATE,STEEL),9)
    u,v=knee
    plate(b,[(u-5,v-3),(u,v-7),(u+6,v-3),(u+5,v+6),(u,v+8),(u-5,v+4)],d[1],d[3])
    b.line(d[2],(u-4,v),(u,v+4),(u+5,v+1),width=2)
    b.line(d[4],(u-4,v-2),(u-1,v-4))
    b.poly(INK,(x-11,y-1),(x-4,y-8),(x+6,y-9),(x+8,y),(x-11,y))
    b.poly(EDGE,(x-10,y-2),(x-4,y-7),(x+5,y-7),(x+6,y-2))
    b.line(STEEL,(x-9,y-3),(x-5,y-6),(x+4,y-6))
    b.line(BRASS,(x-9,y-1),(x+5,y-1))


def mantle(b,x,y,c,d,boss,f):
    w=20 if boss else 15
    hem=115 if boss and c in (1,2,6) else 102
    t=3 if f in (5,6,9,10) else -2 if f in (1,4,8) else 0
    end=x+w+9+t
    plate(b,[(x-9,y-11),(x+10,y-19),(x+w,y-11),(end-4,hem-17),(end,hem),
             (x+16,hem-6),(x+5,hem+1),(x-8,hem-4),(x-15,hem)],d[0],d[2])
    b.poly(d[1],(x+10,y-16),(x+w-1,y-10),(end-2,hem-4),(x+16,hem-9),(x+10,hem-5))
    b.line(d[2],(x+13,y-12),(end-5,hem-15),(end-3,hem-4),width=3)
    b.line(d[3],(x+10,hem-6),(x+16,hem-12),(end-2,hem-7))
    b.line(d[2],(x-12,y+7),(x-10,hem-9))
    if c==3:
        # The herald's signal pennant or the prince's torn train.
        a=x+18
        b.line(OAK,(a,hem),(a+4,y-44),width=4)
        b.line(GOLD,(a,hem),(a+4,y-44))
        b.poly(BLOOD,(a+3,y-40),(a+16+t,y-37),(a+12,y-31),(a+15+t,y-25),(a+2,y-26))
        b.line(GOLD,(a+3,y-39),(a+13+t,y-36))
        jewel(b,a+3,y-43,3,5,OAK,GOLD,WHITE)
    elif c==7:
        for i in range(3):
            u=x+17+3*i
            b.line(OAK,(x+6,hem),(u,hem-25),(u-3,y-21-i*4),width=5)
            b.line(BRASS,(x+6,hem),(u,hem-25),(u-3,y-21-i*4),width=2)
            b.line(GOLD,(u-2,y-18-i*4),(u+4,y-20-i*4),(u+6,y-27-i*4))
            b.line(MOSS,(u-3,y-21-i*4),(u-7,y-28-i*4),width=3)
            b.dot(LIME,(u-7,y-28-i*4))


def cuirass(b,x,y,c,d,boss):
    w=16 if boss else 12
    h=20 if boss else 15
    plate(b,[(x-w-2,y-11),(x-2,y-17),(x+w+3,y-10),(x+w,y+8),
             (x+w-5,y+h),(x-4,y+h+2),(x-w+2,y+h-2)],d[1],d[3])
    b.poly(d[2],(x-w,y-10),(x-4,y-16),(x+6,y-12),(x+2,y+5),(x-w+3,y+10))
    b.poly(d[0],(x+7,y-12),(x+w,y-9),(x+w-2,y+9),(x+3,y+12))
    b.line(d[3],(x-7,y-12),(x-6,y+3),(x-1,y+8),width=2)
    for i in range(3):
        v=y+1+i*5
        b.line(d[0],(x-w+3,v),(x-3,v+4),(x+w-2,v-2),width=3)
        b.line(d[2],(x-1,v+4),(x+w-2,v-2))
        b.line(d[3],(x-w+3,v-1),(x-4,v+2))
    b.line(INK,(x-w+2,y+h-4),(x-4,y+h),(x+w-5,y+h-5),width=5)
    b.line(BRASS,(x-w+2,y+h-4),(x-4,y+h),(x+w-5,y+h-5),width=2)
    jewel(b,x-5,y+h,4,5,ASH,BRASS,LIGHT)
    if c in (0,4,6):
        b.line(SILVER,(x-w,y-7),(x-3,y-4),(x+10,y-11),width=2)
        b.line(INK,(x-w,y-5),(x-4,y-2),(x+11,y-8))
        jewel(b,x-5,y-3,6,8,d[0],d[2],d[4])
    elif c in (1,5,7):
        for j in range(3):
            u=x-11+j*7
            b.line(d[0],(u,y-12),(u+2,y-2),(u-2,y+3),width=4)
            b.line(d[3],(u,y-12),(u+2,y-2),(u-2,y+3))
            b.dot(d[4],(u+2,y-2))
    else:
        for j in range(2):
            u=x-7+j*7
            b.line(GOLD,(x-12,y-11),(u,y+1),(x+10,y-11))
            b.dot(LIGHT,(u,y+1))
        jewel(b,x-4,y-4,4,6,ASH,GOLD,WHITE)


def bell(b,x,y,c,d):
    # The clapper swings below the bell. The Ferryman encloses his flame in glass.
    r=12 if c==1 else 9
    plate(b,[(x-r,y+9),(x-r+3,y-10),(x,y-14),(x+r-3,y-10),(x+r,y+9)],BRASS if c==1 else d[1],GOLD)
    for u in (-r+4,0,r-4):
        b.line(RUST,(x+u,y-8),(x+u,y+6),width=2)
    if c==1:
        b.line(LIGHT,(x-7,y-7),(x-8,y+5),width=2)
        b.line(BRASS,(x-r-2,y+6),(x+r+2,y+6),width=5)
        b.line(WHITE,(x-r,y+5),(x+r,y+5))
        light(b,x-2,y+11,MAGMA)
        jewel(b,x+1,y-2,4,6,COAL,MAGMA,WHITE)
    else:
        b.ellipse(WASH,x-6,y-7,x+5,y+5)
        b.poly(ICE,(x-4,y+2),(x-2,y-7),(x,y-2),(x+3,y-5),(x+3,y+2),(x,y+5))
        b.line(GLASS,(x-1,y+3),(x,y-3),width=2)
        b.line(BRASS,(x-r,y+8),(x+r,y+8),width=3)
        b.line(WHITE,(x-r,y+7),(x+r,y+7))
        jewel(b,x,y+11,3,4,TIDE,ICE,GLASS)


def weapon(b,x,y,c,d,f,boss):
    if boss and c==4:
        # The nock pulls back to the cheek. The limbs bend towards it.
        bend=(3,4,5,4,9,13,1,1,2,6,5,2,2,2,2)[f]
        a=x-1
        v=y+3
        r=min(28,114-v)
        b.line(INK,(a+9,v-r),(a-2,v-r//2),(a,v),(a-2,v+r//2),(a+9,v+r),width=7)
        b.line(ICE,(a+9,v-r),(a-2,v-r//2),(a,v),(a-2,v+r//2),(a+9,v+r),width=4)
        b.line(SNOW,(a+9,v-r),(a-3,v-r//2),(a-1,v),(a-3,v+r//2),(a+9,v+r))
        b.line(STEEL,(a+9,v-r),(a+10+bend,v),(a+9,v+r))
        if f not in (6,7,9,11,12,13,14):
            b.line(INK,(a-14,v),(a+10+bend,v),width=3)
            b.line(GLASS,(a-14,v),(a+10+bend,v))
            b.poly(SKY,(a-18,v),(a-10,v-4),(a-10,v+4))
        for k in (-1,1):
            jewel(b,a-2,v+k*(r//2),3,5,TIDE,ICE,GLASS)
        return
    if c in (1,2) and boss:
        tilt=SWING[f]//2
        a=x+tilt
        b.line(BRASS,(x,y),(a,y+10),width=4)
        b.line(GOLD,(x,y),(a,y+10))
        bell(b,a,y+21,c,d)
        if f in (5,6):
            spark(b,a-8,y+14,d[4],4)
        return
    if c==6 or (c==7 and boss) or (c==3 and not boss):
        count=3 if boss else 1
        for j in range(count):
            u=x-7+j*10
            v=y-7+(-4 if j==1 else 1)+(1 if f%2 else 0)
            if c==7:
                trace(b,[(x,y),(u,v),(u-3,v-7)],d[1:4],3)
                b.line(d[3],(u-2,v-4),(u-7,v-9))
                b.dot(d[4],(u-7,v-10),(u-4,v-9))
            else:
                jewel(b,u,v,5,10,d[0],d[2],d[4])
                b.line(d[3],(u+2,v-8),(u-2,v+5))
        if f in (4,5,6,7): spark(b,x-7,y-4,d[4],4)
        return
    if not boss and c in (0,1,5,7):
        # The shield or armour plate leads the bash.
        if c==5:
            for j in range(3):
                r=14-j*4
                b.ellipse((INK,STEEL,TIDE)[j],x-r,y-r,x+r,y+r)
                b.line(ICE,(x-r,y),(x,y-r),(x+r,y))
            jewel(b,x,y,4,7,POOL,SKY,SNOW)
        elif c==1:
            bell(b,x,y,c,d)
        elif c==7:
            plate(b,[(x-9,y-12),(x-2,y-15),(x+10,y-8),(x+8,y+13),(x-7,y+16)],d[1],d[3])
            for i in (-6,0,6):
                b.line(d[2],(x+i,y-8),(x+i-2,y),(x+i,y+9),width=3)
                b.line(GOLD,(x+i,y-6),(x+i-1,y),(x+i,y+3))
        else:
            for v,w in ((-10,8),(0,11),(10,9)):
                plate(b,[(x-w,y+v-4),(x,y+v-6),(x+w,y+v-3),(x+w-2,y+v+5),(x-w+1,y+v+4)],SLATE,STEEL)
                b.line(d[3],(x-4,y+v),(x,y+v+2),(x+3,y+v-1))
        return
    # The blade pivots around the hand, not around the actor origin.
    phase=(82,79,80,83,100,113,6,-13,46,96,80,63,41,20,12)[f]
    theta=math.radians(phase)
    def p(i,j):
        return x-round(i*math.cos(theta)+j*math.sin(theta)),y-round(i*math.sin(theta)-j*math.cos(theta))
    n=min(37 if boss else 30, x-6 if f in (6,7,13,14) else 40)
    b.line(INK,p(-8,0),p(n,0),width=8)
    b.line(BRASS,p(-8,0),p(n,0),width=4)
    b.line(GOLD,p(-7,-1),p(n,-1))
    if c in (0,2):
        plate(b,[p(n-18,-4),p(n,-2),p(n-7,-11),p(n-1,-9),p(n-2,5),p(n-14,6)],STEEL,SILVER)
        b.line(d[3],p(n-16,-1),p(n,-2))
    else:
        plate(b,[p(5,-5),p(n-7,-4),p(n,0),p(n-7,4),p(5,5)],STEEL,SILVER)
        b.line(d[3],p(8,0),p(n-3,0),width=2)
        b.line(BRASS,p(6,-9),p(6,9),width=4)
        b.line(LIGHT,p(5,-9),p(5,9))
        jewel(b,x,y,3,4,d[0],d[2],d[4])



def royal(b,x,y,c,d,f):
    # Personal regalia falls in front of the knee plates. The mask and weapons
    # are painted last so the hand reads against the cloth on every attack key.
    h=109+(1 if f%2 else 0)
    if c in (1,2,6,7):
        plate(b,[(x-13,y+15),(x+7,y+24),(x+21,y+12),(x+16,h-8),
                 (x+7,h),(x-4,h-4),(x-22,h),(x-15,h-11)],d[1],d[3])
        b.poly(d[0],(x+6,y+24),(x+13,y+19),(x+10,h-11),(x+6,h-3),(x+1,h-8))
        b.line(d[2],(x-10,y+20),(x-14,h-5),(x-3,h-10),(x,h-17),width=3)
        b.line(d[3],(x-9,y+20),(x-11,h-9),(x-5,h-12))
        if c==2:
            b.line(ICE,(x-19,h-3),(x-10,h-8),(x+2,h-6),(x+10,h-3))
            for j in range(4):
                a=x-18+j*10
                b.line(TIDE,(a,h-5),(a-3,h+6),width=3)
                b.dot(ICE,(a-3,h+6))
        if c==1:
            for j,u in enumerate((-11,-4,4,10)):
                b.line(MAGMA,(x+u,h-8),(x+u-2,h-14-j),(x+u+1,h-21+j),width=2)
                b.dot(FIRE,(x+u,h-7))
        if c==6:
            for u in (-8,2,12):
                jewel(b,x+u,h-13,4,9,BLUE,MAUVE,PINK)
            b.line(LILAC,(x-17,y-15),(x-6,y-2),(x+10,y-8),width=3)
        if c==7:
            for j in range(4):
                a=x+j*8-11
                b.line(OAK,(a,y+14),(a+4,h-12),(a-3,h-4),(a+1,h+6),width=4)
                b.line(GOLD,(a+3,h-17),(a-3,h-4),(a+1,h+6))
                b.dot(WHITE,(a+2,h-12))
    else:
        for j in range(2):
            v=y+11+j*5
            b.line(INK,(x-16,v),(x-5,v+6),(x+9,v+3),width=4)
            b.line(GOLD,(x-16,v),(x-5,v+6),(x+9,v+3))
        plate(b,[(x-10,y+19),(x+5,y+18),(x+2,h-18),(x-4,h-10),(x-11,h-16)],d[0],d[3])
        jewel(b,x-4,h-24,4,9,d[1],d[2],d[4])
        if c==4:
            for j in range(6):
                a=x-16+j*6
                v=y-8+(j%2)
                b.ellipse(SILVER,a-5,v-6,a+5,v+3)
                b.line(SNOW,(a-4,v-4),(a-2,v+2),(a+3,v-5),width=2)
        if c==3:
            b.line(LIGHT,(x-13,y-8),(x-8,y),(x+9,y-4),width=2)
            jewel(b,x-8,y,5,8,COAL,BLOOD,BLUSH)


def keeper(b,f,c,d,boss):
    # The leading heel braces before the arm arrives. The planted rear leg
    # absorbs recoil as the shoulder and cloak follow through.
    lean=SWING[f]
    x=65+DX[f]
    y=(51 if boss else 67)+DY[f]
    if f>11 and not boss: y=min(y,85)
    hip=(x,y+(24 if boss else 19))
    hx=x-4-lean//4
    hy=y-(20 if boss else 18)
    rear=65+(14 if boss else 10)
    front=65-(11 if boss else 8)-(5 if f in (6,7) else 0)
    if boss and c==7:
        y+=4
        hy+=4
    if boss or c in (3,6,7):
        mantle(b,x,y,c,d,boss,f)
    boot(b,rear,119,(hip[0]+7,hip[1]),1,d,f>11)
    boot(b,front,119,(hip[0]-7,hip[1]),-1,d,f>11)
    a=max(25,x-(27 if boss else 21)-lean)
    v=y+(7,5,6,8,2,-7,8,17,13,9,7,10,12,12,10)[f]
    if boss and c==4: v-=6
    if c in (1,2) and boss: v-=7
    if c in (1,2) and not boss and f>=10: v=min(v,99)
    elbow=(x-19-lean//2,y+8+(5 if f==7 else 0))
    trace(b,[(x-9,y-7),elbow,(a,v)],(SLATE,STEEL,d[3]),9)
    weapon(b,a,v,c,d,f,boss)
    b.ellipse(INK,a-5,v-6,a+6,v+5)
    b.ellipse(SLATE,a-4,v-5,a+5,v+4)
    for i in (-3,0,3):
        b.line(d[3],(a-4,v+i),(a+2,v+i))
    if boss and c==6:
        # The Other Self's stolen reflection, split behind its real torso.
        for k in (-1,1):
            u=x+21+k*10
            jewel(b,u,y-5+k*16,7,18,d[1],d[2],d[4])
            spark(b,u,y+k*16,d[3],3)
        b.line(d[3],(x-12,y-35),(x+18,y-38),(x+28,y-8))
    cuirass(b,x,y,c,d,boss)
    if boss: royal(b,x,y,c,d,f)
    visor(b,hx,hy,c,d,boss)
    # Back hand tracks the bowstring or grips a grounded pole.
    if boss and c==4:
        knot=(a+10+(13 if f==5 else 3),v+3)
        if f in (6,7): knot=(x+7,y-14)
        trace(b,[(x+14,y-7),(x+21,y+6),knot],(TIDE,WASH,ICE),9)
        b.ellipse(BRASS,knot[0]-4,knot[1]-4,knot[0]+4,knot[1]+4)
    else:
        u=x+(15 if boss else 13)
        hand=(u+lean//3,min(112,y+24+(5 if f>11 else 0)))
        trace(b,[(u,y-8),(u+6,y+9),hand],(EDGE,SLATE,STEEL),11)
        b.ellipse(INK,hand[0]-6,hand[1]-5,hand[0]+6,hand[1]+5)
        b.ellipse(d[1],hand[0]-5,hand[1]-4,hand[0]+5,hand[1]+4)
        for j in range(3):
            b.line(d[3],(hand[0]+j*3-4,hand[1]-3),(hand[0]+j*3-4,hand[1]+1))
        if boss and c in (0,1,2,7):
            # Haft of office with rune focus. Its lower end stays planted.
            a=86+DX[f]//2
            top=26+DY[f]
            b.line(INK,(a,top),(hand[0],hand[1]),(90,116),width=7)
            b.line(BRASS,(a,top),(hand[0],hand[1]),(90,116),width=4)
            b.line(LIGHT,(a-1,top),(hand[0]-1,hand[1]),(89,116))
            if c==2:
                plate(b,[(a-3,top+8),(a-8,top-5),(a,top-16),(a+4,top-8),(a+3,top+12)],STEEL,SILVER)
                b.line(ICE,(a-3,top+6),(a,top-10))
            elif c==1:
                b.line(INK,(a-8,top+8),(a-8,top-14),(a+8,top-14),(a+8,top+8),width=5)
                b.line(BRASS,(a-8,top+8),(a-8,top-14),(a+8,top-14),(a+8,top+8),width=3)
                b.line(MAGMA,(a-8,top-8),(a,top-5),(a+8,top-8))
            else:
                jewel(b,a,top,9,14,d[1],d[2],d[4])
                b.line(GOLD,(a-9,top),(a,top+13),(a+9,top))
    x+=15 if boss else 12
    y-=9
    if c==5:
        for i in range(3):
            u=x+i*3-4
            plate(b,[(u-8,y+5),(u+3,y-15+i*3),(u+6,y-2),(u,y+12)],d[1],d[3])
    else:
        r=10 if boss else 8
        plate(b,[(x-r,y),(x-4,y-r),(x+r-2,y-r+3),(x+r+2,y+5),
                 (x+1,y+9),(x-r,y+6)],d[1] if c in (3,4,7) else SLATE,d[3])
        b.line(d[2],(x-r+2,y+2),(x+1,y+6),(x+r,y+2),width=3)
        b.line(d[4],(x-r+2,y),(x-4,y-r+1),(x+4,y-r+3))
        if c in (0,1,6,7): jewel(b,x,y,4,6,d[0],d[2],d[4])
    if f in (4,5) and c in (1,2,4,6,7):
        spark(b,hx-7,hy,d[3],4)

def remains(b, beat, dye):
    # A short recoil below gravity's arc, then fragments detach from the high
    # edge of the silhouette. Use a fixed staggered cut so feet never levitate.
    image=b.image
    left, top, right, floor=image.getbbox()
    height=floor-top
    for x in range(left,right):
        cutoff = top + (beat*beat*height)//19 + ((x//3)*37)%9-4
        for y in range(top, cutoff):
            if y>=1:
                image.putpixel((x,y),(0,0,0,0))
    for i in range(8):
        x=left+((i*37+3)%(right-left))
        y=top+height//4+(i*11)%(height//3)-beat*(4+i%4)
        if 2<y<116 and 2<x<125:
            if i%4==0: spark(b,x,y,dye[3],2)
            else: b.line(dye[2+i%2],(x,y),(x-1,y+1),width=2)


def monster(c,k):
    # Five attack beats include the wind-up, lift, contact, low follow-through
    # and recovery. Final cell is the original silhouette under a contact flash.
    name = (DELVES[c]+"_"+KINDS[k]).replace("_","-")
    flying = k==0 and c in (1,2,6)
    durations = [600]*4 + [250, 190, 110, 150, 280, 90, 110, 95, 105, 115, 115, 50]
    d = Drawing(128, 128, count=16, pivot=(64,120), clip=name, loop=False)
    for i, duration in enumerate(durations):
        b = d.cel("ink", i)
        if i < 15:
            if k==0: scout(b,i,c,DYES[c])
            elif c==5 and k==2: serpent(b,i,DYES[c],True)
            else: keeper(b,i,c,DYES[c],k==2)
            if i>=12: remains(b,i-11,DYES[c])
        else:
            b.image.paste("#ffedc5", (0,0,128,128), d.flatten(9).getchannel("A"))
        d.frames[i].ms = duration
        left, top, right, floor = d.flatten(i).getbbox()
        assert 0 < left < right < 128 and 0 < top < floor <= 120, (name,i,left,top,right,floor)
        assert flying or floor == 120, (name,i,floor)
        if not flying:
            d.frames[i].contacts = {"ground": (64,120)}
        if i == 6:
            d.frames[i].events = ["impact"]
    return d


def enemy_preview(actor, out):
    sheet = Image.new("RGBA", (512,512), "#273349")
    for i in range(16):
        sheet.alpha_composite(actor.flatten(i), (128*(i%4),128*(i//4)))
    sheet.save(out / (actor.clip + "-proof.png"))
    sheet.resize((1024,1024),Image.Resampling.NEAREST).save(out / (actor.clip + "-detail.png"))
    frames = [actor.flatten(i) for i in range(15)]
    frames[0].save(out / (actor.clip + ".webp"), save_all=True, append_images=frames[1:],
                   duration=[f.ms for f in actor.frames[:15]], lossless=True, loop=0)


def publish(image, packaged, args):
    if args.ship:
        packaged.parent.mkdir(exist_ok=True, parents=True)
        image.save(packaged, optimize=True)
    if args.check or args.ship:
        with Image.open(packaged) as shipped:
            assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), packaged
    return image.width*image.height*4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="delve-actors-"))
    out.mkdir(exist_ok=True, parents=True)
    actors = [monster(c,k) for c in range(len(DELVES)) for k in range(len(KINDS))]
    for actor in actors:
        enemy_preview(actor, out)
    total = 0
    for doc in actors:
        name = doc.clip
        cols = 4
        doc.save(out / name, sheets=(cols, doc.count//cols))
        dest = out / (name+"-atlas")
        meta = export(doc, dest, columns=cols, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        file = name+".png"
        with Image.open(dest / file) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][name]["frames"]):
            assert frame["rect"] == [doc.width*(i%cols), doc.height*(i//cols), doc.width, doc.height]
            assert frame["ms"] == doc.frames[i].ms
        total += publish(image, PUBLIC / "refined-pixel/enemies" / (name.replace("-", "_")+"-v1.png"), args)
    for k in range(len(KINDS)):
        proof=Image.new("RGBA",(8*128,8*128),"#312b41")
        for c in range(len(DELVES)):
            a=actors[c*len(KINDS)+k]
            for j,f in enumerate((0,3,4,5,6,7,9,14)):
                proof.alpha_composite(a.flatten(f),(128*j,128*c))
        proof.save(out/(KINDS[k]+".png"))
    print(f"{total:,} decoded RGBA bytes, proofs at {out}")


if __name__ == "__main__":
    main()
