// The way of the bat: where the hands are and where the blade points, from the backswing over the ball to the end.
// Plain numbers in lane metres (y up, minus z towards the bowler). H is the height of the batter.
export const FOLLOW = 0.36;                // seconds from the ball to the end of the swing
const LOW = 0.38, HIGH = 0.68, CROSS = 0.81, TOP = 0.72, LEAN = 0.78;  // hands at the ball, as a part of body height: never above the chest (or the shoulder for cut and pull)
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), unit = d => { const l = Math.hypot(...d) || 1; return d.map(v => v / l); };

// at: blade direction at the ball, from the grip to the toe. after: [ part of the follow-through, hands from the feet of the batter (x and z in metres, y in H), blade ].
const WAYS = {
	drive: { at: [ 0.12, -1, 0.06 ], after: [ [ 0.3, [ 0.3, 0.58, -0.5 ], [ 0.02, -0.25, -0.97 ] ], [ 0.62, [ -0.06, 0.7, -0.5 ], [ -0.42, 0.68, -0.6 ] ], [ 1, [ -0.24, 0.76, -0.24 ], [ -0.5, 0.42, 0.75 ] ] ] },
	loft: { at: [ 0.1, -0.93, -0.3 ], after: [ [ 0.3, [ 0.28, 0.63, -0.52 ], [ 0, 0.1, -1 ] ], [ 0.62, [ -0.14, 0.7, -0.5 ], [ -0.82, 0.42, -0.4 ] ], [ 1, [ -0.26, 0.8, -0.22 ], [ -0.62, 0.5, 0.6 ] ] ] },
	flick: { at: [ 0.2, -0.97, -0.05 ], after: [ [ 0.35, [ 0.2, 0.54, -0.48 ], [ -0.5, -0.2, -0.84 ] ], [ 0.7, [ -0.05, 0.62, -0.46 ], [ -0.92, 0.25, -0.3 ] ], [ 1, [ -0.16, 0.68, -0.34 ], [ -0.78, 0.4, 0.45 ] ] ] },
	cut: { cross: 1, at: [ 0.95, -0.14, -0.26 ], after: [ [ 0.35, [ 0.34, 0.6, -0.42 ], [ 0.55, -0.1, -0.84 ] ], [ 0.7, [ 0.12, 0.63, -0.5 ], [ -0.35, 0.12, -0.93 ] ], [ 1, [ -0.12, 0.67, -0.44 ], [ -0.8, 0.35, -0.45 ] ] ] },
	pull: { cross: 1, at: [ 0.92, -0.08, -0.38 ], after: [ [ 0.32, [ 0.24, 0.64, -0.46 ], [ 0.25, 0.02, -0.97 ] ], [ 0.62, [ 0, 0.66, -0.48 ], [ -0.78, 0.12, -0.62 ] ], [ 1, [ -0.22, 0.72, -0.26 ], [ -0.72, 0.38, 0.6 ] ] ] }
};
const BACK = [ [ 0.24, 0.65, 0.24 ], [ 0.25, 0.8, 0.62 ] ];

// Hands and blade at the ball, and where the batter stands for it. c is the ball, long the way from the grip to the middle of the blade.
// A high ball meets the blade further up, or a slanted blade. The hands do not go up to the head for it.
export function contact(shot, c, H, long) {
	const W = WAYS[shot]; let d = unit(W.at), s = long, hy;
	if (W.cross) { hy = cl(c.y - d[1] * s, 0.45 * H, CROSS * H); }
	else {
		// Too high for hands at the chest: first the ball meets the blade nearer to the handle, then the blade leans (about 40 degrees), then the hands go a little higher.
		hy = cl(c.y - d[1] * s, LOW * H, HIGH * H); s = cl((hy - c.y) / -d[1], 0.2, long); hy = Math.max(hy, Math.min(c.y + LEAN * s, TOP * H));
	}
	const dy = cl((c.y - hy) / s, -0.98, 0.9), flat = Math.hypot(d[0], d[2]), k = Math.sqrt(1 - dy * dy) / flat; d = [ d[0] * k, dy, d[2] * k ];
	const h = [ c.x - d[0] * s, hy, c.z - d[2] * s ];
	return { h, d, stand: W.cross ? { x: h[0] - 0.32, z: h[2] + 0.32 } : { x: h[0] - 0.36, z: h[2] + 0.34 } };
}
// t: seconds since the key press. meet: seconds from the press to the ball. foot: where the batter stands. from: hands and blade at the press.
export function swingAt(shot, t, meet, hit, foot, H, from) {
	const rel = ([ x, y, z ]) => [ foot.x + x, y * H, foot.z + z ], W = WAYS[shot];
	const mid = [ rel([ 0.34, W.cross ? 0.66 : 0.6, 0.12 ]), W.cross ? [ 0.62, 0.15, 0.75 ] : [ 0.2, -0.35, 0.92 ] ];
	const list = [ [ 0, from ? from.h : rel(BACK[0]), from ? from.d : BACK[1] ], [ meet * 0.6, ...mid ], [ meet, hit.h, hit.d ], ...W.after.map(([ u, h, d ]) => [ meet + u * FOLLOW, rel(h), d ]) ].map(([ q, h, d ]) => [ q, [ ...h, ...unit(d) ] ]);
	const v = spline(list, t); return { h: v.slice(0, 3), d: unit(v.slice(3)) };
}
export const backswing = (foot, H) => ({ h: [ foot.x + BACK[0][0], BACK[0][1] * H, foot.z + BACK[0][2] ], d: BACK[1] });
// A smooth line through all keys, passing exactly through each of them.
function spline(k, t) {
	const n = k.length; if (t <= k[0][0]) { return k[0][1]; } if (t >= k[n - 1][0]) { return k[n - 1][1]; }
	let i = 0; while (t > k[i + 1][0]) { i++; }
	const [ a, A ] = k[i], [ b, B ] = k[i + 1], w = b - a, u = (t - a) / w;
	const slope = (j, c) => { if (j === 0 || j === n - 1) { return 0; } const p = k[j - 1], q = k[j], r = k[j + 1], m1 = (q[1][c] - p[1][c]) / (q[0] - p[0]), m2 = (r[1][c] - q[1][c]) / (r[0] - q[0]), w1 = r[0] - q[0], w2 = q[0] - p[0]; return (m1 * w1 + m2 * w2) / (w1 + w2); };
	const u2 = u * u, u3 = u2 * u; return A.map((v, c) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * w * slope(i, c) + (3 * u2 - 2 * u3) * B[c] + (u3 - u2) * w * slope(i + 1, c));
}
