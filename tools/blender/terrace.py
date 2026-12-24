# Builds the roof terrace from the sizes in js/sim/sites.js: models/terrace.glb (tanks, pigeon house, stairs, the town around it)
# and its painted pictures. Uses the same tools as lane.py. Run: Blender -b --factory-startup -P tools/blender/terrace.py
import os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lane as L
from lane import *
SITE = layout("js/sim/sites.js"); T = SITE["SITES"]["terrace"]; H = T["half"]; ST = SITE["STAIRS"]; BOX = { b["tag"]: b for b in T["boxes"] }
Z0, Z1, EDGE = 6.5, -32.0, BOX["edge"]["y1"]; FS, FM = Bag(), Bag()      # the town: far away, no shadows of its own
LT = Bag()      # small things in a dark corner: they keep their own light
TOWN = [ "#c98f6a", "#d8b98a", "#8fb0b5", "#c98482", "#b7a27f", "#7f9f8a", "#e0c9a0", "#a9bcc4", "#d9a07a", "#e6dcc4" ]
R = np.random.RandomState(5)
SECT = 14; STEP = (Z0 - Z1) / SECT      # the low wall: posts, plaster and a lattice in every field

def low_wall():
	cap = "#e6d3ae"
	for s in (-1, 1):
		x0, x1 = s * H, s * (H + .24); S.box(x0 - s * .05, x1 + s * .05, EDGE - .07, EDGE, Z1, Z0, cap, .018)
		for i in range(SECT + 1):
			z = Z1 + STEP * i; S.box(x0 - s * .045, x1 + s * .045, 0, EDGE - .06, z - .15, z + .15, "#d9bd90", .018).box(x0 - s * .06, x1 + s * .06, 0, .14, z - .17, z + .17, "#b98d63", .012)
			S.box(x0 - s * .07, x1 + s * .07, EDGE, EDGE + .05, z - .17, z + .17, cap, .015)
			if i == SECT: continue
			a, b = z + STEP / 2 - .78, z + STEP / 2 + .78; xm = (x0 + x1) / 2; y0, y1 = .36, .90
			S.box(x0 - s * .012, x1 + s * .012, y0 - .04, y0 + .01, a - .04, b + .04, cap, .01).box(x0 - s * .012, x1 + s * .012, y1 - .01, y1 + .04, a - .04, b + .04, cap, .01).box(x0 - s * .012, x1 + s * .012, y0, y1, a - .04, a + .01, cap, .01).box(x0 - s * .012, x1 + s * .012, y0, y1, b - .01, b + .04, cap, .01)
			n = 6; w = (b - a) / n
			for q in range(n):      # crosses and rings of cast cement
				c = a + w * (q + .5); ym = (y0 + y1) / 2
				LT.box(xm - .035, xm + .035, y0, y1, c + w / 2 - .016, c + w / 2 + .016, cap, .008) if q < n - 1 else None
				for d in (-1, 1): LT.rod((xm, y0, c - d * w / 2), (xm, y1, c + d * w / 2), .022, .022, cap, 5)
				LT.ring((xm, ym, c), .075, .018, cap, 0, 10, 4)
	# behind the batter
	S.box(-H - .24, H + .24, 0, EDGE - .07, Z0, Z0 + .24, "#d9bd90", .02).box(-H - .29, H + .29, EDGE - .07, EDGE, Z0 - .05, Z0 + .29, cap, .018)

def tank(b, x, y, z, r, h, col, black=True):
	"""A ribbed plastic water tank."""
	if not black: b.lathe((x, y, z), [ (r, 0), (r, h * .82), (r * .8, h * .9), (r * .36, h * .95), (r * .33, h), (0, h) ], col, 9); return
	pr = [ (r * .96, 0), (r * .96, 0) ]; n = 7
	for i in range(n): u = i / n; k = h * .80 / n; pr += [ (r, h * .80 * u + k * .12), (r, h * .80 * u + k * .72), (r * .955, h * .80 * u + k * .86) ]
	pr += [ (r * .97, h * .82), (r * .80, h * .90), (r * .36, h * .955), (r * .36, h * .955), (r * .36, h), (r * .33, h), (0, h * 1.004) ]; b.lathe((x, y, z), pr, col, 22 if black else 12)

