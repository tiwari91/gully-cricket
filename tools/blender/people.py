# Sculpts every person of the lane and writes models/<name>.glb.
# Run: Blender -b --factory-startup -P tools/blender/people.py -- [names]
# Sizes are fractions of body height. The skeleton is flat: every bone is placed by js/art/figure.js.
import os, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from sculpt import *
from glb import Glb
OUT = os.path.join(HERE, "..", "..", "models")
_carve = carve
carve = lambda f, lo, hi, h, n: _carve(f, lo, hi, h, int(n * .8))      # one place to make everyone lighter
BONES = [ "pelvis", "chest", "head" ] + [ b + s for s in "RL" for b in ("uarm", "farm", "hand", "fing", "tip", "thumb", "thigh", "shin", "foot") ]
B = { n: i for i, n in enumerate(BONES) }
SKIN, TOP, LOW, HAIR, SHOE, EYE = 0, .2, .4, .6, .8, 1
MOODS = [ "happy", "shocked", "angry", "sad", "blink" ]
def hexc(h): return np.array([ int(h[i:i + 2], 16) / 255 for i in (1, 3, 5) ], F)

DEF = dict(kid=True, wide=1.0, belly=0.0, limbs=1.0, top="tee", low="shorts", feet="shoe", sleeve=.085, hem=.43, collar=None, sock="#f3efe6", jaw=1.0, cheek=1.0, nose=1.0, ear=1.0, eye=1.0, brow=1.0, lash=False, lip=1.0, trim=None, glasses=None, moustache=None, chin=1.0)
CAST = {
	"Chiku": dict(was="batter", stripe=1, skin="#ab7650", hair="#1d1512", shirt="#f6f0e2", trim="#e2572b", shorts="#2f4f86", shoe="#f1efe8", style="messy"),
	"Bunty": dict(was="partner", skin="#9b6644", hair="#17110f", shirt="#7fb04e", trim="#f4efe2", shorts="#5a4636", shoe="#3a6ea5", style="short", low="trouser", wide=.92, limbs=.92, ear=1.25, jaw=.92),
	"keeper": dict(gloves="#5f8f3f", skin="#a86e48", hair="#1c1411", shirt="#f2c14b", trim="#3f79b5", shorts="#4c6e52", shoe="#efe9dc", style="bowl", wide=1.02, cheek=1.15, glasses="#2b2320"),
	"Pinky": dict(skin="#b97f57", hair="#1c1310", shirt="#ea5f96", trim="#ffffff", shorts="#3b4a6b", shoe="#ffffff", style="pony", top="kurta", hem=.36, low="trouser", wide=.92, limbs=.9, lash=True, jaw=.9, nose=.85, sleeve=.07),
	"Sonu": dict(skin="#976240", hair="#15100e", shirt="#3aa0b8", trim="#f7f3ea", shorts="#59452f", shoe="#d8463c", style="curly", wide=.88, limbs=.86, jaw=.9, nose=1.15, sleeve=.1, top="vesttee"),
	"Munni": dict(skin="#ab7149", hair="#1a120f", shirt="#f39a2d", trim="#7b3f8f", shorts="#7b3f8f", shoe="#f7d04a", style="plaits", top="kurta", hem=.29, low="trouser", feet="sandal", wide=.95, limbs=.92, lash=True, cheek=1.2, nose=.8, jaw=.95),
	"Tinku": dict(skin="#c28d63", hair="#241914", shirt="#5a8f3d", trim="#f7d04a", shorts="#a2432f", shoe="#3f79b5", style="cap", feet="sandal", wide=1.1, belly=.5, limbs=1.08, cheek=1.3, nose=.9, jaw=1.08),
	"Montu": dict(stripe=2, skin="#8c5a37", hair="#120e0c", shirt="#f1ece0", trim="#2d6b52", shorts="#2d6b52", shoe="#e8e2d4", style="short2", wide=1.24, belly=1.0, limbs=1.22, cheek=1.35, jaw=1.15, collar="#2d6b52"),
	"Rani": dict(skin="#b07a53", hair="#1a120f", shirt="#4fa3d1", trim="#fff1c9", shorts="#c2415f", shoe="#f7f3ea", style="pony", top="kurta", hem=.34, low="trouser", wide=.96, limbs=.94, lash=True, jaw=.94, nose=.95, sleeve=.09, glasses="#7a2f3a"),
	"Golu": dict(stripe=1, skin="#a06a45", hair="#15100e", shirt="#8c2f45", trim="#f2c14b", shorts="#3d4a3a", shoe="#efe9dc", style="curly", wide=1.2, belly=1.05, limbs=1.16, cheek=1.4, jaw=1.12, ear=1.15, eye=1.05),
	"Appu": dict(stripe=2, skin="#c08a62", hair="#211713", shirt="#f08a24", trim="#24506e", shorts="#24506e", shoe="#f2c14b", style="cap", wide=.9, limbs=.86, cheek=1.15, eye=1.15, ear=1.35, jaw=.9, nose=.85, sleeve=.11, hem=.38),
	"mystery": dict(skin="#bb845a", hair="#221813", shirt="#8a4fa3", trim="#f7d04a", shorts="#e0a243", shoe="#d8463c", style="capback", wide=1.0, hem=.37, sleeve=.12, limbs=.95, cheek=1.25, eye=1.12, ear=1.2, nose=.8),
	"fast": dict(kid=False, skin="#9c6644", hair="#1a1310", shirt="#d5352f", trim="#f7d04a", shorts="#262b38", shoe="#f7f3ea", style="spiky", low="trouser", sleeve=.075, jaw=1.05, chin=1.25, nose=1.1, wide=1.02, limbs=1.05),
	"spin": dict(kid=False, skin="#b17a52", hair="#8f8b86", shirt="#f6f3ec", trim="#e9e4d6", shorts="#6c5842", shoe="#33251c", style="uncle", top="vest", low="trouser", feet="formal", belly=1.5, wide=1.05, nose=1.3, ear=1.2, cheek=1.1, brow=1.3, glasses="#2b2320", moustache="#77726d", limbs=1.0),
	"didi": dict(kid=False, skin="#ab724c", hair="#17100e", shirt="#1f8a86", trim="#f7d04a", shorts="#26324a", shoe="#f7f3ea", style="highpony", low="trouser", sleeve=.085, wide=.9, limbs=.88, lash=True, jaw=.88, nose=.9, collar="#f7d04a"),
	"aunty": dict(kid=False, skin="#b5815a", hair="#1d1412", shirt="#8e3a6d", trim="#f2c14b", shorts="#f1e3c8", shoe="#7a3b22", style="bun", top="kurta", hem=.25, low="trouser", feet="sandal", belly=.9, wide=1.12, limbs=1.1, lash=True, cheek=1.2, scarf="#f2c14b", sleeve=.12),
	"rider": dict(kid=False, skin="#976343", hair="#17110f", shirt="#e9e2cf", trim="#e9e2cf", shorts="#4a4038", shoe="#2a2220", style="helmet", low="trouser", feet="formal", belly=.8, collar="#d8cfb8")
}

