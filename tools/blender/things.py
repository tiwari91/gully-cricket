# Cow, dog, scooter, chair, bricks and bat: models/things.glb. Parts that move are separate meshes with their own origin,
# which js/art/things.js knows. Run: Blender -b --factory-startup -P tools/blender/things.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import numpy as np
from sculpt import *
from glb import Glb
from lane import Bag, hexc, clamp
G = Glb()
def put(name, bag, f=None, steps=(.02, .05, .11), power=.6):
	P, N, T, C = bag.out(); o = shade(f, P, N, steps, power)[:, None] if f is not None else 1; G.mesh(name, P, N, T, np.concatenate([ clamp(C * o), np.zeros((len(P), 1), F) ], 1))
def own(name, f, lo, hi, h, faces, colour, power=.6, steps=(.02, .05, .11), more=None):
	b = Bag(); P, N, T = carve(f, lo, hi, h, faces); b.add(P, N, T, colour(P, N) if callable(colour) else colour); [ more(b) ] if more else None; put(name, b, f, steps, power)
sx = lambda p: np.stack([ np.abs(p[:, 0]), p[:, 1], p[:, 2] ], 1)

def collar(b, c, n, r, t, col):
	n = norm(n); x = v(1, 0, 0); y = np.cross(n, x); b.tube([ v(*c) + (x * np.cos(a) + y * np.sin(a)) * r for a in np.linspace(0, 2 * np.pi, 19) ], t, col, 6)
# ---- cow: 1.9 m long, 1.35 m high ----
W, PATCH, PINK, HOOF = hexc("#f4ecdd"), hexc("#8a5a3c"), hexc("#e8b7a4"), hexc("#3b2d26")
def body(p):
	q = sx(p); t = egg(p, (0, .95, .32), (.31, .32, .50)); t = smin(t, egg(p, (0, .93, -.12), (.33, .35, .50)), .2); t = smin(t, egg(p, (0, 1.0, -.42), (.25, .32, .32)), .16); t = smin(t, egg(p, (0, 1.29, -.38), (.13, .13, .20)), .14)
	t = smin(t, limb(p, (0, 1.06, -.48), (0, 1.18, -.74), .19, .13), .12); t = smin(t, limb(p, (0, .82, -.60), (0, 1.0, -.76), .05, .05), .12); t = smin(t, limb(q, (.16, 1.12, .60), (.18, .85, .56), .11, .13), .12); t = smin(t, limb(q, (.17, .95, -.42), (.18, .72, -.42), .13, .10), .1)
	t = smin(t, limb(p, (0, 1.24, -.2), (0, 1.22, .66), .05, .05), .16); u = egg(p, (0, .60, .36), (.13, .10, .17)); u = smin(u, limb(q, (.05, .54, .33), (.055, .47, .33), .022, .014), .03); t = smin(t, u, .05); return t - .006 * crease(noise(p, 5, 3) * 3 + p[:, 2] * 14) * np.exp(-((p[:, 2] + .62) / .16) ** 2)
def cowc(P, N):
	n = noise(P, 4.2, 8) + .35 * noise(P, 11, 2); c = np.where((n > .22)[:, None], PATCH * (1 + .12 * noise(P, 30, 1))[:, None], W * (1 - .05 * noise(P, 9, 4))[:, None]); u = (length(P - v(0, .56, .36)) < .17) & (P[:, 1] < .64); c[u] = PINK; d = smooth(P[:, 1], .8, .55)[:, None]; return c * (1 - .16 * d * v(.6, 1, 1.3))