def pigeon(b, at, yaw, col="#8d97a3", peck=0.0):
	M = rot(0, yaw, 0); o = v(*at); f = lambda p: melt(.012, egg(p, (0, .075, 0), (.045, .045, .085), rot(.35 + peck * .5, 0, 0)), limb(p, (0, .10, -.05), (0, .155 - peck * .1, -.085), .026, .020), ball(p, (0, .165 - peck * .13, -.093), .025), slab(p, (0, .055, .115), (.022, .006, .05), .005, rot(.25, 0, 0)))
	P, N, Q = carve(f, (-.09, 0, -.16), (.09, .22, .2), .013, 240); c = np.broadcast_to(hexc(col), (len(P), 3)).copy(); c[P[:, 1] > .125] = hexc("#4d6a6a"); c[P[:, 2] > .09] = hexc("#5a626e"); c[np.abs(P[:, 2] - .035) < .012] = hexc("#4a515c")
	b.add(P, N, Q, c, (M, o)); [ b.rod(tuple(o + M @ v(q * .018, 0, 0)), tuple(o + M @ v(q * .018, .05, .01)), .004, .004, "#c8705a", 4) for q in (-1, 1) ]; b.rod(tuple(o + M @ v(0, .163 - peck * .13, -.112)), tuple(o + M @ v(0, .157 - peck * .14, -.135)), .006, .002, "#d9cdb0", 4)