def rig(kid):
	torso = .27 if kid else .295; r = .110 if kid else .084; sx = .104 if kid else .112; hip = .482
	j = { "pelvis": [ 0, hip, 0 ], "chest": [ 0, hip, 0 ], "head": [ 0, hip + torso + (.034 if kid else .036) + r * .92, 0 ] }
	c, s = .766, .643; sh = v(sx, hip + torso * .9, 0); d = v(c, -s, 0)
	for k, q in ((1, "R"), (-1, "L")):
		m = lambda a: [ float(a[0]) * k, float(a[1]), float(a[2]) ]
		j["uarm" + q] = m(sh); j["farm" + q] = m(sh + d * .165); w = sh + d * .325; j["hand" + q] = m(w)
		back, th = v(s, c, 0), v(0, 0, -1); hs = 1.26 if kid else 1.12
		j["fing" + q] = m(w + d * .047 * hs); j["tip" + q] = m(w + d * .067 * hs - back * .003); j["thumb" + q] = m(w + (d * .014 + th * .012) * hs)
		j["thigh" + q] = m(v(.062, hip - .012, 0)); j["shin" + q] = m(v(.0685, .249, 0)); j["foot" + q] = m(v(.075, .04, 0))
	return dict(headR=r, torso=torso, hipY=hip, armU=.165, armL=.16, legU=.2212, legL=.2091, shoulder=[ sx, torso * .9, 0 ], hipW=.062, hand=hs, joints=j)

class Body:
	def __init__(self): self.P, self.N, self.T, self.C, self.J, self.W, self.n = [], [], [], [], [], [], 0
	def add(self, piece, colour, region, w):
		"""w: dict bone -> weight array."""
		P, N, T = piece; n = len(P); names = list(w); A = np.stack([ np.broadcast_to(w[k], (n,)) for k in names ], 1).astype(F)
		order = np.argsort(-A, 1)[:, :4]; Wt = np.take_along_axis(A, order, 1); Jn = np.array([ B[k] for k in names ])[order]
		if Wt.shape[1] < 4: pad = 4 - Wt.shape[1]; Wt = np.pad(Wt, ((0, 0), (0, pad))); Jn = np.pad(Jn, ((0, 0), (0, pad)))
		Wt = Wt / Wt.sum(1, keepdims=True); q = np.floor(Wt * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); Jn[q == 0] = 0
		C = np.broadcast_to(colour, (n, 3)); self.P.append(P); self.N.append(N); self.T.append(T + self.n); self.C.append(np.concatenate([ clamp(C), np.full((n, 1), region, F) ], 1)); self.J.append(Jn); self.W.append(q); self.n += n
	def out(self): return [ np.concatenate(a) for a in (self.P, self.N, self.T, self.C, self.J, self.W) ]
def flip(piece): P, N, T = piece; m = v(-1, 1, 1); return P * m, N * m, T[:, ::-1]