own("cow", body, (-.5, .4, -1.0), (.5, 1.55, 1.0), .024, 3000, cowc)
def head(p):      # origin at the neck joint (0, 1.18, -.72)
	q = sx(p); t = egg(p, (0, .05, -.06), (.145, .155, .19)); t = smin(t, limb(p, (0, .01, -.12), (0, -.10, -.36), .115, .078), .09); t = smin(t, egg(p, (0, -.115, -.39), (.095, .075, .075)), .04); t = smin(t, limb(p, (0, 0, .02), (0, -.06, .14), .13, .15), .1); t = smin(t, limb(q, (.09, .10, -.14), (.12, .09, -.08), .04, .05), .05)
	t = smax(t, -egg(q, (.045, -.095, -.462), (.018, .013, .02)), .012); return smax(t, -(np.abs(p[:, 1] + .150 + .02 * np.cos(p[:, 0] * 20)) - .004 + smooth(p[:, 2], -.40, -.34) * .05), .01)
def headc(P, N): n = noise(P, 6, 5); c = np.where((np.abs(P[:, 0]) + .3 * n > .10)[:, None] & (P[:, 1] > -.05)[:, None], PATCH, W); m = smooth(P[:, 2], -.31, -.36)[:, None]; return c * (1 - m) + PINK * m
def cowbits(b):
	for s in (-1, 1):
		b.shape(lambda p, s=s: np.maximum(np.abs(egg(p @ rot(0, 0, s * .28), (s * .235, .115, .0), (.125, .055, .062))) - .010, -(p[:, 2] + .05 - .05)) if False else smax(egg(p, (s * .235, .055, -.0), (.125, .050, .055), rot(0, s * .25, -s * .35)), -egg(p, (s * .245, .055, -.045), (.095, .033, .035), rot(0, s * .25, -s * .35)), .012), (min(s * .1, s * .4), -.05, -.1), (max(s * .1, s * .4), .17, .1), .012, 340, PATCH)
		b.tube([ (s * .085, .17, -.02), (s * .13, .235, -.03), (s * .175, .30, -.05), (s * .175, .375, -.085) ], .0, "#5d4a3a", 7); r = [ .034, .028, .020, .005 ]; P = b.P[-1]; pts = [ v(s * .085, .17, -.02), v(s * .13, .235, -.03), v(s * .175, .30, -.05), v(s * .175, .375, -.085) ]
		for i in range(4): P[i * 7:i * 7 + 7] = pts[i] + b.N[-1][i * 7:i * 7 + 7] * r[i]
		b.shape(lambda p: ball(p, (s * .118, .07, -.165), .031), (s * .118 - .04, .03, -.21), (s * .118 + .04, .11, -.12), .010, 120, "#1a1210"); b.lathe((s * .134, .083, -.188), [ (0, -.007), (.007, 0), (0, .007) ], "#ffffff", 6); b.tube([ (s * .095, .10, -.19), (s * .125, .112, -.178), (s * .148, .098, -.15) ], .007, "#5b3a2a", 5)
	collar(b, (0, -.05, .10), (0, .45, -.9), .172, .017, "#d8463c"); b.lathe((0, -.235, .02), [ (0, .075), (.02, .07), (.035, .04), (.048, 0), (.04, 0), (0, .01) ], "#d9b13b", 10)
own("cowHead", head, (-.3, -.3, -.6), (.3, .3, .35), .016, 1500, headc, .5, (.012, .03, .07), cowbits)
def leg(p, hind): k = .03 * hind; t = path(p, [ (0, .04, 0), (0, -.10, .0 + k), (0, -.30, -.01 + 2.2 * k), (0, -.58, .0) ], [ .105, .082, .050, .042 ], .05); return smin(smin(t, ball(p, (0, -.31, 2.2 * k), .055), .03), limb(p, (0, -.60, 0), (0, -.665, -.012), .044, .058), .015)
for n, hd in (("cowFront", 0), ("cowHind", 1)):
	own(n, lambda p, hd=hd: smax(leg(p, hd), -.68 - p[:, 1], .006), (-.16, -.72, -.2), (.16, .18, .26), .016, 520, lambda P, N: np.where((P[:, 1] < -.605)[:, None], HOOF, W * (1 - .30 * smooth(P[:, 1], -.35, -.6))[:, None]), .3)
