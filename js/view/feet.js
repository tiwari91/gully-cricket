// Feet that stay where they land. Works on plain numbers, so the tests can use it.
const PAD = 0.09, LEG = 0.4303 * 0.992;    // ankle to the ball of the foot, and a straight leg, as parts of body height
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// p: { feet, height }. at: { x, z, yaw } of the body. Gives the pose with feet that hold their place, and hips low enough for the legs to reach.
export function plant(p, pose, at, dt) {
	const F = p.feet || (p.feet = { R: { c: [ 0, 0 ], turn: 0 }, L: { c: [ 0, 0 ], turn: 0 } }), H = p.height, c = Math.cos(at.yaw), s = Math.sin(at.yaw), out = { ...pose };
	const flying = pose.roll || pose.pitch || (pose.jump || 0) > 0.012, far = (pose.reach || (pose.free ? 0.3 : 0.11)) * H; let sink = 0;
	for (const k of [ "R", "L" ]) {
		const f = pose["foot" + k], S = F[k], other = F[k === "R" ? "L" : "R"], r = f[3] || 0, toe = pose["toe" + k] ?? (k === "R" ? -0.12 : 0.12), yaw = at.yaw + toe;
		// The spot that touches the ground: the ball of the foot, a little in front of the ankle.
		const pz = f[2] - PAD * (r < 0 ? Math.cos(r) : 1), wx = at.x + (f[0] * c + pz * s) * H, wz = at.z + (-f[0] * s + pz * c) * H;
		const down = !flying && Math.min(f[1], f[1] + PAD * Math.sin(r)) <= (S.at ? 0.02 : 0.012);
		let lift = 0;
		if (down) {
			if (!S.at || Math.hypot(S.at[0] - wx, S.at[1] - wz) > 0.8 * H) { if (S.at) { S.c = [ 0, 0 ]; } S.at = [ wx + S.c[0], wz + S.c[1], yaw + S.turn ]; S.go = 0; }
			const off = Math.hypot(S.at[0] - wx, S.at[1] - wz), spin = Math.abs(wrap(yaw - S.at[2]));
			if (!S.go && (off > far || spin > (pose.free ? 1.2 : 0.6)) && !(other.go > 0 && other.go < 0.6 && off < far * 2.2)) { S.go = 0.001; S.from = [ ...S.at ]; }
			if (S.go) { S.go = Math.min(1, S.go + dt / (off > far * 2 ? 0.11 : 0.17)); const u = ease(S.go); S.at = [ lerp(S.from[0], wx, u), lerp(S.from[1], wz, u), S.from[2] + wrap(yaw - S.from[2]) * u ]; lift = Math.sin(S.go * Math.PI) * 0.05; if (S.go >= 1) { S.go = 0; } }
			S.c = [ S.at[0] - wx, S.at[1] - wz ]; S.turn = wrap(S.at[2] - yaw);
		} else { S.at = null; S.go = 0; const e = Math.exp(-dt * 16); if (flying) { S.c = [ 0, 0 ]; S.turn = 0; } else { S.c = S.c.map(v => v * e); S.turn *= e; } }
		// In the air a held foot leaves from where it stood.
		const fx = f[0] + (S.c[0] * c - S.c[1] * s) / H, fz = f[2] + (S.c[0] * s + S.c[1] * c) / H;
		out["foot" + k] = [ fx, f[1] + lift, fz, r - lift * 5 ]; out["toe" + k] = toe + S.turn; S.down = down && !S.go;
		if (down && !S.go) { const hip = pose.hip || [ 0, 0.48, 0 ], d2 = (fx - hip[0] - (k === "R" ? 0.062 : -0.062)) ** 2 + (fz - (hip[2] || 0)) ** 2, tall = Math.sqrt(Math.max(0.03, LEG * LEG - d2)); sink = Math.max(sink, hip[1] - 0.012 - (f[1] + 0.04) - tall); }
	}
	if (sink > 0) { const h = pose.hip || [ 0, 0.48, 0 ]; out.hip = [ h[0], h[1] - Math.min(sink, 0.12), h[2] || 0 ]; }
	return out;
}
