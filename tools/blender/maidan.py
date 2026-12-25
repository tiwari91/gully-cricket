# Builds the maidan (a big open field) from the sizes in js/sim/sites.js: models/maidan.glb (tree, roller, cycles, kulfi cart, old
# pavilion, railway, houses far away) and its painted ground. The other matches are moved by js/art/maidan.js.
# Uses the same tools as lane.py. Run: Blender -b --factory-startup -P tools/blender/maidan.py
import os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane import *
T = layout("js/sim/sites.js")["SITES"]["maidan"]; H = T["half"]; BOX = { b["tag"]: b for b in T["boxes"] }; Z0, Z1 = 6.5, -32.0
LAND, FAR, FARM, LT, COACH, ENGINE = [ Bag() for _ in range(6) ]; R = np.random.RandomState(12); DUST = hexc("#cfa877"); WOOD = "#8a5a33"
# Where the other matches are: x, z, turn. The same list as in js/art/maidan.js.
MATCHES = [ (-25, -27, .5), (25, -31, -.35), (-9, -55, 1.3), (17, -61, .2), (-40, -58, -.4), (45, -55, .9), (-27, 21, -.6), (25, 25, .5), (0, 39, 1.4) ]

def land():
	g = lambda a, b, n: np.linspace(a, b, n); xs = np.concatenate([ g(-170, -50, 10), g(-46, -10, 25), g(-H, H, 7), g(10, 46, 25), g(50, 170, 10) ]); zs = np.concatenate([ g(-200, -70, 14), g(-66, -33, 23), g(Z1, Z0, 9), g(8, 50, 26), g(56, 110, 6) ]); X, Z = np.meshgrid(xs, zs, indexing="ij"); q = np.stack([ X, X * 0, Z ], -1).reshape(-1, 3); a, b, c = noise(q, .10, 3), noise(q, .33, 5), noise(q, 1.1, 7)
	inside = ((np.abs(X) <= H) & (Z <= Z0) & (Z >= Z1)).ravel(); out = np.maximum(np.abs(q[:, 0]) - H, np.maximum(q[:, 2] - Z0, Z1 - q[:, 2])); y = np.where(inside, -.06, -.006 + .015 * b * st(out, 1, 7)); far = st(-q[:, 2], 82, 90) * st(104 + q[:, 2], 0, 9); y += far * 2.4
	C = DUST * 1.13 * (1 + .10 * a + .07 * b)[:, None]; grass = st(a + .5 * b, -.05, .55) * .62; C = C + (hexc("#b5ae68") - C) * grass[:, None]; C = C * (1 + .06 * c)[:, None]
	for x, z, w in MATCHES: dx, dz = q[:, 0] - x, q[:, 2] - z; u, t = dx * np.cos(w) - dz * np.sin(w), dx * np.sin(w) + dz * np.cos(w); k = st(1.7 - np.abs(u), 0, 1.2) * st(11 - np.abs(t), 0, 3); C = C + (hexc("#dfc096") - C) * (k * .8)[:, None]
	n, w = len(xs), len(zs); I = []
	for i in range(n - 1):
		for j in range(w - 1): p = i * w + j; I += [ [ p, p + 1, p + w + 1 ], [ p, p + w + 1, p + w ] ]
	LAND.add(np.stack([ q[:, 0], y, q[:, 2] ], 1), np.broadcast_to(v(0, 1, 0), q.shape), I, clamp(C)); LAND.flip(-1)

def cycle(x, z, yaw, col, lean=.12):
	M = rot(0, yaw, 0) @ rot(0, 0, lean); o = v(x, .0, z); p = lambda a, y: tuple(M @ v(0, y, a) + o)
	for a in (-.52, .52): keep = len(M_.P); M_.ring((0, .33, a), .32, .018, "#2b2926", 0, 20, 5); [ M_.rod((0, .33, a), (0, .33 + np.sin(e) * .31, a + np.cos(e) * .31), .003, .003, "#b9bcb8", 3) for e in np.linspace(0, 5.76, 12) ]; [ (M_.P.__setitem__(i, M_.P[i] @ M.T + o), M_.N.__setitem__(i, M_.N[i] @ M.T)) for i in range(keep, len(M_.P)) ]
	for a, b in [ ((-.52, .33), (-.12, .34)), ((-.12, .34), (.36, .72)), ((-.12, .34), (-.20, .78)), ((-.20, .74), (.36, .76)), ((-.52, .33), (-.20, .74)), ((.52, .33), (.36, .72)), ((.36, .72), (.33, .92)) ]: M_.rod(p(*a), p(*b), .016, .016, col, 6)
	S.box(-.07, .07, .78, .83, -.34, -.10, "#3a2a20", .02, (M, tuple(o))); M_.tube([ tuple(M @ v(e, .92 + .03 * abs(e) * 3, .33 - .12 * abs(e) * 3) + o) for e in (-.26, -.13, 0, .13, .26) ], .012, "#cfd2d0", 5); S.box(-.14, .14, .60, .62, -.72, -.36, "#4a4540", .005, (M, tuple(o)))

