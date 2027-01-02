"""Wet Pixels actor plates and scenery for the next trail.

From the repository root, python -B tools/art/road-art.py moonveil_marsh
[--check | --ship]. Proofs and non-ship output stay in artifacts/road-art.
Each actor has 4 idle, 4 strike, 2 recoil, 4 fall and 1 white cel, then padding.
"""
import argparse
import json
import math
import random
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageOps

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art"
WORK = ROOT / "artifacts/road-art"
NEAREST = Image.Resampling.NEAREST
MOON = "moonveil_marsh"


def palette(hexes):
    return ["#" + c for c in hexes.split()]


INK = "#110f21"
JADE = palette("142233 20424a 266463 44927c 76c489 bde7a1")
SAGE = palette("1e2334 424152 596446 809349 a5bb51 e7d987")
PEARL = palette("221b36 413859 5e7299 7eb2c7 b1e5d7 eaffd7")
AQUA = palette("131c31 153c58 206889 29afbc 67f1e2 dafff3")
WINE = palette("1e132e 462443 83426b c55773 fa8a88 ffd89e")
OCHRE = palette("271727 5e342c 985733 c88b44 f1c060 ffee9a")
IRON = palette("19182b 2f2c42 47516b 64779a 9ca8be d6dfd9")
ASH = palette("161625 2f2636 4c3746 70414b 995449 d47f4d")
BRASS = palette("261626 542635 88413a b95e37 f39c4e ffd880")
HEAT = palette("2d1327 741f31 c9342a f66126 ffad3a fff488")
BONE = palette("241828 433344 725351 aa7960 e1b87d fff1ac")