# ---- the figure ----
def build(name, o, say):
	kid = o["kid"]; R = rig(kid); J = { k: v(*a) for k, a in R["joints"].items() }; body = Body(); L = o["limbs"]; W = o["wide"]; seed = sum(map(ord, o.get("was", name)))
	c, s = .766, .643; d = v(c, -s, 0); sh = J["uarmR"]; el = J["farmR"]; wr = J["handR"]; top = R["hipY"] + R["torso"]
	skin = hexc(o["skin"]); shirt, low, shoe, trim = (hexc(o[k]) for k in ("shirt", "shorts", "shoe", "trim")); k = (top - .43) / .322
	Y = lambda y: .43 + (y - .43) * k      # kid numbers stretched to the adult torso
	be = o["belly"]; hem = o["hem"]; kurta = o["top"] == "kurta"; vest = o["top"] == "vest"; fem = o["lash"]
	waist = .9 if fem and be < .5 else 1.0
	def rows(g=0.0):
		fl = .8 if vest else 1.0
		a = [ [ Y(.47), .112 * waist ** .3 * fl ** .3, .082 * fl ** .3, 0 ], [ Y(.53), .099 * waist * fl ** .4, .075, 0 ], [ Y(.585), .098 * (waist * .5 + .5), .073, 0 ], [ Y(.64), .101, .073, 0 ], [ Y(.685), .100, .070, .002 ], [ Y(.72), .092, .060, .004 ], [ Y(.745), .074, .052, .005 ], [ Y(.772), .0535, .047, .005 ] ]
		h = [ [ hem, .122 * fl ** .3, .088, 0 ] ]
		if hem < .4: h = [ [ hem, .134 if kurta else .126, .098 if kurta else .092, 0 ], [ .40, .120, .089, 0 ] ]
		r = np.array(h + a, F); y = np.unique(np.concatenate([ r[:, 0], np.linspace(max(hem, .36), Y(.68), 12) ])); r = np.stack([ y ] + [ np.interp(y, r[:, 0], r[:, i]) for i in (1, 2, 3) ], 1)      # extra rows, so that a belly is round
		bulge = np.exp(-((y - Y(.53)) / .075) ** 2) * be
		r[:, 1] = r[:, 1] * W + bulge * .012 + g; r[:, 2] = r[:, 2] * (W * .5 + .5) + bulge * .022 + g; r[:, 3] = r[:, 3] - bulge * .016
		return r
	RT = rows(); RH = rows(-.0125); RH = np.concatenate([ RH[:1] + v(-.08, 0, 0, 0), RH ])
	sl = o["sleeve"]; se = sh + d * sl
	def mirror(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
	def torso(p):
		q = mirror(p); t = loft(p, RT)
		if vest:
			t = smax(t, -limb(q, sh + v(.012, .05, 0), sh + v(.02, -.045, 0), .052, .044), .012); t = smax(t, -egg(p, (0, top + .012, -.012), (.052, .062, .09)), .01)
			return t
		a = path(q, [ sh - v(.045, .002, 0), sh + v(0, .002, 0), se ], [ .031, .0355 * (L * .5 + .5), .0395 * (L * .6 + .4) ], .01); a = np.maximum(a, (q - sh) @ d - sl); t = smin(t, a, .03)
		return t
	def folds(p):
		q = mirror(p); y = p[:, 1]; n1 = noise(p, 16, seed); a = np.arctan2(p[:, 0], -p[:, 2])
		low_ = np.exp(-((y - Y(.52)) / .05) ** 2) * crease(y * 48 + n1 * 1.6 + a * .7) * .0042
		hem_ = smooth(y, hem + .09, hem) * crease(a * 4.5 + n1 * 1.5) * (.0042 if kurta else .0022)
		pit = np.exp(-(length(q - (sh + v(-.022, -.045, 0))) / .06) ** 2) * crease((q @ v(.7, .7, .15)) * 70 + n1 * 1.4) * .0046
		t = (q - sh) @ d; arm = smooth(t, .01, .04) * crease(t * 90 + n1 * 1.5 + q[:, 2] * 25) * .0020
		return low_ + hem_ + pit + arm
	def top_(p):
		t = torso(p) - folds(p) * (.6 if vest else 1); q = mirror(p); y = p[:, 1]
		t = smax(t, -smax(loft(p, RH), y - hem - .045, .012), .005); t = np.maximum(t, hem - y)      # open at the bottom
		if not vest:
			inn = limb(q, sh + d * (sl - .03), se + d * .05, .0265 * (L * .5 + .5), .0285 * (L * .6 + .4)); t = smax(t, -inn, .005)
			t = smax(t, -limb(p, (0, top - .012, -.004), (0, top + .07, -.02), .042, .066), .006)
		return t
	say("top"); lo, hi = (-.24, hem - .03, -.16), (.24, top + .04, .16)
	everything = []
	pc = carve(top_, lo, hi, .0058, 2900); everything.append(top_)
	def wtop(P):
		q = mirror(P); t = (q - sh) @ d; rad = length(q - sh - np.maximum(t, 0)[:, None] * d); a = smooth(t, -.03, .055) * smooth(rad, .085, .055); y = P[:, 1]; pv = smooth(y, .60, .47) * (1 - a); ch = (1 - a) * (1 - pv); w = {}
		lg = smooth(y, .47, .33) * .62 if hem < .4 else np.zeros(len(P)); si = smooth(P[:, 0], -.05, .05); w["pelvis"] = pv * (1 - lg); w["chest"] = ch; w["thighR"] = pv * lg * si; w["thighL"] = pv * lg * (1 - si); w["uarmR"] = a * (P[:, 0] > 0); w["uarmL"] = a * (P[:, 0] <= 0); return w
	# ---- lower half ----
	tr = o["low"] == "trouser"; hp, kn, an = J["thighR"], J["shinR"], J["footR"]; end = .052 if tr else .262
	lw = (W * .4 + .6) * (L * .5 + .5)
	def low_(p, raw=False):
		q = mirror(p); y = p[:, 1]; n1 = noise(p, 18, seed + 5); pel = loft(p, [ [ .395, .082 * W, .064 * (W * .5 + .5), .002 ], [ .44, .092 * W, .069 * (W * .5 + .5) + be * .004, .002 ], [ .50, .087 * W, .066 * (W * .5 + .5) + be * .008, -.002 - be * .006 ], [ .53, .083 * W, .062, 0 ] ])
		if tr: leg = path(q, [ hp + v(-.012, -.01, .002), kn, an + v(0, .012, .004) ], [ .049 * lw, .040 * lw, .0365 * lw ])
		else: leg = limb(q, hp + v(-.013, -.015, .002), v(.073, end - .01, .002), .048 * lw, .055 * lw)
		t = smin(pel, leg, .03); a = np.arctan2(q[:, 0] - .068, -p[:, 2])
		cr = np.exp(-(length(q - v(.03, .425, -.05)) / .05) ** 2) * crease((q @ v(.5, 1, 0)) * 60 + n1) * .006
		if tr: cr = cr + np.exp(-((y - .25) / .04) ** 2) * crease(y * 75 + n1 * 1.8 + a * .8) * .0055 + smooth(y, .13, .07) * crease(y * 95 + n1 * 2 + a) * .006
		else: cr = cr + smooth(y, .38, .28) * crease(a * 2.5 + n1 * 1.7) * .007
		t = t - cr
		if raw: return t
		t = np.maximum(t, end - y); t = smax(t, -limb(q, v(kn[0], end - .05, .002) if not tr else an - v(0, .03, -.004), v(kn[0], end + .03, .002) if not tr else an + v(0, .03, .004), (.047 if not tr else .027) * lw, (.045 if not tr else .027) * lw), .005); t = t if vest else t + .009 * smooth(y, hem - .004, hem + .03); return np.maximum(t, y - (.50 if not vest else .505))
	say("low"); pl = carve(low_, (-.17, end - .02, -.13), (.17, .52, .13), .0060, 2100); everything.append(low_)
	def wlow(P):
		si = smooth(P[:, 0], -.028, .028); y = P[:, 1]; th = smooth(y, .478, .40); knee = smooth(y, .285, .213) if tr else np.zeros(len(P)); return { "pelvis": 1 - th, "thighR": th * si * (1 - knee), "thighL": th * (1 - si) * (1 - knee), "shinR": th * si * knee, "shinL": th * (1 - si) * knee }
	# ---- skin: arms, legs, neck ----
	b = v(s, c, 0)
	def arm(p):      # thin inside the sleeve, so that it never pokes through
		up = path(p, [ sh, sh + d * .06, el ], [ .036 * L, .0285 * L, .0235 * L ]) if vest else path(p, [ sh + d * .02, sh + d * sl * .6, sh + d * (sl - .004), el ], [ .012, .016, .0240 * L, .0230 * L ]); fo = path(p, [ el, el + d * .045, wr - d * .004 ], [ .0232 * L, .0252 * L, .0158 * (L * .5 + .5) ], .006); return smin(up, fo, .012)
	if vest: skin1 = lambda p: smin(neck(p), arm(mirror(p)), .03)
	say("arms"); pa = carve(arm, (.06, .40, -.07), (.42, .80, .07), .0055, 620); everything.append(lambda p: arm(mirror(p)))
	def warm(P):
		t = (P - sh) @ d; e = smooth(t, .135, .195); h = smooth(t, .306, .336); return { "uarmR": 1 - e, "farmR": e * (1 - h), "handR": h }
	def leg(p):
		th = limb(p, hp, kn, .044 * L, .0325 * L); ca = path(p, [ kn, v(.071, .19, .007), an + v(0, .0, .003) ], [ .0305 * L, .0325 * L, .0195 * (L * .5 + .5) ], .008); return smin(smin(th, ca, .012), ball(p, kn + v(0, .002, -.012), .023 * L), .015)
	def wleg(P): y = P[:, 1]; e = smooth(y, .285, .213); f = smooth(y, .062, .038); return { "thighR": 1 - e, "shinR": e * (1 - f), "footR": f }
	head = J["head"]; hr = R["headR"]
	sx_ = sh[0]
	def neck(p): return smin(limb(p, (0, top - .035, .006), (0, head[1] - hr * .35, .008), .0465 if kid else .044, .043 if kid else .041), limb(mirror(p), (.0, top - .02, .006), (sx_ - .010, sh[1] - .003, .001) if vest else (.066, top - .042, .008), .034, .0372 if vest else .020), .03)
	pn = carve(neck, (-.15, top - .09, -.06), (.15, head[1], .07), .006, 260) if not vest else carve(skin1, (-.42, .40, -.07), (.42, head[1], .07), .0055, 2100)
	def wskin(P):
		q = mirror(P); w = warm(q); a = smooth((q - sh) @ d, -.035, .030) * smooth(q[:, 0], sx_ - .045, sx_ - .005); n_ = wneck(P); o_ = { k_: a_ * (1 - a) for k_, a_ in n_.items() }
		for k_, a_ in w.items(): o_[k_] = a_ * a * (P[:, 0] > 0); o_[k_[:-1] + "L"] = a_ * a * (P[:, 0] <= 0)
		return o_
	def wneck(P): h = smooth(P[:, 1], top + .005, top + .05); return { "chest": 1 - h, "head": h }
	# ---- hands ----
	hs = R["hand"] * (L * .4 + .6) * 1.06; Mh = np.stack([ v(0, 0, -1), d, b ])      # rows: thumb side, fingers, back of the hand
	def toh(p): return ((p - wr) @ Mh.T) / F(hs)
	fx = [ .0135, .0046, -.0043, -.0128 ]; fl = [ .034, .038, .0355, .029 ]
	def handl(q):
		palm = slab(q, (.0005, .026, 0), (.0185, .024, .0085), .0083); palm = smin(palm, limb(q, (0, -.015, 0), (0, .012, 0), .0140, .0130), .012); palm = smin(palm, ball(q, (.0135, .016, -.004), .0095), .008); f = None
		for x, l in zip(fx, fl): e = path(q, [ v(x, .044, .0005), v(x * 1.06, .044 + l * .5, -.0005), v(x * 1.04, .044 + l, -.006) ], [ .0056, .0053, .0044 ], .003); f = e if f is None else np.minimum(f, e)
		t = path(q, [ v(.0125, .012, -.002), v(.0245, .028, -.005), v(.0285, .043, -.0075) ], [ .0078, .0064, .0052 ], .003); return smin(smin(palm, f, .0035), t, .006)
	thick = .0032 if o.get("gloves") else 0
	hand = lambda p: (handl(toh(p)) - thick) * F(hs)
	say("hands"); ph = carve(hand, wr + v(-.04, -.115, -.065), wr + v(.115, .045, .05), .0026, 1250)
	def whand(P):
		q = toh(P); y = q[:, 1]; th = smooth(q[:, 0] - (y - .02) * .15, .0165, .0215) * smooth(y, .008, .02) * (q[:, 0] > 0); th = th * (1 - smooth(y, .048, .052) * (q[:, 0] < .021)); f = smooth(y, .040, .050) * (1 - th); t2 = smooth(y, .0565, .068); a = smooth((P - sh) @ d, .306, .336); return { "thumbR": th, "tipR": f * t2, "fingR": f * (1 - t2), "handR": (1 - f) * (1 - th) * a + 1e-6, "farmR": (1 - a) * (1 - f) * (1 - th) }
	# ---- feet ----
	x0 = an[0]; kind = o["feet"]
	def sole(p):
		q = p - v(x0, 0, 0); a, bb = np.array([ 0, .016 ]), np.array([ .004, -.066 ]); t = clamp((q[:, 2] - .016) / -.082); r = .0275 + .0065 * t; dxz = np.sqrt((q[:, 0] - .004 * t) ** 2 + (q[:, 2] - .016 + .082 * t) ** 2) - r; return smax(dxz, np.abs(q[:, 1] - .0085) - .0085, .004)
	if kind == "sandal":
		def foot(p): q = p - v(x0, 0, 0); f = smin(limb(q, (0, .032, .012), (.001, .024, -.055), .0225, .019), limb(q, (0, .055, .004), (0, .03, .006), .0195, .023), .02); toes = None; f = smax(f, .0155 - p[:, 1], .003); 
		def foot(p):
			q = p - v(x0, 0, 0); f = smin(limb(q, (0, .034, .012), (.001, .026, -.052), .0225, .018), limb(q, (0, .055, .003), (0, .03, .006), .0195, .023), .02)
			for i in range(5): f = smin(f, limb(q, (-.013 + i * .0068, .024, -.062), (-.015 + i * .0076, .0215, -.081 + abs(i - .6) * .004), .0072 - i * .0005, .0068 - i * .0006), .004)
			return smax(f, .0155 - p[:, 1], .003)
		def strap(p): q = p - v(x0, 0, 0); f = foot(p); return np.maximum(np.abs(f) - .0032, np.minimum(np.abs(q[:, 2] + .043 + .25 * q[:, 0]) - .0085, np.maximum(np.abs(q[:, 2] - .018) - .006, .028 - q[:, 1] ))) if False else smax(np.abs(f - .001) - .0034, np.abs(q[:, 2] + .046) - .0095, .003)
		feet = [ (foot, skin, SKIN, 520, .0035), (lambda p: sole(p) if False else np.maximum(sole(p), p[:, 1] - .0155), shoe * .75, SHOE, 180, .0045), (strap, shoe, SHOE, 320, .0028) ]
	else:
		lg = 1.0 if kind == "shoe" else 1.12
		def upper(p):
			q = p - v(x0, 0, 0); toe = egg(q, (.003, .021, -.062 * lg), (.031, .026 if kind == "shoe" else .021, .040)); heel = egg(q, (0, .030, .012), (.0265, .033, .032)); mid = limb(q, (0, .052, .002), (.002, .026, -.05), .0265, .024); col = limb(q, (0, .066, .004), (0, .045, .004), .0255, .0265); t = melt(.018, toe, heel, mid, col)
			t = smax(t, -limb(q, (0, .064, .003), (0, .09, .003), .0205, .024), .004); return smax(t, .012 - p[:, 1], .003)
		def laces(p):
			q = p - v(x0, 0, 0); f = None
			for i in range(4): y = .0635 - i * .0068; z = -.021 - i * .0098; e = limb(q, (-.0125, y - .004, z), (.0125, y - .004, z - .001), .0022, .0022); f = e if f is None else np.minimum(f, e)
			side = smax(np.abs(upper(p)) - .0016, np.maximum(np.abs(q[:, 1] - .030 - .25 * q[:, 2]) - .0045, np.abs(q[:, 2] + .012) - .020), .001); return np.minimum(f, side)
		white = hexc("#f6f3ea"); feet = [ (upper, shoe, SHOE, 640, .0045), (sole, white if kind == "shoe" else shoe * .55, SHOE, 260, .0045) ]
		if kind == "shoe": feet.append((laces, white if o["shoe"] not in ("#f1efe8", "#ffffff", "#f7f3ea", "#efe9dc", "#e8e2d4") else trim, SHOE, 420, .0024))
	say("feet"); shoes = [ (carve(f, (x0 - .05, -.01, -.13), (x0 + .05, .09, .06), h, n), col, reg, f) for f, col, reg, n, h in feet ]
	if not tr and kind != "sandal":
		def sock(p): q = p - an; y = p[:, 1]; return smax(limb(p, an + v(0, -.005, .003), v(.072, .118, .006), .0235 * (L * .5 + .5), .0275 * (L * .6 + .4)) - .0008 * np.sin(y * 700), y - .112, .004)
		shoes.append((carve(sock, (x0 - .05, .03, -.05), (x0 + .05, .13, .06), .0036, 420), hexc(o["sock"]), SHOE, sock))
	for f in [ s_[3] for s_ in shoes ]: everything.append(lambda p, f=f: f(mirror(p)))
	pleg = None
	if not tr: pleg = carve(leg, (.02, .03, -.07), (.13, .36, .07), .0055, 420); everything.append(lambda p: leg(mirror(p)))
	else: everything.append(low_)
	rough_head = lambda p: egg(p, head, (hr * .95, hr * 1.02, hr)); everything += [ rough_head, neck ]
	def ALL(p): d_ = everything[0](p); [ d_ := np.minimum(d_, f(p)) for f in everything[1:] ]; return d_
	def lit(P, N, col, power=.62): return np.asarray(col, F) * shade(ALL, P, N, (.008, .016, .032, .064), power)[:, None]
	say("shade")
	def tint(P, col, spots):
		c_ = np.broadcast_to(col, (len(P), 3)).copy()
		for q, r, a in spots: c_ += (np.exp(-(length(mirror(P) - v(*q)) / r) ** 2) * a)[:, None] * v(.06, -.02, -.015)
		return c_ * (1 + .035 * noise(P, 60, 3))[:, None]
	arms_c = tint(pa[0], skin, [ (el + v(0, 0, .02), .02, 1) ])
	# trim: hem band, sleeve band, collar
	def cloth(P, base):
		c_ = np.broadcast_to(base, (len(P), 3)).copy() * (1 + .05 * noise(P, 25, seed))[:, None]; return c_
	ct = cloth(pc[0], shirt)
	body.add(pc, lit(pc[0], pc[1], ct), TOP, wtop(pc[0])); body.add(pl, lit(pl[0], pl[1], cloth(pl[0], low)), LOW, wlow(pl[0]))
	if not vest:
		def collar(p): e = ring(p, (0, top - .003, -.001), .0490, .0060, 1, 1.0, .95); q = p[:, 2] * .35; return ring(p + np.stack([ 0 * q, -q * .55, 0 * q ], 1), (0, top - .004, -.001), .0498, .0058, 1, 1.0, .94)
		body.add(carve(collar, (-.068, top - .05, -.068), (.068, top + .04, .068), .0038, 460), hexc(o["collar"]) if o["collar"] else trim, TOP, { "chest": 1 })
	if o["low"] == "trouser" and vest:      # belt
		def belt(p): return smax(np.abs(low_(p, True) - .001) - .003, np.abs(p[:, 1] - .492) - .008, .002)
		body.add(carve(belt, (-.15, .47, -.13), (.15, .51, .13), .0036, 500), hexc("#3a251a"), SHOE, { "pelvis": 1 })
	if o.get("scarf"):
		def scarf(p):
			t = torso(p) - folds(p) - .0065; a = smax(np.abs(t) - .005, np.abs(p[:, 0] * .55 + p[:, 1] - top + .055 + .05 * (p[:, 2] > 0)) - .034 - .006 * np.sin(p[:, 0] * 60), .004); return smax(a, .43 - p[:, 1], .004)
		sc = carve(lambda p: scarf(p) - .0022 * crease((p @ v(.5, 1, 0)) * 110), (-.27, .4, -.17), (.27, top + .07, .17), .005, 1700); w = wtop(sc[0]); body.add(sc, lit(sc[0], sc[1], cloth(sc[0], hexc(o["scarf"])), .4), LOW, w)
	body.add(pn, lit(pn[0], pn[1], skin, .5), SKIN, wskin(pn[0]) if vest else wneck(pn[0]))
	hc = tint(ph[0], skin, [ (wr + d * .046 * hs + b * .006, .012, .7), (wr + d * .08 * hs, .012, .9) ]); hc = hc * (1 - (1 - shade(hand, ph[0], ph[1], (.004, .009, .018), .45)) * smooth((ph[0] - wr) @ d, .0, .02))[:, None]
	for piece, col, reg, w in ([] if vest else [ (pa, lit(pa[0], pa[1], arms_c, .5), SKIN, warm(pa[0])) ]) + [ (ph, hc, SKIN, whand(ph[0])) ] + ([ (pleg, lit(pleg[0], pleg[1], tint(pleg[0], skin, [ (kn + v(0, 0, -.03), .022, 1.3) ]), .5), SKIN, wleg(pleg[0])) ] if pleg else []) + [ (pc_, lit(pc_[0], pc_[1], col, .5), reg, wleg(pc_[0]) if i > 2 else { "footR": 1 - smooth(pc_[0][:, 1], .062, .085) * .7, "shinR": smooth(pc_[0][:, 1], .062, .085) * .7 }) for i, (pc_, col, reg, _) in enumerate(shoes) ]:
		col = (hexc(o["gloves"]) * shade(hand, piece[0], piece[1], (.004, .009, .018), .5)[:, None]) if piece is ph and o.get("gloves") else col; reg = TOP + .2 if piece is ph and o.get("gloves") else reg; body.add(piece, col, reg, w); body.add(flip(piece), col, reg, { k_[:-1] + "L": a for k_, a in w.items() })
	face(name, o, R, body, skin, say, seed)
	return R, body

# ---- the head. Its own units: 1 is the head radius, the centre is the head bone. ----
def headshape(o):
	jw, ch, ns, er, cn = o["jaw"], o["cheek"], o["nose"], o["ear"], o["chin"]; kid = o["kid"]
	def f(p, ears=True):
		q = p.copy(); q[:, 0] = np.abs(q[:, 0]); t = egg(p, (0, .14, .1), (.93, .92, .93)); low = -.24 if kid else -.32
		t = smin(t, egg(p, (0, low, -.16), (.74 * jw, .70 if kid else .76, .72)), .34); t = smin(t, ball(q, (.42 * jw, -.32, -.52), .27 * ch), .26); t = smin(t, ball(p, (0, -.72 if kid else -.86, -.5), .17 * cn), .26)
		t = smax(t, -egg(q, (.36, .04, -1.03), (.26, .2, .2)), .2); t = smin(t, limb(q, (.16, .30, -.86), (.5, .27, -.68), .045, .04), .16)
		n = smin(limb(p, (0, .06, -.83), (0, -.17, -.97), .05, .085 * ns), ball(p, (0, -.185, -.99), .118 * ns), .07); n = smin(n, ball(q, (.1 * ns, -.21, -.9), .072 * ns), .05); t = smin(t, n, .09)
		t = smin(t, egg(p, (0, -.36, -.86), (.13, .1, .07)), .1)
		if ears:
			e = egg(q, (.93, -.04, .1), (.085, .235 * er, .165 * er), rot(0, -.35, .12)); e = smax(e, -egg(q, (1.03, -.02, .06), (.075, .15 * er, .095 * er), rot(0, -.35, .12)), .04); t = smin(t, e, .05)
		return t
	return f
SHAPE = {      # mouth: half width, up, down, corners, centre; lid 0 open to 1 shut; lower lid; brow lift, tilt; jaw
	"calm": dict(w=.21, up=.004, dn=.004, co=.055, y=-.455, lid=.24, lo=.10, by=0, bt=.0, jaw=0),
	"happy": dict(w=.33, up=.035, dn=.20, co=.13, y=-.43, lid=.20, lo=.34, by=.07, bt=-.03, jaw=.10),
	"shocked": dict(w=.15, up=.10, dn=.20, co=-.01, y=-.50, lid=-.02, lo=.0, by=.19, bt=-.05, jaw=.20),
	"angry": dict(w=.25, up=.06, dn=.07, co=-.07, y=-.47, lid=.36, lo=.22, by=-.10, bt=.13, jaw=.03),
	"sad": dict(w=.17, up=.004, dn=.004, co=-.09, y=-.47, lid=.42, lo=.12, by=.05, bt=-.14, jaw=0),
}
SHAPE["blink"] = dict(SHAPE["calm"], lid=1.0, lo=.16)

def sheet(nx, ny, wrap=False):
	T = []
	for i in range(nx if wrap else nx - 1):
		for j in range(ny - 1): a, b, c, e = i * ny + j, ((i + 1) % nx) * ny + j, ((i + 1) % nx) * ny + j + 1, i * ny + j + 1; T += [ [ a, b, c ], [ a, c, e ] ]
	return np.array(T, int)
def facing(P, T, out):
	"""Turns triangles so that they look along `out`, and gives normals."""
	fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); o_ = out(P) if callable(out) else np.broadcast_to(out, P.shape); bad = np.einsum("ij,ij->i", fn, o_[T[:, 0]]) < 0; T = T.copy(); T[bad] = T[bad][:, ::-1]; fn[bad] *= -1
	N = np.zeros_like(P); [ np.add.at(N, T[:, i], fn) for i in range(3) ]; l = length(N)[:, None]; N = np.where(l > 1e-9, N / np.maximum(l, 1e-9), o_); return N, T