def things():
	# ---- water tank on its stand ----
	b = BOX["tank"]; x, z = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2; S.box(x - .68, x + .68, 0, .16, z - .68, z + .68, "#b9a78e", .02); tank(M_, x, .16, z, .66, b["y1"] - .16, "#2a2f35")
	M_.tube([ (x - .5, .30, z + .5), (x - .5, .30, z + .8), (x - .1, .30, z + .95), (H - .08, .30, z + .95), (H - .08, .30, z + 3.2) ], .024, "#cfd2d0", 6); M_.lathe((x - .5, .30, z + .86), [ (.0, -.05), (.04, -.05), (.04, .05), (0, .05) ], "#b5402e", 8); M_.rod((x - .56, .36, z + .86), (x - .44, .36, z + .86), .012, .012, "#b5402e", 5); M_.rod((x - .5, .3, z + .86), (x - .5, .36, z + .86), .01, .01, "#b5402e", 5)
	M_.tube([ (x, b["y1"], z), (x, b["y1"] + .1, z), (x + .3, b["y1"] + .1, z), (H - .05, b["y1"] - .2, z), (H - .05, .1, z) ], .02, "#cfd2d0", 6)
	# ---- the pigeon house ----
	b = BOX["coop"]; x0, x1, y1, za, zb = b["x0"], b["x1"], b["y1"], b["z0"], b["z1"]; za, zb = min(za, zb), max(za, zb); wood, dk = "#3f9a94", "#2d716d"
	S.box(x0 + .02, x1, .10, .17, za, zb, "#8a5a33").box(x0, x1, y1 - .08, y1 - .02, za, zb, wood); LT.box(x1 - .05, x1, .1, y1, za, zb, "#6fb5ae"); n = 4
	for i in range(n + 1): zz = za + (zb - za) * i / n; zz = min(max(zz, za + .04), zb - .04); S.box(x0, x0 + .07, 0, y1 - .05, zz - .04, zz + .04, wood).box(x0, x1, y1 - .14, y1 - .07, zz - .035, zz + .035, wood); (LT.box(x0 + .02, x1, .1, y1 - .05, zz - .015, zz + .015, dk) if i in (0, n) else None)
	S.box(x0 + .005, x0 + .055, .62, .68, za, zb, wood).box(x0 + .3, x0 + .34, .72, .75, za, zb, "#8a5a33").box(x0 + .45, x0 + .49, 1.12, 1.15, za, zb, "#8a5a33")
	for i in range(int((zb - za) / .085)):      # wire net
		zz = za + .05 + i * .085; M_.rod((x0 + .03, .17, zz), (x0 + .03, y1 - .1, zz), .0035, .0035, "#c9ccca", 3)
	for i in range(16): y = .2 + i * .085; M_.rod((x0 + .03, y, za), (x0 + .03, y, zb), .0035, .0035, "#c9ccca", 3)
	for i in range(int((zb - za) / .12) + 1):      # wavy tin roof
		zz = za - .04 + i * .12; M_.rod((x0 - .10, y1 - .015, zz), (x1 + .02, y1 + .012, zz), .034, .034, "#b7bdb9" if i % 7 else "#a8643f", 6)
	S.box(x0 + .1, x0 + .32, .17, .24, za + .35, za + .75, "#b5603c")
	for i, (dx, y, zz, w) in enumerate([ (.32, .75, .3, 1.4), (.32, .75, .52, 1.7), (.32, .75, 1.35, 4.4), (.47, 1.15, .7, 1.2), (.47, 1.15, 2.3, 1.9), (.47, 1.15, 2.55, 4.2), (.32, .75, 3.1, 1.5), (.47, 1.15, 3.6, 1.6), (.2, .17, 1.0, 2.6), (.24, .17, 2.8, 5.0) ]): pigeon(LT, (x0 + dx, y, za + zz), w, [ "#8d97a3", "#e9e6df", "#7a8594", "#a78b7a" ][i % 4], 1.0 if y < .3 else 0)
	# ---- stairs down ----
	n = 12; d = abs(ST["z1"] - ST["z0"]) / n; X0, X1 = ST["x0"], ST["x1"]
	for i in range(n):
		y = -.21 * (i + 1); a, c = ST["z0"] - d * (i + 1), ST["z0"] - d * i; dim = 1 - .055 * i; LT.box(X0, X1, y - .3, y, a - .03, c, hexc("#c9ae90") * dim, .018).box(X0, X1, y - .035, y + .004, a, a + .05, hexc("#ecdcb8") * dim, .008)
	for q in range(6): c = hexc("#9fc9b2") * (1 - .11 * q); y1, y0 = -.012 - q * .5, -.012 - (q + 1) * .5; LT.box(X1, X1 + .05, y0, y1, ST["z1"], ST["z0"], c, .003).box(X0 - .05, X0, y0, y1, ST["z1"], ST["z0"], c, .003).box(X0, X1, y0, y1, ST["z1"] - .05, ST["z1"], c * .8, .003).box(X0, X1, y0, y1, ST["z0"], ST["z0"] + .05, c * .8, .003)
	S.box(X1 - .02, X1 + .09, -.05, .045, ST["z1"], ST["z0"], "#d9bd90", .015).box(X0, X1 + .09, -.05, .045, ST["z0"] - .02, ST["z0"] + .09, "#d9bd90", .015)
	b = BOX["hood"]; S.box(b["x0"], b["x1"], 0, b["y1"] - .06, b["z0"], b["z1"], "#8fb7ad", .015).box(b["x0"], b["x1"] + .04, b["y1"] - .06, b["y1"], b["z0"] - .04, b["z1"] + .04, "#e6d3ae", .015)
	# ---- bench ----
	b = BOX["bench"]; x, za, zb = b["x0"], min(b["z0"], b["z1"]), max(b["z0"], b["z1"])
	for i in range(4): S.box(x + .01 + i * .15, x + .14 + i * .15, .43, .475, za, zb, clamp(hexc("#7f8f4a") * R.uniform(.88, 1.12)), .008)
	for zz in (za + .15, zb - .15): S.box(x + .05, x + .12, 0, .43, zz - .035, zz + .035, "#4a5530").box(x + .49, x + .56, 0, .43, zz - .035, zz + .035, "#4a5530").box(x + .05, x + .56, .34, .40, zz - .025, zz + .025, "#4a5530")
	M_.lathe((x + .3, .475, za + .85), [ (0, 0), (.05, 0), (.075, .05), (.08, .1), (.07, .15), (.035, .185), (.035, .2), (.05, .21), (0, .215) ], "#b5603c", 12)
	# ---- pots, chillies in the sun ----
	for i in range(4): pot(-4.47, -4.52 - i * .42, 1.0, [ "dark", "leaf", "croton", "leaf" ][i], [ "#e8402f", "#f3b52b", None, "#f4f0ea" ][i], 0, [ "#b5603c", "#2f6da0", "#b5603c", "#c8402f" ][i])
	pot(-4.45, -30.9, 1.5, "dark", "#e86aa0"); pot(4.4, -20.2, 1.2, "croton"); pot(4.45, 5.6, 1.4, "leaf", "#e8402f"); pot(-4.45, 5.7, 1.3, "dark", "#f3b52b")
	S.box(-4.68, -3.42, 0, .012, -26.3, -24.1, "#e9dcc0", .003)
	for i in range(420): a, c = R.uniform(-4.6, -3.5), R.uniform(-26.2, -24.2); q = R.uniform(0, 6.3); l = R.uniform(.03, .05); G_.rod((a, .018, c), (a + l * np.cos(q), .020, c + l * np.sin(q)), .008, .003, clamp(hexc("#c22a1e") * R.uniform(.7, 1.25)), 4)
	# ---- antenna, washing poles, kites that wait ----
	b = BOX["antenna"]; ax, az = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2; S.box(b["x0"], b["x1"], 0, .3, b["z0"], b["z1"], "#b9a78e", .02); M_.rod((ax, .3, az), (ax, 4.3, az), .025, .018, "#8a8578", 8)
	for q in range(7): M_.rod((ax - .5 + q * .055, 3.75, az + .55 - q * .18), (ax + .5 - q * .055, 3.75, az + .55 - q * .18), .009, .009, "#a9aca8", 5)
	M_.rod((ax, 3.75, az + .7), (ax, 3.75, az - .65), .013, .013, "#a9aca8", 6); M_.rod((ax, 1.0, az), (-H + .02, 1.0, az), .012, .012, "#5a544c", 5)
	W = T["washing"]
	for s in (-1, 1): S.rod((s * (H - .07), 0, W["z"]), (s * (H - .10), W["rope"] + .32, W["z"]), .035, .028, "#b98d4f", 8); [ S.rod((s * (H - .07), y, W["z"]), (s * (H - .07), y + .025, W["z"]), .040, .040, "#8f6a35", 8) for y in (.5, 1.0, 1.5, 2.0) ]
	for zz, y, c1, c2, t in [ (-14.6, .36, "#e23d7c", "#f7d04a", .2), (-15.35, .34, "#2f7fc4", "#f6ecd2", -.25), (-16.1, .37, "#5aa845", "#e8402f", .1) ]:
		r = .33; o = v(-H + .12, y, zz); M = rot(t, 0, -.16)
		def tri(pts, col): P = np.array([ M @ v(*p) + o for p in pts ]); n0 = M @ v(1, 0, 0); G_.add(np.concatenate([ P, P - n0 * .004 ]), np.concatenate([ np.tile(n0, (3, 1)), np.tile(-n0, (3, 1)) ]), [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], col); G_.flip(-1)
		tri([ (0, r, 0), (0, 0, r), (0, 0, -r) ], c1); tri([ (0, -r, 0), (0, 0, r), (0, 0, -r) ], c2); tri([ (.0, -r + .04, 0), (.0, -r - .1, .09), (0, -r - .1, -.09) ], c1); a, c = M @ v(.004, r, 0) + o, M @ v(.004, -r, 0) + o; S.rod(tuple(a), tuple(c), .005, .005, "#c9a24a", 4)
	S.lathe((-H + .35, .11, -13.5), [ (.0, 0), (.10, 0), (.10, .02), (.045, .025), (.045, .025), (.075, .06), (.075, .15), (.045, .185), (.045, .185), (.10, .19), (.10, .21), (0, .21) ], "#f2e6d0", 12, 2); S.rod((-H + .35, .11, -13.7), (-H + .35, .11, -13.08), .012, .012, "#8a5a33", 6)
	# ---- the room at the far end, with two tanks on it ----
	h = BOX["end"]["y1"]; S.box(-H - .24, H + .24, 0, h, Z1 - 3.4, Z1 - .012, "#9fc9c2", .01).box(-H - .34, H + .34, h - .02, h + .10, Z1 - 3.5, Z1 + .10, "#e6d3ae", .02).box(-H - .30, H + .30, h - .12, h - .02, Z1 - 3.45, Z1 + .05, "#d9bd90", .012)
	for i in range(9): zz = -H + .2 + i * (2 * H - .4) / 8; S.box(zz - .09, zz + .09, h + .10, h + .52, Z1 - .32, Z1 - .14, "#e6d3ae").box(zz - .12, zz + .12, h + .52, h + .58, Z1 - .35, Z1 - .11, "#e6d3ae")
	S.box(-H, H, h + .36, h + .44, Z1 - .27, Z1 - .19, "#e6d3ae"); tank(M_, -2.9, h + .3, Z1 - 1.9, .95, 1.8, "#e9e6df"); tank(M_, .1, h + .3, Z1 - 2.1, .8, 1.5, "#2a2f35"); S.box(-4, 1.1, h + .1, h + .3, Z1 - 3.1, Z1 - 1.0, "#b9a78e")
	dx, dz = 2.6, Z1 - 1.2; M_.lathe((dx, h + 1.2, dz), [ (0, .0), (.2, .02), (.40, .1), (.55, .22), (.55, .22), (.40, .115), (0, .02) ], "#d6d2c8", 18, 1, (1.0, .5, 0)); M_.rod((dx, h, dz), (dx, h + 1.2, dz), .025, .025, "#6f6a62", 6)
	d0, d1 = 3.05, 4.15; S.box(d0 - .12, d0, 0, 2.15, Z1 - .02, Z1 + .05, "#efe5cd").box(d1, d1 + .12, 0, 2.15, Z1 - .02, Z1 + .05, "#efe5cd").box(d0 - .12, d1 + .12, 2.05, 2.17, Z1 - .02, Z1 + .06, "#efe5cd").box(d0 - .3, d1 + .3, 2.3, 2.37, Z1 - .02, Z1 + .5, "#d8c9ac").box(d0, d1, 0, 2.06, Z1 - .02, Z1 + .008, "#241c1a", .004)
	for i in range(4): S.box(d1 + .02 + i * .02, d1 + .05 + i * .02, .03, 2.03, Z1 + .02 + i * .13, Z1 + .15 + i * .13, "#2f6da0" if i % 2 else "#3a7db2", .008)
	M_.box(d0 - .55, d0 - .33, 1.4, 1.75, Z1 - .02, Z1 + .07, "#8d948f", .012)
	creeper([ (-H + .06, .2, Z1 + .15), (-H + .08, 1.6, Z1 + .1), (-H + .4, 2.9, Z1 + .08), (-H + 1.2, 3.7, Z1 + .08), (-H + 2.4, 3.95, Z1 + .08) ], (.18, .2, .05), 330, .5, 5)
	# strings of paper flags from the room to a pole on each side, high above the game
	for s in (-1, 1):
		a, c = v(s * (H + .1), h + .5, Z1 - .2), v(s * (H + .12), 2.0, -22.4); S.rod((s * (H + .12), 0, -22.4), (s * (H + .12), 2.05, -22.4), .03, .025, "#b98d4f", 6); pts = [ a + (c - a) * u - v(0, .55 * np.sin(np.pi * u), 0) for u in np.linspace(0, 1, 15) ]; M_.tube(pts, .006, "#6a5a4a", 3)
		for i in range(1, 14): p = pts[i]; P = np.array([ p + v(0, 0, .15), p - v(0, 0, .15), p - v(0, .28, 0) ]); G_.add(np.concatenate([ P, P ]), [ [ 1, 0, 0 ] ] * 3 + [ [ -1, 0, 0 ] ] * 3, [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], [ "#e8402f", "#f7c52e", "#2f8f6a", "#e86aa0", "#2f7fc4" ][i % 5]); G_.flip(-1)

