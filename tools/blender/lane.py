# Builds the lane from the sizes in js/sim/layout.js: models/lane.glb (doors, windows, balconies, gate, plants ...)
# and models/tex/*.webp (painted plaster walls, end wall, ground). All shapes and pictures are made here from numbers.
# Run: Blender -b --factory-startup -P tools/blender/lane.py
import json, os, subprocess, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sculpt import *
from glb import Glb
ROOT = os.path.abspath(os.path.join(HERE, "..", "..")); OUT = os.path.join(ROOT, "models"); TEX = os.path.join(OUT, "tex")
def layout(file="js/sim/layout.js"):
	js = "import(process.argv[1]).then(m => console.log(JSON.stringify(m)))"
	for n in ("node", "/opt/homebrew/bin/node", "/usr/local/bin/node", os.environ.get("NODE", "node")):
		try: return json.loads(subprocess.run([ n, "-e", js, os.path.join(ROOT, file) ], capture_output=True, check=True, text=True).stdout)
		except (OSError, subprocess.CalledProcessError): pass
	raise SystemExit("node was not found")
LAY = layout(); W2 = LAY["HALF_W"]
def hexc(h): return np.array([ int(h[i:i + 2], 16) / 255 for i in (1, 3, 5) ], F)
PAINT = { "blue": ("#4f97c4", "#2f6d99", "#e9e2cf", "#9cc4c9"), "ochre": ("#e0a243", "#a9622b", "#f3e6c8", "#efd9a8"), "pink": ("#dd8785", "#a94f58", "#f4e3d3", "#e9c3a4"), "green": ("#86b08a", "#4f7f63", "#efe7d0", "#c9cf9f") }
R = np.random.RandomState(11)

# ---- building blocks ----
class Bag:
	def __init__(self): self.P, self.N, self.T, self.C, self.Q, self.n = [], [], [], [], {}, 0
	def add(self, P, N, T, col, move=None):
		P, N, T = np.asarray(P, F), np.asarray(N, F), np.asarray(T, int)
		if move is not None: M, o = move; P = P @ M.T + v(*o); N = N @ M.T
		self.P.append(P); self.N.append(N); self.T.append(T + self.n); c = hexc(col) if isinstance(col, str) else np.asarray(col, F); self.C.append(np.broadcast_to(c, (len(P), 3)).copy()); self.n += len(P)
	def box(self, x0, x1, y0, y1, z0, z1, col, b=.012, move=None):
		lo = np.minimum(v(x0, y0, z0), v(x1, y1, z1)); hi = np.maximum(v(x0, y0, z0), v(x1, y1, z1)); b = min(b, float((hi - lo).min()) * .45); P, N, idx = [], [], {}
		for ax in range(3):
			for s in (0, 1):
				for a in (0, 1):
					for c in (0, 1):
						o = [ i for i in range(3) if i != ax ]; cor = [ 0, 0, 0 ]; cor[ax] = s; cor[o[0]] = a; cor[o[1]] = c; p = np.where(np.array(cor) == 1, hi, lo); q = p.copy()
						for i, k in ((o[0], a), (o[1], c)): q[i] += b if k == 0 else -b
						nn = np.zeros(3); nn[ax] = 1 if s else -1; idx[(ax, tuple(cor))] = len(P); P.append(q); N.append(nn)
		T = []; flat = b <= .0085      # tiny parts get plain edges
		if flat: P = [ np.where(np.array(c) == 1, hi, lo) for (_, c) in idx ]
		for ax in range(3):
			o = [ i for i in range(3) if i != ax ]
			for s in (0, 1):
				q = []
				for a, c in ((0, 0), (1, 0), (1, 1), (0, 1)): cor = [ 0, 0, 0 ]; cor[ax] = s; cor[o[0]] = a; cor[o[1]] = c; q.append(idx[(ax, tuple(cor))])
				T += [ q[:3], [ q[0], q[2], q[3] ] ]
			if flat: continue
			for a in (0, 1):      # edges along ax
				for c in (0, 1):
					q = []
					for s, u in ((0, 0), (1, 0), (1, 1), (0, 1)): cor = [ 0, 0, 0 ]; cor[ax] = s; cor[o[0]] = a; cor[o[1]] = c; q.append(idx[(o[u], tuple(cor))])
					T += [ q[:3], [ q[0], q[2], q[3] ] ]
		for a in (0, 1) if not flat else ():
			for c in (0, 1):
				for d in (0, 1): T.append([ idx[(i, (a, c, d))] for i in range(3) ])
		P, N, T = np.array(P, F), np.array(N, F), np.array(T); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); mid = P[T].mean(1) - (lo + hi) / 2; bad = np.einsum("ij,ij->i", fn, N[T].mean(1)) < 0; T[bad] = T[bad][:, ::-1]; self.add(P, N, T, col, move)
		# light is measured a little way in from the ends, so a long rail is not dark because its ends are in a wall
		mid = (lo + hi) / 2; q = P + (mid - P) * np.minimum(.8, .4 / np.maximum(.4, np.abs(mid - P) + 1e-6)) * (np.abs(N) < .7) * ((hi - lo) > 1.3); q = q @ move[0].T + v(*move[1]) if move is not None else q; self.Q[len(self.P) - 1] = q; return self
	def lathe(self, at, prof, col, n=12, axis=1, lean=None, smooth_=True, squash=1.0):
		"""prof: list of (radius, height). Sharp where two points repeat."""
		a = np.linspace(0, 2 * np.pi, n, endpoint=False); prof = np.array(prof, F); m = len(prof); P, N = [], []
		for i in range(m):
			d = (prof[min(m - 1, i + 1)] - prof[max(0, i - 1)]); nn = norm([ d[1], -d[0] ]) if length(d[None])[0] > 1e-6 else v(0, 1)
			P.append(np.stack([ np.cos(a) * prof[i, 0], np.full(n, prof[i, 1]), np.sin(a) * prof[i, 0] * squash ], 1)); N.append(np.stack([ np.cos(a) * nn[0], np.full(n, nn[1]), np.sin(a) * nn[0] ], 1))
		T = []
		for i in range(m - 1):
			for j in range(n): k = (j + 1) % n; p0, p1, q0, q1 = i * n + j, i * n + k, (i + 1) * n + j, (i + 1) * n + k; T += [ [ p0, q0, q1 ], [ p0, q1, p1 ] ]
		M = np.eye(3, dtype=F)
		if axis == 0: M = rot(0, 0, -np.pi / 2)
		if axis == 2: M = rot(np.pi / 2, 0, 0)
		if lean is not None: M = rot(*lean) @ M
		self.add(np.concatenate(P), np.concatenate(N), T, col, (M, at)); return self
	def rod(self, a, b, r0, r1, col, n=8, caps=False):
		a, b = v(*a), v(*b); d = b - a; L = float(np.linalg.norm(d)); y = d / L; x = norm(np.cross(y, v(0, 0, 1) if abs(y[2]) < .9 else v(1, 0, 0))); z = np.cross(x, y); M = np.stack([ x, y, z ], 1)
		pr = [ (r0, 0), (r1, L) ]; pr = [ (0, 0), (r0, 0), (r0, 0) ] + pr[1:] + [ (r1, L), (0, L) ] if caps else pr; an = np.linspace(0, 2 * np.pi, n, endpoint=False); keep = self.n
		self.lathe((0, 0, 0), pr, col, n); self.P[-1] = self.P[-1] @ M.T + a; self.N[-1] = self.N[-1] @ M.T; return self
	def tube(self, pts, r, col, n=6):
		pts = [ v(*p) for p in pts ]; P, N, T = [], [], []; up = v(.13, 1, .07)
		for i, p in enumerate(pts):
			d = norm(pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]); x = norm(np.cross(d, up if abs(d @ norm(up)) < .95 else v(1, 0, 0))); y = np.cross(d, x)
			for j in range(n): a = 2 * np.pi * j / n; nn = np.cos(a) * x + np.sin(a) * y; P.append(p + nn * r); N.append(nn)
		for i in range(len(pts) - 1):
			for j in range(n): k = (j + 1) % n; a, b, c, d = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j; T += [ [ a, b, c ], [ a, c, d ] ]
		self.add(P, N, T, col); self.flip(-1); return self
	def flip(self, i):
		P, N, T = self.P[i], self.N[i], self.T[i] - (self.n - len(self.P[i])); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); bad = np.einsum("ij,ij->i", fn, N[T].mean(1)) < 0; self.T[i][bad] = self.T[i][bad][:, ::-1]
	def ring(self, at, r, t, col, axis=0, n=14, m=5, arc=(0, 2 * np.pi)):
		a = np.linspace(*arc, n + 1); o = v(*at); f = { 0: lambda c, s: v(0, s, c), 1: lambda c, s: v(c, 0, s), 2: lambda c, s: v(c, s, 0) }[axis]; return self.tube([ o + f(np.cos(q), np.sin(q)) * r for q in a ], t, col, m)
	def leaf(self, at, d, size, col, wide=.4, bend=.35):
		"""One folded leaf: 2 sides, bent down at the tip."""
		at, d = v(*at), norm(d); s = norm(np.cross(d, v(0, 1, 0)) + v(1e-4, 0, 0)); u = np.cross(s, d); m = at + d * size * .5; e = at + d * size - v(0, 1, 0) * size * bend; w = size * wide * .5
		P = np.stack([ at, m + s * w + u * w * .35, m, m - s * w + u * w * .35, e ]); n0 = norm(u + v(0, .4, 0)); N = np.stack([ n0, norm(n0 + s * .5), n0, norm(n0 - s * .5), n0 ]); self.add(P, N, [ [ 0, 1, 2 ], [ 0, 2, 3 ], [ 1, 4, 2 ], [ 2, 4, 3 ] ], col)
	def shape(self, f, lo, hi, h, faces, col, vary=0.0, seed=0):
		P, N, T = carve(f, lo, hi, h, faces); c = np.broadcast_to(hexc(col) if isinstance(col, str) else col, (len(P), 3)) * (1 + vary * noise(P, 3.5 / max(h * 8, .3), seed) + vary * .8 * clamp(N[:, 1]))[:, None]; self.add(P, N, T, clamp(c)); return self
	def seen(self): return np.concatenate([ self.Q.get(i, p) for i, p in enumerate(self.P) ])
	def out(self): return [ np.concatenate(a) for a in (self.P, self.N, self.T, self.C) ]

