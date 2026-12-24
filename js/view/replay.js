// Remembers where every moving thing was during the last ball, and shows sixes and wickets again
// from a second camera. The game itself stands still meanwhile and is never changed.
import * as THREE from "three";

const N = 9, MAX = 480, V3 = THREE.Vector3;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
// A replay lasts at most LONGEST seconds. The moment itself, SLOW seconds of the ball, plays at SLOW_RATE.
export const LONGEST = 3.4;
const SLOW = 0.6, SLOW_RATE = 0.42;
// Does the straight line from p to q pass through this box?
function crosses(p, q, b) {
	let a = 0, z = 1;
	for (const [ s, e, lo, hi ] of [ [ p.x, q.x, b.x0, b.x1 ], [ p.y, q.y, b.y0 ?? 0, b.y1 ], [ p.z, q.z, b.z0, b.z1 ] ]) {
		const d = e - s; if (Math.abs(d) < 1e-6) { if (s < lo || s > hi) { return false; } continue; }
		const u = (lo - s) / d, v = (hi - s) / d; a = Math.max(a, Math.min(u, v)); z = Math.min(z, Math.max(u, v));
	}
	return a < z;
}
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export class Replay {
	constructor(view) { this.v = view; this.list = []; this.clip = null; this.playing = false; this.pos = new V3(); this.look = new V3(); this.clear(); }
	clear() { this.n = 0; this.t = 0; this.fx = []; this.clip = null; this.marks = {}; }
	// Call after the stumps for this game exist.
	nodes() {
		const v = this.v, out = [], one = (o, owner = null) => out.push({ o, owner });
		this.cast = Object.values(v.people);
		for (const p of this.cast) { one(p.root); one(p.body, p.root); p.body.children.forEach(c => one(c, p.root)); }
		for (const o of [ v.ball, v.blob, ...Object.values(v.bats) ]) { one(o); }
		for (const a of [ v.cow, v.dog ]) { one(a.root); a.root.children.forEach(c => one(c, a.root)); }
		for (const s of [ v.sA, v.sB ]) { s.root.children.forEach(c => one(c)); }
		// A replay sets quaternions. With the usual order, three.js reads a body that looks backwards as x = z = 180 degrees,
		// and everybody who sets only rotation.y afterwards would stay turned round. With Y first, y is the whole turn.
		for (const p of [ ...this.cast, v.cow, v.dog ]) { p.root.rotation.order = "YXZ"; }
		this.list = out; this.data = new Float32Array(out.length * N * MAX); this.moods = new Uint8Array(this.cast.length * MAX); this.times = new Float32Array(MAX);
	}
	effect(run) { if (!this.playing) { this.fx.push([ this.t, run ]); } }
	mark(name) { this.marks[name] ??= this.t; }
	record(dt) {
		if (this.n >= MAX || dt <= 0) { return; }
		// 70 pictures a second are enough, also on a faster screen; so a long ball fits.
		this.t += dt; if (this.n && this.t - this.times[this.n - 1] < 1 / 75) { return; } this.times[this.n] = this.t;
		const d = this.data, base = this.n * this.list.length * N;
		this.list.forEach(({ o, owner }, i) => {
			const k = base + i * N; d[k] = o.visible ? 1 : 0;
			if (owner && !owner.visible) { return; }
			d[k + 1] = o.position.x; d[k + 2] = o.position.y; d[k + 3] = o.position.z;
			d[k + 4] = o.quaternion.x; d[k + 5] = o.quaternion.y; d[k + 6] = o.quaternion.z; d[k + 7] = o.quaternion.w; d[k + 8] = o.scale.x;
		});
		this.cast.forEach((p, i) => { this.moods[this.n * this.cast.length + i] = p.mood; });
		this.n++;
	}
	put(t) {
		let b = 1; while (b < this.n - 1 && this.times[b] < t) { b++; }
		const a = b - 1, u = cl((t - this.times[a]) / Math.max(1e-4, this.times[b] - this.times[a])), L = this.list.length * N, d = this.data;
		this.list.forEach(({ o, owner }, i) => {
			const A = a * L + i * N, B = b * L + i * N; o.visible = d[(u < 0.5 ? A : B)] > 0.5;
			if (owner && !owner.visible) { return; }
			const cut = d[A] < 0.5, w = cut ? 1 : u, m = j => d[A + j] + (d[B + j] - d[A + j]) * w;
			o.position.set(m(1), m(2), m(3));
			qa.fromArray(d, A + 4); qb.fromArray(d, B + 4); o.quaternion.copy(cut ? qb : qa.slerp(qb, u)); o.scale.setScalar(m(8) || 1);
		});
		this.cast.forEach((p, i) => p.setMood(this.moods[a * this.cast.length + i]));
	}
	// Chooses what to show. r is the result of the ball.
	choose(r, game) {
		const b = game.ball, hit = this.marks.hit ?? 0, end = this.t, at = new V3(b.x, b.y, b.z);
		if (r.lesson || this.n < 5) { return; }
		const kind = r.out || (r.boundary && r.why === "end" && r.runs % 6 === 0 && r.runs ? "six" : null);
		if (!kind) { return; }
		const c = { kind: kind === "lost" ? "over" : kind, at, to: end + 0.75, side: Math.sign(b.x) || 1 };
		c.from = kind === "bowled" ? end - 0.75 : kind === "runout" ? end - 1.7 : Math.max(hit - 0.3, end - 2.6);
		c.from = Math.max(0.02, c.from); c.slow = kind === "bowled" ? end - 0.12 : kind === "six" || kind === "over" || kind === "lost" ? hit - 0.05 : end - 0.3;
		if (kind === "bowled") { at.set(0, 0.45, 0); } if (kind === "runout") { at.set(0, 0.5, b.z < -7 ? -15 : 0); }
		this.clip = c;
	}
	get ready() { return !!this.clip && !this.v.reduced; }
	start() {
		this.playing = true; this.clock = this.clip.from; this.real = 0; this.clip.to = Math.min(this.clip.to, this.times[this.n - 1]);
		this.aim(); this.first = true; this.v.lane.mendWindows(); for (const id of this.v.brokenBefore) { this.v.lane.breakWindow(id); }
		this.v.bits.clear(); this.v.trail.clear(); this.v.showLanding(0);
	}
	// Tries the camera on both sides, low and high, and keeps the one where nobody stands in front of the ball.
	aim() {
		const c = this.clip, ball = this.v.ball, ways = [ [ 1, 0 ], [ -1, 0 ], [ 1, 1.3 ], [ -1, 1.3 ] ].map(way => ({ way, cost: way[1] ? 0.6 : way[0] < 0 ? 0.3 : 0 })), p = new V3();
		c.rate = Math.max(0.85, (c.to - c.from - SLOW) / (LONGEST - SLOW / SLOW_RATE));
		for (let i = 0; i <= 24; i++) {
			this.put(c.from + (c.to - c.from) * i / 24); if (!ball.visible) { continue; }
			for (const w of ways) {
				c.way = w.way; const K = this.camera(); p.set(...K.p);
				for (const k of [ ...this.cast, this.v.cow ]) {
					const r = k.root.position, body = k === this.v.cow ? 0.6 : 0.3; if (!k.root.visible || Math.hypot(r.x - p.x, r.z - p.z) < 1.9 || Math.hypot(r.x - K.l.x, r.z - K.l.z) < 0.9) { continue; }
					if (crosses(p, K.l, { x0: r.x - body, x1: r.x + body, y1: 1.5, z0: r.z - body, z1: r.z + body })) { w.cost++; }
				}
				if (this.v.site.props.some(b => crosses(p, K.l, b))) { w.cost += 0.7; }
			}
		}
		c.way = ways.reduce((a, b) => b.cost < a.cost ? b : a).way; c.cost = Math.min(...ways.map(w => w.cost)); c.first = ways[0].cost;
	}
	camera() { const K = this.spot(), [ side, up ] = this.clip.way; K.p[0] *= side; K.p[1] += up; return K; }
	spot() {
		const c = this.clip, at = c.at, ball = this.v.ball.position;
		switch (c.kind) {
			case "six": return { p: [ -3.1, 3.3, -30.8 ], l: ball, f: 48 };
			case "over": return { p: [ -c.side * 3.2, 1.3, cl(at.z + 6, -24, 1) ], l: new V3(ball.x, ball.y > 4 ? 4 + (ball.y - 4) * 0.7 : ball.y, ball.z), f: 54 };
			case "bowled": return { p: [ 1.75, 0.6, -2.9 ], l: new V3(-0.05, 0.55, 0), f: 44 };
			case "runout": return { p: [ 3.3, 1.05, at.z + (at.z < -7 ? 2.6 : -2.6) ], l: at, f: 46 };
			case "window": return { p: [ -c.side * 3.5, 1.9, cl(at.z + 3, -28, 2) ], l: ball, f: 52 };
			default: return { p: [ cl(at.x * 0.4 + (at.x > 0 ? -1.1 : 1.1), -3.6, 3.6), 1.35, cl(at.z - 3.4, -31.2, 3) ], l: ball, f: 48 };
		}
	}
	// Returns false when it is over.
	step(rt, cam) {
		const c = this.clip, near = Math.abs(this.clock - c.slow - 0.18) < SLOW / 2, was = this.clock;
		this.real += rt; this.clock += rt * (near ? SLOW_RATE : c.rate);
		if (this.clock >= c.to) { return false; }
		this.put(this.clock); this.cast.forEach(p => p.live(rt));
		for (const [ t, run ] of this.fx) { if (t > was && t <= this.clock) { run(); } }
		const dt = this.clock - was; this.v.bits.update(dt);
		const K = this.camera(), want = K.l.clone(); if (want.y < 0.35) { want.y = 0.35; }
		if (this.first) { this.look.copy(want); this.first = false; } else { this.look.lerp(want, 1 - Math.exp(-rt * 12)); }
		cam.position.set(...K.p); cam.lookAt(this.look); if (cam.fov !== K.f) { cam.fov = K.f; cam.updateProjectionMatrix(); }
		if (this.v.ball.visible) { this.v.trail.push(this.v.ball.position, cam.position, this.v.ball.scale.x * 0.036); } else { this.v.trail.clear(); }
		for (const p of this.cast) { if (Math.hypot(p.root.position.x - K.p[0], p.root.position.z - K.p[2]) < 1.9) { p.root.visible = false; } }
		return true;
	}
	stop() {
		this.put(this.times[this.n - 1]); this.playing = false; this.clip = null; this.v.bits.clear(); this.v.trail.clear();
		for (const id of this.v.brokenNow()) { this.v.lane.breakWindow(id); }
	}
}