def roof(x0, x1, z0, z1, top, col, seed, near=False, mid=False):
	"""One house of the town, seen from above: flat roof, low wall, and what people keep up there."""
	r = np.random.RandomState(seed); A, B = (S, M_) if near else (FS, FM); tr = "#efe3c8"; low = -11.0; b = .02 if near else .005; za, zb = min(z0, z1), max(z0, z1); C = [ "#d8463c", "#f2c14b", "#3f79b5", "#f3efe6", "#7fae78", "#e86aa0" ]
	A.box(x0, x1, low, top, za, zb, col, b).box(x0 + .15, x1 - .15, top - .05, top + .02, za + .15, zb - .15, clamp(hexc([ "#b98d72", "#cbb79a", "#a9998a", "#c9a58a" ][seed % 4]) * r.uniform(.9, 1.1)), b); e = r.uniform(.55, 1.0)
	for q in ((x0, x0 + .16, za, zb), (x1 - .16, x1, za, zb), (x0, x1, za, za + .16), (x0, x1, zb - .16, zb)): A.box(q[0], q[1], top, top + e, q[2], q[3], clamp(hexc(col) * 1.06), b); A.box(q[0] - .05, q[1] + .05, top + e, top + e + .08, q[2] - .05, q[3] + .05, tr, b)
	def win(ax, at, c, y, s):
		f = lambda a, d, y0, y1, o0, o1, cc: A.box(at + s * o0, at + s * o1, y0, y1, c + a, c + d, cc, b) if ax == 0 else A.box(c + a, c + d, y0, y1, at + s * o0, at + s * o1, cc, b)
		sh = [ "#2f7f78", "#b4502f", "#7b4b8e", "#2f6da0", "#5a4a44" ][r.randint(5)]; f(-.5, .5, y - .07, y + 1.2, 0, .05, tr); f(-.40, .40, y, y + 1.12, .03, .08, sh)
		if near or mid: f(-.02, .02, y, y + 1.12, .07, .09, tr); f(-.6, .6, y + 1.3, y + 1.37, 0, .34, tr)
		if mid:      # a frame, a sill, bars, and what the rain left under it
			d = clamp(hexc(col) * r.uniform(.72, .86)); f(-.40, .40, y + .52, y + .56, .07, .09, tr); f(-.56, .56, y - .13, y - .06, 0, .14, tr); [ f(q, q + r.uniform(.05, .16), y - r.uniform(.5, 1.5), y - .13, 0, .012, d) for q in (-.52, r.uniform(-.3, .2), .36) ]
			if r.rand() < .3: f(-.44, .44, y - .02, y + .42, .28, .32, "#8f6a35"); f(-.5, .5, y - .06, y - .02, 0, .36, tr)
	# windows on the sides that you can see
	for ax, at, s, a, d in ((0, x0, -1, za, zb), (0, x1, 1, za, zb), (1, zb, 1, x0, x1), (1, za, -1, x0, x1)):
		if (ax == 0 and np.sign(at) == s and abs(at) > 8) or (ax == 1 and s < 0 and at < 7) or (ax == 1 and s > 0 and at > 0) or (not near and abs(x0 + x1) > 90 and ax == 1): continue
		n = max(1, int((d - a) / 1.9))
		for fl in range(3 if near else 2 if za > -60 else 1):
			y = top - 2.0 - fl * 3.0
			if y > -9: [ win(ax, at, a + (d - a) * (q + .5) / n, y, s) for q in range(n) ]
	if mid:      # a pipe, a band between the floors, a door to the roof with steps, old plaster that fell off
		for q in (x0 - .05, x1 + .05): A.rod((q, low, zb - .5), (q, top + .3, zb - .5), .06, .06, "#8a8578", 5)
		A.box(x0 - .05, x1 + .05, top - 3.05, top - 2.9, za - .05, zb + .05, tr, b)
		for i in range(5): q, y, e = r.uniform(za + .6, zb - .6), top - r.uniform(.3, 5), r.uniform(.25, .6); [ A.box(x - .012, x + .012, y - e * .6, y + e * .6, q - e, q + e * r.uniform(.4, .9), "#b5674a", b).box(x - .014, x + .014, y - e * .9, y - e * .5, q - e * .5, q + e * .4, "#a85c42", b) for x in (x0, x1) ]; q = r.uniform(x0 + .6, x1 - .6); A.box(q - e, q + e * .7, y - e * .6, y + e * .6, zb - .012, zb + .012, "#b5674a", b)
	w, d = x1 - x0, zb - za; at = lambda u, t: (x0 + .9 + (w - 1.8) * u, za + .9 + (d - 1.8) * t)
	x, z = at(r.rand() * .3, r.rand() * .3); A.box(x - .7, x + .7, top, top + .5, z - .7, z + .7, "#b9a78e", b); tank(B, x, top + .5, z, .62, 1.35, [ "#2a2f35", "#e9e6df", "#3a6f9a" ][r.randint(3)], near)
	if r.rand() < .6: x, z = at(.85, .15 + r.rand() * .7); A.box(x - 1.0, x + .7, top, top + 2.3, z - .85, z + .85, clamp(hexc(col) * .95), b).box(x - 1.15, x + .85, top + 2.3, top + 2.4, z - 1, z + 1, tr, b).box(x - .45, x + .2, top, top + 1.8, z + .84, z + .88, "#5a3a2a", b)
	if r.rand() < .75:
		z = za + d * r.uniform(.3, .7); xa, xb = x0 + .8, x0 + .8 + min(4.0, w * .6); [ A.rod((q, top, z), (q, top + 1.9, z), .03, .03, "#b98d4f", 4) for q in (xa, xb) ]; B.rod((xa, top + 1.85, z), (xb, top + 1.85, z), .008, .008, "#efe6d2", 3)
		for i in range(5): cx = xa + (xb - xa) * (i + .5) / 5; h = r.uniform(.6, 1.1); A.box(cx - .3, cx + .3, top + 1.85 - h, top + 1.85, z - .012, z + .012, C[r.randint(6)], .004)
	x, z = at(r.rand(), .9); B.rod((x, top, z), (x, top + 2.6, z), .02, .015, "#8a8578", 4); [ B.rod((x - .4 + q * .07, top + 2.0 + q * .14, z), (x + .4 - q * .07, top + 2.0 + q * .14, z), .01, .01, "#8a8578", 3) for q in range(4 if za > -50 else 0) ]
	if r.rand() < .5 and za > -60: x, z = at(.6, .75); B.lathe((x, top + .7, z), [ (0, .0), (.16, .02), (.30, .08), (.39, .17), (.39, .17), (.30, .095), (0, .02) ], "#d6d2c8", 12 if near else 7, 1, (1.0, r.uniform(-1, 1), 0)); B.rod((x, top, z), (x, top + .7, z), .02, .02, "#6f6a62", 4)
	if near: [ pot(x0 + .5 + i * .5, zb - .45, r.uniform(.9, 1.3), [ "leaf", "dark", "croton" ][r.randint(3)], [ None, "#e8402f", "#f3b52b", "#e86aa0" ][r.randint(4)], top) for i in range(4) ]