class Quill:
    """Local hand positions on the 2x combat grid. Angles read left to right."""
    def __init__(self, brush, x=0, y=0, facing=1):
        self.b, self.x, self.y, self.side = brush, x, y, facing

    def pt(self, x, y):
        return self.x + x * self.side, self.y + y

    def at(self, x, y, side=1):
        return Quill(self.b, *self.pt(x, y), self.side * side)

    def pts(self, coords):
        return [self.pt(x, y) for x, y in zip(coords[::2], coords[1::2])]

    def stroke(self, c, w, *coords):
        self.b.line(c, *self.pts(coords), width=w)

    def block(self, c, *coords):
        self.b.poly(c, *self.pts(coords))

    def face(self, c, *coords):
        self.block(c, *coords)
        self.stroke(INK, 2, *coords, *coords[:2])

    def ring(self, c, x, y, w, h):
        self.b.ellipse(c, *self.pt(x - w * self.side, y - h), *self.pt(x + w * self.side, y + h))

    def orb(self, colors, x, y, w, h, light=3):
        self.ring(INK, x, y, w, h)
        self.ring(colors[1], x, y, w-2, h-2)
        self.ring(colors[2], x-1, y-1, w-3, h-3)
        self.ring(colors[light], x-w//4, y-h//3, w//2, h//3)
        self.stroke(colors[light+1], 1, x-w//2, y-h//2, x-2, y-h//2-1)

    def gem(self, colors, x, y, w, h):
        self.face(colors[1], x, y-h, x+w, y, x, y+h, x-w, y)
        self.block(colors[3], x, y-h+2, x+w-1, y, x, y+h-2, x-w+2, y)
        self.block(colors[4], x, y-h+2, x, y+h-3, x-w+2, y)
        self.stroke(colors[5], 2, x-1, y-h+3, x-2, y-1)

    def tube(self, colors, w, *coords):
        self.stroke(INK, w+3, *coords)
        self.stroke(colors[1], w, *coords)
        self.at(-1, -1).stroke(colors[2], max(1, w-3), *coords)
        self.at(-1, -w//3).stroke(colors[4], max(1, w//5), *coords)

    def glaring(self, colors, x, y, shut):
        self.stroke(INK, 7, x-3, y, x+4, y-3)
        if not shut:
            self.stroke(colors[3], 4, x-3, y, x+4, y-3)
            self.stroke(colors[5], 2, x-3, y-1, x, y-2)

    def slab(self, c, w, h, rim):
        self.face(c[1], -w, -h+4, -w+4, -h, w-3, -h, w, -h+4, w, h-4, w-4, h, -w+4, h, -w, h-4)
        self.block(c[2], -w+2, -h+4, -w+5, -h+2, w-4, -h+2, w-2, -h+4, w-2, h-8, -w+2, h-3)
        self.block(c[3], -w+2, -h+4, -w+5, -h+2, 1, -h+2, -3, h-6, -w+2, h-3)
        self.stroke(c[5], 1, -w+2, -h+5, -w+5, -h+2, 0, -h+2)
        self.stroke(rim[3], 2, -w+2, h-6, w-3, h-8)
        self.stroke(rim[5], 1, -w+2, h-7, -w//2, h-7)
        for x in (-w+4, w-4):
            self.ring(c[0], x, -h+5, 1, 1)
            self.ring(rim[4], x, -h+4, 0, 0)


class Key:
    """The back hinge leads follow-through. Distal joints have their own beats."""
    def __init__(self, b, i):
        self.i = i
        self.root = Quill(b)
        self.dx = [0,1,1,0,4,-6,-3,1,4,1,3,4,3,1][i]
        self.dy = [0,-1,-2,-1,3,-2,2,1,-2,2,3,9,16,24][i]
        self.swing = [0,2,1,-1,4,-6,-4,1,3,-3,-4,-1,4,3][i]
        self.fall = max(i-9, 0)
        self.shut = i in (8,11,12,13)

    def torso(self, y, x=64):
        return self.root.at(x + self.dx, y + self.dy)

    def front(self, x=0, y=0):
        return self.root.at(x+self.swing, y+self.dy)


def toad(k):
    s = k.torso(90).at(0,-k.fall*k.fall-2*max(k.fall-2,0))
    for side in (-1, 1):
        foot = 64 + side * 28
        k.root.tube(JADE, 11, foot, 116, foot + side*8, 102, 65+k.dx, s.y+4)
        k.root.stroke(JADE[3], 4, foot-10, 118, foot+6, 117)
    if k.i in (5, 6):
        end = 5 if k.i == 5 else 13
        k.root.tube(WINE, 5, end, 76, end+7, 81, 24, 84, 36, 90)
        k.root.ring(WINE[4], end, 77, 3, 5)
    s.orb(JADE, 6, 0, 34, 24)
    s.orb(SAGE, -10, 4, 25, 16)
    s.orb(JADE, -9, -9, 30, 17)
    for x, y in ((-27,-21), (-5,-25)):
        s.orb(SAGE, x, y, 10, 10, 4)
        s.ring(INK, x-2, y, 4, 6 if not k.shut else 1)
        if not k.shut:
            s.ring(PEARL[5], x, y-3, 1, 2)
    s.stroke(INK, 5 if k.i==5 else 2, -37, -2, -22, 1, -6, -1, 0, -5)
    s.stroke(PEARL[4], 1, -34, 2, -25, 4, -11, 3)
    s.ring(INK, -31, -10, 1, 1)
    for x, y in ((-10,-9), (3,-12), (21,-12), (26,-5)):
        s.ring(SAGE[4], x, y, 2, 1)
    leaf = s.at(21,-18)
    leaf.face(SAGE[2], -10,3,-8,-4,7,-13,6,-8,15,-9,7,0)
    leaf.stroke(SAGE[5],1,-8,1,5,-7)
    for j in range(3):
        leaf.at(j*4-12,0).gem(WINE, 0, -6-j%2*4, 4, 6+j%2*3)
    s.orb(JADE, 20, 6, 16, 13)
    for x in (-18, 8):
        k.root.tube(JADE, 7, 64+k.dx+x, s.y+2, 68+x, 105, 61+x, 116)
        for d in (-4, 0, 4):
            k.root.stroke(SAGE[4], 2, 61+x, 116, 56+x+d, 119)


def moth(k):
    s = k.torso(70).at(0, [0,-2,-3,2,-1,6,3,0,-1,2,4,6,6,-3][k.i])
    span = [48,42,30,44,32,49,46,41,38,44,37,29,25,22][k.i]
    rise = [33,44,50,37,43,22,10,26,32,34,26,16,8,3][k.i]
    for side in (-1, 1):
        w = s.at(0,0,side)
        dx, dy = span, -rise
        w.face(PEARL[1], 1,2,22,-9,dx-3,8,dx-9,23,20,20,24,29-5*k.fall,9,15)
        w.block(PEARL[3], 5,2,dx-6,8,dx-10,19,19,17)
        w.stroke(AQUA[3],2,5,4,18,14,dx-9,14)
        w.face(AQUA[1], 0,0,10,dy//2,dx-7,dy,dx+3,dy-1,dx,dy//2,dx-5,-2,27,6,13,7)
        w.block(PEARL[3], 5,-3,14,dy//2,dx,dy+2,dx-3,dy//2,dx-8,-4,21,3)
        w.block(PEARL[4], 5,-4,14,dy//2,dx-1,dy+2,dx-11,dy//2)
        w.stroke(PEARL[5],2,14,dy//2,dx-5,dy+3)
        w.stroke(AQUA[2],1,5,0,dx-6,dy//2)
        if rise > 18:
            w.orb(WINE, dx-14, dy//2+2, 7, 8)
            w.gem(OCHRE, dx-14, dy//2+2, 4, 5)
        for j in range(3):
            w.ring(AQUA[5], dx-4-j, dy+j*3+4, 1, 1)
        w.tube(OCHRE, 2, 0,-10, 6,-25, 13,-29)
        w.gem(AQUA, 13,-30,3,4)
        w.tube(PEARL, 2, 4,3, 12,13, 14+k.swing,19-4*k.fall)
    for j in range(3,-1,-1):
        s.orb(WINE, 2+j*2, j*5, 10-j, 7)
    s.orb(PEARL,-1,-6,12,13)
    s.orb(AQUA,-3,-13,10,8)
    s.glaring(OCHRE,-5,-11,k.shut)
    s.gem(OCHRE,0,1,5,8)


def heron(k):
    s = k.torso(76)
    for x in (51, 74):
        k.root.tube(OCHRE, 4, x+k.dx, 82+k.dy, x+6,103+k.fall*2, x-1,116)
        k.root.stroke(INK,4, x-10,119, x,116, x+3,118)
        k.root.stroke(OCHRE[4],2, x-10,118, x,116, x+3,118)
    s.orb(PEARL,2,-2,29,17)
    uplift = [2,0,-3,0,-15,10,12,6,-6,3,3,2,4,2][k.i]
    for j in range(4):
        w = s.at(0,-j*4)
        w.face(AQUA[1+j%2], -5,-3, 17,-6, 43+j*2, uplift, 26,11,-4,7)
        w.stroke(PEARL[4],2,2,-3,20,-4,39,uplift+1)
    s.orb(AQUA,0,-6,19,12)
    s.gem(PEARL,0,-5,8,8)
    # S-curved neck uncoils on the strike. The bill leads the centre of mass.
    bx = [42,43,44,42,54,34,38,41,49,46,48,42,39,35][k.i]
    by = [34,33,32,34,29,65,75,47,38,39,48,66,79,99][k.i]
    k.root.tube(PEARL, 12, bx,by, bx+10,by+9, 41+k.dx,by+(76+k.dy-by)*2//3, 46+k.dx,77+k.dy, 59+k.dx,82+k.dy)
    head = k.root.at(bx,by)
    head.face(OCHRE[3],-8,-4,-30,6,-8,5,1,1)
    head.stroke(OCHRE[5],1,-26,5,-9,-2)
    head.orb(PEARL,0,0,13,9)
    head.glaring(AQUA,-3,1,k.shut)
    for j in range(2):
        head.stroke(INK,4,7,-3,20,-9,28+k.swing,-7+j*6,39,-10+j*5)
        head.stroke(PEARL[4-j],2,7,-3,20,-9,28+k.swing,-7+j*6,39,-10+j*5)
    head.tube(OCHRE,3,4,-6,7,-15,1,-21,-4,-21)
    head.gem(AQUA,-4,-17,4,5)


def boots(k, size, colors):
    for side in (-1, 1):
        x = 64 + side * size
        knee = 89+k.fall*6
        k.root.tube(colors, size-1, 64+k.dx+side*9, 80+k.dy, x-3, knee, x, 111)
        foot = k.root.at(x,112)
        foot.slab(colors, size//2+2, 8, OCHRE)
        foot.face(colors[1], -4,-4, -size//2-6,-1, -size//2-7,7, 7,7, 6,-2)
        foot.stroke(colors[3], 3, -size//2-3,0, -4,-3, 5,-3)
        foot.stroke(colors[4], 1, -size//2-4,-1, -6,-3)


def pole(k, grip, kind):
    gx,gy = grip
    fx = [27,28,28,26,34,8,13,22,32,28,29,25,24,24][k.i]
    fy = [46,45,43,45,24,69,87,61,44,55,67,86,99,100][k.i]
    if kind == "reed":
        fx, fy = max(5,fx-15), fy+4
    elif kind == "sickle":
        fx, fy = max(12,fx-5), fy
    else:
        fx, fy = max(18,fx), fy
    right = (gx+(gx-fx)*2//3, gy+(gy-fy)//2)
    k.root.tube(ASH, 5, fx,fy,gx,gy,*right)
    tip = k.root.at(fx,fy)
    if kind == "reed":
        tip.face(PEARL[3],-3,-9,16,-7,22,1,16,6,6,5)
        tip.stroke(PEARL[5],2,-2,-8,15,-5)
        tip.gem(JADE,14,-1,4,5)
        tip.stroke(OCHRE[4],2,19,3,18,9,24,13)
    elif kind == "sickle":
        tip.face(PEARL[2],-4,9,-10,0,-8,-11,2,-19,16,-19,7,-13,1,-6,4,1,9,0,5,8)
        tip.stroke(PEARL[5],2,-7,2,-6,-10,3,-17,13,-18)
        tip.gem(AQUA,0,2,5,7)
    elif kind == "pick":
        tip.face(IRON[3],-10,15,-8,-4,0,-10,16,-8,7,-3,1,4)
        tip.stroke(IRON[5],2,-9,10,-6,-4,1,-8,11,-8)
        tip.gem(HEAT,2,-1,5,6)
    else:
        tip.slab(IRON,13,15,BRASS)
        tip.at(-8,0).slab(BRASS,5,17,IRON)
        tip.gem(HEAT,3,-1,6,8)


def guard(k, tall, smelt):
    cloth, steel, gem = (ASH,IRON,HEAT) if smelt else (JADE,PEARL,AQUA)
    y = (64 if tall else 78-max(k.fall-2,0)*5)
    body = k.torso(y)
    boots(k,15 if tall else 12,steel)
    if tall:
        body.face(cloth[1], 0,-12,28,-14,40,19,45+k.swing,38-k.fall*6,33,33,29,41-k.fall*6,-15,21)
        body.block(cloth[2], 17,-11,27,-10,39,30-k.fall*5,30,26)
        body.stroke(cloth[4],1,25,-5,35,18)
    body.slab(cloth,19,20,OCHRE)
    for j in range(3):
        body.at(-3,9-j*7).slab(steel,16+j,6,OCHRE)
    body.gem(gem,-7,-6,6,9)
    # The hand follows the shaft, the elbow leads before impact.
    gx = [40,41,41,40,47,24,30,38,44,40,42,39,39,38][k.i]
    gy = y+6+k.dy
    k.root.tube(steel, 10, 52+k.dx,y+k.dy-7, 46+k.dx,gy+4, gx,gy)
    pole(k,(gx,gy), ("hammer" if tall else "pick") if smelt else ("sickle" if tall else "reed"))
    k.root.at(gx,gy).slab(cloth,7,7,OCHRE)
    head = body.at(-4,-23 if tall else -19)
    head.orb(steel,0,0,16,16)
    head.face(INK,-15,-3,9,-7,10,5,0,11,-12,8)
    head.glaring(gem,-9,0,k.shut)
    if not smelt:
        head.stroke(JADE[3],2,-2,1,-2,6,-5,9)
        head.stroke(PEARL[3],1,2,-1,1,6)
    if smelt:
        head.at(-2,-8).slab(IRON,17,7,BRASS)
        head.at(3,4).slab(BRASS,7,10,IRON)
        for j in (-1, 2, 5):
            head.stroke(INK,2,j,3,j,8)
        if tall:
            head.at(0,-16).slab(BRASS,12,6,IRON)
            head.stroke(HEAT[5],2,-7,-19,2,-19)
            head.tube(BRASS,4,12,-10,19,-18,18,-28)
    else:
        if not tall:
            head.at(-2,-8).tube(SAGE,4,0,1,1,-9,-9,-12,-12,-17)
            head.gem(WINE,-13,-25,4,7)
        head.face(SAGE[2],-22,-4,-12,-12,3,-15,12,-26,13,-16,24,-20,17,-8,21,-4,8,-2,0,-6)
        head.block(SAGE[3],-17,-6,-10,-11,3,-13,10,-21,6,-11)
        head.stroke(SAGE[5],2,-15,-7,1,-11,10,-19)
        head.gem(AQUA,4,-9,4,6)
        head.tube(JADE,4,9,-2,8,7,12,15,15+k.swing,21)
        if tall:
            head.tube(OCHRE,3,-7,-13,-12,-20,-9,-28)
            head.tube(OCHRE,3,7,-12,17,-22,19,-30)
            head.stroke(OCHRE[5],2,10,-15,11,-25)
    arm = body.at(19,6-k.fall*3)
    arm.orb(steel,-2,-12,13,11)
    arm.slab(cloth if tall else steel, 13 if tall else 10, 17 if tall else 12, OCHRE)
    if tall:
        arm.face(steel[2], -12,-14,2,-19,14,-11,11,11,1,23,-12,14)
        arm.stroke(OCHRE[4],2,-10,10,-10,-13,2,-17,12,-10)
        arm.stroke(steel[1],2,2,-14,2,16)
    if smelt and tall:
        arm.at(0,1).slab(IRON,15,20,BRASS)
        arm.at(0,-11).slab(BRASS,17,7,IRON)
        for x in (-7,-2,3,8):
            arm.stroke(INK,3,x,-6,x,11)
            arm.stroke(HEAT[4],1,x,-5,x,7)
        arm.stroke(HEAT[5],1,-8,-11,6,-11)
        head.tube(BRASS,4,-10,-14,-13,-22,-9,-27)
    elif smelt:
        arm.orb(BRASS,0,0,13,13)
        arm.orb(IRON,0,0,9,9)
        arm.stroke(HEAT[4],2,-5,-3,5,-3)
        arm.stroke(HEAT[4],2,-5,2,5,2)
    elif tall:
        arm.gem(gem,1,0,8,11)
    else:
        arm.face(SAGE[3],-8,10,-10,-5,0,-13,15,-16,11,6,0,12)
        arm.stroke(SAGE[5],2,-7,7,10,-12)
        arm.stroke(SAGE[2],1,-3,1,-4,-7)
        arm.gem(AQUA,6,5,4,6)


def queen(k):
    s = k.torso(63)
    # Water train stays at the floor while the submerged coils turn.
    for j, x in enumerate((28,104,45,84,65)):
        side = 1 if x >= 64 else -1
        u = 64+k.dx+side*8
        k.root.tube(JADE if j%2==0 else AQUA, 10+j, u,75+k.dy,
                    (x+u)//2+k.swing,89+k.fall*5,x,110,x+side*7,115,x+side*14,111)
        for p in (0, 5):
            k.root.ring(AQUA[4], x+side*p, 108+p, 1, 1)
    for d in (-1,1):
        v = s.at(2,-13,d)
        v.face(JADE[2],2,-19,14,-21,23,-7,33,17,43+k.swing,31,34,30,35,39,19,25,3,18)
        v.block(JADE[3],5,-17,14,-17,19,-8,29,17,34,24,24,18)
        v.stroke(AQUA[4],2,15,-11,22,6,31,21)
        for j in range(3):
            v.stroke(OCHRE[3],1,21+j*5,11+j*5,23+j*5,19+j*5)
            v.ring(OCHRE[5],23+j*5,19+j*5,1,1)
    s.orb(JADE,0,2,19,25)
    for j in range(3):
        s.face(PEARL[2],-15,3-j*7,-1,7-j*7,17,1-j*7,12,11-j*7,1,15-j*7,-9,13-j*7)
        s.stroke(OCHRE[4],1,-8,11-j*7,1,13-j*7,10,10-j*7)
    s.gem(AQUA,-3,-5,8,12)
    head = s.at(-4,-25)
    head.orb(PEARL,0,0,15,16)
    head.face(JADE[0], -12,-5,-3,-2,10,-6,6,6,-3,11,-10,7)
    head.glaring(AQUA,2,1,k.shut)
    if not k.shut:
        head.stroke(AQUA[5],2,-10,0,-8,1)
    for d in (-1,1):
        c = head.at(0,0,d)
        c.tube(OCHRE,4,4,-7,15,-16,21,-25,19,-29)
        c.tube(OCHRE,2,13,-15,12,-26)
        c.tube(OCHRE,2,17,-20,25,-16,30,-21)
        c.stroke(OCHRE[4],1,25,-16,25,-7+k.swing//2)
        c.gem(AQUA,25,-5+k.swing//2,3,5)
    head.face(OCHRE[3],-15,-16,-7,-12,-3,-23,4,-12,15,-15,10,-6,-3,-3,-14,-8)
    head.gem(AQUA,-3,-11,5,8)
    # Crozier thrust and trailing hand have different arcs.
    gx = [28,30,29,27,33,14,19,25,32,29,29,33,34,35][k.i]
    gy = 70+k.dy
    k.root.tube(PEARL,9,52+k.dx,57+k.dy,42+k.dx,71+k.dy,gx,gy)
    top = 36+k.dy+[0,0,0,0,-13,15,22,9,0,3,1,7,13,18][k.i]
    k.root.tube(OCHRE,4,gx,top,gx,gy,gx+4,113)
    k.root.at(gx,top).tube(OCHRE,3,-9,-11,-10,-2,-4,7,4,7,10,-2,9,-11)
    k.root.gem(AQUA,gx,top-5,6,10)
    k.root.orb(PEARL,gx,gy,7,6)
    for j in range(3):
        jewel = s.at(2+j*4,7+j*3)
        jewel.stroke(OCHRE[3], 1, 0,0, -6,-1+j*2, -13,-3)
        jewel.ring(OCHRE[5],-6,-1+j*2,1,1)
    s.tube(PEARL,9,13,-6,24,8,11+k.swing,16)
    s.orb(OCHRE,17,-9,12,10)
    s.gem(AQUA,17,-10,6,7)
    s.orb(PEARL,10+k.swing,15,8,6)


def beetle(k):
    s = k.torso(89).at(0,-k.fall*k.fall-3*k.fall//2)
    for i,x in enumerate((36,56,85)):
        k.root.tube(IRON,5,x+6+k.dx,s.y+6,x+15,101,x+6,117)
    s.orb(ASH,8,2,34,19)
    s.orb(BRASS,9,-7,31,24)
    for j in range(3):
        q = s.at(2+j*10,-22+j*j*2)
        q.face(IRON[2],-12,9,-5,-7,-1,-10,5,-11,11,-7,21,11,14,19,-2,23)
        q.block(IRON[3],-8,8,0,-8,5,-8,8,-4,4,0,1,7)
        q.stroke(IRON[4],2,-7,5,-1,-8,5,-8)
        q.stroke(HEAT[3],2,-1,-4,-4,6,0,16)
        q.stroke(HEAT[5],1,-3,1,-3,7)
    jaw = s.at(-23+k.swing,2)
    jaw.orb(IRON,0,0,19,14)
    jaw.glaring(HEAT,-7,1,k.shut)
    down = 8 if k.i in (4,6) else 0
    jaw.face(BRASS[2],-8,-7,-17,-7,-23,-17-down,-23,-3,-14,5,-9,4)
    jaw.stroke(OCHRE[5],1,-21,-10-down,-21,-4,-15,2)
    jaw.face(BRASS[2],2,5,5,10,-11,16+down,-19,14+down,-25,4+down,-16,9+down)
    jaw.stroke(OCHRE[4],1,-16,12+down,-20,11+down)
    legs = (46,72,93)
    for i,x in enumerate(legs):
        k.root.tube(IRON,5,x+k.dx,s.y+5,x-8,102,x-13+i*11,117)
        k.root.orb(BRASS,x-8,102,5,5)


def quadruped(k, ram):
    body = k.torso(72 if ram else 81).at(0,-max(0,k.fall-2)*5)
    crown = BRASS if ram else IRON
    for side in (-1, 1):
        for delta in (-5,8):
            x = 68+side*22+delta
            y = body.y+11
            knee = x-5 if side<0 else x+4
            k.root.tube(ASH,7 if delta<0 else 10,x+k.dx,body.y,knee,93+k.fall*5,
                        x+side*4,104+k.fall*3, x+side,113)
            k.root.at(x,114).slab(crown,6,6,OCHRE)
            k.root.orb(crown,knee,93+k.fall*5,7,6)
    if ram:
        body.tube(BONE,5,31,-4,43,-10,46,-7)
    else:
        body.tube(IRON,7,33,-2,47,-9,45,-17,50+k.swing,-21,47+k.swing,-30)
        body.gem(HEAT,47+k.swing,-29,5,9)
    body.orb(ASH,6,0,34,18)
    body.orb(crown,25,0,17,15)
    for j in range(5):
        h = 14+(j%3)*3
        rib = body.at(-16+j*8,0)
        if ram:
            rib.tube(BONE,4,-3,-12,3,0,0,h-4)
        else:
            rib.face(IRON[2],-8,0,-2,-15,7,-h-5,6,-6,9,1,1,9)
            rib.stroke(IRON[4],1,-4,-6,1,-15,5,-17)
            rib.stroke(HEAT[4],2,-2,-11,-5,-4,-2,1)
    if ram:
        body.face(BRASS[2],5,-10,19,-22,34,-23,38,-18,43,-5,34,-8,34,2,23,-3,16,0)
        body.stroke(OCHRE[4],2,10,-11,20,-20,33,-21)
        for j in (20,27,34):
            body.stroke(BONE[4],2,j,-14,j-3,-10)
    body.orb(BRASS,-6,0,16,19)
    body.orb(HEAT,-8,0,12,14,4)
    for x in (-12,-6,-2):
        body.stroke(INK,2,x,-10,x,11)
    # The ram thrusts horn-first. The hound snaps its lower jaw closed.
    y = [0,-1,-2,0,-11,12,15,6,-2,2,5,7,9,10][k.i]
    x = [0,1,1,0,5,-4,-2,1,3,1,2,-1,-2,-3][k.i]
    head = body.at(-26+x,(-15 if ram else -10)+y)
    body.tube(ASH,14,-11,-3,-23+x,head.y-body.y)
    head.orb(BONE if ram else IRON,0,0,16,16)
    head.face(BONE[3] if ram else IRON[2],-9,-6,-22,7,-21,15,-13,18,3,11,8,-6)
    head.stroke(BONE[5] if ram else IRON[4],2,-19,7,-10,-4,-4,-5)
    head.stroke(INK,4,-20,10,-16,11)
    head.glaring(HEAT,-9,2,k.shut)
    if ram:
        head.stroke(INK,3,-14,10,-8,12,-2,10)
        head.stroke(BONE[4],2,-14,12,-9,14,-3,12)
        head.tube(BRASS,11,-8,-11,-9,-24,0,-33,17,-32,27,-22,25,-9,16,-4,10,-12,15,-16)
        for x,y in ((-11,-23),(3,-33),(16,-32),(25,-23),(25,-14)):
            head.stroke(BRASS[1],1,x-3,y+1,x+1,y-4)
            head.stroke(OCHRE[4],1,x-2,y+2,x+2,y-3)
    else:
        head.face(IRON[2],-4,-10,0,-25,6,-15,17,-23,14,-5,9,7)
        head.stroke(IRON[5],1,5,-11,14,-19)
        gap = [0,1,3,1,6,-2,4,2,5,2,1,0,0,0][k.i]
        head.stroke(HEAT[3],4,-15,16,-5,13,2,7)
        head.stroke(INK,4,-16,19+gap,-6,17+gap,5,10)
        head.stroke(BONE[4],2,-14,14,-14,18)
        head.stroke(BONE[4],2,-9,14,-9,17)
        head.stroke(IRON[3],2,-16,21+gap,-6,19+gap,5,12)


def colossus(k):
    boots(k,21,IRON)
    s = k.torso(63).at(0,[0,0,-1,0,-3,6,7,3,0,2,2,4,6,7][k.i])
    # Twin pressure stacks and chains pass behind the pauldrons.
    for side in (-1,1):
        pipe = s.at(side*26, -31, side)
        pipe.slab(ASH,8,17,BRASS)
        pipe.at(0,-12).slab(BRASS,10,6,OCHRE)
        for j in (-4,0,4):
            pipe.stroke(HEAT[4],1,j,-16,j,-12)
        pipe.tube(IRON,5,3,-4,12,2,10,18)
    s.slab(IRON,25,27,BRASS)
    s.at(0,20).slab(BRASS,26,8,IRON)
    s.orb(BRASS,-4,0,21,21)
    s.orb(HEAT,-4,0,16,16,4)
    s.gem(HEAT,-4,2,9,13)
    for x in (-13,-7,-1,5):
        s.stroke(INK,3,x,-12,x,12)
        s.stroke(BRASS[2],1,x,-11,x,11)
    for x in (-17,9):
        s.ring(OCHRE[4],x,-11,1,1)
        s.ring(OCHRE[4],x,11,1,1)
    head = s.at(-4,-30)
    head.slab(IRON,18,16,BRASS)
    head.at(-2,-10).slab(BRASS,19,7,IRON)
    head.stroke(INK,7,-16,0,-5,2,12,-2)
    if not k.shut:
        head.stroke(HEAT[3],4,-16,0,-5,2,11,-2)
        head.stroke(HEAT[5],2,-15,0,-6,1,8,-2)
    for x in (-11,-6,-1,4):
        head.stroke(INK,2,x,7,x,12)
    head.gem(HEAT,-4,-12,5,8)
    # Riveted gauntlet stores high, drives in, falls low, then locks.
    hx = [25,24,24,25,30,19,19,24,32,29,25,25,23,22][k.i]
    hy = [90,89,87,89,28,69,99,98,84,92,94,98,99,100][k.i]
    for side in (-1,1):
        px = hx if side<0 else 101+k.swing
        py = hy if side<0 else min(99,88+k.dy-k.swing)
        k.root.tube(IRON,16,64+side*24+k.dx,s.y-8,64+side*38,s.y+7,px,py)
        arm = s.at(side*30,-8)
        arm.slab(IRON,16,18,BRASS)
        arm.at(0,-11).slab(BRASS,18,8,OCHRE)
        arm.gem(HEAT,0,2,6,8)
        fist = k.root.at(px,py)
        fist.slab(IRON,16,17,BRASS)
        fist.at(0,-10).slab(BRASS,17,8,IRON)
        for x in (-11,-4,3,10):
            fist.at(x,6).slab(BRASS if k.i==5 and side<0 else IRON,4,9,BRASS)
        fist.stroke(HEAT[4],2,-10,-10,8,-10)
        fist.stroke(HEAT[5],1,-8,-11,-1,-11)
        if side<0 and k.i in (4,5,6):
            for x in (-8,-1,6):
                fist.stroke(HEAT[4],2,x,0,x,8)
                fist.stroke(HEAT[5],1,x,0,x,4)
        if side>0:
            vent = arm.at(3,-23)
            steam = [1,3,5,3,2,1,3,6,5,3,2,1,0,0][k.i]
            vent.stroke(IRON[3],2,0,-4,3,-6-steam,1,-8-steam)
            vent.ring(IRON[4],3,-10-steam,1,1)


# The narrow ranks turn three-quarters towards the viewer. Keep the same
# face height, shoulder socket, strike beats and floor as the solo pose.
def rank_toad(k):
    s = k.torso(89).at(0,-k.fall*k.fall-2*max(k.fall-2,0))
    for side in (-1,1):
        x = 64 + side * 19
        k.root.tube(JADE,10,x,116,x+side*5,103,64+k.dx,s.y+4)
    if k.i in (5,6):
        end = 15 if k.i == 5 else 26
        k.root.tube(WINE,5,end,76,end+6,81,39,84,53,88)
        k.root.ring(WINE[4],end,76,3,5)
    s.orb(JADE,1,1,24,23)
    s.orb(SAGE,-6,9,16,12)
    s.orb(JADE,-4,-8,22,17)
    for x,y in ((-17,-20),(2,-24)):
        s.orb(SAGE,x,y,9,10,4)
        s.ring(INK,x-2,y,4,6 if not k.shut else 1)
        if not k.shut:
            s.ring(PEARL[5],x,y-3,1,2)
    s.stroke(INK,5 if k.i==5 else 2,-24,-2,-13,1,0,-1,8,-4)
    s.stroke(PEARL[4],1,-20,2,-14,4,-6,3)
    s.ring(INK,-21,-9,1,1)
    s.ring(SAGE[4],1,-10,2,1)
    s.face(SAGE[2],13,-14,11,-22,27,-26,20,-16)
    s.gem(WINE,16,-25,4,7)
    for x in (-12,10):
        k.root.tube(JADE,7,64+k.dx+x,s.y+5,67+x,105,61+x,116)
        for d in (-4,0,4):
            k.root.stroke(SAGE[4],2,61+x,116,56+x+d,119)


def rank_moth(k):
    s = k.torso(71).at(0,[0,-2,-3,2,-1,6,3,0,-1,2,4,5,6,-3][k.i])
    span = [28,22,16,23,19,30,27,22,20,24,23,17,14,12][k.i]
    rise = [32,37,41,38,38,30,22,28,30,31,26,16,8,3][k.i]
    for side in (-1,1):
        w = s.at(0,0,side)
        dx,dy = span,-rise
        w.face(PEARL[2],0,6,dx-3,-3,dx,8,dx-5,16,9,12,11,22-k.fall*4)
        w.stroke(PEARL[4],2,4,4,dx-3,7,dx-6,13)
        w.face(AQUA[1],0,1,7,dy//2,dx-6,dy,dx+2,dy-1,dx,dy//2,dx-5,2,10,7)
        w.block(PEARL[3],5,-2,9,dy//2,dx,dy+2,dx-3,dy//2,dx-8,0)
        w.block(PEARL[4],6,-5,9,dy//2,dx,dy+2,dx-7,dy//2)
        w.stroke(PEARL[5],1,8,dy//2,dx-3,dy+3)
        if rise>15:
            w.orb(WINE,dx-7,dy//2+2,6,7)
            w.gem(OCHRE,dx-7,dy//2+2,3,5)
        w.tube(OCHRE,2,0,-9,3,-23,8,-28)
        w.gem(AQUA,8,-28,3,4)
        w.tube(PEARL,2,3,2,10,11,11+k.swing,19-4*k.fall)
    for j in range(3,-1,-1):
        s.orb(WINE,1+j, j*5, 9-j, 7)
    s.orb(PEARL,-1,-6,10,12)
    s.orb(AQUA,-3,-12,9,8)
    s.glaring(OCHRE,-5,-11,k.shut)
    s.gem(OCHRE,1,1,5,8)


def rank_guard(k, smelt):
    cloth, steel, gem = (ASH,IRON,HEAT) if smelt else (JADE,PEARL,AQUA)
    y = 78-max(k.fall-2,0)*5
    body = k.torso(y)
    boots(k,10,steel)
    body.slab(cloth,15,20,OCHRE)
    for j in range(3):
        body.at(-2,9-j*7).slab(steel,13+j,6,OCHRE)
    body.gem(gem,-4,-6,5,8)
    head = body.at(-2,-18)
    head.orb(steel,0,0,14,15)
    head.face(INK,-13,-3,8,-7,8,5,0,10,-10,8)
    head.glaring(gem,-7,0,k.shut)
    if smelt:
        head.at(-2,-9).slab(IRON,13,7,BRASS)
        head.at(3,4).slab(BRASS,6,9,IRON)
        for j in (0,3,6):
            head.stroke(INK,2,j,3,j,8)
    else:
        head.tube(SAGE,4,0,-8,1,-17,-9,-20,-12,-25)
        head.gem(WINE,-13,-25,4,7)
        head.face(SAGE[2],-17,-4,-10,-12,3,-15,12,-26,13,-16,20,-20,14,-8,17,-4,8,-2,0,-6)
        head.stroke(SAGE[5],2,-11,-7,1,-11,10,-19)
        head.gem(AQUA,4,-9,4,6)
    gx = [47,48,48,47,51,39,41,46,49,47,47,47,47,47][k.i]
    gy = y+6+k.dy
    k.root.tube(steel,9,53+k.dx,y+k.dy-7,48+k.dx,gy+4,gx,gy)
    tx = [41,41,42,41,48,20,22,39,44,43,43,43,44,44][k.i]
    ty = [53,52,51,52,32,72,95,62,54,60,65,84,95,99][k.i]
    k.root.tube(ASH,4,tx,ty,gx,gy,gx+5,min(114,gy+14))
    tip = k.root.at(tx,ty)
    if smelt:
        tip.face(IRON[3],-8,10,-6,-3,0,-8,10,-7,7,-4,1,4)
        tip.stroke(IRON[5],2,-7,7,-4,-2,1,-6,8,-6)
        tip.gem(HEAT,2,-1,4,5)
    else:
        tip.face(PEARL[3],-3,-10,6,-1,6,7,0,9,-4,5)
        tip.stroke(PEARL[5],1,-2,-8,4,0)
        tip.gem(JADE,1,2,3,4)
    k.root.at(gx,gy).slab(cloth,6,6,OCHRE)
    arm=body.at(12,5-k.fall*3)
    arm.orb(steel,0,-10,10,10)
    if smelt:
        arm.orb(BRASS,0,0,12,13)
        arm.orb(IRON,0,0,8,8)
        arm.stroke(HEAT[4],2,-4,-3,4,-3)
        arm.stroke(HEAT[4],2,-4,2,4,2)
    else:
        arm.face(SAGE[3],-8,10,-10,-5,0,-13,12,-16,10,6,0,12)
        arm.stroke(SAGE[5],2,-7,7,8,-12)
        arm.stroke(SAGE[2],1,-3,1,-4,-7)
        arm.gem(AQUA,5,5,4,6)


def rank_beetle(k):
    s = k.torso(89).at(0,-k.fall*k.fall-3*k.fall//2)
    s.orb(ASH,2,2,21,19)
    s.orb(BRASS,4,-7,21,24)
    for j in range(3):
        rib = s.at(-6+j*8,-22+j*j)
        rib.face(IRON[2],-7,9,-4,-7,0,-10,5,-11,9,-6,12,11,8,19,-2,23)
        rib.stroke(IRON[4],2,-5,5,-1,-8,4,-8)
        rib.stroke(HEAT[3],2,-1,-4,-3,6,0,16)
        rib.stroke(HEAT[5],1,-3,1,-3,7)
    for j,x in enumerate((48,64,80)):
        k.root.tube(IRON,5,x+k.dx,s.y+4,x+5,102,x+5-j*7,117)
        k.root.orb(BRASS,x+4,102,5,5)
    jaw=s.at(-6+k.swing,3)
    jaw.orb(IRON,0,0,15,13)
    jaw.glaring(HEAT,-6,1,k.shut)
    down = 6 if k.i in (4,6) else 0
    jaw.face(BRASS[2],-8,-7,-13,-7,-19,-12-down,-18,-3,-14,5,-9,4)
    jaw.stroke(OCHRE[5],1,-17,-9-down,-16,-4,-15,2)
    jaw.face(BRASS[2],1,5,5,10,-8,16+down,-15,14+down,-19,4+down,-13,9+down)
    jaw.stroke(OCHRE[4],1,-13,12+down,-15,11+down)


def rank_hound(k):
    s = k.torso(81).at(0,-max(0,k.fall-2)*5)
    for x in (49,74,84):
        k.root.tube(ASH,8,x+k.dx,s.y, x+3,97+k.fall*4,x,113)
        k.root.at(x,114).slab(IRON,6,6,OCHRE)
    s.tube(IRON,5,18,-4,23,-12,21,-24,24+k.swing//2,-29)
    s.gem(HEAT,24+k.swing//2,-31,5,8)
    s.orb(ASH,6,0,21,17)
    for j in (0,1,2):
        rib = s.at(j*6,0)
        rib.face(IRON[2],-7,0,-2,-15,7,-22,6,-6,9,1,1,9)
        rib.stroke(IRON[4],1,-3,-6,1,-15,5,-17)
        rib.stroke(HEAT[4],2,-2,-11,-5,-4,-2,1)
    s.orb(BRASS,5,2,13,16)
    s.orb(HEAT,5,2,10,12,4)
    for x in (0,5,9):
        s.stroke(INK,2,x,-7,x,11)
    y = [0,-1,-2,0,-7,11,13,6,-2,2,5,7,9,10][k.i]
    head = s.at(-10+k.swing,-10+y)
    head.orb(IRON,0,0,13,13)
    head.face(IRON[2],-9,-6,-17,7,-16,15,-9,18,3,11,8,-6)
    head.stroke(IRON[4],2,-15,7,-10,-4,-4,-5)
    head.stroke(INK,4,-15,10,-11,11)
    head.glaring(HEAT,-6,2,k.shut)
    head.face(IRON[2],-4,-10,0,-25,6,-15,14,-23,13,-5,9,7)
    head.stroke(IRON[5],1,5,-11,12,-19)
    gap = [0,1,3,1,5,-2,4,2,5,2,1,0,0,0][k.i]
    head.stroke(HEAT[3],4,-12,16,-5,13,2,7)
    head.stroke(INK,4,-13,19+gap,-6,17+gap,5,10)
    head.stroke(BONE[4],2,-12,14,-12,18)
    head.stroke(BONE[4],2,-8,14,-8,17)
    head.stroke(IRON[3],2,-13,21+gap,-6,19+gap,5,12)


RANKS = {
    MOON: dict(reed_toad=rank_toad, veil_moth=rank_moth, fen_lancer=lambda k: rank_guard(k,False)),
    "ironroot_pass": dict(slag_beetle=rank_beetle, coal_hound=rank_hound, rivet_guard=lambda k: rank_guard(k,True)),
}


CAST = {
    MOON: dict(reed_toad=toad, veil_moth=moth, fen_lancer=lambda k: guard(k,False,False),
               mire_knight=lambda k: guard(k,True,False), mire_queen=queen, moon_heron=heron),
    "ironroot_pass": dict(slag_beetle=beetle, coal_hound=lambda k: quadruped(k,False),
                          rivet_guard=lambda k: guard(k,False,True), anvil_warden=lambda k: guard(k,True,True),
                          iron_colossus=colossus, brass_ram=lambda k: quadruped(k,True)),
}


def sky(b, bands):
    for (a,start),(z,end) in zip(bands,bands[1:]):
        p,q = (tuple(bytes.fromhex(c)) for c in (start,end))
        for y in range(a,z+1):
            t = ((y-a)//3*3)/(z-a)
            rgb = tuple(round(u*(1-t)+v*t) for u,v in zip(p,q))
            b.line(rgb,(0,y),(383,y))


def shade(doc, lamps):
    source = doc.flatten().load()
    doc.add_layer("light")
    dest = doc.cel("light").image.load()
    for y in range(416):
        for x in range(384):
            darkness = min(.91, max(0, (abs(x-192)-60)//12, (179-y)//14, (y-341)//5)*.064)
            rgb = source[x,y][:3]
            for u,v,w,h,c,s in lamps:
                dx,dy = abs(x-u),abs(y-v)
                if dx>=w or dy>=h:
                    continue
                r = math.hypot(dx/w,dy/h)
                if r<1:
                    a = round(18*(1-r)**2)/18*s
                    rgb = tuple(n*(1-a)+m*a for n,m in zip(rgb,c))
            dest[x,y] = tuple(round(k*(1-darkness)+t*darkness) for k,t in zip(rgb,(9,15,28)))+(255,)


def leaves(q, rng, colors, n):
    for _ in range(n):
        x,y = rng.randrange(-18,20), rng.randrange(-11,11)
        c = rng.choice(colors)
        q.block(c,x,y,x+2,y-2,x+7,y-3,x+4,y,x+3,y+1)


def marsh(b, rng):
    sky(b,[(0,"0d152a"),(129,"20243f"),(177,"3d466d"),(208,"847ea0"),(233,"efaca0"),
           (253,"88a9ac"),(277,"38657a"),(310,"223549"),(415,"131b2b")])
    q = Quill(b)
    for _ in range(92):
        x,y = rng.randrange(384),rng.randrange(140,224)
        q.stroke("#cfbfd0",1,x,y,x+rng.randrange(1,3),y)
    for r,c in ((26,"#d1aabc"),(20,"#f8cbac"),(16,"#ffe9c3"),(12,"#fff8d2")):
        q.ring(c,171,221,r,r)
    for _ in range(65):
        x,y = rng.randrange(370),rng.randrange(195,241)
        q.stroke(rng.choice(["#d5a5aa","#f5bfa8","#edaf9b"]),1,x,y,x+rng.randrange(6,23),y)
    # Flooded ridge lines and the last remnant of a bell tower.
    for height,c in ((40,"#847494"),(29,"#685d80"),(17,"#374769")):
        for x in range(0,393,9):
            y = 254-int((.55+.33*math.sin(x/22+height))*height)-rng.randrange(5)
            q.block(c,x-12,254,x,y+1,x+6,y,x+20,254)
            for i in range(6):
                xx = x+rng.randrange(-2,6)
                q.stroke(c,1,xx,y+4,xx,y-rng.randrange(1,6))
    for x,h in ((145,23),(152,14),(139,12)):
        q.block("#384761",x-3,255,x-3,251-h,x,246-h,x+3,251-h,x+3,255)
        q.stroke("#aaa2ae",1,x+1,254-h,x+1,257-h)
    for j in range(54):
        y = 254+j
        for _ in range(19):
            x = rng.randrange(384)
            c = "#eabca7" if abs(x-171)<5+j//4 and rng.random()<.54 else rng.choice(["#41677d","#31556e","#51858f"])
            q.stroke(c,1,x,y,x+rng.randrange(2,12),y)
    # Low ferry, reed basket and a lantern reflected between the figures.
    q.face("#402938",153,274,171,278,194,276,188,282,161,282)
    q.stroke("#bc805a",1,157,276,172,278,190,277)
    q.stroke("#533440",2,173,273,158,285)
    q.stroke("#e0a362",1,172,273,159,284)
    for side in (-1,1):
        tree = q.at(192,190,side)
        for j in range(4):
            trunk = tree.at(71+33*j, rng.randrange(-12,14))
            trunk.tube(ASH,20,19,99,-3,58,8,35,5,10,19,-46)
            trunk.tube(ASH,9,7,40,-9,24,-33,15,-42,5)
            trunk.tube(ASH,6,9,68,31,34,43,26)
            for i in range(7):
                trunk.tube(ASH,4,0,66,8-i*3,87,19-i*7,98,23-i*8,108)
            for i in range(31):
                x,y = rng.randint(-44,42),rng.randint(-45,20)
                c = rng.choice(["#172a3e","#18283b","#1d3345"])
                trunk.ring(c,x,y,rng.randrange(11,24),rng.randrange(9,20))
                if i%2==0:
                    leaves(trunk.at(x,y+5),rng,["#1b3d45","#255155","#366961"],17)
            for i in range(22):
                x = rng.randrange(-44,39)
                y = rng.randrange(25,65)
                trunk.stroke("#1d3b43",1,x,14,x-2,24,x+1,34,x,y)
                for z in range(22,y,3):
                    trunk.stroke("#336358",1,x,z,x-2,z+2)
                    trunk.stroke("#224b4c",1,x,z+2,x+1,z+4)
    # Hook, hammered cage and warm glints at the far banks.
    q.tube(ASH,5,256,235,233,233,214,220,192,226,183,224)
    q.tube(ASH,2,193,226,184,220,175,221,172,218)
    q.tube(ASH,2,216,222,215,215,211,211)
    leaves(q.at(172,216),rng,["#355560","#58765d","#95a477"],9)
    q.stroke("#c3855d",1,224,230,212,222,193,227)
    q.stroke(INK,2,192,225,192,251)
    for y in range(227,251,4):
        q.stroke(OCHRE[3],1,192,y,193,y+2)
    q.face("#876049",185,257,192,249,199,257,197,269,187,269)
    q.block("#4c977e",188,257,196,257,195,267,189,267)
    q.stroke("#c2edbe",2,192,258,192,264)
    q.stroke(OCHRE[4],1,187,256,192,251,197,256)
    q.stroke("#513347",2,186,266,198,266)
    for _ in range(39):
        x,y = rng.randrange(384),rng.randrange(281,301)
        q.ring("#192f40",x,y+1,7,2)
        q.ring("#477161",x,y,6,1)
        if rng.random()<.18:
            q.block("#e88691",x,y,x-5,y-3,x-1,y-2,x,y-5,x+2,y-2,x+5,y-3)
            q.ring("#f9d199",x,y-2,1,1)
    for x,y in ((200,286),(215,289),(140,283)):
        q.ring("#2a4740",x,y,6,2)
        q.stroke("#799354",1,x-5,y-1,x+5,y-1)
        q.block("#ed9691",x,y,x-5,y-4,x-2,y-3,x,y-6,x+2,y-3,x+5,y-4)
        q.ring("#ffe5a0",x,y-2,1,1)
    for x in range(0,388,6):
        y = 308-rng.randrange(4)
        q.block("#1f3942",x-8,322,x-5,y,x+3,y-3,x+11,322)
        for j in range(5):
            h = rng.randrange(6,21)
            u = x+rng.randrange(-7,8)
            q.stroke(rng.choice(["#275149","#516c50","#344a45"]),1,u,y+1,x,y-h//2,u-5,y-h)
            if j==0:
                q.stroke("#a46556",2,u-5,y-h,u-4,y-h+4)
    return [(171,221,58,54,(249,192,151),.36),(192,262,36,39,(67,229,191),.73),
            (192,292,32,12,(78,199,167),.29)]


def iron(b, rng):
    sky(b,[(0,"101529"),(134,"293251"),(168,"62617f"),(210,"bd8181"),(242,"f8aa68"),
           (256,"86545b"),(280,"5d3b50"),(330,"25233b"),(415,"141926")])
    q = Quill(b)
    for _ in range(93):
        x,y = rng.randrange(384),rng.randrange(153,231)
        q.stroke(rng.choice(["#995e73","#d9826a","#ffbd77"]),rng.randrange(1,4),x,y,x+rng.randrange(2,34),y)
    for n,(base,light) in enumerate((("#81586c","#dba497"),("#58435e","#986671"),("#3c354e","#7c515b"))):
        for x in range(-10,428,36):
            y = rng.randrange(170,207)+31*n
            q.block(base,x-56,299,x,y,x+9,y+8,x+13,y+25,x+20,y+26,x+54,300)
            q.block(light,x-21,y+37,x,y,x+9,y+8,x+2,y+7,x,y+16,x-7,y+16)
            q.block(light,x+11,y+25,x+24,y+31,x+38,y+58,x+21,y+40)
    bridge = q.at(0,268)
    for x in range(0,385,29):
        bridge.stroke("#2a253b",5,x,0,x,43)
        bridge.stroke("#332737",3,x,18,x+13,5,x+22,5,x+29,18)
        bridge.stroke("#332737",2,x,-7,x,0)
    bridge.stroke("#332737",2,0,-6,383,-6)
    bridge.stroke("#292235",5,0,0,383,0)
    bridge.stroke("#9f6056",1,0,-2,383,-2)
    # Forged crown of the pass. Twin pressure valves light the lower grate.
    gate = q.at(192,249)
    for x,h in ((-24,24),(26,38),(-34,13),(37,17)):
        gate.at(x,6-h//2).slab(ASH,5,h//2+17,BRASS)
        gate.at(x,-h-9).slab(BRASS,6,5,IRON)
        gate.stroke(HEAT[4],1,x-3,-h-11,x+3,-h-11)
        for j in range(18):
            gate.ring("#6f5062",x+j,-h-13-j*2,rng.randrange(1,9),rng.randrange(2,6))
    gate.at(0,4).slab(ASH,20,24,BRASS)
    gate.at(0,-17).slab(BRASS,22,6,IRON)
    gate.face(ASH[2],-15,-8,0,-28,15,-8,13,16,-14,16)
    gate.stroke(OCHRE[3],1,-13,-9,0,-26,13,-9)
    gate.gem(HEAT,0,-12,5,6)
    gate.at(0,6).slab(ASH,10,10,BRASS)
    for x in range(-6,7,3):
        gate.stroke("#ef672c",2,x,6,x,12)
        gate.stroke("#ffbe60",1,x,8,x,12)
    gate.stroke(BRASS[3],2,-17,0,17,0)
    for x in (-7,7):
        gate.stroke(HEAT[3],2,x,-4,x,-1)
    for x in (-18,18):
        gate.stroke("#a84136",3,x,25,x,35,x+2,46)
        gate.stroke("#f58643",1,x,25,x,34,x+1,40)
    for side in (-1,1):
        cliff = q.at(192,0,side)
        for x in range(32,205,15):
            y = max(151,290-(x-31)*2+rng.randrange(-13,10))
            cliff.block("#242236",x,308,x,y+12,x+11,y,x+22,y+3,x+26,316)
            cliff.block("#3c3045",x,y+12,x+11,y,x+8,y+39,x+2,y+62)
            cliff.stroke("#895568",1,x,y+12,x+10,y)
            for j in range(7):
                xx = x+rng.randrange(1,9)
                cliff.stroke("#594152",1,xx,y+16,xx-2,y+rng.randrange(17,30))
        cliff.tube(ASH,11,118,136,68,182,65,215,48,244)
        cliff.tube(ASH,6,68,183,53,175,46,149)
        cliff.tube(ASH,4,66,210,47,190,42,171)
        cliff.tube(ASH,4,62,220,56,248,37,266)
        for j in range(26):
            x = 119-j*4
            y = 172+int(j*3.1+10*math.sin(j/9))
            cliff.ring(INK,x,y,4,4)
            cliff.ring("#463749",x,y,3,3)
            cliff.ring("#1b2032",x,y,1,1)
            cliff.stroke("#936154",1,x-3,y,x-1,y-2)
        for j in range(28):
            x = rng.randrange(8,190)
            y = 307-x//9+rng.randrange(-10,6)
            cliff.block("#1d1b32",x-9,318,x-9,y+10,x,y,x+13,y+4,x+28,319)
            cliff.stroke("#564050",2,x-7,y+9,x,y,x+11,y+4)
        for x in (51,104,144):
            cliff.at(x,281).slab(ASH,8,26,BRASS)
            cliff.at(x,257).slab(BRASS,11,6,IRON)
            cliff.stroke(HEAT[3],2,x-4,267,x-4,274)
    for x in (174,210):
        q.stroke("#3c2631",6,x,272,x,289,x-2,297)
        q.stroke("#b04234",4,x,274,x,292,x-2,297)
        q.stroke("#ff9853",1,x,275,x,293,x-2,297)
        q.ring("#8d382f",x-2,297,7,2)
        q.stroke("#f58643",1,x-8,297,x+3,297)
        q.ring(INK,x,249,4,4)
        q.ring(BRASS[3],x,249,3,3)
        q.ring(INK,x,249,1,1)
    return [(192,255,42,44,(245,111,44),.6),(174,284,14,24,(255,116,69),.5),
            (210,284,14,24,(255,116,69),.5)]


def lane(doc, rng, wet):
    doc.add_layer("lane")
    q = Quill(doc.cel("lane"))
    edge, turf, light, soil, rim, shadow = palette(
        "162936 314647 536053 5a4a46 896749 352e37" if wet else
        "191a2d 393040 5d4545 594147 926156 30253a")
    q.block(turf,0,305,383,305,383,415,0,415)
    q.block(soil,0,319,383,319,383,344,0,344)
    q.block(edge,0,345,383,345,383,415,0,415)
    for x in range(-9,401,12):
        y = rng.randrange(314,322)
        q.block(soil,x-11,323,x-4,y,x+12,y+2,x+19,325)
        q.stroke(shadow,1,x-4,y,x+9,y+1)
        if wet:
            # Mooring boards, chipped corners, staggered joints.
            for j in range(3):
                u,v = x+(j%2)*7,321+j*8
                q.stroke(shadow,1,u,v,u+13,v)
                if rng.randrange(3)==0:
                    q.stroke(shadow,1,u+4,v-8,u+3,v)
                q.stroke(rim,1,u+2,v+1,u+rng.randrange(3,10),v+1)
        else:
            for j in range(3):
                u,v = x+(j%2)*6,321+j*9
                q.stroke(shadow,1,u,v,u+4,v+3,u+10,v+2,u+14,v)
                q.stroke(rim,1,u+4,v+2,u+7,v+1)
        for j in range(5):
            u,v = rng.randrange(x,x+12),rng.randrange(317,343)
            q.stroke(rng.choice((shadow,rim,soil)),1,u,v,u+rng.randrange(1,5),v)
    for _ in range(95):
        x,y = rng.randrange(384),rng.choice((rng.randrange(304,317),rng.randrange(345,362)))
        colors = (light,turf,edge) if y<320 else (edge,shadow,turf)
        if wet:
            leaves(q.at(x,y),rng,colors,8)
            for i in range(3):
                q.stroke(rng.choice(colors),1,x+i,y,x+i-3,y-rng.randrange(4,13))
            if rng.randrange(9)==0:
                q.ring(OCHRE[3],x-3,y-7,1,1)
                q.ring(PEARL[5],x-3,y-8,0,0)
        else:
            h = rng.randrange(2,7)
            w = rng.randrange(3,9)
            q.block(edge,x-w,y,x-1,y-h,x+4,y-h,x+w,y)
            q.stroke(turf if y>320 else light,1,x-w+1,y-1,x-1,y-h,x+3,y-h)
            if rng.randrange(9)==0:
                q.stroke(HEAT[3],1,x-3,y,x,y-2)


def windbank(wet):
    doc = Drawing(48,48,count=16,clip="bank",ms=250,pivot=(24,40))
    breeze = [0,1,3,4,4,3,1,0,-1,-3,-4,-3,-1,0,1,0]
    for i in range(16):
        q = Quill(doc.cel("ink",i))
        for j, (x,h) in enumerate(((15,14),(20,21),(24,30),(27,27),(35,18))):
            d = breeze[(i-j)%16]
            top = x+(x-24)//3+d
            stem = JADE if wet else ASH
            q.stroke(stem[0],3,x,40,x-1+d//3,40-h//2,top,40-h)
            q.stroke(stem[3],1,x,40,x-1+d//3,40-h//2,top,40-h)
            if wet:
                q.stroke(OCHRE[2],3,top,40-h,top+d//3,35-h)
                q.stroke(OCHRE[4],1,top-1,39-h,top-1+d//3,35-h)
            else:
                q.stroke(BRASS[2],2,top,40-h,top+3,35-h)
                q.ring(HEAT[3],top+3,35-h,1,1)
                q.ring(HEAT[5],top+2,35-h,0,0)
            leaf = q.at(x,40,1 if j%2 else -1)
            leaf.face(stem[2],0,0,2,-9,12+d//3,-16,7,-6)
            leaf.stroke(stem[4],1,1,-2,4,-9,8+d//3,-12)
    return doc


def landscape(args, out):
    zone = args.zone
    wet = zone == MOON
    rng = random.Random(57483 if wet else 1034)
    plate = Drawing(384,416,pivot=(192,330),clip="plate",loop=False)
    lamps = (marsh if wet else iron)(plate.cel(),rng)
    lane(plate,rng,wet)
    shade(plate,lamps)
    scene = flat(plate,out,1)
    assert scene.getchannel("A").getextrema()==(255,255)
    save(scene,f"scenery/{zone}-combat.png",args)
    save(scene.crop((0,116,384,372)),f"scenery/{zone}.png",args)
    subprocess.run(["node", str(Path(__file__).with_name("road-fx.mjs")),str(out/"lamps")], check=True)
    atlas = Image.new("RGBA",(768,96))
    atlas.paste(flat(windbank(wet),out,16))
    atlas.paste(Image.open(out/"lamps"/(zone+".png")),(0,48))
    save(atlas,f"trails/{zone}.png",args)
    for y in (0,48):
        keyframes = [atlas.crop((i*48,y,i*48+48,y+48)) for i in range(16)]
        assert len({c.tobytes() for c in keyframes}) >= 8
        for c in keyframes:
            x0,y0,x1,y1 = c.getbbox()
            assert min(x0,y0)>0 and max(x1,y1)<48
    scenes = []
    strips = Image.new("RGB",(8*96,96))
    for f in range(32):
        s = scene.copy()
        x,y = (192,268) if wet else (192,249)
        u,v = (f//2)*48, (f%16)*48
        s.alpha_composite(atlas.crop((u,0,u+48,48)),(95+13-24,288))
        s.alpha_composite(atlas.crop((v,48,v+48,96)),(x-24,y-24))
        if f%2==0:
            strips.paste(s.crop((84,288,132,336)),(f//4*96,f%4//2*48))
            strips.paste(s.crop((x-24,y-24,x+24,y+24)),(f//4*96+48,f%4//2*48))
        scenes.append(s.crop((95,193,290,363)).resize((390,340),NEAREST))
    scenes[0].save(out/"trail.png")
    scenes[0].save(out/"landscape.apng",save_all=True,append_images=scenes[1:],duration=125,loop=0)
    strips.resize((strips.width*2,strips.height*2),NEAREST).save(out/"motion.png")


def flat(doc, folder, columns):
    folder = Path(tempfile.mkdtemp(dir=folder,prefix=doc.clip+"-"))
    doc.save(folder/doc.clip, sheets=(columns, (doc.count+columns-1)//columns))
    dst = folder/(doc.clip+"-atlas")
    meta = export(doc, dst, columns=columns, godot=False)
    assert tuple(meta["pivot"]) == doc.pivot
    for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
        assert frame["rect"] == [doc.width*(i%columns), doc.height*(i//columns), doc.width, doc.height]
        assert frame["ms"] == doc.frames[i].ms
    image = Image.open(dst/(doc.clip+".png")).convert("RGBA")
    assert not any(image.getchannel("A").histogram()[1:-1])
    return image


def save(image, filename, args):
    staged = WORK/"stage"/args.zone/"apps/mobile/public/art"/filename
    staged.parent.mkdir(parents=True, exist_ok=True)
    image.save(staged, optimize=True)
    if args.ship:
        (PUBLIC/filename).parent.mkdir(parents=True, exist_ok=True)
        image.save(PUBLIC/filename, optimize=True)
    if args.check or args.ship:
        with Image.open(PUBLIC/filename) as old:
            assert image.size == old.size and old.convert("RGBA").tobytes() == image.tobytes(), filename


def actors(args, out, crew, ranks=False):
    out.mkdir(exist_ok=True,parents=True)
    poses = Image.new("RGB", (128*7, 128*len(crew)), "#373c52")
    frames = [Image.new("RGB", (128*len(crew), 128), "#373c52") for i in range(14)]
    for row, (name, draw) in enumerate(crew.items()):
        doc = Drawing(144,128,count=16,clip=name.replace("_","-"),ms=120,pivot=(64,120),loop=False)
        for i in range(14):
            b = doc.cel("ink",i)
            draw(Key(b,i))
            x0,y0,x1,y1 = b.image.getbbox()
            assert min(x0,y0) > 0 and max(x1,y1)<128, (name,i,(x0,y0,x1,y1))
            if i==0:
                mask = b.image.getchannel("A")
                doc.cel("ink",14).image.paste((255,255,255,255),(0,0,144,128),mask)
            frames[i].paste(b.image.crop((0,0,128,128)), (row*128,0),b.image.crop((0,0,128,128)))
            keys = [0,2,4,5,6,8,13]
            if i in keys:
                poses.paste(b.image, (keys.index(i)*128,row*128),b.image)
        atlas = flat(doc,out,4)
        keys = [atlas.crop((i%4*144,i//4*128,i%4*144+128,i//4*128+128)) for i in range(16)]
        assert len({c.tobytes() for c in keys[:14]}) == 14, name
        assert keys[14].getchannel("A").tobytes() == keys[0].getchannel("A").tobytes()
        assert keys[15].getbbox() is None
        file = f"{args.zone}_rank-{name}" if ranks else f"{name}-v1"
        save(atlas,f"refined-pixel/enemies/{file}.png",args)
    poses.save(out/"keys.png")
    ImageOps.grayscale(poses).save(out/"values.png")
    frames = [f.resize((f.width*2,f.height*2), NEAREST) for f in frames]
    frames[0].save(out/"idle.png")
    frames[0].save(out/"poses.apng",save_all=True,append_images=frames[1:],loop=0,
                   duration=[200]*4+[150,60,110,150,80,120,100,140,170,400])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zone", choices=list(CAST))
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check", action="store_true")
    action.add_argument("--ship", action="store_true")
    args = parser.parse_args()
    out = WORK/"proof"/args.zone
    out.mkdir(exist_ok=True,parents=True)
    actors(args, out, CAST[args.zone])
    actors(args, out/"ranks", RANKS[args.zone], True)
    landscape(args,out)
    print("Inspect", out)


if __name__ == "__main__":
    main()