S, M_, G_ = Bag(), Bag(), Bag()      # stone and wood, painted metal, leaves
WOOD, IRON = "#6e4630", "#6f6a62"

def door(side, z, w, h, col, frame, fan=False, num=None):
	x = lambda out: side * (W2 - out)
	S.box(x(-.02), x(.10), 0, h + .10, z - w / 2 - .11, z - w / 2, frame).box(x(-.02), x(.10), 0, h + .10, z + w / 2, z + w / 2 + .11, frame).box(x(-.02), x(.12), h, h + .12, z - w / 2 - .14, z + w / 2 + .14, frame); S.box(x(-.02), x(.13), 0, .05, z - w / 2 - .11, z + w / 2 + .11, "#a8988a")
	for q in (-1, 1):
		a, b = (z + .012, z + w / 2) if q > 0 else (z - w / 2, z - .012); S.box(x(-.02), x(.045), .05, h, a, b, col); sw = .07
		for y0, y1 in ((.05, .15), (.82, .92), (1.42, 1.50), (h - .1, h)): S.box(x(.04), x(.068), y0, y1, a, b, col, .008)
		S.box(x(.04), x(.068), .05, h, a, a + sw, col, .008).box(x(.04), x(.068), .05, h, b - sw, b, col, .008)
		for y0, y1 in ((.19, .78), (.96, 1.38), (1.54, h - .14)):
			if y1 - y0 > .1: S.box(x(.04), x(.060), y0, y1, a + sw + .035, b - sw - .035, np.clip(hexc(col) * 1.12, 0, 1), .014)
		M_.ring((x(.085), 1.18, z + q * .10), .035, .007, "#c9a24a", 0, 10, 4).lathe((x(.07), 1.215, z + q * .10), [ (.018, 0), (.014, .02), (0, .024) ], "#c9a24a", 8, 0, None if side < 0 else (0, 0, np.pi))
	M_.box(x(.065), x(.085), 1.60, 1.63, z - .12, z + .12, "#4a4540", .004); S.box(x(-.02), x(.36), h + .24, h + .30, z - w / 2 - .3, z + w / 2 + .3, "#d9cbb0"); [ S.box(x(-.02), x(.2), h + .14, h + .25, z + q * (w / 2 + .12) - .03, z + q * (w / 2 + .12) + .03, "#cdbf a4".replace(" ", "")) for q in (-1, 1) ]
	if num: S.box(x(0), x(.02), 1.62, 1.78, z + w / 2 + .17, z + w / 2 + .39, "#1f5c86", .004)
	# a string of leaves and marigolds over the door
	n = 15
	for i in range(n): u = i / (n - 1); y = h + .02 - .10 * np.sin(np.pi * ((u * 3) % 1)); zz = z - w / 2 + w * u; S.lathe((x(.125), y, zz), [ (0, -.022), (.026, 0), (0, .022) ], "#f39a1d" if i % 2 else "#f7c52e", 6)