def town():
	near = [ (-10.6, -5.5, 6.2, -9.4, -.9, "#e0b46a"), (-10.4, -5.35, -10.2, -20.8, .15, "#d8918a"), (-10.9, -5.6, -21.8, -34.5, -1.7, "#8fb7ad"), (5.6, 11, 6.4, -6.6, -1.5, "#a9c0cc"), (5.5, 10.9, -7.6, -19.6, 1.35, "#e6cfa0"), (5.7, 11.2, -20.8, -33.5, -.7, "#c98f8a"), (-5, 4.6, 8.4, 17, -.8, "#d8b98a") ]
	for i, q in enumerate(near): roof(*q, 40 + i, True)
	r = np.random.RandomState(8); k = 0
	for row in range(-3, 9):
		z = 24 - row * 12.4
		for c in range(-5, 6):
			x = c * 10.8 + r.uniform(-1.2, 1.2); w, d = r.uniform(7.4, 9.6), r.uniform(8.5, 10.8); top = -1.6 + r.normal() * 1.5 + (abs(c) > 2) * .8 + max(0, (-z - 40) / 40)
			if (abs(x) < 16.5 and -36 < z < 19) or (0 < z < 20 and abs(x) < 17): continue
			if abs(x) < 9 and z < -34: top = min(top, .8)
			roof(x - w / 2, x + w / 2, z + d / 2, z - d / 2, top, TOWN[r.randint(10)], 100 + k, mid=abs(x) < 30 and -48 < z < 10); k += 1
	for i in range(26): x, z = r.uniform(-60, 60), r.uniform(-90, -38); c = 1.8 * r.uniform(.8, 1.5); FS.lathe((x, -1.5 + r.uniform(-1.4, .8), z), [ (0, -c), (c * .8, -c * .5), (c, 0), (c * .75, c * .55), (c * .3, c * .85), (0, c * .9) ], clamp(hexc("#5f8f42") * r.uniform(.75, 1.2)), 8, 1, (0, 0, .2))
	# the clock tower of the market, and a water tower
	x, z = -13, -66; FS.box(x - 1.6, x + 1.6, -11, 9, z - 1.6, z + 1.6, "#d9a07a", .02).box(x - 1.9, x + 1.9, 9, 9.4, z - 1.9, z + 1.9, "#efe3c8", .02).box(x - 1.9, x + 1.9, 4.4, 4.7, z - 1.9, z + 1.9, "#efe3c8", .02).box(x - 1.3, x + 1.3, 9.4, 11.4, z - 1.3, z + 1.3, "#c98482", .02); FS.lathe((x, 11.4, z), [ (1.7, 0), (1.5, .5), (.9, 1.5), (.2, 2.4), (.06, 3.4), (0, 3.5) ], "#b5503a", 12); FS.lathe((x, 7, z + 1.62), [ (1.2, 0), (1.1, .05), (1.1, .05), (0, .05) ], "#f8f0dc", 20, 2); FS.box(x - .05, x + .05, 7, 7.8, z + 1.66, z + 1.72, "#3a2a20").box(x - .5, x, 6.95, 7.05, z + 1.66, z + 1.72, "#3a2a20")
	x, z = 25, -78; [ FS.rod((x + a, -11, z + b), (x + a * .8, 6, z + b * .8), .25, .22, "#cfd3cc", 6) for a in (-2.4, 2.4) for b in (-2.4, 2.4) ]; FS.lathe((x, 6, z), [ (0, 0), (2.4, .2), (3.6, 1.6), (3.6, 1.6), (3.6, 4.0), (3.7, 4.0), (2.4, 5.0), (0, 5.5) ], "#a9c7d4", 18)