def bag(x, y, z, yaw, w, h, d, col):
	M = (rot(-.22, yaw, 0), (x, y, z)); keep = len(S.P); S.shape(lambda p: slab(p, (0, h / 2, 0), (w / 2 - .06, h / 2 - .06, d / 2 - .05), .06) + .012 * noise(p, 7, int(x * 9) % 7), (-w / 2 - .05, -.05, -d / 2 - .05), (w / 2 + .05, h + .05, d / 2 + .05), .045, 420, col, .15)
	S.P[keep] = S.P[keep] @ M[0].T + v(*M[1]); S.N[keep] = S.N[keep] @ M[0].T; dk = clamp(hexc(col) * .72); S.box(-w * .36, w * .36, h * .10, h * .46, d / 2 - .03, d / 2 + .03, dk, .02, M).box(-w * .42, w * .42, h * .62, h * .66, d / 2 - .02, d / 2 + .012, "#e6d3ae", .004, M); S.tube([ tuple(M[0] @ v(e * .06, h - .02 + .06 * (1 - e * e), 0) + v(*M[1])) for e in np.linspace(-1, 1, 6) ], .012, dk, 5)

# An old tree with a wide crown: every leaf looks outwards, so the light falls on the crown as on one round thing.
def old_tree(x, z, h, crown, seed):
	r = np.random.RandomState(seed); S.shape(lambda p: smin(smin(smin(limb(p, (x, 0, z), (x + .06, h * .72, z), .27, .20), limb(p, (x, h * .62, z), (x - .95, h * 1.12, z + .35), .15, .08), .12), limb(p, (x, h * .66, z), (x + .85, h * 1.15, z - .4), .14, .08), .12), limb(p, (x, h * .6, z), (x + .1, h * 1.2, z + .6), .13, .07), .12) + .028 * np.sin(np.arctan2(p[:, 2] - z, p[:, 0] - x) * 8 + p[:, 1]) + .02 * noise(p, 5, 3), (x - 1.3, 0, z - .9), (x + 1.3, h * 1.3, z + 1.1), .08, 420, "#8a6444", .15)
	bs = [ (v(x + np.cos(a) * crown * .62, h + .42 * crown + r.uniform(-.12, .16) * crown, z + np.sin(a) * crown * .55), r.uniform(.40, .50) * crown) for a in np.linspace(0, 5.4, 7) ] + [ (v(x - .2, h + .85 * crown, z), .56 * crown), (v(x + .4, h + .72 * crown, z + .4), .5 * crown) ]
	def f(p):
		d = None
		for c, q in bs: e = ball(p, c, q); d = e if d is None else smin(d, e, .12 * crown)
		return d - .07 * crown * noise(p, 6 / crown, seed) - .05 * crown * noise(p, 15 / crown, seed + 1)
	lo = np.min([ c - q * 1.2 for c, q in bs ], 0); hi = np.max([ c + q * 1.2 for c, q in bs ], 0); S.shape(f, lo, hi, .09 * crown, 1300, "#4d7434", .4, seed)
	for i in range(1500):
		c, q = bs[r.randint(9)]; d = r.normal(size=3); d /= np.linalg.norm(d); P = c + d * q * r.uniform(.96, 1.10)
		if any(np.linalg.norm(P - e) < k * .93 for e, k in bs): continue
		up = d + v(0, .55, 0); up = up / np.linalg.norm(up); keep = len(G_.N); G_.leaf(P, r.normal(size=3) * .9 + d * .25 - v(0, .35, 0), .30, clamp(hexc([ "#6f9a42", "#5b8638", "#86a94c" ][r.randint(3)]) * r.uniform(.8, 1.3) * (.72 + .4 * st(P[1], h, h + crown * 1.3))), .62)
		for k in range(keep, len(G_.N)): G_.N[k] = np.broadcast_to(up, G_.N[k].shape).copy()
	for i in range(9): a, q = r.uniform(0, 6.28), r.uniform(.5, .95) * crown; px, pz = x + np.cos(a) * q, z + np.sin(a) * q * .8; S.rod((px, h + .3, pz), (px + r.normal() * .05, h - r.uniform(.2, .7), pz), .014, .006, "#9a7650", 4)