b = Bag(); b.tube([ (0, .02, 0), (0, -.1, .045), (0, -.32, .055), (0, -.55, .04) ], .022, W, 7); f = lambda p: egg(p, (0, -.65, .04), (.045, .13, .045)) - .008 * np.sin(np.arctan2(p[:, 0], p[:, 2] - .04) * 6); b.shape(f, (-.09, -.82, -.05), (.09, -.5, .13), .014, 260, "#3a2a22"); put("cowTail", b)

# ---- dog: 0.75 m long ----
TAN, CREAM = hexc("#c8823f"), hexc("#f4e6cd")
def dbody(p): q = sx(p); t = egg(p, (0, .385, .10), (.092, .098, .17)); t = smin(t, egg(p, (0, .375, -.10), (.105, .118, .15)), .08); t = smin(t, limb(p, (0, .42, -.16), (0, .52, -.25), .082, .062), .06); t = smin(t, limb(q, (.05, .40, .18), (.07, .28, .19), .055, .048), .05); return smin(t, limb(q, (.06, .37, -.14), (.07, .27, -.14), .05, .040), .04) - .004 * noise(p, 34, 3)
own("dog", dbody, (-.2, .15, -.4), (.2, .65, .35), .014, 1300, lambda P, N: np.where((((P[:, 1] < .335) | (P[:, 2] < -.13 - (P[:, 1] - .40) * .9) & (np.abs(P[:, 0]) < .055)))[:, None], CREAM, TAN * (1 - .22 * smooth(P[:, 1], .42, .49) * (P[:, 2] > -.2))[:, None]), .5, (.01, .03, .06))
def dhead(p): q = sx(p); t = egg(p, (0, 0, .0), (.088, .083, .092)); t = smin(t, limb(p, (0, -.022, -.07), (0, -.035, -.165), .050, .034), .045); t = smin(t, egg(q, (.03, -.045, -.12), (.03, .028, .05)), .03); return smax(t, -(np.abs(p[:, 1] + .058) - .003 + smooth(p[:, 2], -.13, -.10) * .04), .006)
def dogbits(b):
	b.shape(lambda p: egg(p, (0, -.018, -.196), (.022, .017, .016)), (-.04, -.05, -.23), (.04, .02, -.16), .006, 110, "#1c1411"); b.shape(lambda p: egg(p, (0, -.078, -.13), (.020, .008, .045)), (-.04, -.1, -.2), (.04, -.05, -.06), .007, 90, "#e0716e")
	for s in (-1, 1):
		b.shape(lambda p: ball(p, (s * .040, .030, -.078), .0165), (s * .04 - .025, 0, -.11), (s * .04 + .025, .06, -.05), .006, 90, "#1a1210"); b.lathe((s * .044, .037, -.0925), [ (0, -.004), (.004, 0), (0, .004) ], "#ffffff", 5)
		b.shape(lambda p: smax(path(p, [ (s * .055, .06, .015), (s * .085, .125, .01), (s * .108, .098, -.035) ], [ .034, .026, .008 ], .01) * .9, np.abs((p - v(s * .08, .1, 0)) @ norm([ s * .35, .1, .9 ])) - .016, .008), (min(s * .01, s * .15), .02, -.08), (max(s * .01, s * .15), .17, .07), .008, 240, "#8f5526")
	collar(b, (0, -.055, .045), (0, .75, -.66), .076, .011, "#2f6da0")