def pictures(bvh):
	total = 0; k = 100; W_, LL = 2 * H, Z0 - Z1; h, w = int(LL * k), int(W_ * k); r = np.random.RandomState(19); big, mid, fine = fbm(h, w, 2.2 * k, r), fbm(h, w, .5 * k, r, 6), fbm(h, w, .04 * k, r, 3); z = Z1 + (np.arange(h, dtype=F)[:, None] + .5) / k * np.ones((1, w), F); x = (np.arange(w, dtype=F)[None] + .5) / k - H + np.zeros((h, 1), F)
	# clay tiles laid in lime, a white coat against the rain that is half gone, moss along the walls
	t = .30; tx, tz = x / t + (mid - .5) * .03, (z - Z1) / t + (mid - .5) * .03; ix, iz = np.floor(tx).astype(int), np.floor(tz).astype(int); fx, fz = tx % 1, tz % 1; tone = np.random.RandomState(4).rand(200, 80)[iz % 200, (ix + 40) % 80].astype(F); j = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fz, 1 - fz)) * t
	img = np.broadcast_to(hexc("#b88468"), (h, w, 3)) * (1 + (tone - .5) * .30 + (big - .5) * .30 + (mid - .5) * .22 + (fine - .5) * .22)[..., None]; img = np.where((tone > .955)[..., None], hexc("#a9a094") * (.9 + .3 * fine)[..., None], img); gap = 1 - st(j, .004, .013); img = mixc(img, hexc("#8d7a68"), gap * .75)
	coat = st(fbm(h, w, 1.5 * k, r, 6) + .05 * np.exp(-((np.abs(x) - 2.6) / 1.2) ** 2), .60, .625); img = mixc(img, hexc("#d5c7b2") * (.86 + .26 * fine)[..., None] * (1 - .3 * gap)[..., None], coat * .72); hg = -coat; sh = np.roll(hg, -2, 0) - hg; img = img * (1 + clamp(sh, -.5, .5) * .22)[..., None]
	c = cracks(h, w, 46, r, k); img = img * (1 - .45 * c)[..., None]; img = mixc(img, hexc("#d8b796"), st(1.25 - np.abs(x) + (mid - .5) * .9, 0, .55) * st(z, -16.2, -14.8) * st(1.2 - z, 0, .8) * .45)
	moss = st(np.abs(x) + (mid - .5) * 1.0, H - .75, H - .1); img = mixc(img, hexc("#5c5a44"), moss * .62); img = mixc(img, hexc("#8f7a62"), st(fbm(h, w, .6 * k, r, 4), .66, .8) * .35)
	step = .12; ny, nx = int(LL / step), int(W_ / step); Z, X_ = np.meshgrid(np.linspace(Z1 + .02, Z0 - .02, ny), np.linspace(-H + .01, H - .01, nx), indexing="ij"); P = np.stack([ X_.ravel(), np.full(X_.size, .02), Z.ravel() ], 1); ao = open_(bvh, P, np.broadcast_to(v(0, 1, 0), P.shape), .9, .95); img = img * spread(ao.reshape(Z.shape), h, w)[..., None] ** v(.85, .97, 1.0); total += save("terrace-ground", clamp(img), 62)
	total += save("terrace-end", wall(2 * H, BOX["end"]["y1"], 128, ("#9fd0c8", "#3f7f86", "#f6ecd2", "#e0c79a"), 131, 1.0, .45), 84)
	total += save("terrace-edge", wall(STEP * 4, EDGE, 128, ("#ecd2a2", "#c98a5c", "#ecd2a2", "#cbb794"), 57, .16, .55), 80); return total