def face(name, o, R, body, skin, say, seed):
	say("head"); f = headshape(o); hr = R["headR"]; at = v(*R["joints"]["head"]); hairc = hexc(o["hair"]); kid = o["kid"]
	pcs = []      # (P, N, T, colour, region, {mood: moved P})
	jawf = lambda P, a: P + np.stack([ 0 * P[:, 0], -a * smooth(P[:, 1], -.42, -.75) * smooth(P[:, 2], .1, -.35), .25 * a * smooth(P[:, 1], -.42, -.75) * smooth(P[:, 2], .1, -.35) ], 1)
	hp = carve(f, (-1.35, -1.35, -1.35), (1.35, 1.25, 1.25), .042, 2300); P = hp[0]; mx = np.stack([ np.abs(P[:, 0]), P[:, 1], P[:, 2] ], 1)
	c = np.broadcast_to(skin, (len(P), 3)).copy()
	for q, r, a in [ ((.45, -.25, -.7), .28, .75), ((0, -.18, -1.05), .16, .8), ((1, -.05, .1), .22, .9), ((0, -.75, -.7), .2, .3) ]: c += (np.exp(-(length(mx - v(*q)) / r) ** 2) * a)[:, None] * v(.065, -.02, -.012)
	c *= (1 - .16 * np.exp(-(length(mx - v(.36, .1, -.85)) / .24) ** 2))[:, None]; c *= shade(f, P, hp[1], (.06, .13, .28), .32)[:, None]
	pcs.append((hp[0], hp[1], hp[2], c, SKIN, { m: jawf(P, SHAPE[m]["jaw"]) for m in MOODS }))
	def front(x, y, off, m="calm"):
		a = SHAPE[m]["jaw"]; y0 = y + a * smooth(y, -.42 - a * .5, -.75 - a); zs = np.linspace(-1.4, -.1, 90, dtype=F); n = len(x)
		g = np.stack([ np.repeat(x, 90), np.repeat(y0, 90), np.tile(zs, n) ], 1).astype(F); d = f(g).reshape(n, 90); i = np.argmax(d < off, 1); i = np.maximum(i, 1); d0, d1 = d[np.arange(n), i - 1], d[np.arange(n), i]; u = (d0 - off) / np.maximum(d0 - d1, 1e-6); return np.stack([ x, y, zs[i - 1] + (zs[1] - zs[0]) * u ], 1).astype(F)
	fwd = v(0, 0, -1)
	def soft(maker, T, col, reg, out=None, moods=True):
		P0 = maker("calm"); N, T2 = facing(P0, T, out if out is not None else fwd); pcs.append((P0, N, T2, np.broadcast_to(col, (len(P0), 3)), reg, { m: maker(m) for m in MOODS } if moods else {}))
	# Eyes
	er = .235 * o["eye"]; ec = v(.345, .045, -.665)
	for k in (1, -1):
		ce = ec * v(k, 1, 1); look = norm([ -k * .02, -.01, -1 ])
		ux = norm(np.cross(look, [ 0, 1, 0 ])); uy = np.cross(ux, look)
		def cap(r, a0, a1, nr, ns, shift=(0, 0)):
			a = np.linspace(a0, a1, nr); t = np.linspace(0, 2 * np.pi, ns, endpoint=False); A, Tt = np.meshgrid(a, t); d = norm3(np.cos(A).ravel()[:, None] * look + (np.sin(A) * np.cos(Tt)).ravel()[:, None] * ux + (np.sin(A) * np.sin(Tt)).ravel()[:, None] * uy + shift[0] * ux + shift[1] * uy); return (ce + d * r).astype(F), d
		norm3 = lambda a: a / np.linalg.norm(a, axis=1)[:, None]
		for r, a0, a1, nr, ns, col, reg, sf in [ (er, 0, 1.75, 9, 20, hexc("#fbf7ef"), EYE, (0, 0)), (er * 1.012, 0, .60, 5, 20, hexc("#4a2a17"), EYE, (0, 0)), (er * 1.020, 0, .33, 3, 16, hexc("#0d0807"), EYE, (0, 0)), (er * 1.032, 0, .125, 2, 10, hexc("#ffffff"), EYE, (.2, .24)) ]:
			P1, d1 = cap(r, a0, a1, nr, ns, sf); T1 = sheet(ns, nr, True); N1, T1 = facing(P1, T1, lambda p: p - ce); col1 = np.broadcast_to(col, (len(P1), 3)).copy()
			if a1 == .60: q = np.tile(np.linspace(0, 1, nr), ns); col1 = col1 * (1.25 - .75 * smooth(q, .72, 1.0))[:, None]
			pcs.append((P1, d1.astype(F), T1, col1, reg, {}))
		# lids: strips on a slightly bigger ball, from the socket down to the edge
		nx, ny = 15, 6; lon = np.linspace(-1.32, 1.32, nx); rl = er * 1.075
		def lid(m, lower=False, edge=False):
			sh = SHAPE[m]; w = np.cos(lon * .93); shut = -.62; opn = .98
			if lower: e = -1.02 + sh["lo"] * .85 ; e = e * w + .10 * (1 - w); base = np.full(nx, -1.45)
			else: e = opn + (shut - opn) * sh["lid"]; e = e * w - .10 * (1 - w) + (0 if m != "angry" else -.10 * k * -np.sin(lon) ) - (0 if m != "sad" else .1 * k * -np.sin(lon)); base = np.full(nx, 1.5)
			def pt(la, r): return (ce + np.stack([ np.cos(la) * np.sin(lon), np.sin(la), -np.cos(la) * np.cos(lon) ], 1) * r).astype(F)
			if edge:      # lash line
				a, r = e, rl * 1.012; q = [ pt(a + .10 * (.5 if not o["lash"] else 1), r), pt(a, r * 1.03), pt(a - .05, r * (1.0 if not o["lash"] else 1.07)) ]; return np.stack(q, 1).reshape(-1, 3)
			return np.stack([ pt(base + (e - base) * t, rl * (1 + .03 * np.sin(t * np.pi))) for t in np.linspace(0, 1, ny) ], 1).reshape(-1, 3)
		soft(lambda m: lid(m), sheet(nx, ny), skin * .84, SKIN, lambda p, ce=ce: p - ce); soft(lambda m: lid(m, True), sheet(nx, ny), skin * .86, SKIN, lambda p, ce=ce: p - ce); soft(lambda m: lid(m, False, True), sheet(nx, 3), hexc("#17100d"), HAIR, lambda p, ce=ce: p - ce)
		# eyebrow
		def brow(m):
			sh = SHAPE[m]; u = np.linspace(0, 1, 9); x = k * (.13 + u * .46); y = .335 + sh["by"] + .06 * np.sin(u * 2.4) - .05 * u + sh["bt"] * (u - .45) * 1.6; th = (.052 if not o["lash"] else .034) * o["brow"] * (np.sin(np.clip(u * 1.1 + .22, 0, 1) * np.pi) * .55 + .45); rows_ = [ front(x, y + th * t, .012 + .035 * (1 - t * t), m) for t in (-1, -.4, .4, 1) ]; return np.stack(rows_, 1).reshape(-1, 3)
		soft(brow, sheet(9, 4), hairc if o["style"] != "uncle" else hexc("#77726d"), HAIR)
	# Mouth
	nx = 17; uu = np.linspace(-1, 1, nx)
	def edge(m, which): sh = SHAPE[m]; e = np.sqrt(np.maximum(0, 1 - uu * uu)) * .6 + (1 - uu * uu) * .4; return uu * sh["w"], sh["y"] + sh["co"] * uu * uu + (sh["up"] if which else -sh["dn"]) * e
	def patch(a, b, off, ny=5):      # between two heights of the open mouth, 0 bottom, 1 top
		def mk(m):
			x, yu = edge(m, 1); _, yl = edge(m, 0); return np.stack([ front(x * .97, yl + (yu - yl) * (a + (b - a) * t), off, m) for t in np.linspace(0, 1, ny) ], 1).reshape(-1, 3)
		return mk
	soft(patch(0, 1, .006), sheet(nx, 5), hexc("#451310"), SKIN); soft(patch(.02, .36, .011, 3), sheet(nx, 3), hexc("#c9524f"), SKIN); soft(patch(.70, 1, .014, 3), sheet(nx, 3), hexc("#fffaf0"), EYE)
	lipc = skin * v(.80, .62, .60) if not o["lash"] else skin * v(.95, .58, .60)
	def lips(which):
		def mk(m):
			x, y = edge(m, which); sh = SHAPE[m]; th = (.030 if which else .040) * o["lip"] * (1 - .55 * np.abs(uu) ** 3); sg = 1 if which else -1; return np.stack([ front(x * (1 + .04 * abs(t)), y + sg * th * t, h, m) for t, h in ((-.12, .012), (.25, .045), (.75, .035), (1.15, .0)) ], 1).reshape(-1, 3)
		return mk
	soft(lips(1), sheet(nx, 4), lipc, SKIN); soft(lips(0), sheet(nx, 4), lipc * 1.08, SKIN)
	say("hair"); rigid = hair(o, f, hairc, seed)
	# Moving parts are a mesh with moods. Hair, glasses and caps go to the body mesh, held by the head bone.
	for piece, col, reg in rigid:
		P1, N1, T1 = piece; c1 = np.asarray(col, F) * shade(lambda p: np.minimum(f(p), 9), P1, N1, (.08, .2), .3)[:, None]; body.add((P1 * hr + at, N1, T1), c1, reg, { "head": 1 })
	n = 0; A = [ [], [], [], [], ]; M = { m: [] for m in MOODS }
	for P1, N1, T1, c1, reg, mv in pcs:
		A[0].append(P1); A[1].append(N1); A[2].append(T1 + n); A[3].append(np.concatenate([ clamp(np.asarray(c1, F)), np.full((len(P1), 1), reg, F) ], 1)); n += len(P1)
		for m in MOODS: M[m].append((mv[m] - P1) if m in mv else np.zeros_like(P1))
	A = [ np.concatenate(a) for a in A ]; body.face = (A[0], A[1], A[2], A[3], { m: np.concatenate(a) for m, a in M.items() })

