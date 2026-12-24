# Builds the beach from the sizes in js/sim/sites.js: models/beach.glb (boats, dune, palms, huts, a sandcastle) and its painted sand.
# Uses the same tools as lane.py. The sea itself is drawn by js/art/beach.js. Run: Blender -b --factory-startup -P tools/blender/beach.py
import os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane import *
T = layout("js/sim/sites.js")["SITES"]["beach"]; H = T["half"]; BOX = { b["tag"]: b for b in T["boxes"] }; Z0, Z1 = 6.5, -32.0
LAND, CASTLE, SAIL, FAR, LT = [ Bag() for _ in range(5) ]; R = np.random.RandomState(9); SAND = hexc("#dcb988"); WOOD = "#8a5a33"

def hull(at, L, B, h, bands, yaw=0.0, tilt=(0, 0, 0), n=22, flip=False, bag=S, sheer=.32, inside="#6e4a30"):
	"""A planked fishing boat along x. bands: colours from the keel to the rim. The side bulges like z = beam * (y / h) ** .35."""
	M = rot(*tilt) @ rot(0, yaw, 0); o = v(*at); us = np.linspace(-1, 1, n); m = len(bands); beam = lambda u: B * max(.0, 1 - abs(u) ** 2.6) ** .75; top = lambda u: h * (1 + sheer * abs(u) ** 3)
	f = lambda u, t, s: v(u * L / 2 * (1 + .06 * t * t), top(u) * t, s * beam(u) * max(t, .0) ** .35)
	def put(P, N, C):
		P, N, C = [ np.array(a, F) for a in (P, N, C) ]; k = len(P) // n; T_ = []
		for i in range(k - 1):
			for j in range(n - 1): a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j; T_ += [ [ a, b, c ], [ a, c, d ] ]
		if flip: P = P * v(1, -1, 1) + v(0, h, 0); N = N * v(1, -1, 1)
		bag.add(P @ M.T + o, N @ M.T, T_, C); bag.flip(-1)
	for s in (-1, 1):
		P, N, C = [], [], []
		for i, col in enumerate(bands):
			c = hexc(col); a, b = .02 + .98 * i / m, .02 + .98 * (i + 1) / m; e = (b - a) * .10
			for t, k in ((a, .55), (a + e, 1), (b - e, 1), (b, .62)):
				for j, u in enumerate(us):
					d1 = f(min(1, u + .02), t, s) - f(max(-1, u - .02), t, s); d2 = f(u, min(1, t + .02), s) - f(u, max(.0, t - .02), s); nn = norm(np.cross(d1, d2)); nn = nn if nn[2] * s > 0 else -nn
					P.append(f(u, t, s) - nn * (.012 if k < 1 else 0)); N.append(nn); C.append(c * k * (1 + .10 * np.sin(j * 5.1 + i * 2.7) * np.sin(j * 1.7 + i)))
		put(P, N, C)
		if not flip:      # the inside, a little smaller
			P, N, C = [], [], []
			for t in (.99, .55):
				for u in us: p = f(u * .97, t, s); p[2] -= s * .07; P.append(p); N.append([ 0, .3, -s ]); C.append(hexc(inside) * (1 if t > .9 else .45))
			put(P, N, C)
		rim = [ M @ ((f(u, 1, s) * v(1, -1, 1) + v(0, h, 0)) if flip else f(u, 1, s) + v(0, .02, 0)) + o for u in us ]; bag.tube(rim, .045 * (h / 1.2) ** .5, "#f0dfb8", 6)
	if not flip:      # floor and seats
		P = [ f(u * .95, .55, s) for s in (-1, 1) for u in us ]; put(P, [ [ 0, 1, 0 ] ] * len(P), [ hexc(inside) * .5 ] * len(P))
		for u in (-.55, -.1, .4): w = beam(u) * .95; q = [ M @ v(u * L / 2, top(u) * .82, z) + o for z in (-w, w) ]; bag.rod(q[0], q[1], .07, .07, "#b98a54", 5)

def dune_h(x, z):
	"""How high the land is. Flat under the game, a dune on the left, flat sand far away."""
	x, z = np.asarray(x, F), np.asarray(z, F); q = np.stack([ x, x * 0, z ], -1).reshape(-1, 3); a, b = noise(q, .22, 3).reshape(x.shape), noise(q, .9, 5).reshape(x.shape); along = st(z, -46, -36) * st(26 - z, 0, 10); d = -x - H
	return along * (.92 * st(d + .16 * b, -.40, .75) + (.55 + .5 * a) * st(d, 3.2, 8) + .16 * b * st(d, .3, 1.5)) + (1 - along) * st(d, 0, 9) * (.8 + .5 * a) + .05 * b * st(np.maximum(d, np.maximum(z - Z0, Z1 - z)), 0, 2)