own("dogHead", dhead, (-.15, -.13, -.24), (.15, .14, .13), .011, 800, lambda P, N: np.where(((P[:, 2] < -.085) | (np.abs(P[:, 0]) < .016) | (P[:, 1] < -.045))[:, None], CREAM, TAN), .45, (.008, .02, .045), dogbits)
own("dogLeg", lambda p: smax(smin(path(p, [ (0, .03, 0), (0, -.12, .012), (0, -.27, 0) ], [ .040, .024, .018 ], .02), egg(p, (0, -.283, -.014), (.025, .02, .036)), .015), -.30 - p[:, 1], .004), (-.06, -.32, -.07), (.06, .09, .07), .010, 300, lambda P, N: np.where((P[:, 1] < -.17)[:, None], CREAM, TAN), .3, (.008, .02))
own("dogTail", lambda p: path(p, [ (0, 0, 0), (0, .10, .05), (0, .20, .035), (0, .245, -.03) ], [ .026, .026, .024, .012 ], .02) - .004 * noise(p, 40, 1), (-.05, -.05, -.08), (.05, .3, .12), .010, 260, lambda P, N: np.where((P[:, 1] > .2)[:, None], CREAM, TAN), .2, (.01,))

# ---- scooter: 1.7 m long, 1.05 m high. No real make. White parts take the paint of each scooter. ----
PT, DK, CH = hexc("#ffffff"), hexc("#2a2624"), hexc("#c9ccca")
def shell(p):
	q = sx(p); tail = egg(p, (0, .55, .46), (.20, .19, .42)); tail = smin(tail, egg(q, (.135, .46, .47), (.115, .165, .30)), .05); tail = smin(tail, limb(p, (0, .57, .12), (0, .60, .62), .125, .13), .08); tail = smax(tail, .30 - p[:, 1], .03); arch = length(p[:, 1:] - v(.22, .55)[None]) - .255; tail = smax(tail, -np.maximum(arch, np.abs(p[:, 0]) - .075), .02); tail = smax(tail, p[:, 1] - .70, .03)
	floor = slab(p, (0, .275, -.16), (.165, .028, .30), .025); y = p[:, 1]; bend = -.47 + .16 * (y - .3) - .26 * (y - .55) ** 2 * (y > .55); wide = .215 - .10 * smooth(y, .62, .95) ; leg = smax(np.abs(p[:, 2] - bend - .30 * p[:, 0] ** 2 * 3) - .016, np.maximum(np.abs(p[:, 0]) - wide, np.maximum(.25 - y, y - .92)), .022); t = smin(smin(tail, floor, .05), leg, .05)
	guard = smax(np.abs(length(p[:, 1:] - v(.22, -.62)[None]) - .245) - .014, np.maximum(np.abs(p[:, 0]) - .078 + .10 * np.maximum(0, -p[:, 2] - .70), .27 - y), .02); t = np.minimum(t, guard); hd = egg(p, (0, .985, -.415), (.115, .085, .115)); hd = smin(hd, limb(q, (0, .985, -.39), (.20, .995, -.355), .045, .026), .05); t = np.minimum(t, smin(hd, limb(p, (0, .90, -.415), (0, .72, -.455), .050, .058), .04)); return t - .004 * np.exp(-((np.abs(q[:, 0] - .135) - .0) / .02) ** 2) * (np.abs(p[:, 1] - .47) < .012)
own("scooter", shell, (-.36, .15, -1.0), (.36, 1.15, 1.0), .0165, 5200, PT, .55)
b = Bag()
b.shape(lambda p: smax(smin(slab(p, (0, .728, .24), (.125, .05, .23), .05), slab(p, (0, .748, .60), (.115, .05, .15), .05), .02), -(ring(p, (0, .80, .455), .0, .02, 0)), .01) - .003 * np.cos(p[:, 2] * 70), (-.2, .62, -.05), (.2, .88, .82), .017, 900, "#5b3420")
b.lathe((0, .985, -.545), [ (0, -.0), (.062, .004), (.070, .012), (.070, .03) ], "#fff3c9", 14, 2, (0, 0, 0)); b.ring((0, .985, -.533), .072, .009, CH, 2, 18, 5)
for s in (-1, 1):
	b.rod((s * .19, .995, -.355), (s * .33, 1.0, -.345), .021, .021, DK, 8, True); b.rod((s * .18, .985, -.40), (s * .30, .985, -.415), .006, .006, CH, 5); b.tube([ (s * .15, 1.02, -.39), (s * .19, 1.12, -.39), (s * .23, 1.19, -.385) ], .007, CH, 5); b.lathe((s * .235, 1.215, -.375), [ (0, .012), (.045, .01), (.050, 0), (.03, -.016), (0, -.02) ], CH, 12, 2, (0, 0, 0)); b.lathe((s * .115, .985, -.505), [ (0, 0), (.018, .0), (.022, .014), (0, .016) ], "#f39a1d", 8, 2)
	b.lathe((s * .155, .60, .80), [ (0, .02), (.022, .012), (.024, 0) ], "#f39a1d", 8, 2)