def hair(o, f, col, seed):
	st = o["style"]; r = np.random.RandomState(seed); out = []; kid = o["kid"]
	line = lambda z, a: np.interp(z, a[0], a[1])
	HL = ([ -1.1, -.8, -.55, -.30, -.05, .12, .34, 1.1 ], [ .50, .50, .40, -.02, -.10, .16, -.42, -.52 ])
	if o["lash"]: HL = ([ -1.1, -.8, -.5, -.25, .05, .3, 1.1 ], [ .58, .54, .30, .02, .04, -.40, -.55 ])
	scalp = lambda p, g: egg(p, (0, .14, .1), (.93 + g, .92 + g, .93 + g))
	def cap(p, g=.075, hl=HL, k=.07): return smax(scalp(p, g), (line(p[:, 2], hl) + .03 * np.sin(p[:, 0] * 9 + 1) + ((.20 - .75 * np.abs(p[:, 0] - (.0 if st in ("plaits", "bun") else .2))) * smooth(p[:, 2], -.1, -.6) if o["lash"] else 0) - p[:, 1]) * .8, k)
	def lock(p, a, m, b, ra, rb, n=5): c_ = curve(a, m, b, n); return path(p, c_, np.linspace(ra, rb, n), .02)
	def strands(p, dirv, amp=.013, fr=24): q = p @ norm(dirv); return amp * np.sin(q * fr + 1.5 * noise(p, 4, seed))
	box = ((-1.5, -1.3, -1.6), (1.5, 1.75, 1.7)); shadec = lambda pc, c_=None: (col if c_ is None else c_) * (.86 + .3 * clamp(pc[1][:, 1] * .5 + .35) + .05 * noise(pc[0], 9, 2))[:, None]
	def make(fn, n, h=.05, c_=None, reg=HAIR, b_=box): pc = carve(fn, *b_, h, n); out.append((pc, shadec(pc, c_) if reg == HAIR else np.broadcast_to(c_, (len(pc[0]), 3)), reg))
	if st in ("messy", "short", "short2", "bowl", "curly", "spiky"):
		L_ = []
		if st == "messy":
			for i in range(20):
				a = r.uniform(-1.3, 1.3) if i < 11 else r.uniform(0, 6.28); e = r.uniform(.5, 1.15) if i >= 11 else r.uniform(.62, .95); d = v(np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)); s0 = v(0, .14, .1) + d * .90; t = d + v(r.uniform(-.5, .5), r.uniform(.1, .5), r.uniform(-.7, .1)); L_.append((s0, s0 + d * .22, s0 + norm(t) * r.uniform(.30, .42) + v(0, -.10 if i < 11 else .02, 0), .19, .065))
		if st == "spiky":
			for i in range(24): a = r.uniform(-1.9, 1.9); e = r.uniform(.55, 1.4); d = v(np.sin(a) * np.cos(e) * .8, np.sin(e), -np.cos(a) * np.cos(e)); s0 = v(0, .14, .1) + d * .88; L_.append((s0, s0 + v(d[0] * .1, .2, -.10), s0 + v(d[0] * .28, .42, -.12), .15, .025))
		if st in ("short", "short2"):
			sd = 1 if st == "short" else -1
			for i in range(13): x = -.62 + i * .1; s0 = v(sd * .42, .92, -.25) + v(0, r.uniform(-.03, .03), 0); L_.append((v(sd * .40, .93, -.1 + r.uniform(-.2, .25)), v(sd * (.0 + x * .1), 1.13, -.45 - .04 * i), v(sd * (-.75 + i * .085), .62 + .015 * i, -.72 - .02 * i), .12, .06))
		if st == "bowl":
			for i in range(17): a = -1.45 + i * .18; L_.append((v(np.sin(a) * .35, 1.0, -.1 - .3 * np.cos(a)), v(np.sin(a) * .85, .92, -.05 - .85 * np.cos(a)), v(np.sin(a) * 1.0, .34 - .10 * abs(a), .05 - .99 * np.cos(a)), .13, .065))
		if st == "curly":
			B_ = []
			for i in range(70): a = r.uniform(0, 6.28); e = r.uniform(.12, 1.5); d = v(np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)); q = v(0, .16, .12) + d * .98; B_.append(q if q[1] > line(q[2], HL) + .06 else None)
			B_ = [ b for b in B_ if b is not None ]
		def fn(p):
			t = cap(p, .06 if st != "short2" else .05)
			for a, m, b, ra, rb in L_: t = smin(t, lock(p, a, m, b, ra, rb), .05)
			if st == "curly": t = smin(t, np.min(np.stack([ ball(p, b, .155) for b in B_ ]), 0), .03)
			return t + strands(p, (1, .1, .2) if st != "short" else (.2, .2, 1), .012 if st != "curly" else .008)
		make(fn, 2300, .046)
	elif st in ("pony", "plaits", "highpony", "bun"):
		part = 0 if st in ("plaits", "bun") else .25
		def fn(p):
			t = cap(p, .065, HL, .06); q = np.abs(p[:, 0] - part * (p[:, 2] < 0)); groove = .05 * np.exp(-(q / .05) ** 2) * smooth(p[:, 1], .55, .8) * smooth(p[:, 2], .35, 0); return t + groove + .012 * np.sin(np.arctan2(p[:, 0] - part, p[:, 2] - .9) * 34)
		make(fn, 1500, .046)
		if st in ("pony", "highpony"):
			h0 = v(0, .52, 1.02) if st == "pony" else v(0, .95, .72); e_ = h0 + (v(0, -1.25, .35) if st == "pony" else v(0, -1.55, .95)); mid = h0 + (v(0, .05, .62) if st == "pony" else v(0, .35, .85))
			def tail(p): cv = curve(h0, mid, e_, 8); return path(p, cv, [ .15, .22, .25, .25, .23, .19, .13, .03 ], .03) + .018 * np.sin(p[:, 0] * 30 + p[:, 1] * 4)
			make(tail, 900, .045, None, HAIR, ((-.6, -1.6, .4), (.6, 1.8, 2.3))); make(lambda p: egg(p, h0 + v(0, .0, .02), (.2, .2, .13)), 150, .05, hexc(o["shirt"] if st == "pony" else o["trim"]), TOP)
		if st == "plaits":
			for k in (1, -1):
				A = v(k * .86, -.12, .42); Bp = v(k * 1.03, -1.0, .2); cs = [ A + (Bp - A) * t for t in np.linspace(0, 1, 7) ]
				def pl(p, cs=cs, k=k):
					t = None
					for i, c_ in enumerate(cs): e = egg(p, c_ + v(.05 * (-1) ** i, 0, 0), (.155 - i * .008, .135, .14), rot(0, 0, .5 * (-1) ** i)); t = e if t is None else smin(t, e, .03)
					return smin(t, limb(p, cs[-1], cs[-1] + v(0, -.2, 0), .075, .03), .03)
				bx = ((min(0, k * 1.5), -1.85, -.3), (max(0, k * 1.5), .2, .8)); make(pl, 620, .045, None, HAIR, bx)
				def bow(p, c_=cs[-1] + v(0, -.06, -.02)): return np.minimum(np.minimum(egg(p, c_ + v(.13, .03, -.03), (.15, .10, .06), rot(0, 0, .3)), egg(p, c_ + v(-.13, .03, -.03), (.15, .10, .06), rot(0, 0, -.3))), ball(p, c_, .085))
				make(bow, 220, .032, hexc("#e8402f"), TOP, bx)
		if st == "bun":
			def bun(p): return egg(p, (0, .42, 1.16), (.42, .40, .34)) + .02 * np.sin(np.arctan2(p[:, 1] - .42, p[:, 0]) * 3 + length(p - v(0, .42, 1.2)) * 26)
			make(bun, 600, .05, None, HAIR, ((-.6, -.2, .6), (.6, 1.0, 1.7))); make(lambda p: np.min(np.stack([ ball(p, (np.cos(a) * .44, .42 + np.sin(a) * .42, 1.0), .075) for a in np.linspace(0, 6.28, 13) ]), 0), 700, .034, hexc("#fff6e6"), TOP, ((-.6, -.2, .7), (.6, 1.0, 1.3)))
			make(lambda p: ball(p, (0, .30, -.965), .048), 80, .02, hexc("#b3202a"), TOP, ((-.1, .15, -1.1), (.1, .4, -.85)))
	elif st == "uncle":
		# Short, combed down and back. It is thickest low on the sides and fades out towards the bald top, the forehead and the nape.
		skull = lambda p: f(p, False)
		def fade(p):
			x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; n_ = noise(p, 5, seed); up = .46 + .16 * smooth(z, .45, .95) * (1 - .55 * smooth(x, .0, .45)) + .07 * n_; dn = np.interp(z, [ -.5, -.12, .02, .12, .34, .9 ], [ -.30, -.34, -.30, .02, -.42, -.74 ]) + .16 * smooth(x, .30, .62) * smooth(z, .3, .6) + .05 * n_
			fr = np.interp(y, [ -.4, -.05, .15, .45 ], [ -.20, -.22, -.12, .22 ]) + .03 * n_
			return smooth(y, up + .12, up - .26) * smooth(y, dn - .06, dn + .24) * smooth(z, fr - .05, fr + .12)
		def comb(p):
			a = np.arctan2(p[:, 0], p[:, 2] + .2); q = a * 27 + p[:, 1] * 4.5 * np.sign(p[:, 0]) + 2.6 * noise(p, 5, seed + 1); return np.sin(q) * .6 + np.sin(q * 2.3 + 1.1) * .4
		def fn(p):
			k = fade(p); q = p.copy(); q[:, 0] = np.abs(q[:, 0]); t = skull(p) - (-.035 + k * (.088 + .015 * comb(p))); return smax(t, -egg(q, (1.02, -.06, .08), (.20, .27, .20), rot(0, -.35, .12)), .05)
		tone = lambda P: (.93 + .20 * comb(P) + .10 * noise(P, 12, 4))[:, None]
		pc = carve(fn, *box, .032, 3600); k = np.clip(fade(pc[0]) * 1.7 - .25, 0, 1)[:, None]; sk = hexc(o["skin"]) * .86; out.append((pc, shadec(pc) * tone(pc[0]) * k + sk * (1 - k), HAIR))
	elif st in ("cap", "capback"):
		capc = hexc(o["trim"]); fr = -1 if st == "cap" else 1
		make(lambda p: smax(cap(p, .05), p[:, 1] - .45, .05) + strands(p, (1, 0, .3)), 800, .046)
		def dome(p): t = egg(p, (0, .20, .1), (1.05, 1.0, 1.06)); return smax(t, (.36 + .10 * p[:, 2] * -fr * -1 - p[:, 1]), .05) + .012 * np.exp(-(np.abs(np.sin(np.arctan2(p[:, 0], p[:, 2] - .1) * 3)) / .07) ** 2)
		make(dome, 760, .05, capc, TOP)
		def peak(p): q = p - v(0, .43, .1 + fr * .95); a = np.sqrt((q[:, 0] / .66) ** 2 + (q[:, 2] / .62) ** 2) - 1; y = q[:, 1] + .22 * (q[:, 0] ** 2) - fr * -.0 + .12 * np.maximum(0, q[:, 2] * fr); return smax(smax(a * .6, np.abs(y) - .032, .03), -(q[:, 2] * fr + .12), .03)
		make(peak, 420, .036, capc * .92, TOP, ((-.9, .1, -1.9) if fr < 0 else (-.9, .1, .7), (.9, .8, -.5) if fr < 0 else (.9, .8, 1.9))); make(lambda p: ball(p, (0, 1.2, .1), .085), 90, .035, hexc(o["shirt"]), TOP, ((-.2, 1, -.1), (.2, 1.4, .3)))
	elif st == "helmet":
		def fn(p): t = smax(egg(p, (0, .16, .08), (1.2, 1.18, 1.24)), -egg(p, (0, .12, .05), (1.08, 1.08, 1.1)), .02); t = smax(t, -slab(p, (0, -.12, -1.05), (.95, .50, .75), .25), .05); return smax(t, -.62 - p[:, 1], .04)
		make(fn, 1500, .05, hexc("#d8463c"), EYE); make(lambda p: smax(np.abs(egg(p, (0, .16, .08), (1.22, 1.2, 1.26))) - .018, np.maximum(np.abs(p[:, 0]) - .075, -p[:, 1]), .01), 500, .034, hexc("#fff6e6"), EYE)
	if st == "spiky":
		def band(p): return smax(np.abs(scalp(p, .085)) - .035, np.abs(p[:, 1] - .44 + .06 * p[:, 2]) - .085, .02)
		make(band, 700, .036, hexc("#f7d04a"), TOP)
	if o["glasses"]:
		def gl(p):
			q = p.copy(); q[:, 0] = np.abs(q[:, 0]); t = ring(q, (.36, .035, -1.02), .285, .026, 2, 1.0, .92); t = np.minimum(t, limb(p, (-.09, .09, -1.05), (.09, .09, -1.05), .024, .024)); return np.minimum(t, path(q, [ v(.63, .08, -.99), v(.86, .1, -.72), v(.97, .08, .1) ], [ .024, .024, .022 ]))
		make(gl, 1000, .026, hexc(o["glasses"]), EYE, ((-1.1, -.4, -1.2), (1.1, .5, .3)))
	if o["moustache"]:
		def mo(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return path(q, [ v(.02, -.325, -1.0), v(.16, -.335, -.99), v(.31, -.40, -.89) ], [ .062, .062, .022 ], .02) + .008 * np.sin(q[:, 0] * 60 + q[:, 1] * 25)
		make(mo, 420, .024, hexc(o["moustache"]), HAIR, ((-.5, -.6, -1.15), (.5, -.15, -.7)))
	return out

def main():
	args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; os.makedirs(OUT, exist_ok=True)
	for name in args or CAST:
		t0 = time.time(); o = { **DEF, **CAST[name] }; R, body = build(name, o, lambda s: None); P, N, T, C, J, W = body.out(); g = Glb()
		if len(args) == 1: print("parts", len(P), len(body.face[0]))
		g.mesh("body", P, N, T, C, J, W); fp = body.face; g.mesh("face", fp[0], fp[1], fp[2], fp[3], morphs=fp[4])
		size = g.save(os.path.join(OUT, name + ".glb"), dict(rig=R, bones=BONES, kind=name, trim=o["trim"], stripe=o.get("stripe", 0), band=[ o["hem"], o["sleeve"], R["shoulder"][0], R["joints"]["uarmR"][1] ] if o["top"] in ("kurta", "vesttee") or o["collar"] else [ -9, 9, 0, 0 ])); print(f"{name}: {len(T) + len(fp[2])} triangles, {size // 1024} KB, {time.time() - t0:.0f} s", flush=True)
if __name__ == "__main__": main()
