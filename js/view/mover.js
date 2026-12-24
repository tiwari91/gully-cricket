// How a body moves. The simulation says where somebody has to be; here a real body goes there: it slows down,
// turns, and only then runs the other way. People face where they run. Below about 1 m/s they may step
// sideways or backwards, and then their legs step that way too. Plain numbers only, so the tests can use it.
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), GAIN = 6, PUSH = 26, TURN = 10, SLOW = 0.9;

export const mover = (x, z, yaw) => ({ x, z, yaw, vx: 0, vz: 0, spin: 0, speed: 0, along: 0, gone: 0 });
// to: { x, z, vx, vz } wanted place and speed. yaw: where to look when standing. cap: fastest speed, in m/s.
export function moveBody(m, to, yaw, dt, cap = 7) {
	m.gone = 0;
	for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) { step(m, to, yaw, Math.min(left, 1 / 60), cap); }
	m.speed = Math.hypot(m.vx, m.vz); m.along = -m.vx * Math.sin(m.yaw) - m.vz * Math.cos(m.yaw);
	return m;
}
function step(m, to, yaw, dt, cap) {
	let wx = (to.vx || 0) + (to.x - m.x) * GAIN, wz = (to.vz || 0) + (to.z - m.z) * GAIN, w = Math.hypot(wx, wz);
	if (w > cap) { wx *= cap / w; wz *= cap / w; w = cap; }
	const v = Math.hypot(m.vx, m.vz), face = v > SLOW ? yawTo(m.vx, m.vz) : w > SLOW ? yawTo(wx, wz) : yaw;
	const spin = cl(wrap(face - m.yaw) * 14, -TURN, TURN); m.spin += (spin - m.spin) * (1 - Math.exp(-dt * 40)); m.yaw += m.spin * dt;
	// Not looking the way he wants to go: he turns first, with small steps.
	if (w > SLOW) { const off = cl((Math.abs(wrap(yawTo(wx, wz) - m.yaw)) - 0.55) / 0.5), k = 1 + (SLOW * 0.9 / w - 1) * off; wx *= k; wz *= k; }
	const ax = wx - m.vx, az = wz - m.vz, a = Math.hypot(ax, az), k = a > PUSH * dt ? PUSH * dt / a : 1;
	m.vx += ax * k; m.vz += az * k; m.x += m.vx * dt; m.z += m.vz * dt;
	m.gone += (-m.vx * Math.sin(m.yaw) - m.vz * Math.cos(m.yaw)) * dt;
}
// The bowler's run: from where he stands, faster and faster, to the place and the speed of the last stride.
// u: 0 to 1 of the time, T: seconds, a: start, b: end, v: speed at the end. Gives [ place, speed ].
export function runIn(u, T, a, b, v) {
	const D = b - a, e = Math.sign(D) * Math.min(Math.abs(v), 2.7 * Math.abs(D) / T) * T;
	return [ a + D * u * u * (3 - 2 * u) + e * u * u * (u - 1), (D * 6 * u * (1 - u) + e * (3 * u * u - 2 * u)) / T ];
}
// Running legs under an acted upper body: someone who argues on the move still runs properly.
export function onTheMove(run, act) {
	const o = { ...run, lean: run.lean * 0.6 + (act.lean || 0) * 0.45, nod: act.nod || 0, twist: run.twist * 0.4 + (act.twist || 0) * 0.6 };
	for (const k of [ "handR", "handL", "elbow", "palm", "curl", "curlR", "curlL", "tilt", "side", "look" ]) { if (act[k] !== undefined) { o[k] = act[k]; } else if (k === "curl" || k === "elbow") { delete o[k]; } }
	return o;
}