b.box(-.07, .07, .42, .52, .865, .88, "#f7d04a", .006).box(-.045, .045, .455, .48, .878, .884, "#2a2624", .002); b.shape(lambda p: egg(p, (0, .60, .85), (.05, .03, .025)), (-.07, .55, .8), (.07, .65, .9), .010, 120, "#d8312a"); b.tube([ (.09, .24, .35), (.115, .22, .55), (.12, .24, .72) ], .024, "#a9acaa", 8); b.lathe((.12, .24, .70), [ (.030, 0), (.034, .02), (.034, .14), (.028, .15), (0, .15) ], "#8a8d8a", 9, 2)
b.box(-.075, .075, .20, .30, .30, .52, "#6f7270", .02).tube([ (-.11, .26, .1), (-.15, .14, .16), (-.16, .02, .18) ], .010, CH, 5); b.rod((-.055, .22, -.62), (-.045, .62, -.50), .017, .02, CH, 7); b.rod((.055, .22, -.62), (.045, .62, -.50), .017, .02, CH, 7); [ b.box(-.13, .13, .302, .312, z - .012, z + .012, DK, .003) for z in (-.34, -.27, -.20, -.13, -.06, .01) ]; b.box(.17, .30, .955, .985, -.335, -.30, CH, .008) if False else None
put("scooterBits", b)
b = Bag(); b.tube([ (0, .162 * np.cos(a), .162 * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 25) ], .054, DK, 9); b.lathe((-.035, 0, 0), [ (0, 0), (.05, 0), (.105, .018), (.115, .0), (.120, .035), (.115, .07), (.105, .052), (.05, .07), (0, .07) ], CH, 18, 0); [ b.box(-.041, .041, -.012, .012, .055, .11, "#7d807e", .004, (rot(k * 1.2566, 0, 0), (0, 0, 0))) for k in range(5) ]; put("wheel", b)

# ---- plastic chair: origin at the seat height 0.4 ----
def chair(p):
	q = sx(p); y0 = -.4; seat = smax(slab(p, (0, y0 + .43, 0), (.225, .020, .205), .02) + .0, -egg(p, (0, y0 + .50, -.01), (.19, .062, .17)), .01); legs_ = np.minimum(limb(q, (.185, y0 + .42, -.165), (.225, y0 + .005, -.205), .026, .021), limb(q, (.185, y0 + .42, .17), (.225, y0 + .005, .225), .026, .021)); t = smin(seat, legs_, .04)
	bz = .185 + .13 * clamp(p[:, 1] - y0 - .43); fr = smax(np.abs(p[:, 2] - bz - .25 * p[:, 0] ** 2 * -1) - .013, np.maximum(np.abs(p[:, 0]) - .205 + .10 * smooth(p[:, 1], y0 + .74, y0 + .84), np.maximum(y0 + .40 - p[:, 1], p[:, 1] - y0 - .84 + .8 * p[:, 0] ** 2)), .014); hole = smax(np.abs(np.abs(q[:, 0] - .0) % .076 - .038) - .021, np.maximum(q[:, 0] - .152, np.maximum(y0 + .50 - p[:, 1], p[:, 1] - y0 - .725)), .01); fr = smax(fr, -hole, .008); t = smin(t, fr, .03)
	arm = path(q, [ (.205, y0 + .64, .20), (.232, y0 + .655, .02), (.232, y0 + .64, -.12), (.215, y0 + .52, -.185), (.195, y0 + .43, -.17) ], [ .020, .022, .022, .017, .019 ], .02); return smin(t, arm, .02)
