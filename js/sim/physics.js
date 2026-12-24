// Flight of a taped tennis ball: gravity, air drag, bounce, roll, and collisions
// with boxes, wires and washing. All callers use the same small step.
import { ALLEYS, BALL_R, END_Z, HALF_W, WASHING, WIRES, WINDOWS, inDrain, inPuddle, wireY } from "./layout.js";
import { DRY } from "./settings.js";
import { hyp } from "./rng.js";

export const G = 9.81;
export const SUB = 1 / 240;
const DRAG = 0.0105;          // per metre

export function windowAt(side, y, z) {
	return WINDOWS.find(w => w.side === side && z < w.z0 && z > w.z1 && y > w.y0 && y < w.y1) || null;
}

// Moves the ball one small step. `hit(kind, data)` is called for each contact.
export function stepBall(b, boxes, hit) {
	const dt = SUB, r = BALL_R, land = b.ground;
	const pz = b.z;
	const sp = hyp(b.vx, b.vy, b.vz);
	const d = Math.max(0, 1 - DRAG * sp * dt);
	b.vx *= d; b.vy *= d; b.vz *= d;
	if (b.curve) { b.vx += b.curve * dt; }
	if (!b.rolling) { b.vy -= G * dt; }
	b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

	if (b.y > b.top) { b.top = b.y; }
	// Ground, and the drain that is a hole in it.
	if (b.y <= r) {
		if (inDrain(b.x, b.z)) { b.y = -0.2; b.vx = b.vy = b.vz = 0; hit("drain", null); return; }
		b.y = r;
		const wet = land.puddles && inPuddle(b.x, b.z);
		if (b.vy < -0.7) {
			const v = -b.vy;
			b.vy = v * land.e * (wet ? 0.35 : 1); const keep = wet ? 0.5 : land.keep; b.vx *= keep; b.vz *= keep;
			b.curve = 0;
			hit("ground", { v, wet });
			b.top = 0;
		} else {
			b.vy = 0; b.rolling = true;
			const h = hyp(b.vx, b.vz), n = Math.max(0, h - (wet ? 9 : land.roll) * dt);
			if (h > 0) { b.vx *= n / h; b.vz *= n / h; }
		}
	} else if (b.y > r + 0.02) { b.rolling = false; }

	for (const o of boxes) {
		if (b.x < o.x0 - r || b.x > o.x1 + r || b.y < o.y0 - r || b.y > o.y1 + r || b.z < o.z0 - r || b.z > o.z1 + r) { continue; }
		// Push out through the nearest face that the ball was moving into.
		let best = null;
		const face = (depth, ax, s) => {
			const v = ax === "x" ? b.vx : ax === "y" ? b.vy : b.vz;
			if (v * s < 0 && (!best || depth < best.depth)) { best = { depth, ax, s }; }
		};
		face(o.x1 + r - b.x, "x", 1); face(b.x - o.x0 + r, "x", -1);
		face(o.y1 + r - b.y, "y", 1); face(b.y - o.y0 + r, "y", -1);
		face(o.z1 + r - b.z, "z", 1); face(b.z - o.z0 + r, "z", -1);
		if (!best) { continue; }
		const { ax, s, depth } = best, key = "v" + ax, vn = Math.abs(b[key]);
		b[ax] += s * depth;
		b[key] = s * vn * o.e;
		if (ax !== "x") { b.vx *= o.k; }
		if (ax !== "y") { b.vy *= o.k; }
		if (ax !== "z") { b.vz *= o.k; }
		if (ax === "y" && s > 0) { b.vx -= Math.sign(b.x) * 0.7; }   // nothing stays on a scooter seat or a cow
		b.rolling = false; b.curve = 0;
		const win = o.tag === "wall" && ax === "x" ? windowAt(o.side, b.y, b.z) : null;
		hit(win && vn > 4.5 ? "window" : "box", { tag: o.tag, id: o.id, v: vn, axis: ax, window: win });
		if (b.gone) { return; }
	}

	// Wires and washing are thin, so test the moment the ball passes their line.
	for (const w of WIRES) {
		if ((pz - w.z) * (b.z - w.z) <= 0 && pz !== b.z && Math.abs(b.x) < HALF_W && Math.abs(b.y - wireY(w, b.x)) < 0.07) {
			b.vx *= 0.3; b.vz *= 0.25; b.vy = -Math.abs(b.vy) * 0.2;
			hit("wire", w);
		}
	}
	const c = WASHING;
	if ((pz - c.z) * (b.z - c.z) <= 0 && pz !== b.z && b.x > c.x0 && b.x < c.x1 && b.y > c.y0 && b.y < c.y1) {
		b.vx *= 0.15; b.vz *= 0.12; b.vy *= 0.2;
		hit("washing", null);
	}
}

export const newBall = (x, y, z, vx, vy, vz) => ({ x, y, z, vx, vy, vz, curve: 0, rolling: false, top: y, gone: false, ground: DRY });

// Runs a copy of the ball forward so the fielders (and the camera) know where it will go.
export function predict(ball, boxes, touched, secs = 7) {
	const b = { ...ball }, path = [];
	let bounces = touched.bounces, high = touched.high, wall = touched.wall, end = null;
	const hit = (kind, d) => {
		if (kind === "ground") { if (b.top > 1 || touched.bounces > 0) { high = true; } bounces++; }
		else if (kind === "window") { end = { kind, window: d.window }; }
		else if (kind === "drain") { end = { kind }; }
		else if (kind === "box") {
			if (d.tag === "end") { end = { kind: "end", full: bounces === 0 && !wall }; }
			else if (d.tag === "gate") { end = { kind: "gate" }; }
			wall = true;
		} else if (kind === "wire") { end = { kind }; }
	};
	const n = Math.round(secs / SUB);
	for (let i = 0; i < n && !end; i++) {
		stepBall(b, boxes, hit);
		const t = (i + 1) * SUB;
		if (!end) { const e = exitOf(b); if (e) { end = { kind: e }; } }
		if (i % 4 === 3 || end) { path.push({ t, x: b.x, y: b.y, z: b.z, bounces, high, wall, v: hyp(b.vx, b.vy, b.vz) }); }
		if (b.rolling && hyp(b.vx, b.vz) < 0.15) { break; }
	}
	if (end) { end.t = path.length ? path[path.length - 1].t : 0; }
	return { path, end };
}

// Has the ball left the lane? Returns how, or null.
export function exitOf(b) {
	if (b.z > 1.2) { return "behind"; }
	if (b.z < END_Z - 0.6) { return "over"; }
	if (Math.abs(b.x) > HALF_W + 0.45) {
		const s = Math.sign(b.x);
		return ALLEYS.some(a => a.side === s && b.z < a.z0 && b.z > a.z1) ? "alley" : "over";
	}
	return null;
}
