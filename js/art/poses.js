// Every pose and movement, as plain numbers: where the hips, hands and feet are, in fractions of body height.
// No drawing here, so the tests can read it too.
const s = Math.sin, co = Math.cos, mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u), cl = u => Math.max(0, Math.min(1, u));
const mix3 = (a, b, u) => [ mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3] || 0, b[3] || 0, u) ];
// Keyed movement: list of [ time, value ] with smooth joins.
const keys = (list, u) => { for (let i = 1; i < list.length; i++) { if (u <= list[i][0]) { const k = ease(cl((u - list[i - 1][0]) / (list[i][0] - list[i - 1][0]))), a = list[i - 1][1], b = list[i][1]; return Array.isArray(a) ? mix3(a, b, k) : mix(a, b, k); } } return list[list.length - 1][1]; };

const swap = a => a && [ -a[0], ...a.slice(1) ];
export function mirror(p) {
	const o = { ...p, curlR: p.curlL ?? p.curl, curlL: p.curlR ?? p.curl, handR: swap(p.handL), handL: swap(p.handR), footR: swap(p.footL), footL: swap(p.footR) };
	if (p.hip) { o.hip = swap(p.hip); } for (const k of [ "twist", "side", "look", "tilt", "roll" ]) { if (p[k]) { o[k] = -p[k]; } }
	return o;
}
// a: 0 = arm hanging, a quarter turn = behind, half a turn = straight up, three quarters = in front.
const arm = (a, out = 0.03, R = 0.325) => [ 0.115 + out, 0.76 - co(a) * R, s(a) * R ];
const BOWL = {
	// Gather, leap, side-on, arm over the top, fall away. high = short ball, dip = full and fast.
	fast: (u, o) => ({
		hip: [ 0, keys([ [ 0, 0.46 ], [ 0.5, 0.45 ], [ 0.8, 0.43 ], [ 1, 0.455 ], [ 1.4, 0.4 ], [ 1.8, 0.45 ] ], u) - (o.dip || 0) * 0.05, 0 ], jump: keys([ [ 0, 0 ], [ 0.3, 0.13 + (o.high || 0) * 0.08 ], [ 0.62, 0 ], [ 1, 0 ], [ 1.8, 0 ] ], u),
		lean: keys([ [ 0, 0.1 ], [ 0.45, -0.32 ], [ 0.75, -0.25 ], [ 1, 0.22 ], [ 1.35, 1 ], [ 1.8, 0.55 ] ], u), twist: keys([ [ 0, -0.2 ], [ 0.4, -1.15 ], [ 0.75, -0.95 ], [ 1, 0.1 ], [ 1.35, 0.85 ], [ 1.8, 0.4 ] ], u), look: keys([ [ 0, 0 ], [ 0.4, 0.2 ], [ 0.75, 0.12 ], [ 1, 0 ], [ 1.8, 0 ] ], u),
		handR: arm(keys([ [ 0, -0.9 ], [ 0.35, -0.5 ], [ 0.7, 1.6 ], [ 1, 3.3 ], [ 1.3, 5.1 ], [ 1.8, 6.6 ] ], u), keys([ [ 0, 0 ], [ 1, 0.02 ], [ 1.35, -0.2 ], [ 1.8, -0.22 ] ], u)),
		handL: keys([ [ 0, [ -0.1, 0.65, -0.2 ] ], [ 0.4, [ -0.02, 1.12, -0.16 ] ], [ 0.7, [ -0.02, 1.06, -0.26 ] ], [ 1, [ -0.18, 0.55, -0.02 ] ], [ 1.4, [ -0.2, 0.72, 0.26 ] ], [ 1.8, [ -0.18, 0.55, 0.05 ] ] ], u),
		footR: keys([ [ 0, [ 0.05, 0.08, 0.16 ] ], [ 0.3, [ 0.05, 0.12, -0.05 ] ], [ 0.58, [ 0.05, 0, -0.14 ] ], [ 0.82, [ 0.05, 0, 0.2 ] ], [ 0.95, [ 0.05, 0.07, 0.28, -0.6 ] ], [ 1.3, [ 0.05, 0.22, 0.12 ] ], [ 1.8, [ 0.06, 0, -0.26 ] ] ], u), footL: keys([ [ 0, [ -0.05, 0, -0.1 ] ], [ 0.3, [ -0.05, 0.22, -0.14 ] ], [ 0.62, [ -0.05, 0.2, -0.3 ] ], [ 0.84, [ -0.05, 0, -0.32 ] ], [ 1.3, [ -0.05, 0, -0.16 ] ], [ 1.8, [ -0.06, 0, 0.1 ] ] ], u) }),
	// Two small steps, turned right round, up on the toes, and a big snap of the wrist across the body.
	spin: (u, o) => ({
		hip: [ 0, keys([ [ 0, 0.45 ], [ 0.6, 0.44 ], [ 1, 0.475 ], [ 1.8, 0.46 ] ], u), 0 ], lean: keys([ [ 0, 0.05 ], [ 0.6, -0.12 ], [ 1, 0.08 ], [ 1.4, 0.4 ], [ 1.8, 0.2 ] ], u), twist: keys([ [ 0, -0.5 ], [ 0.55, -1.45 ], [ 1, -0.1 ], [ 1.35, 1 ], [ 1.8, 0.5 ] ], u), look: keys([ [ 0, 0 ], [ 0.55, 0.2 ], [ 1, 0 ], [ 1.8, 0 ] ], u), side: keys([ [ 0, 0 ], [ 1, 0.18 ], [ 1.8, 0 ] ], u),
		handR: arm(keys([ [ 0, -1.2 ], [ 0.35, 0.1 ], [ 0.7, 1.7 ], [ 1, 3.1 ], [ 1.25, 4.7 ], [ 1.8, 5.2 ] ], u), keys([ [ 0, -0.06 ], [ 0.6, 0.08 ], [ 1, 0.1 ], [ 1.25, -0.24 ], [ 1.8, -0.3 ] ], u)),
		handL: keys([ [ 0, [ -0.05, 0.62, -0.2 ] ], [ 0.5, [ -0.04, 1.1, -0.18 ] ], [ 0.8, [ -0.06, 0.95, -0.3 ] ], [ 1.2, [ -0.17, 0.5, 0.1 ] ], [ 1.8, [ -0.17, 0.5, 0 ] ] ], u),
		footR: keys([ [ 0, [ 0.05, 0.04, 0.05 ] ], [ 0.5, [ 0.04, 0, 0.12 ] ], [ 1, [ 0.04, 0.02, 0.16 ] ], [ 1.4, [ 0.05, 0.1, 0 ] ], [ 1.8, [ 0.07, 0, -0.14 ] ] ], u), footL: keys([ [ 0, [ -0.05, 0, -0.06 ] ], [ 0.45, [ -0.05, 0.12, -0.16 ] ], [ 0.8, [ -0.05, 0, -0.2 ] ], [ 1.8, [ -0.06, 0, 0.02 ] ] ], u) }),
	// The small boy: leg kick, ball from behind the ear, whole body thrown after it.
	chuck: (u, o) => ({
		hip: [ 0, keys([ [ 0, 0.45 ], [ 0.45, 0.46 ], [ 1, 0.42 ], [ 1.8, 0.4 ] ], u) - (o.low || 0) * 0.12, keys([ [ 0, 0 ], [ 0.5, 0.05 ], [ 1, -0.05 ], [ 1.8, 0 ] ], u) ], jump: keys([ [ 0, 0 ], [ 0.7, 0 ], [ 1, 0.13 ], [ 1.35, 0 ], [ 1.8, 0 ] ], u),
		lean: keys([ [ 0, 0.05 ], [ 0.5, -0.4 ], [ 1, 0.3 ], [ 1.4, 1.1 ], [ 1.8, 0.7 ] ], u), twist: keys([ [ 0, 0 ], [ 0.5, -1 ], [ 1, 0.35 ], [ 1.8, 0.5 ] ], u), look: keys([ [ 0, 0 ], [ 0.5, 0.15 ], [ 1, 0 ], [ 1.8, 0 ] ], u),
		handR: keys([ [ 0, [ 0.1, 0.55, -0.12 ] ], [ 0.45, [ 0.26, 0.74, 0.24 ] ], [ 0.75, [ 0.24, 0.98, 0.16 ] ], [ 1, [ 0.12, 1.08 - (o.low || 0) * 0.45, -0.2 ] ], [ 1.3, [ -0.06, 0.5, -0.34 ] ], [ 1.8, [ -0.1, 0.36, -0.16 ] ] ], u), handL: keys([ [ 0, [ -0.1, 0.55, -0.12 ] ], [ 0.5, [ -0.22, 0.85, -0.26 ] ], [ 1, [ -0.24, 0.6, 0.08 ] ], [ 1.8, [ -0.26, 0.6, 0.16 ] ] ], u),
		footR: keys([ [ 0, [ 0.06, 0, 0.06 ] ], [ 0.7, [ 0.05, 0, 0.12 ] ], [ 1.15, [ 0.06, 0.24, 0.22 ] ], [ 1.8, [ 0.08, 0, -0.16 ] ] ], u), footL: keys([ [ 0, [ -0.06, 0, -0.04 ] ], [ 0.42, [ -0.05, 0.3, -0.2 ] ], [ 0.85, [ -0.05, 0, -0.26 ] ], [ 1.8, [ -0.08, 0, 0.04 ] ] ], u), knees: 0.4 }),
	// Both hands, from between the knees to the sky.
	lob: u => ({
		hip: [ 0, keys([ [ 0, 0.44 ], [ 0.55, 0.32 ], [ 1, 0.478 ], [ 1.8, 0.47 ] ], u), 0.02 ], jump: keys([ [ 0, 0 ], [ 0.7, 0 ], [ 1.05, 0.14 ], [ 1.4, 0 ], [ 1.8, 0 ] ], u), lean: keys([ [ 0, 0.1 ], [ 0.55, 0.75 ], [ 1, -0.15 ], [ 1.8, 0 ] ], u), nod: keys([ [ 0, 0 ], [ 0.55, 0.2 ], [ 1, -0.5 ], [ 1.8, -0.6 ] ], u),
		handR: keys([ [ 0, [ 0.12, 0.6, -0.18 ] ], [ 0.55, [ 0.04, 0.24, 0.02 ] ], [ 0.8, [ 0.05, 0.6, -0.36 ] ], [ 1, [ 0.06, 1.12, -0.12 ] ], [ 1.8, [ 0.16, 1.06, -0.05 ] ] ], u), handL: keys([ [ 0, [ -0.12, 0.6, -0.18 ] ], [ 0.55, [ -0.04, 0.24, 0.02 ] ], [ 0.8, [ -0.05, 0.6, -0.36 ] ], [ 1, [ -0.06, 1.12, -0.12 ] ], [ 1.8, [ -0.16, 1.06, -0.05 ] ] ], u),
		footR: [ 0.1, 0, 0 ], footL: [ -0.1, 0, 0 ], knees: 0.6 })
};