own("chair", chair, (-.30, -.42, -.28), (.30, .52, .38), .0125, 4200, hexc("#d0392e"), .55, (.012, .03, .07))
# ---- bricks: three different ones ----
for i in range(3):
	def f(p, i=i): t = slab(p, (0, 0, 0), (.092, .103, .052), .012); t = smax(t, -slab(p, (0, 0, -.054), (.062, .036, .008), .006), .005) if i != 1 else t; t = t + .0035 * noise(p, 42, i) + .0025 * noise(p, 110, i + 3); r = np.random.RandomState(i + 3); [ t := smax(t, -(ball(p, (r.choice([ -1, 1 ]) * .098, r.uniform(-.1, .1), r.choice([ -1, 1 ]) * .058), r.uniform(.016, .030)) + .004 * noise(p, 60, k)), .003) for k in range(4) ]; return t
	own(f"brick{i}", f, (-.115, -.125, -.075), (.115, .125, .075), .0085, 700, lambda P, N, i=i: hexc([ "#b5563a", "#a84b33", "#bf6244" ][i]) * (1 + .16 * noise(P, 26, i + 7) + .10 * noise(P, 90, i))[:, None] + v(.10, .09, .07) * (smooth(noise(P, 14, i + 2), .35, .6) * .8)[:, None], .45, (.006, .015, .03))
# ---- bat: origin where the hands meet, blade down. White takes the paint of the chosen bat; alpha is not used. ----
def blade(p):
	y = p[:, 1]; w = .053 - .010 * smooth(y, -.22, -.17) - .004 * smooth(y, -.60, -.64); t = smax(slab(p, (0, -.415, .004), (.053, .232, .017), .010), np.abs(p[:, 0]) - w, .008); sp = smax(limb(p, (0, -.22, .008), (0, -.60, .014), .020, .026), p[:, 2] - .034, .006); t = smin(t, sp, .028); t = smax(t, -(p[:, 2] + .0135 + .9 * p[:, 0] ** 2 * 0), .004); return smax(t, length(np.stack([ p[:, 0], (y + .55) * .9, 0 * y ], 1)) - .102 if False else t, .001)
own("batBlade", blade, (-.08, -.68, -.04), (.08, -.15, .06), .0072, 1300, lambda P, N: np.broadcast_to(PT, (len(P), 3)) * (1 - .10 * np.abs(np.sin(P[:, 0] * 260 + noise(P, 9, 2) * 2)) - .16 * smooth(noise(P, 38, 5), .4, .7) * (P[:, 2] < 0) - .18 * smooth(P[:, 1], -.61, -.645))[:, None], .3, (.01, .03))
own("batGrip", lambda p: smin(limb(p, (0, -.205, 0), (0, .118, 0), .0165, .0172) - .0016 * np.abs(np.sin(p[:, 1] * 150 + np.arctan2(p[:, 0], p[:, 2]))), egg(p, (0, .124, 0), (.0215, .013, .0215)), .006), (-.035, -.24, -.035), (.035, .15, .035), .0052, 800, PT, .0)
b = Bag(); b.box(-.0545, .0545, -.335, -.295, -.0165, .0275, PT, .004); b.box(-.0535, .0535, -.60, -.585, -.0155, .0265, "#e9e2cf", .003); put("batMark", b); b = Bag()
for i, (y, w) in enumerate([ (-.38, .012), (-.44, .017), (-.50, .012) ]): b.box(-w, w, y - .004, y + .004, -.0150, -.0138, "#8a5a33", .0004)
for i in range(5): b.box(.018 + i * .006, .020 + i * .006, -.45 - i * .012, -.36, -.0150, -.0138, "#8a5a33", .0004)
put("batInk", b)
print("things", G.save(os.path.join(HERE, "..", "..", "models", "things.glb"), {}) // 1024, "KB", flush=True)