def things():
	# ---- the tree, and what waits under it ----
	b = BOX["trunk"]; old_tree((b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2, 3.3, 1.95, 12); x, z = 7.05, -21.4
	for a in np.linspace(0, 5.5, 7): S.rod((x + np.cos(a) * .12, .28, z + np.sin(a) * .12), (x + np.cos(a) * .62, -.02, z + np.sin(a) * .62), .10, .03, "#6e4d33", 6)
	S.lathe((x, 0, z), [ (.98, 0), (.98, 0), (.95, .20), (.95, .20), (.72, .20), (.70, .10), (0, .10) ], "#c9a27c", 16); S.box(x - .22, x + .22, 1.35, 1.72, z + .20, z + .225, "#f2ead3", .004)
	# ---- the old stone roller ----
	b = BOX["roller"]; xc, zc = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2; r = b["y1"] / 2; S.lathe((xc - .52, r, zc), [ (0, 0), (r - .05, 0), (r, .04), (r, 1.0), (r - .05, 1.04), (0, 1.04) ], "#a59c8e", 22, 0)
	for i in range(9): a = i * .7; S.lathe((xc - .53, r, zc), [ (.10, 0), (.10, -.03), (0, -.03) ], "#5a544c", 8, 0)
	for s in (-1, 1): M_.rod((xc + s * .60, r, zc), (xc + s * .60, r, zc + .15), .035, .035, "#6f4a38", 6).tube([ (xc + s * .60, r, zc), (xc + s * .60, r + .05, zc + .58), (xc + s * .45, r + .32, zc + 1.0) ], .03, "#6f4a38", 6)
	M_.rod((xc - .47, r + .32, zc + 1.0), (xc + .47, r + .32, zc + 1.0), .03, .03, "#6f4a38", 7); M_.rod((xc - .64, r, zc), (xc + .64, r, zc), .03, .03, "#6f4a38", 6)
	# ---- a plank on bricks ----
	b = BOX["bench"]; za, zb = min(b["z0"], b["z1"]), max(b["z0"], b["z1"]); S.box(b["x0"] + .04, b["x0"] + .29, .42, .475, za, zb, "#b98a54", .012).box(b["x0"] + .31, b["x1"] - .02, .42, .475, za + .05, zb - .04, "#a87a48", .012)
	for zz in (za + .3, zb - .3):
		for i in range(4): S.box(b["x0"] + .1 + (i % 2) * .03, b["x1"] - .1 + (i % 2) * .02, .105 * i, .105 * i + .10, zz - .11, zz + .11, clamp(hexc("#b5603c") * R.uniform(.82, 1.15)), .012)
	# ---- school bags in a heap, bottles, one shoe without a friend ----
	b = BOX["bags"]; xc, zc = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2
	for dx, y, dz, a, col in [ (-.30, .0, .25, 2.6, "#2f6da0"), (.25, .0, .30, 3.6, "#c8402f"), (-.15, .0, -.25, 2.9, "#3f8a5a"), (.32, .0, -.22, 4.2, "#7b4b8e"), (.0, .26, .02, 3.1, "#e0a243") ]: bag(xc + dx, y - .05, zc + dz, a, .40, .44, .24, col)
	for dx, dz, col in [ (-.62, -.4, "#3f9ad0"), (-.55, .55, "#e86aa0"), (.6, .62, "#f2bd3f") ]: S.lathe((xc + dx, 0, zc + dz), [ (.045, 0), (.045, 0), (.045, .17), (.02, .20), (.02, .20), (.024, .24), (0, .24) ], col, 9)
	S.box(xc - .85, xc - .60, .0, .055, zc + .05, zc + .15, "#f3efe6", .02).box(xc - .72, xc - .60, .05, .10, zc + .06, zc + .14, "#3f79b5", .015)
	for x, z, a, col in [ (10.0, -12.2, .3, "#b5402e"), (10.35, -13.0, .22, "#2f6da0"), (10.1, -13.9, .4, "#3a3a38"), (-9.9, -20.6, 2.8, "#3f8a5a"), (-10.2, -21.5, 2.95, "#c98a2e") ]: cycle(x, z, a, col)
	# ---- small flags on the line ----
	pts = [ (s * H, z) for s in (-1, 1) for z in np.linspace(Z0 - .1, Z1, 8) ] + [ (x, Z1) for x in (-5.4, -1.8, 1.8, 5.4) ]
	for i, (x, z) in enumerate(pts):
		h = .95 if abs(x) == H and z == Z1 else .55; s = 1 if x > 0 else -1; S.rod((x, -.05, z), (x, h, z), .014, .010, "#efe6d2", 5); P = np.array([ v(x, h - .01, z), v(x, h - .24, z), v(x + s * .30, h - .12, z + .05) ]); n = norm(np.cross(P[1] - P[0], P[2] - P[0])); G_.add(np.concatenate([ P, P ]), [ n ] * 3 + [ -n ] * 3, [ [ 0, 1, 2 ], [ 3, 5, 4 ] ], [ "#e8402f", "#f7c52e", "#2f7fc4" ][i % 3]); G_.flip(-1)
	# ---- the kulfi cart ----
	x, z = -10.6, -15.4; S.box(x - .5, x + .5, .52, 1.12, z - .85, z + .85, "#e86a8a", .02).box(x - .54, x + .54, 1.10, 1.17, z - .9, z + .9, "#fff1d6", .015).box(x + .49, x + .51, .66, 1.0, z - .72, z + .72, "#fff1d6", .006)
	for q in (-.45, 0, .45): S.lathe((x - .05, 1.17, z + q * .9), [ (.17, 0), (.17, 0), (.17, .10), (.13, .16), (0, .17) ], "#c9ccca", 14); S.lathe((x - .05, 1.33, z + q * .9), [ (.03, 0), (.03, .04), (0, .05) ], "#3a3a38", 8)
	for q in (-.5, .5): S.ring((x + .55, .33, z + q), .31, .03, "#2b2926", 0, 20, 6); [ S.rod((x + .55, .33, z + q), (x + .55, .33 + np.sin(a) * .30, z + q + np.cos(a) * .30), .008, .008, "#b9bcb8", 4) for a in np.linspace(0, 5.6, 10) ]
	for c in (-.75, .75): S.rod((x - .42, 0, z + c), (x - .42, .55, z + c), .03, .03, WOOD, 6)
	M_.lathe((x + .35, 1.17, z + .72), [ (0, .13), (.02, .12), (.05, .03), (.065, 0), (.065, 0), (0, .01) ], "#c9a24a", 10); ux, uz, n = x - .3, z, 12; S.rod((ux, 1.1, uz), (ux, 2.55, uz), .028, .024, "#d9d0bb", 7)
	for i in range(n):
		a, c = 6.283 * i / n, 6.283 * (i + 1) / n; q = [ (0, 2.66), (.8, 2.46), (1.4, 2.08), (1.42, 1.92) ]; P = [ v(ux + np.cos(e) * r_, h_, uz + np.sin(e) * r_) for r_, h_ in q for e in (a, c) ]; m_ = (a + c) / 2; G_.add(P, [ norm((np.cos(m_) * .45, 1, np.sin(m_) * .45)) ] * 8, [ [ 0, 2, 3 ], [ 2, 4, 5 ], [ 2, 5, 3 ], [ 4, 6, 7 ], [ 4, 7, 5 ] ], [ "#2f7fc4", "#fff1d6" ][i % 2]); G_.flip(-1)
	# ---- grass that nobody walked on ----
	r = np.random.RandomState(4)
	for i in range(330):
		s = r.choice([ -1, 1 ]); x, z = s * (H + .1 + abs(r.normal()) * 3.0), r.uniform(-36, 14)
		if i % 4 == 0: x, z = r.uniform(-14, 14), Z1 - .15 - abs(r.normal()) * 3
		if i % 9 == 0: x, z = s * r.uniform(5.5, 8.8), r.uniform(-31, 6)
		if x < -9.4 and -17.5 < z < -12.5: continue
		k = r.uniform(.5, 1.1); c = hexc([ "#a3a04c", "#b8a860", "#8f9a48" ][i % 3])
		for j in range(9): a = r.uniform(0, 6.3); G_.leaf((x + r.normal() * .09, -.01, z + r.normal() * .09), (np.cos(a) * .6, 1.0, np.sin(a) * .6), r.uniform(.14, .28) * k, clamp(c * r.uniform(.75, 1.25)), .10, .3)
	for i in range(26): a, c = r.uniform(-8.6, 8.6), r.uniform(-31, 6); q = r.uniform(.015, .04); S.lathe((a, -.004, c), [ (q, 0), (q * .8, q * .5), (0, q * .7) ], clamp(hexc("#b09a7c") * r.uniform(.8, 1.1)), 6) if abs(a) > 1.8 else None

def far():
	r = np.random.RandomState(6)
	for x, z, w in MATCHES:      # stumps at both ends, bags, chalk
		for e in (-10, 10): px, pz = x + np.sin(w) * e, z + np.cos(w) * e; [ FAR.rod((px + np.cos(w) * d, 0, pz - np.sin(w) * d), (px + np.cos(w) * d, .72, pz - np.sin(w) * d), .025, .025, "#e6c48f", 4) for d in (-.12, 0, .12) ]; FAR.box(-1.3, 1.3, .004, .012, -.05, .05, "#fff8ea", .004, (rot(0, w, 0), (px - np.sin(w) * np.sign(e) * 1.2, .0, pz - np.cos(w) * np.sign(e) * 1.2)))
		[ FAR.box(-.18, .18, 0, .36, -.12, .12, [ "#2f6da0", "#c8402f", "#3f8a5a", "#e0a243" ][i % 4], .004, (rot(0, i, 0), (x + np.cos(w) * 9 + i * .4, 0, z - np.sin(w) * 9 + (i % 2) * .5))) for i in range(4) ]
	def blob(x, z, h, c, col, bloom=None):
		FAR.rod((x, 0, z), (x + .2, h, z), .22, .14, "#6e4d33", 6)
		bs = [ (v(x + np.cos(a) * c * .55 + .15, h + c * r.uniform(.35, .6), z + np.sin(a) * c * .5), c * r.uniform(.5, .66)) for a in np.linspace(0, 5, 5) + r.uniform(0, 1) ] + [ (v(x + .15, h + c * .85, z), c * .62) ]
		def f(p):
			d = None
			for e, q in bs: k = ball(p, e, q); d = k if d is None else smin(d, k, .12 * c)
			return d - .10 * c * noise(p, 5 / c, int(abs(x * 10)) % 50)
		k = len(FAR.C); FAR.shape(f, np.min([ e - q * 1.2 for e, q in bs ], 0), np.max([ e + q * 1.2 for e, q in bs ], 0), .15 * c, 300, col, .45, int(abs(x)) % 20)
		if bloom: n_ = st(noise(FAR.P[k], 1.6, 5), -.15, .1)[:, None]; FAR.C[k] = FAR.C[k] + (hexc(bloom) * (.8 + .3 * clamp(FAR.N[k][:, 1:2])) - FAR.C[k]) * n_
	for i in range(34):
		x = -84 + i * 5.1 + r.uniform(-1.5, 1.5); z = -74 + r.uniform(-4, 4) + abs(x) * .06; k = i % 5
		if -24 < x < 4: continue
		blob(x, z, r.uniform(2.6, 4), r.uniform(2.2, 3.2), [ "#5f8a3c", "#4f7a34", "#6f8f42" ][i % 3], "#e2502f" if k == 2 else None)
	for s in (-1, 1):
		for i in range(9): blob(s * r.uniform(54, 66), -58 + i * 12.5, r.uniform(2.8, 4), r.uniform(2.2, 3.2), [ "#5f8a3c", "#4f7a34" ][i % 2], "#e2502f" if i % 4 == 1 else None)
	for i in range(12): blob(-60 + i * 11, 66 + r.uniform(-3, 3), r.uniform(2.8, 4), r.uniform(2.4, 3.4), [ "#5f8a3c", "#4f7a34" ][i % 2], "#e2502f" if i % 4 == 1 else None)
	# ---- the old club house ----
	x0, x1, z = -22, 2, -73; cr, rd = "#efe0bd", "#b5503a"; FAR.box(x0, x1, 0, .5, z - 9, z + 1.2, "#c9b79a", .03).box(x0 + .6, x1 - .6, .5, 4.6, z - 8, z - 2.4, "#e9cf96", .03).box(x0 - .3, x1 + .3, 4.6, 4.95, z - 8.6, z + .8, cr, .03)
	for i in range(13): x = x0 + .7 + i * (x1 - x0 - 1.4) / 12; FAR.rod((x, .5, z + .2), (x, 4.0, z + .2), .17, .14, cr, 8); FAR.box(x - .28, x + .28, .5, .8, z - .08, z + .48, cr, .01).box(x - .28, x + .28, 3.9, 4.2, z - .08, z + .48, cr, .01)
	for i in range(12): x = x0 + 1.6 + i * (x1 - x0 - 1.4) / 12; FAR.box(x - .45, x + .45, .5 if i % 3 == 1 else 1.4, 3.3, z - 2.42, z - 2.34, [ "#3a5a50", "#5a3a26" ][i % 2], .005); FAR.ring((x, 3.75, z + .2), .80, .09, cr, 2, 10, 4, (0, np.pi))
	for u in range(7): q = u / 6; FAR.box(x0 - .6 + q * 4, x1 + .6 - q * 4, 4.95 + q * 2.4, 5.38 + q * 2.4, z - 8.9 + q * 3.6, z + 1.1 - q * 3.6, clamp(hexc(rd) * (1.08 if u % 2 else .9)), .02)
	x = -10; FAR.box(x - 1.5, x + 1.5, 4.9, 9.2, z - 4.4, z - 1.4, "#e9cf96", .03).box(x - 1.8, x + 1.8, 9.2, 9.5, z - 4.7, z - 1.1, cr, .03); FAR.lathe((x, 9.5, z - 2.9), [ (2.2, 0), (1.5, 1.0), (.3, 2.6), (.05, 3.6), (0, 3.7) ], rd, 4); FAR.lathe((x, 7.4, z - 1.38), [ (.95, 0), (.85, .05), (0, .05) ], "#fbf5e4", 18, 2); [ FAR.box(x + np.cos(e) * .78 - .05, x + np.cos(e) * .78 + .05, 7.35 + np.sin(e) * .78, 7.45 + np.sin(e) * .78, z - 1.34, z - 1.29, "#3a2a20") for e in np.arange(12) * .5236 ]; FAR.box(x - .05, x + .05, 7.4, 8.05, z - 1.34, z - 1.29, "#3a2a20").box(x, x + .42, 7.35, 7.45, z - 1.34, z - 1.29, "#3a2a20"); FAR.rod((x, 13, z - 2.9), (x, 15, z - 2.9), .05, .04, "#8a8578", 4)
	# ---- the town behind the railway ----
	for i in range(27):
		x = -112 + i * 8.6 + r.uniform(-1, 1); w = r.uniform(3.2, 4.4); h = r.uniform(9, 22) * (.75 if abs(x + 10) < 16 else 1); d = -112 - r.uniform(0, 14); c = hexc([ "#d8b98a", "#c98f6a", "#a9bcc4", "#d9a07a", "#e0cba0", "#b7a27f", "#c9a0a0" ][i % 7]); FARM.box(x - w, x + w, 0, h, d - 5, d, c, .02).box(x - w - .15, x + w + .15, h, h + .5, d - 5.1, d + .15, clamp(c * 1.12), .02); m = int(w * 2 / 1.7)
		for f in range(int(h / 3)):
			y = 1.2 + f * 3; [ FARM.box(x - w + (q + .5) * 2 * w / m - .42, x - w + (q + .5) * 2 * w / m + .42, y, y + 1.4, d, d + .06, "#5a6a70" if (q + f) % 5 else "#e6d3ae", .004) for q in range(m) ]; FARM.box(x - w, x + w, y - .5, y - .35, d, d + .35 * (i % 2), clamp(c * .9), .004)
		if i % 3 == 0: FAR.lathe((x + 1, h + .5, d - 2.5), [ (1, 0), (1, 1.4), (.4, 1.8), (0, 1.9) ], "#2a2f35", 10)
	for x, h in ((-58, 30), (-50, 26)): FARM.lathe((x, 0, -132), [ (2.2, 0), (1.5, h - 2), (1.5, h - 2), (1.8, h - 1.6), (1.7, h), (0, h) ], "#b5603c", 12); FARM.lathe((x, h * .8, -132), [ (1.70, 0), (1.62, 2) ], "#efe5cd", 12)
	x, z = 46, -104; [ FAR.rod((x + a, 0, z + b), (x + a * .8, 13, z + b * .8), .25, .22, "#cfd3cc", 6) for a in (-2.4, 2.4) for b in (-2.4, 2.4) ]; FAR.lathe((x, 13, z), [ (0, 0), (2.4, .2), (3.6, 1.6), (3.6, 1.6), (3.6, 4.0), (3.7, 4.0), (2.4, 5.0), (0, 5.5) ], "#a9c7d4", 18)
	# ---- the railway on its bank ----
	for z in (-93.2, -92.2): FARM.box(-150, 150, 2.42, 2.55, z - .05, z + .05, "#6f6a62", .004)
	FARM.box(-150, 150, 2.1, 2.42, -94.2, -91.2, "#9a8a78", .01)
	for i in range(15): x = -126 + i * 18; FARM.rod((x, 2, -90.6), (x, 8.6, -90.6), .12, .10, "#7f8a88", 5); FARM.rod((x, 8.2, -90.6), (x, 8.0, -93.2), .06, .05, "#7f8a88", 4)
	FARM.box(-150, 150, 7.6, 7.64, -92.8, -92.76, "#4a4a48", .004)
	# the train: along x, on the ground at y = 0
	def coach(b, L, col, stripe, nose=False):
		b.box(-L / 2, L / 2, .9, 3.6, -1.4, 1.4, col, .10).box(-L / 2 + .1, L / 2 - .1, 3.55, 3.85, -1.2, 1.2, "#c9ccca", .10).box(-L / 2 - .01, L / 2 + .01, 1.55, 1.75, -1.42, 1.42, stripe, .005).box(-L / 2 + .3, L / 2 - .3, .55, .95, -1.1, 1.1, "#3a3a38", .02)
		for u in (-.36, -.24, .24, .36): b.lathe((u * L, .42, 1.0), [ (.42, 0), (.42, .12), (0, .12) ], "#2b2926", 12, 2)
		if nose: b.box(L / 2 - 1.1, L / 2 - .25, 2.4, 3.2, 1.38, 1.43, "#26343c", .005).box(L / 2 - .02, L / 2 + .02, 2.4, 3.2, -1.0, 1.0, "#26343c", .005).box(-L / 2 + 1, L / 2 - 2.2, 2.2, 3.0, 1.38, 1.43, "#4a4540", .005).lathe((L / 2, 1.3, .0), [ (.22, 0), (.20, .10), (0, .12) ], "#fff3c4", 10, 0); b.rod((-1, 3.8, 0), (0, 4.9, 0), .05, .05, "#4a4540", 4); b.rod((0, 4.9, -.7), (0, 4.9, .7), .05, .05, "#4a4540", 4); return
		for i in range(8): x = -L / 2 + 1.7 + i * (L - 3.4) / 7; b.box(x - .42, x + .42, 2.2, 3.0, 1.38, 1.43, "#26343c", .005); [ b.box(x - .42, x + .42, y, y + .03, 1.43, 1.45, "#cfd2d0", .004) for y in (2.4, 2.6, 2.8) ]
		for s in (-1, 1): b.box(s * (L / 2 - .75) - .32, s * (L / 2 - .75) + .32, 1.1, 3.1, 1.38, 1.44, clamp(hexc(col) * .7), .005)
	coach(COACH, 13, "#2f6da0", "#f2d07a"); coach(ENGINE, 11, "#b5402e", "#f2d07a", True)

def pictures(bvh):
	k = 80; W_, LL = 2 * H, Z0 - Z1; h, w = int(LL * k), int(W_ * k); r = np.random.RandomState(29); big, mid, fine, grain = fbm(h, w, 2.8 * k, r), fbm(h, w, .6 * k, r, 5), fbm(h, w, .06 * k, r, 3), r.rand(h, w).astype(F); z = Z1 + (np.arange(h, dtype=F)[:, None] + .5) / k * np.ones((1, w), F); x = (np.arange(w, dtype=F)[None] + .5) / k - H + np.zeros((h, 1), F)
	# baked earth: dust, small stones, old grass where fewer feet go, a hard pale strip in the middle, cracks
	img = np.broadcast_to(DUST, (h, w, 3)) * (1 + (big - .5) * .30 + (mid - .5) * .20 + (fine - .5) * .22 + (grain - .5) * .07)[..., None]; hard = st(1.45 - np.abs(x) + (mid - .5) * .9, 0, .5) * st(z, -17, -15) * st(1.6 - z, 0, .8); worn = hard + .6 * np.exp(-((x - .2) / 2.6) ** 2)
	g = st(fbm(h, w, 1.7 * k, r, 6) + .10 * st(np.abs(x), 3, H) - .13 * worn, .50, .60); blades = fbm(h, w, .035 * k, r, 2, 3); img = mixc(img, hexc("#9a9850") * (.68 + .64 * blades)[..., None], g * st(blades, .28, .55) * .78); img = mixc(img, hexc("#e2c49a") * (1 + (fine - .5) * .22)[..., None], clamp(hard) * .75)
	for _ in range(34):      # long marks of shoes that stopped too late
		cx, cz, a, L = r.normal() * 2.6, r.uniform(-28, 3), r.uniform(-.7, .7), r.uniform(.3, .9); u, t = (x - cx) * np.cos(a) + (z - cz) * np.sin(a), -(x - cx) * np.sin(a) + (z - cz) * np.cos(a); img = img * (1 - .16 * np.exp(-(u / .05) ** 2) * st(L - np.abs(t), 0, .2))[..., None]
	c = cracks(h, w, 40, r, k); img = img * (1 - .34 * c * (1 - g))[..., None]; stone = r.rand(h, w) > .9989; stone = np.maximum(stone, np.roll(stone, 1, 0)); img = mixc(img, hexc("#e9dac0"), stone * .7); img = img * (1 - np.roll(stone, 2, 0) * .3)[..., None]
	edge = np.minimum(np.minimum(st(z, Z1, Z1 + .6), st(Z0 - z, 0, .6)), st(H - np.abs(x), 0, .6)); img = mixc(img, DUST * 1.0, (1 - edge) * .8)
	s_ = .14; ny, nx = int(LL / s_), int(W_ / s_); ZZ, XX = np.meshgrid(np.linspace(Z1 + .02, Z0 - .02, ny), np.linspace(-H + .01, H - .01, nx), indexing="ij"); P = np.stack([ XX.ravel(), np.full(XX.size, .02), ZZ.ravel() ], 1); ao = open_(bvh, P, np.broadcast_to(v(0, 1, 0), P.shape), .9, .95); img = img * spread(ao.reshape(ZZ.shape), h, w)[..., None] ** v(.85, .97, 1.0); return save("maidan-ground", clamp(img), 58)

if __name__ == "__main__":
	t0 = time.time(); land(); things(); far(); bags = [ S, M_, G_ ]; print("triangles", [ sum(len(t) for t in b.T) for b in bags + [ LAND, FAR, FARM, COACH, ENGINE ] ], f"{time.time() - t0:.0f} s", flush=True)
	bvh = tree_of(bags, [ [ (-30, -.01, 30), (30, -.01, 30), (30, -.01, -60), (-30, -.01, -60) ] ]); g = Glb(); pack(g, bags, bvh, wide=11.5, deep=True)
	for b, n in ((LAND, "townflat"), (FAR, "town"), (FARM, "townwall"), (COACH, "coach"), (ENGINE, "engine")): pack(g, [ b ], bvh, (), (n,), 0, True)
	n = g.save(os.path.join(OUT, "maidan.glb"), {}); print("maidan.glb", n // 1024, "KB", flush=True); n += pictures(bvh); print("maidan total", n // 1024, "KB", f"{time.time() - t0:.0f} s", flush=True)