// len: ground covered in two steps, as a fraction of body height. on: the part of that time one foot is down.
const gait = k => ({ len: mix(0.74, 1.3, k), on: mix(0.56, 0.31, k) });
export const stride = speed => gait(cl(speed)).len;
export const POSES = {
	stand: (t, o = {}) => ({ hip: [ 0, 0.478 + s(t * 2) * 0.002, 0 ], lean: 0.04, look: (o.look || 0) + s(t * 0.7) * 0.15, handR: [ 0.16, 0.415 + s(t * 2) * 0.004, -0.035 ], handL: [ -0.16, 0.415, -0.035 ], footR: [ 0.075, 0, 0 ], footL: [ -0.075, 0, 0.01 ] }),
	hips: t => ({ hip: [ 0.012, 0.476, 0 ], lean: 0.02, look: s(t * 0.8) * 0.3, handR: [ 0.135, 0.5, -0.02 ], handL: [ -0.135, 0.5, -0.02 ], footR: [ 0.09, 0, 0 ], footL: [ -0.09, 0, -0.03 ], elbow: [ 1, 0, 0.3 ] }),
	ready: t => ({ hip: [ s(t * 3) * 0.008, 0.375, 0.05 ], lean: 0.62, nod: 0.14, palm: [ 0, 0.5, -0.8 ], handR: [ 0.12, 0.3, -0.16 ], handL: [ -0.12, 0.3, -0.16 ], footR: [ 0.14, 0, 0 ], footL: [ -0.14, 0, 0 ], knees: 0.5 }),
	squat: t => ({ hip: [ 0, 0.24, 0.05 ], lean: 0.5, nod: 0.12, palm: [ 0, 0.6, -0.8 ], handR: [ 0.06, 0.22 + s(t * 4) * 0.006, -0.24 ], handL: [ -0.06, 0.22 + s(t * 4) * 0.006, -0.24 ], footR: [ 0.12, 0, 0 ], footL: [ -0.12, 0, 0 ], knees: 0.9 }),
	// ph: one full turn is two steps. While a foot is on the ground it moves back exactly as fast as the
	// body moves forward (see `stride`), so it does not slide.
	run: (ph, speed = 1) => {
		const k = cl(speed), g = gait(k), arms = 0.35 + 0.65 * k;
		const leg = p => {
			p = ((p / 6.28319) % 1 + 1) % 1; const a = g.on * g.len / 2;
			if (p < g.on) { const u = p / g.on, up = cl((u - 0.55) / 0.45) ** 1.5 * 0.85, heel = cl(1 - u / 0.18) * 0.28; return [ 0, Math.sin(up) * 0.09, -a + 2 * a * u - 0.09 * (1 - Math.cos(up)) - 0.04 * Math.sin(up), heel - up ]; }
			const u = (p - g.on) / (1 - g.on), e = ease(u); return [ 0, Math.sin(0.85) * 0.09 * (1 - e) + Math.sin(Math.PI * u ** 0.8) * mix(0.03, 0.17, k), mix(a - 0.06, -a, e), mix(-0.85, 0.28, ease(cl(u * 1.15))) - Math.sin(Math.PI * cl(u * 1.6)) * 0.5 * k ];
		};
		const r = leg(ph), l = leg(ph + Math.PI), w = (ph / 6.28319 - g.on / 2) * 6.28319, c = co(w);
		return { hip: [ co(w) * 0.008, mix(0.462, 0.448, k) - co(2 * w) * 0.014 * (0.4 + k), 0 ], lean: 0.05 + 0.2 * k, nod: 0.1 * k, twist: -s(w) * 0.22 * arms, side: c * 0.03, curl: 0.8,
			handR: [ 0.115, 0.52 + 0.07 * Math.max(0, s(w)) * k - (1 - k) * 0.07, 0.17 * -s(w) * arms - 0.05 ], handL: [ -0.115, 0.52 + 0.07 * Math.max(0, -s(w)) * k - (1 - k) * 0.07, 0.17 * s(w) * arms - 0.05 ],
			footR: [ 0.045, r[1], r[2], r[3] ], footL: [ -0.045, l[1], l[2], l[3] ], elbow: [ 0.5, -0.4, 0.9 ], free: 1 };
	},
	// u: 0 = last stride, 1 = ball leaves the hand, up to 1.8 = follow through. One action for each kind of bowler.
	bowl: (u, o = {}) => (o.style === "left" ? mirror(BOWL.fast(u, o)) : (BOWL[o.style] || BOWL.fast)(u, o)),
	throw: u => ({ curlR: u < 0.4 ? 0.7 : 0.2, hip: [ 0, 0.44, 0 ], lean: keys([ [ 0, -0.1 ], [ 0.45, 0.25 ], [ 1, 0.3 ] ], u), twist: keys([ [ 0, -0.7 ], [ 0.45, 0.4 ], [ 1, 0.3 ] ], u),
		handR: keys([ [ 0, [ 0.22, 0.85, 0.2 ] ], [ 0.35, [ 0.16, 1.05, -0.05 ] ], [ 0.6, [ 0.02, 0.7, -0.32 ] ], [ 1, [ 0.05, 0.5, -0.15 ] ] ], u), handL: keys([ [ 0, [ -0.12, 0.8, -0.28 ] ], [ 0.45, [ -0.2, 0.62, -0.1 ] ], [ 1, [ -0.2, 0.55, 0 ] ] ], u), footL: keys([ [ 0, [ -0.08, 0.07, 0.02 ] ], [ 0.4, [ -0.08, 0, -0.22 ] ], [ 1, [ -0.08, 0, -0.2 ] ] ], u), footR: [ 0.08, 0, 0.13 ] }),
	// The ball safely in both hands, and later turned over in one hand while everybody waits.
	gather: t => ({ curl: 0.6, hip: [ 0, 0.455, 0 ], lean: 0.16, nod: -0.05, handR: [ 0.045, 0.62, -0.2 ], handL: [ -0.045, 0.62, -0.2 ], footR: [ 0.1, 0, 0.04 ], footL: [ -0.1, 0, -0.08 ] }),
	keep: t => ({ curlR: 0.6, hip: [ 0.01, 0.474, 0 ], lean: 0.05, look: s(t * 0.9) * 0.2, handR: [ 0.12, 0.56 + s(t * 3.1) * 0.02, -0.2 ], handL: [ -0.14, 0.5, -0.02 ], footR: [ 0.09, 0, 0 ], footL: [ -0.08, 0, -0.04 ], elbow: [ 0.8, -0.5, 0.4 ] }),
	// y: how high the ball is taken, as a fraction of body height.
	take: (y = 0.6) => { const low = cl((0.62 - y) / 0.6); return { palm: [ 0, mix(0.2, 0.7, low), -1 ], curl: 0.4, hip: [ 0, mix(0.47, 0.27, low), mix(0, 0.06, low) ], lean: mix(-0.05, 0.75, low), nod: mix(-0.25, 0.25, low), handR: [ 0.05, Math.max(0.04, y), mix(-0.16, -0.24, low) ], handL: [ -0.05, Math.max(0.04, y), mix(-0.16, -0.24, low) ], footR: [ 0.12, 0, 0 ], footL: [ -0.1, 0, -0.06 ], knees: 0.5 }; },
	oneHand: (y = 0.6) => { const low = cl((0.62 - y) / 0.6); return { hip: [ 0.02, mix(0.46, 0.3, low), 0 ], lean: mix(0.05, 0.6, low), side: -0.25, handR: [ 0.26, Math.max(0.05, y), -0.16 ], handL: [ -0.3, 0.75, 0.05 ], footR: [ 0.19, 0, -0.05 ], footL: [ -0.13, 0, 0.06, 0.3 ], knees: 0.4 }; },
	dig: t => ({ hip: [ 0, 0.25, 0.1 ], lean: 1.05, nod: -0.1 + s(t * 3) * 0.1, handR: [ 0.06, -0.02 + s(t * 7) * 0.035, -0.27 + s(t * 5) * 0.05 ], handL: [ -0.12, 0.2, -0.12 ], footR: [ 0.12, 0, 0.02 ], footL: [ -0.12, 0, 0.06 ], knees: 0.9 }),
	// Full stretch to the right, then flat on the ground, then up again. y: how high the ball is.
	dive: (u, y = 0.3) => ({ hip: [ 0, keys([ [ 0, 0.47 ], [ 0.5, 0.47 ], [ 0.7, 0.27 ], [ 0.82, 0.25 ], [ 1, 0.43 ] ], u), keys([ [ 0, 0 ], [ 0.5, 0 ], [ 0.72, 0.08 ], [ 1, 0.02 ] ], u) ],
		roll: keys([ [ 0, 0.25 ], [ 0.2, 1.25 - y * 0.35 ], [ 0.34, 1.5 ], [ 0.5, 1.46 ], [ 0.66, 0.62 ], [ 0.78, 0 ], [ 1, 0 ] ], u), jump: keys([ [ 0, 0 ], [ 0.16, 0.1 + y * 0.16 ], [ 0.34, 0 ], [ 1, 0 ] ], u),
		side: keys([ [ 0, -0.2 ], [ 0.25, 0.15 ], [ 0.6, 0 ], [ 1, 0 ] ], u), lean: keys([ [ 0, 0.1 ], [ 0.45, 0 ], [ 0.7, 0.75 ], [ 0.82, 0.85 ], [ 1, 0.25 ] ], u), nod: keys([ [ 0, -0.2 ], [ 0.4, -0.35 ], [ 0.75, 0.1 ], [ 1, 0.05 ] ], u), knees: 0.6, curl: 0.35,
		handR: keys([ [ 0, [ 0.2, 0.75, -0.2 ] ], [ 0.18, [ 0.1, 1.24, -0.1 ] ], [ 0.5, [ 0.06, 1.2, -0.08 ] ], [ 0.68, [ 0.2, 0.22, -0.22 ] ], [ 0.82, [ 0.15, 0.1, -0.28 ] ], [ 1, [ 0.15, 0.45, -0.15 ] ] ], u), handL: keys([ [ 0, [ -0.1, 0.7, -0.2 ] ], [ 0.18, [ -0.02, 1.16, -0.16 ] ], [ 0.45, [ -0.1, 0.9, -0.24 ] ], [ 0.68, [ -0.12, 0.42, -0.24 ] ], [ 0.82, [ -0.1, 0.24, -0.2 ] ], [ 1, [ -0.15, 0.42, -0.1 ] ] ], u),
		footR: keys([ [ 0, [ 0.12, 0, 0 ] ], [ 0.25, [ 0.05, 0.02, 0.16 ] ], [ 0.5, [ 0.05, 0.02, 0.14 ] ], [ 0.7, [ 0.12, 0, -0.02 ] ], [ 1, [ 0.1, 0, 0 ] ] ], u), footL: keys([ [ 0, [ -0.14, 0, 0 ] ], [ 0.25, [ -0.14, 0.12, 0.02 ] ], [ 0.5, [ -0.1, 0.05, 0.1 ] ], [ 0.7, [ -0.1, 0, 0.16 ] ], [ 1, [ -0.1, 0, 0.02 ] ] ], u), free: 1 }),
	appeal: t => ({ palm: [ 0, 0, -1 ], curl: 0.1, hip: [ 0, 0.4 + Math.abs(s(t * 7)) * 0.03, 0.02 ], jump: Math.abs(s(t * 7)) * 0.05, lean: -0.22, nod: -0.2, handR: [ 0.2, 1.04, -0.2 ], handL: [ -0.2, 1.04, -0.2 ], footR: [ 0.15, 0, -0.06 ], footL: [ -0.15, 0, 0.06 ], knees: 0.7 }),
	argue: t => ({ palm: [ 0, 1, 0 ], curl: 0.2, hip: [ 0, 0.475, 0 ], lean: 0.18 + s(t * 5) * 0.05, nod: s(t * 8) * 0.12, tilt: s(t * 3) * 0.12, twist: s(t * 2.5) * 0.2, handR: [ 0.2, 0.68 + Math.max(0, s(t * 8)) * 0.14, -0.22 ], handL: [ -0.2, 0.68 + Math.max(0, -s(t * 8)) * 0.14, -0.22 ], footR: [ 0.09, 0, -0.03 ], footL: [ -0.09, 0, 0.05 ], elbow: [ 0.8, -0.6, 0.3 ] }),
	point: t => ({ curlR: 0.08, hip: [ 0, 0.478, 0 ], lean: 0.08, look: s(t * 4) * 0.2, handR: [ 0.1, 0.8 + s(t * 9) * 0.02, -0.36 ], handL: [ -0.135, 0.5, -0.02 ], footR: [ 0.08, 0, -0.04 ], footL: [ -0.08, 0, 0.04 ], elbow: [ 1, -0.3, 0.3 ] }),
	laugh: t => ({ hip: [ 0, 0.44, 0.04 ], lean: 0.5 + Math.abs(s(t * 8)) * 0.12, nod: -0.25, handR: [ 0.05, 0.52, -0.16 ], handL: [ -0.05, 0.55, -0.16 ], footR: [ 0.1, 0, 0 ], footL: [ -0.1, 0, 0 ], knees: 0.4 }),
	shrug: t => ({ palm: [ 0, 1, -0.3 ], curl: 0.15, hip: [ 0, 0.478, 0 ], lean: -0.05, tilt: 0.2 * s(t * 2), nod: 0.05, handR: [ 0.28, 0.62 + Math.max(0, s(t * 4)) * 0.04, -0.12 ], handL: [ -0.28, 0.62 + Math.max(0, s(t * 4)) * 0.04, -0.12 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 0.6, -0.8, 0.2 ] }),
	// Aeroplane arms, shoulder dance, one fist: nobody celebrates the same way.
	plane: t => ({ hip: [ 0, 0.44, 0 ], lean: 0.25, side: s(t * 3.4) * 0.45, twist: s(t * 3.4) * 0.4, jump: Math.abs(s(t * 6.8)) * 0.05, handR: [ 0.4, 0.78 + s(t * 3.4) * -0.18, 0 ], handL: [ -0.4, 0.78 + s(t * 3.4) * 0.18, 0 ], footR: [ 0.09, Math.max(0, s(t * 6.8)) * 0.1, 0 ], footL: [ -0.09, Math.max(0, -s(t * 6.8)) * 0.1, 0 ], elbow: [ 0.2, -1, 0.1 ] }),
	dance: t => { const k = s(t * 7), l = Math.max(0, k), m = Math.max(0, -k); return { hip: [ k * 0.03, 0.44 + Math.abs(k) * 0.02, 0 ], side: k * 0.18, tilt: -k * 0.2, jump: Math.abs(k) * 0.06, handR: [ 0.2, 1.0 + l * 0.12, -0.08 ], handL: [ -0.2, 1.0 + m * 0.12, -0.08 ], footR: [ 0.09, m * 0.14, -m * 0.1 ], footL: [ -0.09, l * 0.14, -l * 0.1 ], elbow: [ 1, -0.2, 0 ] }; },
	fist: t => ({ curl: 1, hip: [ 0, 0.42 + Math.max(0, s(t * 6)) * 0.04, 0 ], jump: Math.max(0, s(t * 6)) * 0.1, lean: -0.1, nod: -0.25, handR: [ 0.12, 0.92 + Math.max(0, s(t * 6)) * 0.2, -0.12 ], handL: [ -0.17, 0.58, -0.08 ], footR: [ 0.08, 0, 0.04 ], footL: [ -0.08, Math.max(0, s(t * 6)) * 0.12, -0.08 ] }),
	batUp: t => ({ hip: [ 0, 0.47, 0 ], lean: -0.08, nod: -0.2, look: s(t * 1.6) * 0.5, handR: [ 0.17, 1.1 + s(t * 5) * 0.02, -0.06 ], handL: [ -0.17, 0.9 + s(t * 5) * 0.05, -0.1 ], footR: [ 0.09, 0, 0.02 ], footL: [ -0.08, 0, -0.04 ] }),
	cheer: t => ({ curl: 0.95, hip: [ 0, 0.46, 0 ], jump: Math.abs(s(t * 6)) * 0.14, lean: -0.05, nod: -0.2, handR: [ 0.17, 1.08 + s(t * 12) * 0.03, -0.03 ], handL: [ -0.17, 1.08 - s(t * 12) * 0.03, -0.03 ], footR: [ 0.08, 0, 0.02 ], footL: [ -0.08, 0, 0.04 ] }),
	ouch: () => ({ curl: 0.45, hip: [ 0, 0.47, 0 ], lean: 0.12, nod: 0.15, handR: [ 0.085, 0.98, 0 ], handL: [ -0.085, 0.98, 0 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 1, 0.4, -0.3 ] }),
	scold: t => ({ curlR: 0.08, hip: [ 0, 0.478, 0 ], lean: 0.2, nod: 0.2, handR: [ 0.12 + s(t * 9) * 0.03, 0.95 + s(t * 9) * 0.03, -0.2 ], handL: [ -0.14, 0.5, -0.05 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 1, -0.2, 0.2 ] }),
	lean: t => ({ hip: [ 0, 0.47, 0.04 ], lean: 0.28, nod: 0.1, look: s(t * 0.6) * 0.4, handR: [ 0.12, 0.6, -0.2 ], handL: [ -0.12, 0.6, -0.2 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.06 ] }),
	// ---- waiting, watching, arguing ----
	// h: how high the bench is, as a part of body height.
	sit: (t, h = 0.36) => ({ hip: [ 0, h + 0.05, 0.02 ], lean: 0.12 + s(t * 1.3) * 0.02, look: s(t * 0.53) * 0.5, nod: 0.05, handR: [ 0.1, h + 0.1, -0.2 ], handL: [ -0.1, h + 0.1, -0.2 ], footR: [ 0.07, 0.01, -0.27 ], footL: [ -0.07, 0.01, -0.25 ], knees: 0.15, elbow: [ 0.6, -0.5, 0.5 ] }),
	// Hands on knees, looking up the lane.
	knees: t => ({ hip: [ 0, 0.42, 0.06 ], lean: 0.75 + s(t * 1.7) * 0.02, nod: 0.3, look: s(t * 0.6) * 0.2, handR: [ 0.115, 0.29, -0.13 ], handL: [ -0.115, 0.29, -0.13 ], footR: [ 0.13, 0, 0 ], footL: [ -0.13, 0, -0.02 ], knees: 0.4, elbow: [ 1, 0.1, 0.3 ] }),
	clap: (t, slow = 1) => { const k = Math.abs(s(t * 7.5 * slow)) ** 0.6; return { palm: [ -1, 0.1, 0 ], curl: 0.08, hip: [ 0, 0.476, 0 ], lean: 0.04, nod: -0.05, look: s(t * 0.9) * 0.2, handR: [ 0.022 + k * 0.09, 0.72, -0.22 ], handL: [ -0.022 - k * 0.09, 0.72 - k * 0.02, -0.22 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.02 ], elbow: [ 0.8, -0.6, 0.2 ] }; },
	overhead: t => { const k = Math.abs(s(t * 6)) ** 0.6; return { palm: [ -1, 0, 0 ], curl: 0.08, hip: [ 0, 0.476, 0 ], lean: -0.04, nod: -0.1, handR: [ 0.03 + k * 0.12, 1.12 - k * 0.05, -0.1 ], handL: [ -0.03 - k * 0.12, 1.12 - k * 0.05, -0.1 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.03 ], elbow: [ 1, 0.1, 0.1 ] }; },
	// Both arms straight out: a wide.
	wide: t => ({ palm: [ 0, -1, 0 ], curl: 0.05, hip: [ 0, 0.478, 0 ], lean: 0, nod: -0.05, look: 0, handR: [ 0.42, 0.755 + s(t * 3) * 0.004, -0.02 ], handL: [ -0.42, 0.755 - s(t * 3) * 0.004, -0.02 ], footR: [ 0.09, 0, 0 ], footL: [ -0.09, 0, 0 ], elbow: [ 0, -1, 0.2 ] }),
	stretch: t => ({ hip: [ 0, 0.47, 0 ], side: s(t * 1.4) * 0.3, lean: 0, handR: [ 0.05 + s(t * 1.4) * 0.1, 1.14, 0 ], handL: [ -0.05 + s(t * 1.4) * 0.1, 1.14, 0 ], curl: 0.8, footR: [ 0.12, 0, 0 ], footL: [ -0.12, 0, 0 ], elbow: [ 1, 0.2, 0.2 ] }),
	// Rubs the hands together and shifts from foot to foot.
	rub: t => ({ palm: [ -1, 0, 0 ], curl: 0.1, hip: [ s(t * 2.2) * 0.02, 0.468, 0 ], lean: 0.12, nod: 0.1, handR: [ 0.02, 0.6 + s(t * 11) * 0.02, -0.18 ], handL: [ -0.02, 0.6 - s(t * 11) * 0.02, -0.18 ], footR: [ 0.09, 0, 0 ], footL: [ -0.09, 0, 0 ], elbow: [ 0.8, -0.5, 0.3 ] }),
	folded: t => ({ hip: [ 0.012, 0.477, 0 ], lean: -0.02, look: s(t * 0.7) * 0.3, handR: [ -0.06, 0.66, -0.13 ], handL: [ 0.06, 0.63, -0.14 ], curl: 0.6, footR: [ 0.09, 0, 0 ], footL: [ -0.08, 0, -0.03 ], elbow: [ 1, -0.6, 0.1 ] }),
	// Tells a story with one hand.
	chat: t => ({ curlR: 0.15, palm: [ 0, 1, 0 ], hip: [ 0, 0.477, 0 ], lean: 0.06 + s(t * 2.1) * 0.03, nod: s(t * 5) * 0.07, tilt: s(t * 1.7) * 0.1, handR: [ 0.16 + s(t * 3.1) * 0.04, 0.68 + s(t * 4.3) * 0.05, -0.2 ], handL: [ -0.135, 0.5, -0.02 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.02 ], elbow: [ 0.8, -0.6, 0.3 ] }),
	// Chest out, open hands pushing the air. Nobody is hit.
	push: t => { const k = Math.max(0, s(t * 4.2)); return { palm: [ 0, 0, -1 ], curl: 0.1, hip: [ 0, 0.47, -0.02 - k * 0.03 ], lean: 0.02 + k * 0.16, nod: -0.1, handR: [ 0.1, 0.72, -0.16 - k * 0.14 ], handL: [ -0.1, 0.72, -0.16 - k * 0.14 ], footR: [ 0.09, 0, 0.09 ], footL: [ -0.09, 0, -0.1 ], elbow: [ 0.9, -0.5, 0.2 ] }; },
	// Hand on the heart: on my mother's life.
	oath: t => ({ curlR: 0.1, curlL: 0.1, palm: [ -0.3, 0, 1 ], hip: [ 0, 0.478, 0 ], lean: -0.03, nod: -0.12 + s(t * 4) * 0.06, handR: [ -0.03, 0.72, -0.12 ], handL: [ -0.17, 1.0, -0.12 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 0.9, -0.6, 0.1 ] }),
	// Flicks a coin and looks up after it.
	toss: t => { const u = (t % 1.6) / 1.6; return { curlR: 0.7, hip: [ 0, 0.476, 0 ], lean: 0, nod: u < 0.6 ? -0.45 : 0.3, handR: [ 0.08, 0.68 + Math.max(0, 0.12 - u) * 1.2, -0.25 ], handL: [ -0.14, 0.45, -0.04 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 0.7, -0.7, 0.3 ] }; },
	// ---- in the scenes of the season ----
	// Holds something out for you to take.
	give: t => ({ curl: 0.5, palm: [ 0, 0.6, -0.6 ], hip: [ 0, 0.477, 0 ], lean: 0.12, nod: 0.06 + s(t * 3) * 0.04, handR: [ 0.2, 0.72 + s(t * 2.6) * 0.012, -0.29 ], handL: [ -0.14, 0.5, -0.03 ], footR: [ 0.07, 0, -0.05 ], footL: [ -0.08, 0, 0.05 ], elbow: [ 0.5, -0.9, 0.2 ] }),
	// Reads a sheet of paper, held in both hands.
	read: t => ({ curl: 0.6, palm: [ -0.8, 0.2, -0.2 ], hip: [ 0, 0.477, 0 ], lean: 0.02, nod: 0.3 + s(t * 1.1) * 0.03, look: s(t * 2.4) * 0.12, handR: [ 0.115, 0.64, -0.25 ], handL: [ -0.115, 0.64, -0.25 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.02 ], elbow: [ 0.8, -0.7, 0.2 ] }),
	// A bat over the right shoulder, like a man who owns the ground.
	shoulder: t => ({ curlR: 0.9, hip: [ 0.01, 0.477, 0 ], lean: -0.03, nod: -0.06 + s(t * 1.2) * 0.03, handR: [ 0.15, 0.71, -0.15 ], handL: [ -0.135, 0.5, -0.02 ], footR: [ 0.09, 0, 0 ], footL: [ -0.08, 0, -0.03 ], elbow: [ 0.8, -0.8, 0.2 ] }),
	// Something shiny, high over the head.
	lift: t => ({ curl: 0.6, palm: [ -1, 0, 0 ], hip: [ 0, 0.476, 0 ], lean: -0.05, nod: -0.12, handR: [ 0.085, 1.1 + s(t * 3) * 0.02, -0.05 ], handL: [ -0.085, 1.1 + s(t * 3) * 0.02, -0.05 ], footR: [ 0.09, 0, 0 ], footL: [ -0.09, 0, 0.02 ], elbow: [ 1, 0.1, 0.1 ] }),
	// Counts what lies in the open left hand.
	count: t => ({ palm: [ 0, 1, 0 ], curlL: 0.15, curlR: 0.5, hip: [ 0, 0.476, 0 ], lean: 0.1, nod: 0.42, look: -0.1, handL: [ -0.03, 0.62, -0.25 ], handR: [ 0.05, 0.68 + Math.max(0, s(t * 5)) * 0.07, -0.24 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0 ], elbow: [ 0.8, -0.7, 0.2 ] }),
	// Cannot stand still.
	hop: t => { const j = Math.max(0, s(t * 6.5)); return { curl: 0.9, hip: [ 0, 0.45 + j * 0.02, 0 ], jump: j * 0.09, lean: 0.02, nod: -0.1, tilt: s(t * 3.25) * 0.1, handR: [ 0.12, 0.66 + j * 0.05, -0.17 ], handL: [ -0.12, 0.66 + j * 0.05, -0.17 ], footR: [ 0.07, 0, 0 ], footL: [ -0.07, 0, 0 ], elbow: [ 0.9, -0.5, 0.2 ] }; },
	// One hand on the chin.
	think: t => ({ curlR: 0.6, hip: [ -0.012, 0.476, 0 ], lean: 0.05, nod: 0.02, tilt: -0.12 + s(t * 0.9) * 0.05, handR: [ 0.03, 0.785, -0.15 ], handL: [ 0.07, 0.6, -0.15 ], footR: [ 0.09, 0, -0.02 ], footL: [ -0.08, 0, 0.01 ], elbow: [ 0.7, -0.8, 0.1 ] }),
	// Looks at his shoes and pushes a small stone about.
	kick: t => { const k = s(t * 2.3); return { hip: [ -0.014, 0.474, 0 ], lean: 0.08, nod: 0.42, handR: [ 0.12, 0.42, 0.05 ], handL: [ -0.12, 0.42, 0.05 ], footR: [ 0.08, 0.02 + Math.max(0, k) * 0.03, -0.05 - k * 0.09 ], footL: [ -0.07, 0, 0 ] }; },
	wave: t => ({ curlR: 0.05, palm: [ 0, 0, -1 ], hip: [ 0, 0.477, 0 ], lean: 0, tilt: 0.08, handR: [ 0.22 + s(t * 9) * 0.06, 1.08, -0.06 ], handL: [ -0.135, 0.46, -0.03 ], footR: [ 0.08, 0, 0 ], footL: [ -0.08, 0, 0.02 ], elbow: [ 1, -0.2, 0.1 ] }),
	// Holds something dear with both arms.
	hug: t => ({ curl: 0.5, hip: [ 0, 0.476, 0 ], lean: 0.03, tilt: 0.12, nod: 0.08 + s(t * 1.4) * 0.02, handR: [ -0.035, 0.68, -0.15 ], handL: [ 0.035, 0.6, -0.16 ], footR: [ 0.06, 0, 0 ], footL: [ -0.06, 0, 0 ], elbow: [ 0.8, -0.7, 0.1 ] }),
	// Straps on a pad that is really a folded newspaper.
	padUp: t => ({ hip: [ 0, 0.36, 0.09 ], lean: 0.95, nod: 0.25, handR: [ 0.12, 0.2 + s(t * 6) * 0.02, -0.2 ], handL: [ 0.02, 0.17 - s(t * 6) * 0.02, -0.21 ], footR: [ 0.08, 0, -0.14 ], footL: [ -0.09, 0, 0.08 ], knees: 0.3, elbow: [ 0.9, 0, 0.3 ] }),
	ride: () => ({ curl: 0.95, palm: [ 0, -1, 0 ], hip: [ 0, 0.47, 0.06 ], lean: 0.1, handR: [ 0.17, 0.62, -0.26 ], handL: [ -0.17, 0.62, -0.26 ], footR: [ 0.08, 0.15, -0.22 ], footL: [ -0.08, 0.15, -0.22 ], knees: 0.3 })
};
// The clue in a bowler's run-up, laid over the running pose.
export function clueOver(pose, clue, t) {
	const p = { ...pose };
	if (clue === "vest") { p.handR = [ 0.03, 0.6 + s(t * 14) * 0.02, -0.13 ]; p.handL = [ -0.05, 0.56 + s(t * 14) * 0.02, -0.13 ]; }
	if (clue === "sky") { p.nod = -0.75; p.handR = [ 0.1, 0.93, -0.18 ]; }
	if (clue === "sleeve") { p.handR = [ 0.03, 0.6 + s(t * 22) * 0.035, -0.22 ]; p.handL = [ -0.03, 0.6 - s(t * 22) * 0.035, -0.22 ]; }
	if (clue === "shoes") { p.nod = 0.7; p.lean = 0.5; }
	if (clue === "moon") { p.handR = [ 0.16, 1.05, -0.02 ]; p.handL = [ -0.16, 1.05, -0.02 ]; p.nod = -0.3; }
	if (clue === "low") { p.hip = [ 0, 0.33, 0.04 ]; p.lean = 0.7; p.nod = 0.4; }
	if (clue === "wiggle") { p.side = s(t * 13) * 0.35; p.twist = s(t * 13) * 0.5; }
	if (clue === "pads") { p.handR = [ 0.05, 0.62 + s(t * 9) * 0.03, -0.38 ]; p.nod = 0.35; }
	if (clue === "hop") { p.jump = Math.abs(s(t * 9)) * 0.22; }
	return p;
}