def in_view(b, lo=(-4.8, .3, -32), hi=(4.8, 6, 5)):
	"""Leaves out what no camera on the place can ever see: backs and undersides."""
	P, N, Q, C = b.out(); c = P[Q].mean(1); n = np.cross(P[Q[:, 1]] - P[Q[:, 0]], P[Q[:, 2]] - P[Q[:, 0]]); best = np.where(n > 0, v(*hi), v(*lo)) - c; o = Bag(); o.add(P, N, Q[np.einsum("ij,ij->i", n, best) > 0], C); return o

if __name__ == "__main__":
	t0 = time.time(); low_wall(); things(); town(); bags = [ S, M_, G_ ]; print("triangles", [ sum(len(t) for t in b.T) for b in bags + [ LT, FS, FM ] ], f"{time.time() - t0:.0f} s", flush=True)
	walls = [ [ (-H, 0, Z0), (H, 0, Z0), (H, 0, ST["z0"]), (-H, 0, ST["z0"]) ], [ (ST["x1"], 0, ST["z0"]), (H, 0, ST["z0"]), (H, 0, ST["z1"]), (ST["x1"], 0, ST["z1"]) ], [ (-H, 0, ST["z1"]), (H, 0, ST["z1"]), (H, 0, Z1), (-H, 0, Z1) ] ] + [ [ (s * H, y0, Z0), (s * H, y0, Z1), (s * H, y1, Z1), (s * H, y1, Z0) ] for s in (-1, 1) for y0, y1 in ((0, .36), (.9, EDGE)) ]
	bvh = tree_of(bags, walls); g = Glb(); pack(g, bags, bvh, washing(T["washing"], ("#e86aa0", "#f3efe6", "#2f8f6a", "#f2c14b", "#3f79b5")), wide=5.4, deep=True); pack(g, [ in_view(FS), in_view(FM) ], bvh, (), ("town", "townmetal"), 0, True); pack(g, [ LT ], bvh, (), ("trim",), 0, True)
	n = g.save(os.path.join(OUT, "terrace.glb"), {}); print("terrace.glb", n // 1024, "KB", flush=True); n += pictures(bvh); print("terrace total", n // 1024, "KB", f"{time.time() - t0:.0f} s", flush=True)