def land():
	xs = np.concatenate([ np.linspace(-120, -30, 14), np.linspace(-26, -11, 14), np.linspace(-10.3, -6, 22), np.linspace(-5, 14, 9) ]); zs = np.concatenate([ np.linspace(-210, -60, 14), np.linspace(-54, -34, 14), np.linspace(-32.5, 7.5, 54), np.linspace(9.5, 34, 12), np.linspace(42, 90, 5) ])
	X, Z = np.meshgrid(xs, zs, indexing="ij"); Y = dune_h(X, Z); inside = (X > -H + .02) & (Z < Z0) & (Z > Z1); Y = np.where(inside, -.06, Y - .008); e = .05; N = np.stack([ -(dune_h(X + e, Z) - dune_h(X - e, Z)) / (2 * e), np.ones_like(X), -(dune_h(X, Z + e) - dune_h(X, Z - e)) / (2 * e) ], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
	P = np.stack([ X, Y, Z ], -1).reshape(-1, 3); m, k = noise(P, .5, 8), noise(P, 2.2, 9); C = SAND * (1 + .09 * m + .05 * k)[:, None]; green = st(-P[:, 0], H + 4.5, H + 11) * st(m, -.35, .25); C = C + (hexc("#8f9a55") - C) * (green * .75)[:, None]; w, n = len(zs), len(xs); idx = []
	for i in range(n - 1):
		for j in range(w - 1): a, b, c, d = i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j; idx += [ [ a, b, c ], [ a, c, d ] ]
	LAND.add(P, N.reshape(-1, 3), idx, clamp(C)); LAND.flip(-1)

def palm(x, z, h, lean, seed, far=False):
	r = np.random.RandomState(seed); b = FAR if far else S; g = FAR if far else G_; y = float(dune_h(np.array([ x ]), np.array([ z ]))[0]) - .1; a = r.uniform(0, 6.3) if lean is None else lean; bend = r.uniform(.12, .30) * h; pts = [ v(x + np.cos(a) * bend * u ** 1.8, y + h * u, z + np.sin(a) * bend * u ** 1.8) for u in np.linspace(0, 1, 5 if far else 12) ]
	n = len(pts) - 1
	for i in range(n): u = i / n; q = .17 * (1 - .45 * u) + (.10 * (1 - u) ** 6); b.rod(pts[i], pts[i + 1] + v(0, .02, 0), q * 1.06, q * .92, clamp(hexc("#8f7355") * (1.08 if i % 2 else .88)), 5 if far else 8)
	top = pts[-1]; k = 9 if far else 15
	for i in range(k):
		w = i * 2.4 + r.uniform(-.2, .2); up = r.uniform(-.1, .95); L = h * .10 + r.uniform(1.5, 2.1); d = v(np.cos(w), 0, np.sin(w)); s = v(-np.sin(w), 0, np.cos(w)); m = 4 if far else 13; col = hexc("#5d8a35" if up > .2 else "#7f8a3c") * r.uniform(.8, 1.2); c = [ top + d * L * u + v(0, up * L * u - (.62 + .45 * up) * L * u * u, 0) for u in np.linspace(0, 1, m + 1) ]
		if far:
			P = [ p + q * s * .30 * np.sin(np.pi * min(1, .12 + j / m)) - v(0, abs(q) * .10, 0) for j, p in enumerate(c) for q in (-1, 0, 1) ]; I = []
			for j in range(m):
				for q in (0, 1): A = j * 3 + q; I += [ [ A, A + 1, A + 4 ], [ A, A + 4, A + 3 ] ]
			g.add(P, [ [ 0, 1, 0 ] ] * len(P), I, clamp(col)); g.flip(-1); continue
		g.tube(c, .014, "#8f9a4a", 3)
		for j in range(1, m + 1):
			p = c[j]; u = j / m; q = .62 * np.sin(np.pi * min(.97, .16 + u * .84)) ** .6
			for e in (-1, 1): g.leaf(p, s * e * .9 + d * .55 - v(0, .35 + .4 * u, 0), q * r.uniform(.85, 1.1), clamp(col * r.uniform(.85, 1.15)), .17, .35); g.leaf((p + c[j - 1]) / 2, s * e * .9 + d * .5 - v(0, .3 + .4 * u, 0), q * r.uniform(.8, 1.05), clamp(col * r.uniform(.8, 1.1)), .17, .35)
	if not far: [ S.lathe(tuple(top + v(np.cos(q) * .19, -.17 - .05 * (i % 2), np.sin(q) * .19)), [ (0, -.14), (.09, -.09), (.125, 0), (.09, .09), (0, .13) ], [ "#7f8a3c", "#a8803f" ][i % 2], 8) for i, q in enumerate(np.linspace(0, 5.4, 6)) ]

def crate(x, y, z, w, h, d, yaw=0.0, fish=False, col="#b98a54"):
	M = (rot(0, yaw, 0), (x, y, z)); B = lambda *b: LT.box(*b[:6], b[6], .006, M)
	for q in (-1, 1):
		for i in range(3): yy = h * (.04 + i * .33); c = clamp(hexc(col) * R.uniform(.85, 1.15)); B(-w / 2, w / 2, yy, yy + h * .27, q * d / 2 - .012, q * d / 2 + .012, c); B(q * w / 2 - .012, q * w / 2 + .012, yy, yy + h * .27, -d / 2, d / 2, c)
		for e in (-1, 1): B(q * w / 2 - .03, q * w / 2 + .03, 0, h * 1.01, e * d / 2 - .03, e * d / 2 + .03, "#7a4f2c")
	B(-w / 2 + .02, w / 2 - .02, .02, h * (.72 if fish else .3), -d / 2 + .02, d / 2 - .02, "#cfd9dc" if fish else "#5a4634")
	if fish:
		for i in range(9):
			a = R.uniform(-.5, .5) + (np.pi if i % 2 else 0); p = v(R.uniform(-w * .28, w * .28), h * .74 + .012 * (i % 3), R.uniform(-d * .32, d * .32)); q = rot(0, a, 0); col = [ "#b9c9d2", "#8fa9b8", "#d5a37a" ][i % 3]
			LT.lathe((0, 0, 0), [ (0, -.12), (.03, -.07), (.036, .0), (.02, .07), (0, .11) ], col, 7, 0, None, True, 1.0); LT.P[-1] = (LT.P[-1] * v(1, .6, 1) @ q.T + p) @ M[0].T + v(*M[1]); LT.N[-1] = LT.N[-1] @ q.T @ M[0].T; LT.box(.10, .16, -.006, .006, -.04, .04, "#7f95a3", .003, (M[0] @ q, tuple(M[0] @ p + v(*M[1]))))

def coil(x, y, z, r, n, col="#d9c39a"): S.tube([ (x + np.cos(a) * r * (1 - .05 * a / 6.3), y + .02 + .028 * a / 6.3, z + np.sin(a) * r * (1 - .05 * a / 6.3)) for a in np.linspace(0, 6.283 * n, 14 * n) ], .02, col, 5)

def things():
	# ---- the old boat at the end: its side is the boundary ----
	b = BOX["end"]; h = b["y1"]; L = b["x1"] - b["x0"] + 1.2; cz = Z1 - 1.55; hull((0, 0, cz), L, 1.55, h, [ "#7b3428", "#8a3d2e", "#efe5cd", "#2f7fa8", "#2f7fa8", "#2b749b", "#2f7fa8", "#f2bd3f", "#c8402f" ], n=40, sheer=.42)
	S.box(-1.9, .5, h - .5, h + 1.35, cz - .8, cz + .7, "#f0e2c0", .03).box(-2.1, .7, h + 1.35, h + 1.45, cz - 1, cz + .9, "#c8402f", .02)
	for x in (-1.35, -.35): S.box(x - .28, x + .28, h + .45, h + 1.0, cz + .69, cz + .73, "#efe5cd", .01).box(x - .22, x + .22, h + .51, h + .94, cz + .70, cz + .75, "#2d4a58", .005)
	S.rod((1.9, h * .5, cz), (2.1, h + 4.6, cz), .09, .06, "#a87a48", 9); S.rod((1.0, h + .9, cz + .3), (2.6, h + 4.1, cz + .1), .06, .04, "#b98a54", 7); S.shape(lambda p: limb(p, (1.05, h + 1.15, cz + .3), (2.5, h + 3.9, cz + .12), .17, .10) + .03 * np.sin(p[:, 1] * 9), (.7, h + .8, cz - .1), (2.9, h + 4.2, cz + .6), .06, 420, "#f0e6cf", .12)
	a, c = v(2.1, h + 4.5, cz), v(-4.9, h + .8, cz); S.tube([ a + (c - a) * u - v(0, .5 * np.sin(np.pi * u), 0) for u in np.linspace(0, 1, 13) ], .01, "#6a5a4a", 3); S.rod(a, (5.0, h + .8, cz), .01, .01, "#6a5a4a", 3)
	for i in range(1, 12): p = a + (c - a) * i / 12 - v(0, .5 * np.sin(np.pi * i / 12), 0); q = v(.13, .04, 0); P = np.array([ p - q, p + q, p - v(0, .32, 0) ]); G_.add(np.concatenate([ P, P ]), [ [ 0, 0, 1 ] ] * 3 + [ [ 0, 0, -1 ] ] * 3, [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], [ "#e8402f", "#f7c52e", "#2f8f6a", "#e86aa0", "#2f7fc4" ][i % 5]); G_.flip(-1)
	for x in (-3.2, 3.3): S.rod((x, 0, Z1 + .75), (x * .97, h * .62, Z1 + .02), .06, .05, "#8a6a48", 6)
	for x in (-3.85, 3.85): M_.ring((x, h * .66 + .02, Z1 + .03), .24, .075, "#2b2926", 2, 16, 7); S.rod((x, h * .66 + .24, Z1 + .03), (x, h + .02, Z1), .012, .012, "#d9c39a", 4)
	S.shape(lambda p: smin(egg(p, (3.0, h + .05, cz + .9), (.75, .16, .35)), egg(p, (3.4, h - .1, cz + 1.25), (.42, .30, .14)), .12) + .02 * noise(p, 14, 2), (2.0, h - .6, cz + .3), (4.2, h + .4, cz + 1.7), .06, 700, "#5f8f86", .25)      # a net over the rim
	coil(-3.2, 0, Z1 + .55, .27, 3); S.tube([ (-3.4, .03, Z1 + .5), (-4.1, .02, Z1 + 1.2), (-4.9, .03, Z1 + 1.0), (-5.6, .10, Z1 + 1.6) ], .02, "#d9c39a", 5); S.rod((-5.6, -.1, Z1 + 1.6), (-5.72, .5, Z1 + 1.62), .05, .035, WOOD, 6)
	# ---- the small boat, upside down, two oars on it ----
	b = BOX["canoe"]; z = (b["z0"] + b["z1"]) / 2; x = (b["x0"] + b["x1"]) / 2; hull((x, 0, z), abs(b["z1"] - b["z0"]) - .1, .66, b["y1"] - .02, [ "#f2bd3f", "#2f8f7a", "#2f8f7a", "#f2e6cc", "#c8402f" ], yaw=np.pi / 2, flip=True, n=26, sheer=.05)
	for q in (-1, 1): a, c = v(x + q * .78, .03, z - 1.7), v(x + q * .22, .88, z + .9); d = norm(c - a); S.rod(a, c, .028, .024, "#c9a06a", 7); S.rod(a - d * .05, a + d * .5, .075, .05, "#c8402f", 6)
	# ---- log bench ----
	b = BOX["bench"]; za, zb = min(b["z0"], b["z1"]), max(b["z0"], b["z1"]); x = (b["x0"] + b["x1"]) / 2; S.shape(lambda p: slab(p, (x, .36, (za + zb) / 2), (.27, .11, (zb - za) / 2 - .02), .05) + .012 * np.sin(p[:, 0] * 26) + .012 * noise(p, 8, 3), (x - .4, .15, za - .1), (x + .4, .55, zb + .1), .035, 900, "#a87f58", .25)
	for zz in (za + .3, zb - .3): S.lathe((x, 0, zz), [ (.20, 0), (.20, 0), (.19, .27), (0, .27) ], "#8a6644", 10)
	S.lathe((x + .02, .475, za + .55), [ (0, 0), (.08, .02), (.115, .09), (.09, .17), (.055, .19), (.05, .165), (0, .16) ], "#7f9a3c", 10); S.rod((x + .02, .6, za + .55), (x + .08, .80, za + .57), .006, .006, "#e8402f", 5)
	# ---- fish crates ----
	b = BOX["crates"]; z = (b["z0"] + b["z1"]) / 2; crate(-5.2, 0, z + .32, .9, .37, .52, .04, col="#b08050"); crate(-5.2, 0, z - .30, .9, .37, .52, -.05, col="#5f8f9a"); crate(-5.24, .375, z - .02, .84, .35, .54, .10, True)
	# ---- poles of the net ----
	W = T["washing"]
	for x in (W["x0"] - .08, W["x1"] + .08): S.rod((x, 0, W["z"]), (x + .03, W["rope"] + .25, W["z"]), .045, .035, "#a07a4c", 7); S.rod((x, W["rope"], W["z"]), (x, 0, W["z"] - .9), .01, .01, "#d9c39a", 4)
	# ---- the sandcastle ----
	b = BOX["castle"]; x, z = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2; c = "#c9a06c"
	def keep(p):
		d = slab(p, (x, .10, z), (.40, .12, .40), .03)
		for i in (-1, 1):
			for j in (-1, 1): d = smin(d, limb(p, (x + i * .30, .05, z + j * .30), (x + i * .29, .36, z + j * .29), .115, .095), .03)
		return smin(d, limb(p, (x, .1, z), (x, .48, z), .16, .12), .03) + .008 * noise(p, 16, 6)
	CASTLE.shape(keep, (x - .5, -.02, z - .5), (x + .5, .65, z + .5), .028, 1500, c, .16)
	for i, j, y, r in [ (-1, -1, .42, .10), (1, -1, .42, .10), (-1, 1, .42, .10), (1, 1, .42, .10), (0, 0, .56, .13) ]:
		CASTLE.lathe((x + i * .29, y, z + j * .29), [ (r, 0), (r, .035), (r * .75, .035), (.0, .03) ], "#d2aa76", 10)
		for q in range(6): a = q * 1.047; e, f = x + i * .29 + np.cos(a) * r, z + j * .29 + np.sin(a) * r; CASTLE.box(e - .018, e + .018, y + .03, y + .065, f - .018, f + .018, "#d2aa76", .004)
	CASTLE.rod((x, .55, z), (x, .86, z), .007, .006, "#8a5a33", 5); P = np.array([ v(x, .86, z), v(x, .72, z), v(x - .2, .79, z + .02) ]); CASTLE.add(np.concatenate([ P, P ]), [ [ 0, 0, 1 ] ] * 3 + [ [ 0, 0, -1 ] ] * 3, [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], "#e8402f"); CASTLE.flip(-1)
	CASTLE.box(x - .09, x + .09, .0, .2, z + .40, z + .42, "#7a5638", .006); [ CASTLE.lathe((x + dx, .24 + .02 * i, z + .43), [ (0, -.02), (.03, 0), (0, .02) ], "#fff3e0", 7, 2) for i, dx in enumerate((-.25, .25, .16, -.17)) ]
	S.lathe((x + .62, .0, z + .25), [ (.085, 0), (.085, 0), (.11, .19), (.11, .19), (.115, .2), (.1, .2), (.08, .02), (0, .02) ], "#e8402f", 12); S.rod((x + .46, .02, z - .3), (x + .62, .05, z - .02), .012, .012, "#2f7fc4", 5)
	# ---- sea things on the sand ----
	for i in range(46):
		a, c = R.uniform(-6.0, 4.2), R.uniform(-31, 5.5); q = R.uniform(0, 6.3); k = i % 4
		if abs(a) < 1.7 and -17 < c < 1: a = np.sign(a + .01) * R.uniform(2.0, 4.4)
		if k == 0: S.lathe((a, .008, c), [ (.0, 0), (.035, 0), (.026, .014), (0, .02) ], [ "#f6e3d0", "#e8b7a0", "#d9d2c4" ][i % 3], 8, squash=.8)
		elif k == 1:
			for e in range(5): S.rod((a, .012, c), (a + np.cos(q + e * 1.257) * .075, .008, c + np.sin(q + e * 1.257) * .075), .018, .005, "#d8704a", 4)
		elif k == 2: S.tube([ (a + np.cos(q) * u * .4 + .05 * np.sin(u * 14), .010, c + np.sin(q) * u * .4 + .05 * np.cos(u * 11)) for u in np.linspace(0, 1, 8) ], .010, "#5d6b34", 4)
		else: S.lathe((a, 0, c), [ (.03, 0), (.028, .02), (0, .03) ], "#a89a88", 6)

def dune():
	r = np.random.RandomState(31)
	for i in range(190):      # grass in bunches
		x, z = -H - abs(r.normal()) * 2.2 - .15, r.uniform(-34, 12); k = r.uniform(.6, 1.35)
		if x < -13 or (abs(z + 14.6) < 2.6 and -10.5 < x < -6.9): continue
		y = float(dune_h(np.array([ x ]), np.array([ z ]))[0]) - .02; c = hexc([ "#8f9a4a", "#a8a45a", "#7f8f42" ][i % 3])
		for j in range(11): a = r.uniform(0, 6.3); G_.leaf((x + r.normal() * .10, y, z + r.normal() * .10), (np.cos(a) * .5, 1.25, np.sin(a) * .5), r.uniform(.3, .55) * k, clamp(c * r.uniform(.75, 1.25)), .07, .3)
	for i, (x, z, h, a) in enumerate([ (-8.6, -4.6, 5.6, .3), (-9.8, -8.2, 7.0, -.4), (-8.4, -20.6, 6.2, .1), (-10.6, -17.4, 7.6, .5), (-8.9, -27.2, 6.8, -.2), (-11.6, -30.5, 7.8, .2), (-8.5, 4.4, 6.4, -.5), (-10.4, 9.5, 7.4, .2), (-7.7, 13.5, 6.0, .9) ]): palm(x, z, h, a, 60 + i)
	for i in range(26): palm(r.uniform(-34, -13), r.uniform(-95, 14), r.uniform(6, 10), None, 100 + i, True)
	# ---- the coconut stall: a cart, a big umbrella, a heap of green coconuts ----
	y = .93; x, z = -8.1, -15.6; S.box(x - .5, x + .5, y + .55, y + .63, z - .95, z + .95, "#2f8f7a", .012).box(x - .47, x + .47, y + .36, y + .56, z - .9, z + .9, "#f2bd3f", .012)
	for i in range(7): S.box(x + .468, x + .476, y + .38, y + .54, z - .84 + i * .26, z - .72 + i * .26, "#c8402f", .003)
	for a in (-.42, .42):
		for c in (-.8, .8): S.rod((x + a, y - .1, z + c), (x + a, y + .4, z + c), .03, .03, WOOD, 6)
	for q in (-.55, .55): S.ring((x + .52, y + .27, z + q), .27, .028, "#3a2a20", 0, 18, 6); [ S.rod((x + .52, y + .27, z + q), (x + .52, y + .27 + np.sin(a) * .26, z + q + np.cos(a) * .26), .012, .012, "#8a5a33", 4) for a in np.linspace(0, 5.5, 8) ]
	for i in range(24): u = R.uniform(-.36, .36); w = R.uniform(-.2, .8); S.lathe((x + u, y + .72 + .13 * (i % 3) * (1 - abs(w - .3)), z + w), [ (0, -.12), (.08, -.08), (.115, 0), (.085, .08), (0, .13) ], [ "#7f9a3c", "#93a848", "#6e8a35" ][i % 3], 9, 1, (R.uniform(-.6, .6), 0, R.uniform(-.6, .6)))
	ux, uz = x - .2, z - .35; S.rod((ux, y, uz), (ux, y + 2.35, uz), .03, .025, "#d9d0bb", 7); n = 12
	for i in range(n):
		a, c = 6.283 * i / n, 6.283 * (i + 1) / n; q = [ (0, 2.42), (.8, 2.20), (1.45, 1.80), (1.47, 1.62) ]; P = [ v(ux + np.cos(e) * r_, y + h_, uz + np.sin(e) * r_) for r_, h_ in q for e in (a, c) ]; m_ = (a + c) / 2; G_.add(P, [ norm((np.cos(m_) * .45, 1, np.sin(m_) * .45)) ] * 8, [ [ 0, 2, 3 ], [ 2, 4, 5 ], [ 2, 5, 3 ], [ 4, 6, 7 ], [ 4, 7, 5 ] ], [ "#e8402f", "#fff1d6" ][i % 2]); G_.flip(-1)
	# ---- huts of palm leaves ----
	for hx, hz, w, q in [ (-13.5, -25, 2.3, .25), (-14.6, -10.5, 2.0, -.2), (-13, 11, 2.4, .5) ]:
		y = float(dune_h(np.array([ hx ]), np.array([ hz ]))[0]); M = (rot(0, q, 0), (hx, y, hz)); S.box(-w, w, -.3, 1.9, -w * .8, w * .8, "#c9a06c", .03, M).box(w - .02, w + .04, 0, 1.6, -.45, .45, "#5a3a26", .01, M).box(w - .02, w + .05, .8, 1.4, .8, 1.35, "#3a5a66", .01, M)
		for i in range(9): e = 1 - i / 8; u = i / 8; S.box(-(w + .5) * (e * .92 + .08), (w + .5) * (e * .92 + .08), 1.75 + u * 1.7, 2.02 + u * 1.7, -(w * .8 + .5) * (e * .97 + .03), (w * .8 + .5) * (e * .97 + .03), clamp(hexc("#a8854c") * (1.05 if i % 2 else .86)), .03, M)
	# ---- more boats on the sand, both ways along the beach ----
	for x, z, L, q, c in [ (-1.5, -44, 6.5, .5, 0), (6.0, -52, 7, -.3, 1), (-6.5, -62, 7, .8, 2), (-3.0, 16, 5.6, 1.2, 1), (3.2, 21, 6.2, .5, 2), (-6.0, 27, 6, .2, 0) ]:
		hull((x, -.05, z), L, 1.05, 1.15, [ [ "#8a3d2e", "#efe5cd", "#2f8f7a", "#f2bd3f" ], [ "#2d4a58", "#efe5cd", "#c8402f", "#2f7fa8" ], [ "#7b3428", "#f2bd3f", "#7b4b8e", "#efe5cd" ] ][c], yaw=q, tilt=(.12, 0, 0), n=16); S.rod((x, .3, z), (x + .2, 3.6, z), .05, .035, "#a87a48", 6)

def far():
	r = np.random.RandomState(77)      # green hills and a lighthouse where the bay ends
	xs, zs = np.linspace(-90, 34, 42), np.linspace(-205, -112, 22); X, Z = np.meshgrid(xs, zs, indexing="ij"); q = np.stack([ X, X * 0, Z ], -1).reshape(-1, 3); n = noise(q, .055, 3) + .45 * noise(q, .15, 4); Y = (11 + 7 * n.reshape(X.shape)) * st(26 - X, 0, 34) * np.exp(-((Z + 150) / 32) ** 2) - 1.2; P = np.stack([ X, Y, Z ], -1); dx, dz = np.gradient(Y, xs, axis=0), np.gradient(Y, zs, axis=1); N = np.stack([ -dx, np.ones_like(X), -dz ], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); C = np.where((Y < .9)[..., None], hexc("#b9905e"), hexc("#6f8a4a") * (1 + .25 * noise(q, .4, 6).reshape(X.shape))[..., None]); w = len(zs); I = []
	for i in range(len(xs) - 1):
		for j in range(w - 1): a, b, c, e = i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j; I += [ [ a, b, c ], [ a, c, e ] ]
	FAR.add(P.reshape(-1, 3), N.reshape(-1, 3), I, clamp(C.reshape(-1, 3))); FAR.flip(-1)
	x, z = 17, -140; FAR.lathe((x, 1.5, z), [ (2.0, 0), (1.5, 9), (1.5, 9), (2.0, 9.2), (2.0, 9.6), (1.0, 9.6), (1.0, 11.2), (1.4, 11.2), (0, 12.8) ], "#f3ead8", 14); [ FAR.lathe((x, 1.5 + q, z), [ (2.02 - q * .055, 0), (1.92 - q * .055, 1.7) ], "#c8402f", 14) for q in (1.4, 5.0) ]; FAR.box(x - 6, x - 3, 1, 4, z - 2, z + 2, "#f0e2c0", .03).box(x - 6.3, x - 2.7, 4, 4.8, z - 2.3, z + 2.3, "#b5503a", .03)
	for i in range(34): x, z = r.uniform(-60, 12), r.uniform(-150, -118); y = 5.5 * float(st(np.array([ 26. - x ]), 0, 34)[0]); FAR.lathe((x, y, z), [ (0, -2), (2.2, -1), (2.6, .4), (1.7, 1.8), (0, 2.5) ], clamp(hexc("#4f7a3a") * r.uniform(.8, 1.25)), 7)
	# one sailing boat; the picture uses it three times, out on the water
	hull((0, -.35, 0), 6.0, 1.0, 1.2, [ "#7b3428", "#efe5cd", "#2f7fa8" ], n=14, bag=SAIL); SAIL.rod((.3, .4, 0), (.3, 6.4, 0), .06, .04, "#a87a48", 5)
	for a, b, c, col in (((.25, 6.3, 0), (.25, 1.3, 0), (-3.1, 1.2, .5), "#f6ead0"), ((.45, 5.9, 0), (.5, 1.4, 0), (2.9, 1.0, .25), "#e8894a")): P = np.array([ a, b, c ], F); n = norm(np.cross(P[1] - P[0], P[2] - P[0])); SAIL.add(np.concatenate([ P, P ]), [ n ] * 3 + [ -n ] * 3, [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], col); SAIL.flip(-1)

def pictures(bvh):
	k = 100; W_, LL = 2 * H, Z0 - Z1; h, w = int(LL * k), int(W_ * k); r = np.random.RandomState(23); big, mid, fine, grain = fbm(h, w, 2.6 * k, r), fbm(h, w, .5 * k, r, 5), fbm(h, w, .05 * k, r, 3), r.rand(h, w).astype(F); z = Z1 + (np.arange(h, dtype=F)[:, None] + .5) / k * np.ones((1, w), F); x = (np.arange(w, dtype=F)[None] + .5) / k - H + np.zeros((h, 1), F)
	# small ripples of the wind across the sand, footprints, a hard worn strip where they bowl, wet and dark near the water
	hg = .5 * np.sin((z * 1.0 + x * .35 + (big - .5) * 5 + (mid - .5) * 1.1) * 34) * st(mid, .42, .62) * .5 + (mid - .5) * 2.4 + (fine - .5) * .8; hard = st(1.35 - np.abs(x) + (mid - .5) * .8, 0, .5) * st(z, -17, -15) * st(1.6 - z, 0, .8); hg = hg * (1 - .75 * hard)
	def step(cx, cz, a, s, d):
		R_ = int(.24 * k); iy, ix = int((cz - Z1) * k), int((cx + H) * k)
		if iy - R_ < 0 or iy + R_ >= h or ix - R_ < 0 or ix + R_ >= w: return
		yy, xx = np.mgrid[-R_:R_, -R_:R_].astype(F) / k; u, t = xx * np.cos(a) + yy * np.sin(a), -xx * np.sin(a) + yy * np.cos(a); e = np.minimum(np.sqrt((u / (.046 * s)) ** 2 + ((t - .035) / (.062 * s)) ** 2), np.sqrt((u / (.034 * s)) ** 2 + ((t + .07) / (.042 * s)) ** 2)); hg[iy - R_:iy + R_, ix - R_:ix + R_] -= d * st(1.15 - e, 0, .4) - d * .45 * np.exp(-((e - 1.35) / .22) ** 2)
	for _ in range(46):
		cx, cz, a = r.uniform(-5.6, 5), r.uniform(-31, 6), r.uniform(0, 6.3); s = r.uniform(.9, 1.3)
		for i in range(r.randint(5, 13)): cx += -np.sin(a) * .42; cz += np.cos(a) * .42; a += r.normal() * .13; q = .09 * (1 if i % 2 else -1); step(cx + np.cos(a) * q, cz + np.sin(a) * q, a, s, r.uniform(1.1, 2.0))
	for _ in range(520): step(r.normal() * .9, r.choice([ -14.6, -.9, -7 ], p=[ .36, .36, .28 ]) + r.normal() * 1.6, r.normal() * .5 + (np.pi if r.rand() < .5 else 0), r.uniform(.9, 1.25), r.uniform(.5, 1.4))
	img = np.broadcast_to(SAND, (h, w, 3)) * (1 + (big - .5) * .16 + (mid - .5) * .10 + (grain - .5) * .10)[..., None]; img = mixc(img, hexc("#e6cba0"), hard * .5); wet = st(x + (mid - .5) * .8 + .25 * np.sin(z * .45), 3.4, 5.2); img = mixc(img, hexc("#a57f58") * (1 + (grain - .5) * .08)[..., None], wet * .8); img = mixc(img, hexc("#b0926b"), np.exp(-((x + (mid - .5) * .9 + .3 * np.sin(z * .45) - 3.0) / .07) ** 2) * st(fine, .45, .6) * .7)
	lx = np.roll(hg, -2, 1) - np.roll(hg, 2, 1); img = img * (1 + clamp(lx * .5, -.5, .5) * .42 * (1 - .6 * wet))[..., None]; img = img * (1 + (r.rand(h, w) > .9985) * .35 - (r.rand(h, w) > .9988) * .35)[..., None]
	edge = np.minimum(st(z, Z1, Z1 + .5), np.minimum(st(Z0 - z, 0, .5), st(x + H, 0, .4))); img = mixc(img, SAND * 1.0, 1 - edge)
	s_ = .12; ny, nx = int(LL / s_), int(W_ / s_); ZZ, XX = np.meshgrid(np.linspace(Z1 + .02, Z0 - .02, ny), np.linspace(-H + .01, H - .01, nx), indexing="ij"); P = np.stack([ XX.ravel(), np.full(XX.size, .02), ZZ.ravel() ], 1); ao = open_(bvh, P, np.broadcast_to(v(0, 1, 0), P.shape), .9, .95); img = img * spread(ao.reshape(ZZ.shape), h, w)[..., None] ** v(.85, .97, 1.0); return save("beach-ground", clamp(img), 55)

if __name__ == "__main__":
	t0 = time.time(); land(); things(); dune(); far(); bags = [ S, M_, G_ ]; print("triangles", [ sum(len(t) for t in b.T) for b in bags + [ LAND, CASTLE, SAIL, FAR ] ], f"{time.time() - t0:.0f} s", flush=True)
	walls = [ [ (-H - .1, -.01, Z0 + 20), (30, -.01, Z0 + 20), (30, -.01, Z1 - 30), (-H - .1, -.01, Z1 - 30) ] ]; bvh = tree_of(bags + [ LAND, CASTLE ], walls); g = Glb(); pack(g, bags, bvh, wide=7.2, deep=True); pack(g, [ LAND ], bvh, (), ("town",), 16, True); pack(g, [ CASTLE ], bvh, (), ("castle",), 9, True); pack(g, [ LT ], bvh, (), ("trim",), 0, True); pack(g, [ SAIL ], bvh, (), ("sail",), 0, True); pack(g, [ FAR ], bvh, (), ("townleaves",), 0, True)
	n = g.save(os.path.join(OUT, "beach.glb"), {}); print("beach.glb", n // 1024, "KB", flush=True); n += pictures(bvh); print("beach total", n // 1024, "KB", f"{time.time() - t0:.0f} s", flush=True)