def window(w, k):
	s = w["side"]; x = lambda out: s * (W2 - out); z0, z1, y0, y1 = w["z0"], w["z1"], w["y0"], w["y1"]; fr = "#efe5cd"; zc, yc = (z0 + z1) / 2, (y0 + y1) / 2; wd = z0 - z1; sh = [ "#2f7f78", "#b4502f", "#7b4b8e", "#2f6da0" ][k % 4]
	S.box(x(-.02), x(.09), y1, y1 + .09, z1 - .09, z0 + .09, fr).box(x(-.02), x(.17), y0 - .09, y0, z1 - .13, z0 + .13, fr).box(x(-.02), x(.13), y0 - .14, y0 - .08, z1 - .09, z0 + .09, fr).box(x(-.02), x(.08), y0, y1, z0, z0 + .085, fr).box(x(-.02), x(.08), y0, y1, z1 - .085, z1, fr)
	S.box(x(0), x(.05), y0, y1, zc - .028, zc + .028, fr, .008).box(x(0), x(.05), yc - .022, yc + .022, z1, z0, fr, .008)
	# shutters with slats, open against the wall
	for q in (-1, 1):
		hz = z0 + .06 if q > 0 else z1 - .06; ang = -s * q * .30; W = wd * .47; M = rot(0, ang if q > 0 else ang, 0); o = (x(.085), 0, hz); f = lambda a, b: (min(q * a, q * b), max(q * a, q * b)); T = lambda *b: S.box(*b[:6], b[6], b[7] if len(b) > 7 else .006, (M, o))
		dz = f(0, W); T(-.018, .018, y0 - .02, y0 + .05, *dz, sh); T(-.018, .018, y1 - .05, y1 + .02, *dz, sh); T(-.018, .018, y0, y1, *f(0, .05), sh); T(-.018, .018, y0, y1, *f(W - .05, W), sh); T(-.018, .018, yc - .025, yc + .025, *dz, sh)
		n = 11
		for i in range(n):
			yy = y0 + .075 + (y1 - y0 - .15) * i / (n - 1)
			if abs(yy - yc) > .04: S.box(-.022, .022, -.006, .006, *f(.045, W - .045), np.clip(hexc(sh) * 1.1, 0, 1), .003, (M @ rot(0, 0, .6 * s), tuple(v(*o) + M @ v(0, yy, 0))))
	# sun shade: sheet metal with waves, or a concrete slab
	if k % 2:
		n = 26; zs = np.linspace(z1 - .22, z0 + .22, n); P, N, T = [], [], []
		for u in (0, 1):
			for i, zz in enumerate(zs): P.append([ x(.0 + u * .46), y1 + .42 - u * .20 + .014 * np.cos(i * np.pi), zz ]); N.append([ -s * .35, .93, .25 * np.sin(i * np.pi + .5) ])
		for i in range(n - 1): T += [ [ i, i + 1, n + i + 1 ], [ i, n + i + 1, n + i ] ]
		M_.add(P, N, T, [ "#a9b0ac", "#b5573d" ][k // 2 % 2]); M_.flip(-1); M_.add(np.array(P) - v(0, .012, 0), -np.array(N), np.array(T)[:, ::-1], "#6d6a66"); M_.flip(-1); [ M_.rod((x(0), y1 + .12, zz), (x(.40), y1 + .22, zz), .012, .012, "#5a544c", 5) for zz in (z1 - .1, z0 + .1) ]
	else: S.box(x(-.02), x(.44), y1 + .20, y1 + .26, z1 - .22, z0 + .22, "#d8c9ac").box(x(-.02), x(.40), y1 + .17, y1 + .21, z1 - .18, z0 + .18, "#c4b496")

def pot(x, z, s=1.0, kind="leaf", bloom=None, y=0.0, clay="#b5603c"):
	S.lathe((x, y, z), [ (0, .0), (.095 * s, 0), (.095 * s, 0), (.135 * s, .19 * s), (.135 * s, .19 * s), (.155 * s, .19 * s), (.158 * s, .245 * s), (.158 * s, .245 * s), (.135 * s, .245 * s), (.13 * s, .215 * s) ], clay, 12); S.lathe((x, y, z), [ (.13 * s, .215 * s), (0, .225 * s) ], "#3a2a20", 8)
	g = { "leaf": "#5b9440", "dark": "#3d7a3c", "croton": "#a8a03a" }[kind]; n = 26
	for i in range(n):
		a = i * 2.4 + R.rand() * .5; up = R.uniform(.25, 1.5); h = R.uniform(.02, .26) * s; d = v(np.cos(a), up, np.sin(a)); c = hexc(g) * R.uniform(.75, 1.25)
		if kind == "croton" and R.rand() < .45: c = hexc("#d2603a") * R.uniform(.8, 1.1)
		G_.leaf((x + np.cos(a) * .03 * s, y + .22 * s + h, z + np.sin(a) * .03 * s), d, R.uniform(.16, .27) * s, clamp(c), .5 if kind != "croton" else .3)
	if bloom:
		for i in range(6):
			a = R.rand() * 6.3; q = v(x + np.cos(a) * .11 * s, y + (.44 + R.rand() * .16) * s, z + np.sin(a) * .11 * s); c = hexc(bloom)
			for j in range(5): b = j * 1.257; G_.leaf(q, (np.cos(b), .45, np.sin(b)), .06 * s, c * (1 if j % 2 else .88), .8, .1)
			S.lathe(tuple(q), [ (0, -.004), (.012 * s, .008), (0, .02) ], "#f7d04a", 5)

def creeper(pts, spread, n, blooms, seed):
	r = np.random.RandomState(seed); pts = [ v(*p) for p in pts ]; S.tube(pts, .018, "#6a4c34", 5)
	for i in range(n):
		u = r.rand() * (len(pts) - 1); k = int(u); p = pts[k] + (pts[k + 1] - pts[k]) * (u - k) + r.normal(size=3) * v(*spread); d = r.normal(size=3) + v(0, .1, 0); pink = r.rand() < blooms
		G_.leaf(p, d, r.uniform(.10, .17), clamp((hexc("#e0408c") if pink else hexc("#55883a")) * r.uniform(.75, 1.25)), .75 if pink else .5, .2)

def tree(x, z, h, crown, seed, cols=("#5f8f42", "#4d7a38")):
	r = np.random.RandomState(seed); S.shape(lambda p: smin(limb(p, (x, 0, z), (x + .1, h, z + .05), .17 * h / 2.6, .10 * h / 2.6) + .02 * np.sin(np.arctan2(p[:, 2] - z, p[:, 0] - x) * 7), limb(p, (x, h * .7, z), (x - .6, h * 1.1, z + .4), .08, .05), .1), (x - 1, 0, z - .8), (x + 1, h * 1.25, z + .9), .09, 260, "#6e4d33", .15)
	bs = [ (v(x, h + .5 * crown, z) + r.normal(size=3) * v(.55, .33, .55) * crown, r.uniform(.42, .66) * crown) for _ in range(9) ]
	def f(p):
		d = None
		for c, q in bs: e = ball(p, c, q); d = e if d is None else smin(d, e, .1 * crown)
		return d - .10 * crown * noise(p, 6 / crown, seed) - .07 * crown * noise(p, 15 / crown, seed + 1)
	lo = np.min([ c - q * 1.2 for c, q in bs ], 0); hi = np.max([ c + q * 1.2 for c, q in bs ], 0); G_.shape(f, lo, hi, .09 * crown, 1900, cols[0], .55, seed)
	for i in range(620): c, q = bs[r.randint(9)]; d = r.normal(size=3); d /= np.linalg.norm(d); G_.leaf(c + d * q * r.uniform(.95, 1.12), r.normal(size=3) * .8 + d * .5, .20 * crown ** .7, clamp(hexc(cols[r.randint(2)]) * r.uniform(.7, 1.5)), .7)

def pipe(side, z, h, col=IRON):
	x = side * (W2 - .062); M_.rod((x, .16, z), (x, h - .05, z), .042, .042, col, 8)
	for y in np.arange(.9, h - .3, 1.55): M_.rod((x, y, z), (x, y + .09, z), .053, .053, col, 8).box(side * W2, side * (W2 - .06), y + .02, y + .05, z - .075, z + .075, "#4a4540", .004)
	M_.rod((x, .17, z), (x - side * .11, .07, z), .044, .044, col, 8); M_.lathe((x, h - .12, z), [ (.045, 0), (.09, .1), (.09, .16) ], col, 8)

def balcony(side, z0, z1, y, out, slab, rail, seed):
	x = lambda o: side * o; e = out; zc = (z0 + z1) / 2
	S.box(x(W2 + .02), x(e), y - .13, y, z1, z0, slab, .02).box(x(W2), x(e - .035), y - .045, y + .0, z1 - .035, z0 + .035, slab, .015).box(x(W2), x(e + .06), y - .19, y - .12, z1 + .05, z0 - .05, np.clip(hexc(slab) * .9, 0, 1))
	for z in (z0 - .35, zc, z1 + .35):      # curved brackets
		pts = [ (x(W2 - .02), y - .78, z) ] + [ (x(W2 - .06 - .62 * np.sin(u * np.pi / 2) ** 1.4), y - .72 + .56 * u, z) for u in np.linspace(.1, 1, 6) ]; S.tube(pts, .045, slab, 6); S.box(x(W2), x(W2 - .06), y - .85, y - .18, z - .055, z + .055, slab)
	b0, b1 = x(e + .03), None; S.box(x(e), x(e + .06), y + .90, y + .965, z1, z0, "#8a4b2c", .015); [ S.box(x(W2), x(e + .02), y + .90, y + .965, zz - .03, zz + .03, "#8a4b2c", .015) for zz in (z0 - .03, z1 + .03) ]; M_.box(x(e + .015), x(e + .045), y + .10, y + .125, z1, z0, rail, .003).box(x(e + .015), x(e + .045), y + .70, y + .725, z1, z0, rail, .003)
	n = int((z0 - z1) / .19)
	for i in range(n + 1):
		z = z1 + .03 + (z0 - z1 - .06) * i / n; M_.rod((x(e + .03), y, z), (x(e + .03), y + .90, z), .0095, .0095, rail, 5)
		if i < n: zz = z + (z0 - z1 - .06) / n / 2; M_.ring((x(e + .03), y + .81, zz), .062, .0065, rail, 0, 9, 4).ring((x(e + .03), y + .30, zz), .05, .006, rail, 0, 8, 4, (0, 2 * np.pi))
	for zz in (z0 - .03, z1 + .03):
		m = int((W2 - e) / .19)
		for i in range(1, m + 1): xx = x(e + .03 + (W2 - e) * i / (m + 1)); M_.rod((xx, y, zz), (xx, y + .9, zz), .0095, .0095, rail, 5)
	# the door to the balcony
	X = lambda o: side * (W2 - o); S.box(X(-.02), X(.07), y, y + 2.05, zc - .85, zc - .74, "#efe5cd").box(X(-.02), X(.07), y, y + 2.05, zc + .74, zc + .85, "#efe5cd").box(X(-.02), X(.08), y + 1.95, y + 2.07, zc - .85, zc + .85, "#efe5cd")
	for a, b in ((-.74, -.01), (.01, .74)):
		S.box(X(-.02), X(.03), y, y + 1.95, zc + a, zc + b, "#5a3524")
		for i in range(12): yy = y + .95 + i * .075; S.box(X(.02), X(.045), yy, yy + .045, zc + a + .08, zc + b - .08, "#7a4a2e", .004)
		S.box(X(.02), X(.045), y + .1, y + .8, zc + a + .1, zc + b - .1, "#7a4a2e")

def cloth(at, w, h, col, seed, axis="z", fold=.03):
	"""A cloth over a rail or rope: hangs with soft folds."""
	nx, ny = 13, 9; P, N, T = [], [], []; r = np.random.RandomState(seed); ph = r.uniform(0, 6)
	for i in range(nx):
		for j in range(ny):
			u, t = i / (nx - 1) - .5, j / (ny - 1); d = fold * np.sin(u * 17 + ph) * t + .02 * np.sin(u * 7 + ph) * t; dn = np.cos(u * 17 + ph) * t * .55; P.append([ d, -h * t * (1 - .04 * np.cos(u * 9 + ph)), u * w * (1 - .10 * t) ]); N.append([ 1, 0, -dn ])
	for i in range(nx - 1):
		for j in range(ny - 1): a, b, c, e = i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1; T += [ [ a, b, c ], [ a, c, e ] ]
	P, N = np.array(P, F), np.array(N, F); N /= length(N)[:, None]
	for k in (1, -1):
		G_.add(P + N * .004 * k + v(*at), N * k, T, hexc(col) if isinstance(col, str) else col); G_.flip(-1)
		t = (-P[:, 1] / h); G_.C[-1][(t > .86) | ((t > .1) & (t < .16))] *= .72

def everything():
	H = { h["id"]: h for h in LAY["HOUSES"] }
	for i, o in enumerate(LAY["HOUSES"]):
		s, h, z0, z1 = o["side"], o["h"], o["z0"], o["z1"]; tr = PAINT[o["colour"]][2]; x = lambda out, s=s: s * (W2 - out); L = z0 - z1; edge = .0
		# cornice, parapet with posts, floor band
		S.box(x(-.3), x(.10), h - .10, h - .02, z1 + .0, z0 - .0, tr).box(x(-.3), x(.15), h - .02, h + .06, z1, z0, tr).box(x(-.3), x(.06), h - .17, h - .10, z1, z0, tr)
		n = max(1, round(L / 1.25))
		for q in range(n + 1): z = z1 + .09 + (L - .18) * q / n; S.box(x(-.24), x(-.04), h + .06, h + .62, z - .09, z + .09, tr).box(x(-.27), x(-.01), h + .62, h + .68, z - .12, z + .12, tr)
		S.box(x(-.20), x(-.08), h + .48, h + .58, z1, z0, tr).box(x(-.18), x(-.10), h + .06, h + .16, z1, z0, tr)
		for q in range(int(L / .31)): z = z1 + .2 + q * .31; S.lathe((x(-.14), h + .16, z), [ (.03, 0), (.055, .08), (.022, .17), (.05, .27), (.03, .32) ], tr, 6)
		if h > 5.2: S.box(x(-.02), x(.05), 2.80, 2.88, z1, z0, tr).box(x(-.02), x(.085), 2.88, 2.95, z1, z0, tr)
		pipe(s, z1 + .35, h, [ "#6f6a62", "#8a5a42", "#5f7a78" ][i % 3])
		# corner stones
		for z in ([ z1, z0 ] if o["id"] not in ("L1", "R1") else [ z1 ]):
			for q in range(int((h - 1.2) / .42)): w = .30 if q % 2 else .20; S.box(x(-.02), x(.028), 1.12 + q * .42, 1.12 + q * .42 + .38, *( (z, z + w) if z == z1 else (z - w, z)), tr, .012)
		if h > 4.7:
			tx, tz = s * (W2 + 1.7), z0 - L * .35; dk = i % 2 == 0; c = "#e4e1d6" if dk else "#262b30"
			S.lathe((tx, h, tz), [ (.62, .62), (.62, .62), (.64, .66), (.62, .74), (.64, .82), (.62, .90), (.64, 1.0), (.62, 1.1), (.64, 1.2), (.62, 1.32), (.45, 1.52), (.2, 1.58), (.2, 1.58), (.2, 1.68), (0, 1.70) ], c, 14); [ S.box(tx + a * .45 - .08, tx + a * .45 + .08, h, h + .62, tz + b * .45 - .08, tz + b * .45 + .08, "#b7a58f") for a in (-1, 1) for b in (-1, 1) ]
			M_.tube([ (tx - s * .6, h + .8, tz), (s * (W2 + .5), h + .8, tz), (s * (W2 + .3), h + .72, tz), (s * (W2 + .3), h + .1, tz) ], .02, "#c9ccca", 5); ax, az = s * (W2 + .7), z0 - L * .75; M_.rod((ax, h, az), (ax, h + 1.9, az), .017, .014, "#8a8578", 5)
			for q in range(5): M_.rod((ax - .42 + q * .07, h + 1.25 + q * .13, az), (ax + .42 - q * .07, h + 1.25 + q * .13, az), .008, .008, "#8a8578", 4)
			dx, dz = s * (W2 + .55), z0 - L * .55; M_.lathe((dx, h + 1.05, dz), [ (0, .0), (.16, .02), (.30, .08), (.39, .17), (.39, .17), (.30, .095), (0, .02) ], "#cfcac0", 14, 1, (1.0, .5, 0)); M_.rod((dx, h, dz), (dx, h + 1.05, dz), .02, .02, "#6f6a62", 5)
	door(1, -13.5, 1.15, 2.1, "#3e7a74", "#285752", num=1); door(-1, -23, 1.1, 2.1, "#8a5430", "#553019", num=1); door(1, -24.2, 1.2, 2.15, "#b5552f", "#7a3216"); door(-1, 1.2, 1.2, 2.2, "#96452f", "#63291a", num=1); door(-1, -20.7, 1.0, 2.05, "#2f6da0", "#234f74"); door(1, -31.2, .95, 2.05, "#7b4b8e", "#553566")
	# rolled shutter of a small shop, near the batter
	X = lambda o: W2 - o
	for i in range(26): y = .10 + i * .085; M_.lathe((X(.02), y, -.1), [ (.0, 0), (.03, 0), (.044, .85), (.03, 1.7), (0, 1.7) ], "#5f8fa8" if i % 9 else "#4c7890", 6, 2, None) if False else S.box(X(-.02), X(.045), y, y + .078, -.95, .95, "#6d9ab0" if i % 7 else "#567f95", .022)
	S.box(X(-.02), X(.16), 2.30, 2.62, -1.05, 1.05, "#c9b48c", .02).box(X(-.02), X(.075), 0, 2.3, -1.05, -.95, "#8a8578").box(X(-.02), X(.075), 0, 2.3, .95, 1.05, "#8a8578"); M_.box(X(.04), X(.085), .12, .2, -.12, .12, "#3a3632", .01); M_.lathe((X(.08), .10, 0), [ (0, 0), (.035, 0), (.035, .06), (0, .06) ], "#c9a24a", 8)
	for k, w in enumerate(LAY["WINDOWS"]): window(w, int(w["id"][1]))
	# upper windows that nobody can break: closed shutters
	for s, z, y, c in [ (-1, -1.2, 4.0, "#b4502f"), (-1, 3.4, 4.0, "#b4502f"), (-1, -4.6, 4.0, "#b4502f"), (1, 1.8, 3.7, "#2f7f78"), (1, -3.2, 3.7, "#2f7f78"), (-1, -25.0, 4.2, "#2f6da0"), (-1, -31, 4.2, "#2f6da0"), (1, -10.9, 3.5, "#7b4b8e"), (1, -17.6, 3.5, "#7b4b8e"), (1, -25.2, 3.2, "#b4502f"), (-1, -13.4, 3.2, "#2f7f78"), (-1, -21.2, 3.2, "#2f7f78") ]:
		X2 = lambda o, s=s: s * (W2 - o); S.box(X2(-.02), X2(.07), y - .07, y + 1.27, z - .56, z + .56, "#efe5cd").box(X2(-.02), X2(.13), y - .12, y - .05, z - .62, z + .62, "#efe5cd").box(X2(-.02), X2(.36), y + 1.36, y + 1.42, z - .68, z + .68, "#d8c9ac")
		for a, b in ((-.47, -.01), (.01, .47)):
			S.box(X2(.03), X2(.095), y, y + 1.2, z + a, z + b, c)
			for i in range(10): yy = y + .08 + i * .108; S.box(X2(.085), X2(.11), yy, yy + .07, z + a + .06, z + b - .06, np.clip(hexc(c) * 1.13, 0, 1), .004)
	# steps under window 2
	S.box(-W2, -3.75, 0, .18, -14.4, -12.4, "#b7a58f", .025).box(-W2, -4.1, .16, .36, -14.4, -12.4, "#c4b29b", .025)
	# gate
	g = LAY["GATE"]; z0, z1, h = g["z0"], g["z1"], g["h"]; x = W2; gr = "#2d6b52"
	for a, b in ((z0 - .35, z0), (z1, z1 + .35)):
		S.box(x, x + .35, 0, h + .20, a, b, "#e6d6b4", .02).box(x - .03, x + .38, h + .18, h + .27, a - .03, b + .03, "#e6d6b4", .02).box(x - .02, x + .37, 0, .3, a - .02, b + .02, "#c9b48c", .02).box(x - .015, x + .02, .9, 1.5, a + .06, b - .06, "#d8c6a2"); S.lathe((x + .175, h + .27, (a + b) / 2), [ (.10, 0), (.07, .05), (.16, .15), (.19, .25), (.14, .37), (0, .43) ], "#e6d6b4", 12)
	for a, b in ((z1 + .37, (z0 + z1) / 2 - .02), ((z0 + z1) / 2 + .02, z0 - .37)):
		for y0, y1 in ((.08, .15), (h * .5, h * .5 + .06), (h - .36, h - .30)): M_.box(x + .07, x + .15, y0, y1, a, b, gr, .008)
		M_.box(x + .07, x + .15, .08, h - .1, a, a + .06, gr, .008).box(x + .07, x + .15, .08, h - .1, b - .06, b, gr, .008).box(x + .10, x + .12, .12, h * .5, a, b, gr, .004); n = 11
		for i in range(n):
			z = a + .06 + (b - a - .12) * (i + .5) / n; top = h - .12 + .10 * np.sin(np.pi * (i + .5) / n); M_.rod((x + .11, h * .5, z), (x + .11, top, z), .013, .013, gr, 6).lathe((x + .11, top, z), [ (.012, 0), (.034, .035), (.012, .08), (0, .14) ], "#d9b13b", 6)
			if i < n - 1: M_.ring((x + .11, h - .47, z + (b - a - .12) / n / 2), .075, .008, gr, 0, 10, 4)
		for q in (0, 1): zc = a + (b - a) * (.27 + .46 * q); [ M_.ring((x + .095, h * .5 - .5 + d * .2, zc), .17 - d * .06, .010, "#3f8a69", 0, 12, 4, (0, 5.2)) for d in (0, 1) ]
	M_.box(x + .03, x + .09, 1.18, 1.26, (z0 + z1) / 2 - .16, (z0 + z1) / 2 + .16, "#4a4540", .01)
	S.box(x + 4, x + 4.3, 0, 2.6, z1, z0, "#cdb58e"); tree(x + 2.3, -7.3, 2.5, 1.5, 4); [ G_.shape(lambda p, zz=zz: smax(egg(p, (x + 1.2, .35, zz), (.5, .55, .6)) - .05 * noise(p, 14, 3), -p[:, 1], .02), (x + .5, -.05, zz - .8), (x + 1.9, 1.1, zz + .8), .09, 300, "#4f8a3f", .3, 9) for zz in (-6.0, -8.7) ]
	# end wall coping and the houses behind
	e = LAY["END_Z"]; eh = LAY["END_H"]; S.box(-9, 9, 0, eh, e - .4, e - .01, "#d8c6a2", .01); S.box(-9, 9, eh, eh + .07, e - .46, e + .05, "#a94f3e", .015)
	for i in range(60): z = 0; xx = -9 + i * .3; S.box(xx + .01, xx + .29, eh + .07, eh + .13, e - .42, e + .015, clamp(hexc("#b5563a") * R.uniform(.85, 1.15)), .012)
	cs = [ "#c98f6a", "#d8b98a", "#8fb0b5", "#c98482", "#b7a27f", "#7f9f8a" ]
	def far(x0, w, hh, zf, d, col, sgn=1):
		S.box(x0, x0 + w, 0, hh, zf, zf - sgn * d, col, .02).box(x0 - .06, x0 + w + .06, hh, hh + .12, zf + sgn * .08, zf - sgn * d, "#efe3c8", .02).box(x0 - .02, x0 + w + .02, hh - 2.75, hh - 2.62, zf + sgn * .05, zf, "#efe3c8", .02); n = max(2, int(w / 1.5))
		for r in range(2):
			for q in range(n):
				xc = x0 + w * (q + .5) / n; yb = hh - 2.1 - r * 2.8
				if yb > .5: S.box(xc - .42, xc + .42, yb - .05, yb + 1.15, zf, zf + sgn * .06, "#efe3c8", .015).box(xc - .34, xc - .01, yb + .03, yb + 1.07, zf, zf + sgn * .09, cs[(q + r + 2) % 6], .01).box(xc + .01, xc + .34, yb + .03, yb + 1.07, zf, zf + sgn * .09, cs[(q + r + 2) % 6], .01).box(xc - .5, xc + .5, yb + 1.25, yb + 1.31, zf, zf + sgn * .32, "#d8c9ac", .01)
		S.lathe((x0 + w * .3, hh + .12, zf - sgn * 1.2), [ (.55, .0), (.55, 1.0), (.4, 1.2), (.16, 1.25), (0, 1.3) ], "#262b30" if w > 4 else "#d8d4c8", 10)
	for i in range(9): far(-18 + i * 4.4, 4.1, 5.5 + R.rand() * 4.4, -38, 8, cs[i % 6])
	# behind the batter: low in the middle, so that the bowler sees sky and more roofs further away
	for i in range(5): R.rand(); far(-11 + i * 4.6, 4.3, (4.9, 3.7, 3.1, 3.5, 4.6)[i], LAY["BACK_Z"] + 4, 5, cs[(i + 1) % 6], -1)
	for i in range(6): far(-15 + i * 5.3, 4.2, (5.6, 5.2, 4.3, 5.5, 4.6, 6.2)[i], LAY["BACK_Z"] + 19, 5, cs[(i * 2 + 3) % 6], -1)
	tree(1.7, LAY["BACK_Z"] + 12, 4.3, 2.0, 12, ("#6b9447", "#55803b"))
	tree(5.6, -35, 5.6, 2.6, 7); tree(-10.5, -35.4, 5.0, 2.2, 8, ("#6b9447", "#55803b"))
	b = LAY["BACK_Z"]; S.box(-W2, W2, 0, 2.6, b + .01, b + .3, "#c9a67a").box(-W2, W2, 2.6, 2.7, b - .05, b + .35, "#a94f3e", .02)
	balcony(-1, -15.6, -19.4, 3, 3.35, "#e9dcc0", "#b4402e", 1); balcony(1, -12.6, -15.6, 3.1, 3.55, "#e9dcc0", "#2d6f84", 2)
	for k, (z, w, hh, c) in enumerate([ (-13.15, .72, .85, "#d8463c"), (-14.1, .85, .62, "#f2c14b"), (-15.05, .65, .95, "#3f79b5") ]): cloth((3.53, 4.08, z), w, hh, c, k)
	# drains: edges, slabs, a grating
	for d in LAY["DRAINS"]:
		S.box(d["x0"] - .06, d["x0"], -.05, .045, d["z1"], d["z0"], "#94887a", .012).box(d["x1"], d["x1"] + .06, -.05, .045, d["z1"], d["z0"], "#94887a", .012); L = d["z0"] - d["z1"]
		for q in range(int(L / 2.6)):
			z = d["z0"] - 1.2 - q * 2.6 + R.uniform(-.3, .3)
			if q % 2: S.box(d["x0"] - .05, d["x1"] + .05, .02, .062, z - .28, z + .28, "#a79a89", .015)
			else: [ M_.box(d["x0"] - .02, d["x1"] + .02, .022, .04, z - .2 + i * .07, z - .17 + i * .07, "#4a4540", .004) for i in range(7) ]
	S.box(-4.48, -3.92, 0, .05, -22, -20.4, "#b9ab97", .015)
	# electric pole
	px, pz = -3.94, -12.24; S.lathe((px, 0, pz), [ (.125, 0), (.118, 1.5), (.10, 4.5), (.082, 7.7), (0, 7.75) ], "#8b8378", 10); [ M_.rod((px, y, pz), (px, y + .05, pz), .125 - y * .004, .125 - y * .004, "#4a4540", 10) for y in (1.3, 2.9, 5.0, 5.6) ]
	for y in (7.3, 6.85): S.box(px - .62, px + .62, y - .05, y + .05, pz - .05, pz + .05, "#5d4633"); [ S.lathe((px + a, y + .05, pz), [ (.012, 0), (.012, .03), (.034, .04), (.02, .07), (.034, .08), (.02, .12), (0, .13) ], "#e9e6dc", 7) for a in (-.52, -.26, .26, .52) ]
	M_.box(px + .10, px + .36, 4.95, 5.6, pz - .16, pz + .16, "#8c8f8a", .02).box(px + .355, px + .365, 5.05, 5.5, pz - .11, pz + .11, "#a3a69f", .004).box(px + .08, px + .24, 1.55, 1.95, pz - .10, pz + .10, "#7d8a80", .015)
	for i in range(7): a = R.uniform(0, 6.28); r = R.uniform(.12, .24); M_.ring((px + .02, 5.9 + R.uniform(-.25, .25), pz), r, .008, "#26211f", 1 if i % 2 else 2, 12, 4)
	for i in range(3): M_.tube([ (px - .1, 6.4 - i * .25, pz + .02 * i), (px - .32, 6.1 - i * .3, pz - .5), (-W2 + .04, 5.4 - i * .5 - .3, pz - .75), (-W2 + .03, 3.1 - i * .2, pz - .8 - i * .06), (-W2 + .03, 2.75 - i * .1, pz - 1.4 - i * .5) ], .011, "#26211f", 4)
	# meter boxes, switches, a letter box, cooler
	for s, z, y in [ (-1, -14.75, 1.55), (1, -12.45, 1.5), (-1, -26.6, 1.5), (1, -19.7, 1.55), (1, -1.35, 1.75), (-1, 2.3, 1.6) ]: X3 = lambda o, s=s: s * (W2 - o); M_.box(X3(0), X3(.11), y, y + .34, z - .13, z + .13, "#8d948f", .012).box(X3(.10), X3(.116), y + .17, y + .28, z - .08, z + .08, "#2a3436", .004); M_.tube([ (X3(.03), y + .34, z), (X3(.03), y + 1.1, z + .02), (X3(.03), y + 1.25, z + .4) ], .009, "#3a3430", 4)
	M_.box(W2 - .08, W2 + .02, 1.25, 1.52, -14.45, -14.22, "#c8402f", .015)
	S.box(W2 - .52, W2, 3.35, 3.95, -21.0 - 3.6, -21.0 - 3.0, "#cfd3cc", .02) if False else None
	# plants
	for i in range(4): pot(-4.27, -4.45 - i * .42, 1.02, [ "leaf", "dark", "croton", "leaf" ][i], [ "#e8402f", None, None, "#e86aa0" ][i])
	for i in range(4): pot(-3.52, -16 - i * .95, .82, "leaf", [ "#e8402f", "#f3b52b" ][i % 2], 3)
	pot(4.25, -20.1, 1.1, "dark", "#f4e9e0"); pot(-4.2, -21.2, 1.2, "croton"); pot(4.2, -31.4, 1.4, "dark", "#e8402f"); pot(-4.1, -31.6, 1.2, "leaf")
	creeper([ (4.62, .0, -5.15), (4.58, 1.6, -5.2), (4.60, 2.5, -5.3), (4.60, 2.75, -6.2), (4.62, 2.6, -7.0) ], (.10, .16, .16), 230, .42, 1); creeper([ (4.40, 2.9, -11.9), (4.42, 4.1, -11.6), (4.42, 5.2, -10.8), (4.40, 5.35, -9.9) ], (.06, .2, .22), 210, .5, 2); creeper([ (-4.42, 6.1, -24.0), (-4.42, 5.2, -24.6), (-4.42, 4.5, -25.9) ], (.06, .25, .3), 150, .1, 3)
	# bench, drum, small things
	for i in range(4): S.box(3.76 + i * .15, 3.89 + i * .15, .43, .475, -4.4, -2.6, clamp(hexc("#8a5a33") * R.uniform(.88, 1.12)), .008)
	for z in (-4.25, -2.75): S.box(3.80, 3.87, 0, .43, z - .035, z + .035, "#5d3a20").box(4.24, 4.31, 0, .43, z - .035, z + .035, "#5d3a20").box(3.80, 4.31, .34, .40, z - .025, z + .025, "#5d3a20")
	S.shape(lambda p: slab(p, (4.05, .53, -3.0), (.17, .05, .16), .045) - .008 * np.sin(p[:, 2] * 40), (3.8, .4, -3.3), (4.3, .65, -2.7), .02, 260, "#d8463c"); M_.lathe((4.1, .475, -3.55), [ (0, 0), (.042, 0), (.045, .02), (.045, .16), (.018, .2), (.018, .225), (.024, .225), (.024, .25), (0, .25) ], "#4aa3c7", 10)
	M_.lathe((3.42, 0, -21.08), [ (.295, 0), (.305, .02), (.305, .28), (.325, .30), (.305, .32), (.305, .60), (.325, .62), (.305, .64), (.305, .88), (.32, .90), (.32, .93), (.29, .93), (.29, .90), (0, .895) ], "#2f6da0", 20)
	# tea lane on the left
	z0, z1 = LAY["ALLEYS"][0]["z0"], LAY["ALLEYS"][0]["z1"]; x = -W2; S.box(x - 9, x - 4, 0, 4.6, z1 - 4, z1 - .02, "#c98f6a").box(x - 9, x - 4, 0, 5.4, z0 + .02, z0 + 5, "#8fb0b5").box(x - 16, x - 13, 0, 6, z1 - 4, z0 + 5, "#d8b98a", .03)
	a, b = z1 + .08, z1 + .95
	for i in range(9): S.box(x - 3.4 + i * .211, x - 3.2 + i * .211, .06, .93, b - .03, b, "#2f7f78" if i % 2 else "#3b938b", .006)
	S.box(x - 3.4, x - 1.5, 0, .9, a, b - .03, "#24645f").box(x - 3.5, x - 1.4, .93, .99, a - .03, b + .1, "#e6d6b4").box(x - 1.53, x - 1.5, .06, .93, a, b, "#3b938b"); [ S.rod((xx, 0, zz), (xx, 2.35, zz), .03, .03, "#7a5a3c", 6) for xx in (x - 3.45, x - 1.4) for zz in (z1 + .1, z1 + 1.42) ]
	n = 15; P, N, T = [], [], []
	for u in range(5):
		for i in range(n): xx = x - 3.7 + 2.55 * i / (n - 1); t = u / 4; P.append([ xx, 2.62 - .42 * t - .07 * np.sin(np.pi * t) + .018 * np.sin(i * 1.7), z1 - .02 + 1.7 * t ]); N.append([ 0, .96, .25 ])
	for u in range(4):
		for i in range(n - 1): q = u * n + i; T += [ [ q, q + 1, q + n + 1 ], [ q, q + n + 1, q + n ] ]
	c = np.array([ hexc("#d8463c") if (i // 2) % 2 else hexc("#f6ecd2") for _ in range(5) for i in range(n) ]); G_.add(P, N, T, c); G_.flip(-1); G_.add(np.array(P) - v(0, .01, 0), -np.array(N), T, c * .6); G_.flip(-1)
	for i in range(12): S.box(x - 3.7 + i * .213, x - 3.7 + i * .213 + .2, 2.02, 2.21, z1 + 1.675, z1 + 1.69, "#f6ecd2" if i % 2 else "#d8463c", .004)
	S.shape(lambda p: np.minimum(smin(egg(p, (x - 2.1, 1.13, z1 + .5), (.17, .14, .17)), limb(p, (x - 1.98, 1.12, z1 + .56), (x - 1.80, 1.25, z1 + .64), .035, .016), .04), np.minimum(ring(p, (x - 2.1, 1.2, z1 + .5), .16, .012, 2), ball(p, (x - 2.1, 1.29, z1 + .5), .03))), (x - 2.4, .95, z1 + .2), (x - 1.7, 1.45, z1 + .8), .018, 700, "#b9bcbf")
	for i in range(6): S.lathe((x - 2.55 - (i % 3) * .11, .99, z1 + .55 + (i // 3) * .13), [ (.026, 0), (.036, .09), (.032, .09), (.03, .07), (0, .07) ], "#c9803f", 8)
	for i in range(4): S.lathe((x - 3.3 + i * .19, .99 + .0, z1 + .25), [ (.06, 0), (.065, .02), (.065, .15), (.045, .17), (.05, .17), (.05, .2), (0, .2) ], [ "#d9a441", "#b4502f", "#e8d9b9", "#8a5a33" ][i], 9)
	for xx, zz in ((x - 1.0, z1 + 1.0), (x - 1.1, z1 + 1.8), (x - 3.0, z1 + 2.0)): S.lathe((xx, 0, zz), [ (.15, .36), (.15, .36), (.16, .39), (.15, .42), (0, .425) ], "#d8463c", 10); [ S.rod((xx + np.cos(q) * .16, 0, zz + np.sin(q) * .16), (xx + np.cos(q) * .11, .37, zz + np.sin(q) * .11), .014, .014, "#c0392b", 5) for q in (0, 1.57, 3.14, 4.71) ]
	# vegetable cart
	cx, cz = x - 2.6, z0 - 1.2; S.box(cx - .85, cx + .85, .72, .80, cz - .5, cz + .5, "#4a8f7a").box(cx - .85, cx + .85, .8, .9, cz + .46, cz + .5, "#4a8f7a").box(cx - .85, cx + .85, .8, .9, cz - .5, cz - .46, "#4a8f7a").box(cx + .84, cx + .88, .8, .9, cz - .5, cz + .5, "#d9b13b").box(cx - .88, cx - .84, .8, .9, cz - .5, cz + .5, "#d9b13b")
	for a in (-1, 1):
		for b in (-1, 1): M_.ring((cx + a * .55, .33, cz + b * .55), .30, .028, "#2a2624", 2, 18, 6); [ M_.rod((cx + a * .55, .33, cz + b * .55), (cx + a * .55 + .29 * np.cos(q), .33 + .29 * np.sin(q), cz + b * .55), .008, .008, "#b9bcbf", 4) for q in np.linspace(0, 6.28, 9)[:-1] ]; S.rod((cx + a * .55, .33, cz + b * .5), (cx + a * .5, .73, cz + b * .42), .03, .03, "#5d3a20", 6)
	for i in range(58): a, b = R.uniform(-.78, .78), R.uniform(-.4, .4); k = int((a + .8) / .54); c = [ "#d8402f", "#e8892b", "#6da544" ][min(2, k)]; r = [ .05, .045, .055 ][min(2, k)]; S.lathe((cx + a, .84 + R.uniform(0, .09), cz + b), [ (0, -r), (r * .8, -r * .6), (r, 0), (r * .8, r * .6), (0, r * .9) ], clamp(hexc(c) * R.uniform(.85, 1.15)), 7)
	S.box(W2 + 4, W2 + 9, 0, 5, -35, -30.52, "#c98482").box(W2 + 4, W2 + 9, 0, 4.6, -26.48, -22, "#7f9f8a").box(W2 + 12, W2 + 14, 0, 5.5, -34, -22, "#d8b98a")

def washing(W=LAY["WASHING"], colours=("#f3efe6", "#d8463c", "#3f79b5", "#f2c14b", "#7fae78")):
	"""Shirts and trousers for the rope. Each hangs from its own origin."""
	step = (W["x1"] - W["x0"]) / 5; out = []
	for i, c in enumerate(colours):
		w, h = step * .86, (W["rope"] - W["y0"]) * (.86 if i % 2 else 1); b = Bag()
		def f(p, w=w, h=h, i=i):
			q = np.abs(p[:, 0]); y = p[:, 1]; z = p[:, 2] - .035 * np.sin(p[:, 0] * 13 + i) * clamp(-y / h) - .012 * np.sin(p[:, 0] * 31 + y * 9 + i); lim = lambda x0, y0, x1, y1, r: limb(np.stack([ q, y, 0 * y ], 1), (x0, y0, 0), (x1, y1, 0), r, r)
			if i % 2 == 0: d2 = np.maximum(np.maximum(q - w * .30 - .02 * clamp(-y / h), y + .01), -h - y); d2 = smin(d2, lim(w * .22, -h * .09, w * .47, -h * .30, h * .105), .02); d2 = smax(d2, -(length(np.stack([ q, y + .0, 0 * y ], 1)) - w * .10), .01)
			else: d2 = np.minimum(np.maximum(np.maximum(q - w * .36, y), -h * .28 - y), np.maximum(np.maximum(np.abs(q - w * .20) - w * .165, y), -h - y))
			return smax(d2, np.abs(z) - .014, .008)
		b.shape(f, (-w * .62, -h - .04, -.09), (w * .62, .05, .09), .0125, 1000, c, .06, i); [ b.box(a * w * .24 - .012, a * w * .24 + .012, -.05, .045, -.022, .022, "#8a5a33", .004) for a in (-1, 1) ]; out.append(b)
	return out
# ---- light that cannot get into corners ----
def tree_of(bags, W=None):
	vs, fs, n = [], [], 0
	for b in bags: P, N, T, C = b.out(); vs.append(P); fs.append(T + n); n += len(P)
	houses, W = LAY["HOUSES"] if W is None else [], W or []
	for h in houses: x = h["side"] * W2; o = h["side"] * 4; W += [ [ (x, 0, h["z0"]), (x, 0, h["z1"]), (x, h["h"], h["z1"]), (x, h["h"], h["z0"]) ], [ (x, 0, h["z0"]), (x + o, 0, h["z0"]), (x + o, h["h"], h["z0"]), (x, h["h"], h["z0"]) ], [ (x, 0, h["z1"]), (x + o, 0, h["z1"]), (x + o, h["h"], h["z1"]), (x, h["h"], h["z1"]) ] ]
	if houses: W.append([ (-30, 0, 20), (30, 0, 20), (30, 0, -50), (-30, 0, -50) ])
	for q in W: vs.append(np.array(q, F)); fs.append(np.array([ [ 0, 1, 2 ], [ 0, 2, 3 ] ]) + n); n += 4
	return BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(fs).tolist())
DIRS = []
for i in range(22): y = (i + .5) / 22; a = i * 2.39996; DIRS.append((np.sqrt(1 - y * y) * np.cos(a), np.sqrt(1 - y * y) * np.sin(a), y))
DIRS = np.array(DIRS)
def open_(bvh, P, N, reach=.9, power=.85):
	out = np.ones(len(P), F); cast = bvh.ray_cast
	for i in range(len(P)):
		n = N[i]; t = np.cross(n, (0, 0, 1) if abs(n[2]) < .9 else (1, 0, 0)); t = t / max(1e-6, np.linalg.norm(t)); b = np.cross(n, t); D = DIRS[:, 0:1] * t + DIRS[:, 1:2] * b + DIRS[:, 2:3] * n; o = Vector(P[i] + n * .006); s = 0
		for k in range(22):
			h = cast(o, Vector(D[k]), reach)
			if h[0] is not None: s += (1 - (h[3] / reach)) ** .7 * (.4 + .6 * DIRS[k, 2])
		out[i] = 1 - power * min(1, s / 15.4)
	return out

# ---- painted pictures ----
def grid(h, w, cell, r):
	gh, gw = int(h / cell) + 3, int(w / cell) + 3; g = r.rand(gh, gw).astype(F); y, x = np.arange(h) / cell, np.arange(w) / cell; iy, ix = y.astype(int), x.astype(int); fy, fx = (y - iy), (x - ix); fy = (fy * fy * (3 - 2 * fy))[:, None].astype(F); fx = (fx * fx * (3 - 2 * fx))[None].astype(F)
	a, b, c, d = g[iy][:, ix], g[iy][:, ix + 1], g[iy + 1][:, ix], g[iy + 1][:, ix + 1]; return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(h, w, cell, r, n=5, stretch=1): # about 0.5, stretch above 1 makes tall marks
	o, a, t = 0, 1, 0
	for i in range(n):
		c = max(1.01, cell / 2 ** i); q = grid(int(h / stretch) + 1, w, c, r)
		if stretch != 1: q = q[(np.arange(h) / stretch).astype(int)]
		o = o + q * a; t += a; a *= .55
	return (o / t)[:h]
st = lambda x, a, b: clamp((x - a) / (b - a))
def mixc(img, col, m): return img + (np.asarray(col, F) - img) * m[..., None]
def bricks(h, w, k, r):
	bh, bw = .072 * k, .20 * k; yy, xx = np.mgrid[0:h, 0:w].astype(F); row = (yy / bh).astype(int); xo = xx + (row % 2) * bw / 2; colm = (xo / bw).astype(int); fy, fx = yy / bh % 1, xo / bw % 1; j = np.minimum(st(fy, .06, .14) * st(1 - fy, .06, .14), st(fx, .02, .055) * st(1 - fx, .02, .055)); tone = np.random.RandomState(5).rand(400, 400)[row % 400, colm % 400].astype(F)
	c = hexc("#a9563c") * (.78 + .42 * tone[..., None]); c = c + (tone[..., None] > .86) * v(-.12, -.05, -.02); return mixc(np.broadcast_to(hexc("#b9a68c"), c.shape), c, j), j
def cracks(h, w, n, r, k):
	m = np.zeros((h, w), F)
	for _ in range(n):
		y, x, a = r.uniform(0, h), r.uniform(0, w), r.uniform(0, 6.3)
		for i in range(int(k * r.uniform(.6, 2.6))):
			a += r.normal() * .16 + (.5 if r.rand() < .02 else 0); y += np.sin(a) * .9; x += np.cos(a) * .9; iy, ix = int(y), int(x)
			if 0 <= iy < h - 1 and 0 <= ix < w - 1: m[iy, ix] = 1; m[iy + 1, ix] = max(m[iy + 1, ix], .5)
	return m
def save(name, img, q):
	h, w, _ = img.shape; im = bpy.data.images.new(name, w, h); a = np.ones((h, w, 4), F); a[..., :3] = clamp(img)[::-1]; im.pixels.foreach_set(a.ravel()); im.filepath_raw = os.path.join(TEX, name + ".webp"); im.file_format = "WEBP"; im.save(quality=q) if "quality" in im.bl_rna.functions["save"].parameters else im.save(); bpy.data.images.remove(im); return os.path.getsize(os.path.join(TEX, name + ".webp"))
def wall(L, H, k, cols, seed, low=1.05, damage=.5, ao=None, streaks=(), stains=1.0):
	"""Old lime paint: layers, flakes, bricks showing, damp, streaks. Row 0 is the top."""
	r = np.random.RandomState(seed); h, w = int(H * k), int(L * k); base, dado, trim, under = [ hexc(c) for c in cols ]; y = (h - np.arange(h, dtype=F))[:, None] / k * np.ones((1, w), F)
	big, mid, fine = fbm(h, w, 1.7 * k, r), fbm(h, w, .45 * k, r), fbm(h, w, .06 * k, r, 3); wob = (mid - .5) * .02
	img = np.broadcast_to(base, (h, w, 3)).astype(F) * (1 + (big - .5) * .34 + (mid - .5) * .16 + (fine - .5) * .10)[..., None]; img = mixc(img, clamp(base * 1.18 + .06), st(fbm(h, w, .8 * k, r), .55, .72) * .5)
	d = st(low + wob, -.0, .012) * 0 + (y < low + wob); dd = np.broadcast_to(dado, img.shape) * (1 + (mid - .5) * .3 + (fine - .5) * .12)[..., None]; img = np.where(d[..., None], dd, img); line = (np.abs(y - low - .03 - wob) < .028); img = np.where(line[..., None], np.broadcast_to(trim, img.shape) * (.86 + .2 * mid)[..., None], img)
	# older paint under the flakes
	n1 = fbm(h, w, .55 * k, r, 6); fl = st(n1 + (y < low) * .03, .625, .638); img = mixc(img, under * .98, fl * .9); height = 1 - fl * .25
	# plaster gone: grey undercoat, then bricks
	n2 = fbm(h, w, 1.25 * k, r, 6) + .10 * np.exp(-((y - .25) / .45) ** 2) + .05 * np.exp(-((y - H) / .5) ** 2); t = .80 - .16 * damage; coat, br = st(n2, t - .035, t - .028), st(n2, t, t + .008); bc, bj = bricks(h, w, k, r); img = mixc(img, hexc("#b3a48e") * (.85 + .3 * fine)[..., None], coat); img = img * (1 - br[..., None]) + bc * (.88 + .25 * fine)[..., None] * br[..., None]; height = height - coat * .5 - br * (1.2 - .5 * bj)
	# cement repairs
	rp = st(fbm(h, w, 1.0 * k, r, 3), .735, .745) * (1 - br); img = mixc(img, hexc("#a89f92") * (.92 + .16 * fine)[..., None], rp * .85)
	c = cracks(h, w, int(L * 1.6), r, k); img = img * (1 - .45 * c)[..., None]; height = height - c * .5
	s = max(1, int(k * .018)); sh = height - np.roll(height, s, 0) * .6 - np.roll(np.roll(height, s, 0), s, 1) * .4; img = img * (1 + clamp(sh, -.5, .35) * .75)[..., None]
	# rain streaks from the top and under ledges, then damp and moss at the foot
	col = fbm(4, w, .10 * k, r, 4)[0]; run = st(fbm(h, w, .07 * k, r, 4, 14), .5, .8) * st(col, .42, .75) * np.exp(-(H - y) / 1.5) * .55
	for x0, x1, yt in streaks: q = np.zeros(w, F); a, b = int(clamp(x0 * k, 0, w)), int(clamp(x1 * k, 0, w)); q[a:b] = 1; run = np.maximum(run, st(fbm(h, w, .05 * k, r, 4, 12), .46, .74) * q * (y < yt) * np.exp(-(yt - y) / .6) * .6)
	img = img * (1 - run[..., None] * v(.62, .66, .70) * stains); damp = st(.62 + (mid - .5) * 1.5 - y, 0, .75); img = img * (1 - damp[..., None] * v(.38, .36, .42)); moss = st(fbm(h, w, .22 * k, r, 5), .56, .7) * st(.42 - y, 0, .35); img = mixc(img, hexc("#5f7048"), moss * .55); dust = st(.30 - y + (mid - .5) * .3, 0, .3); img = mixc(img, hexc("#b9a184"), dust * .35)
	if ao is not None: img = img * ao[..., None] ** v(.85, .97, 1.0)
	return clamp(img)
def spread(a, h, w):      # small grid to full size
	y = np.linspace(0, a.shape[0] - 1, h); x = np.linspace(0, a.shape[1] - 1, w); iy, ix = np.minimum(y.astype(int), a.shape[0] - 2), np.minimum(x.astype(int), a.shape[1] - 2); fy, fx = (y - iy)[:, None], (x - ix)[None]; return ((a[iy][:, ix] * (1 - fx) + a[iy][:, ix + 1] * fx) * (1 - fy) + (a[iy + 1][:, ix] * (1 - fx) + a[iy + 1][:, ix + 1] * fx) * fy).astype(F)

def pack(g, bags, bvh, wash=(), names=("solid", "metal", "leaves"), wide=9, deep=False):
	"""Writes the bags into the file: light in the corners, dust on the stone, parts small enough for the card."""
	for b, name, pw in zip(bags, names, (.85, .5, .55)):
		P, N, T, C = b.out(); near = np.abs(P[:, 0]) < wide; o = np.ones(len(P), F); o[near] = open_(bvh, b.seen()[near], N[near], .8, pw); grime = 1 - .16 * st(noise(P, 3.1, 2) + .35 * noise(P, 11, 4), .1, .9) * (name == "solid"); foot = 1 - .22 * np.exp(-(np.abs(P[:, 1]) if deep else P[:, 1]) / .12) * (name not in ("leaves", "town")); C = clamp(C * (o * grime * foot)[:, None] ** v(.9, 1, 1.05))
		# split so that every part can use small index numbers
		order = np.argsort(P[T].mean(1)[:, 2]); T = T[order]; i = 0; part = 0
		while i < len(T):
			j = min(len(T), i + 40000)
			while len(np.unique(T[i:j])) > 65000: j -= 2000
			u, inv = np.unique(T[i:j], return_inverse=True); g.mesh(f"{name}{part}", P[u], N[u], inv.reshape(-1, 3), np.concatenate([ C[u], np.zeros((len(u), 1), F) ], 1)); part += 1; i = j
	for i, b in enumerate(wash): P, N, T, C = b.out(); g.mesh(f"wash{i}", P, N, T, np.concatenate([ C, np.zeros((len(P), 1), F) ], 1))

def main():
	t0 = time.time(); os.makedirs(TEX, exist_ok=True); everything(); bags = [ S, M_, G_ ]; print("triangles", [ sum(len(t) for t in b.T) for b in bags ], "points", [ b.n for b in bags ], f"{time.time() - t0:.0f} s", flush=True); bvh = tree_of(bags); g = Glb()
	pack(g, bags, bvh, washing())
	size = g.save(os.path.join(OUT, "lane.glb"), {}); print("lane.glb", size // 1024, "KB", f"{time.time() - t0:.0f} s", flush=True); total = size
	k = 160
	for n, h in enumerate(LAY["HOUSES"]):
		s = h["side"]; L = h["z0"] - h["z1"]; step = .11; ny, nx = int(h["h"] / step) + 2, int(L / step) + 2; ys = np.linspace(h["h"], 0.01, ny); us = np.linspace(.01, L - .01, nx); Y, U = np.meshgrid(ys, us, indexing="ij"); zz = h["z0"] - U if s < 0 else h["z1"] + U; P = np.stack([ np.full(Y.size, s * W2), Y.ravel(), zz.ravel() ], 1); ao = open_(bvh, P, np.broadcast_to(v(-s, 0, 0), P.shape), .7, .95).reshape(Y.shape); kk = k if n in (0, 3) else 128; U_ = lambda z: h["z0"] - z if s < 0 else z - h["z1"]
		drip = [ (*sorted((U_(w["z0"]) , U_(w["z1"]))), w["y0"] - .1) for w in LAY["WINDOWS"] if w["side"] == s and h["z1"] < w["z1"] < h["z0"] ]; img = wall(L, h["h"], kk, PAINT[h["colour"]], 21 + n * 7, damage=[ .55, .75, .5, .5, .55, .7, .6 ][n], ao=spread(ao, int(h["h"] * kk), int(L * kk)), streaks=drip); total += save(h["id"], img, 84)
	for n, (c, cols) in enumerate(PAINT.items()): total += save("side-" + c, wall(4, 6.4, 96, cols, 301 + n * 5, damage=.7), 80)
	W, H = 9.6, LAY["END_H"]; total += save("end", wall(W, H, 144, ("#e8d9b9", "#a94f3e", "#fff7e4", "#cbb794"), 77, damage=.45), 84); total += save("back", wall(9, 2.6, 64, ("#7fb0b8", "#2f6d99", "#e9e2cf", "#b9c9b0"), 78, .7, .5), 74)
	# ground: old concrete, worn pale along the pitch
	W, L, k = 9, LAY["BACK_Z"] - LAY["END_Z"] + 1, 104; h, w = int(L * k), int(W * k); r = np.random.RandomState(9); big, mid, fine = fbm(h, w, 2.4 * k, r), fbm(h, w, .5 * k, r, 6), fbm(h, w, .035 * k, r, 3); zt = LAY["END_Z"] - .5; z = zt + (np.arange(h, dtype=F)[:, None] + .5) / k * np.ones((1, w), F); x = (np.arange(w, dtype=F)[None] + .5) / k - W / 2 + np.zeros((h, 1), F)
	img = np.broadcast_to(hexc("#a8947c"), (h, w, 3)) * (1 + (big - .5) * .36 + (mid - .5) * .30 + (fine - .5) * .26)[..., None]; pt = r.rand(h, w).astype(F); img = img * (1 - .20 * (pt > .985) + .16 * (pt < .015))[..., None]
	slabz = (z - LAY["END_Z"]) / 3.2 + (mid - .5) * .012; j = np.minimum(np.abs(slabz % 1 - 0), np.abs(slabz % 1 - 1)) * 3.2; j = np.minimum(j, np.abs(np.abs(x + (mid - .5) * .03) - 1.95)); tone = np.random.RandomState(3).rand(40, 3)[np.clip(slabz.astype(int), 0, 39), np.clip(((x + 1.95) / 3.9 + 1).astype(int), 0, 2)].astype(F); img = img * (1 + (tone - .5) * .14)[..., None]; img = img * (1 - .42 * (1 - st(j, .006, .022)))[..., None]; img = mixc(img, hexc("#6d5f50"), (1 - st(j, .0, .09)) * st(mid, .5, .7) * .5)
	gone = st(fbm(h, w, .8 * k, r, 6) - .10 * (np.abs(x) < 1.2), .655, .668); img = mixc(img, hexc("#8d7a64") * (.75 + .5 * fbm(h, w, .05 * k, r, 3))[..., None], gone); hgt = -gone - .8 * (1 - st(j, .0, .02)); c = cracks(h, w, 70, r, k); img = img * (1 - .5 * c)[..., None]; hgt = hgt - c; sh = hgt - np.roll(hgt, -2, 0); img = img * (1 + clamp(sh, -.5, .5) * .4)[..., None]
	img = mixc(img, hexc("#cbb591"), st(1.25 - np.abs(x) + (mid - .5) * .9, 0, .55) * st(z, -16.2, -14.8) * st(1.2 - z, 0, .8) * .5); tr = (np.abs(x - 2.3 - (mid - .5) * .08) < .2); img = np.where(tr[..., None], img * v(.74, .74, .76), img); wet = st(np.abs(x) + (mid - .5) * .8, 3.35, 4.3); img = img * (1 - wet[..., None] * v(.22, .24, .24)); oil = st(fbm(h, w, .5 * k, r, 4), .70, .78); img = img * (1 - .28 * oil)[..., None]
	for d in LAY["DRAINS"]:
		m = (x > d["x0"]) & (x < d["x1"]) & (z < d["z0"]) & (z > d["z1"]); u = (x - d["x0"]) / (d["x1"] - d["x0"]); water = mixc(np.broadcast_to(hexc("#26302a"), img.shape), hexc("#5d7a6b"), st(mid, .45, .7) * st(np.minimum(u, 1 - u), .12, .3) * .6); img = np.where(m[..., None], water * (.55 + .5 * st(u, 0, .5))[..., None], img)
	step = .12; ny, nx = int(L / step), int(W / step); Z, X_ = np.meshgrid(np.linspace(zt, zt + L, ny), np.linspace(-W / 2 + .01, W / 2 - .01, nx), indexing="ij"); P = np.stack([ X_.ravel(), np.full(X_.size, .02), Z.ravel() ], 1); ao = np.ones(len(P), F); m = np.abs(P[:, 0]) > 2.4; ao[m] = open_(bvh, P[m], np.broadcast_to(v(0, 1, 0), (m.sum(), 3)), .9, .95); img = img * spread(ao.reshape(Z.shape), h, w)[..., None] ** v(.85, .97, 1.0); total += save("ground", clamp(img), 66)
	print("lane total", total // 1024, "KB", f"{time.time() - t0:.0f} s", flush=True)
if __name__ == "__main__": main()
