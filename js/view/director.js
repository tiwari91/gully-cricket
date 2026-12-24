// The camera, and slow motion. Batting view first; after a hit it follows the ball.
import * as THREE from "three";

const V3 = THREE.Vector3;
const BAT = { p: [ 0.66, 2.5, 4.6 ], l: [ 0.1, 0.62, -8 ], f: 36 };
// When you bowl: behind the bowler, who runs in front of you, and then in front of the end wall, so that a hit comes towards you.
const BOWL = [ { p: [ 1.9, 3.5, -28 ], l: [ 0.1, 0.6, -1 ], f: 21 }, { p: [ 1.5, 3.3, -25 ], l: [ 0.1, 0.66, -1 ], f: 18 }, { p: [ 1, 3, -22 ], l: [ 0.1, 0.7, -0.8 ], f: 13.6 } ];
// 0 while you aim, 1 when the ball leaves the hand, 2 when it reaches the batter: one slow push in.
const bowlView = (u, still) => { const i = Math.min(1, Math.floor(u)), k = still ? 0 : u - i, a = BOWL[still ? 0 : i], b = BOWL[i + 1], m = (p, q) => p.map((v, j) => lerp(v, q[j], k)); return { p: m(a.p, b.p), l: m(a.l, b.l), f: lerp(a.f, b.f, k) }; };
export class Director {
	constructor(view) { this.v = view; this.cam = view.sc.camera; this.pos = new V3(...BAT.p); this.look = new V3(...BAT.l); this.fov = BAT.f; this.scale = 1; this.title = false; this.home = BAT; this.reset(); }
	reset() { this.shot = null; this.deep = this.cut = false; this.shake = 0; this.slowUntil = 0; this.stopUntil = 0; this.real = 0; this.home = this.v.game && this.v.game.side ? bowlView(0) : BAT; if (!this.title) { this.pos.set(...this.home.p); this.look.set(...this.home.l); this.fov = this.home.f; } }
	// Which moment deserves a closer look.
	onEvent(e, game) {
		const at = (x, y, z, dur, slow, back = 3.6, side = 0.5) => { this.shot = { at: new V3(x, y, z), until: this.real + dur, back, side }; this.slowUntil = this.real + slow; };
		if (e.type === "runup") { this.shot = null; this.deep = false; }
		if (e.type === "catch") { at(e.x, 1.1, e.z, 1.9, 0.9); }
		if (e.type === "window") { this.shake = 0.5; at(e.x, e.y, e.z, 2.2, 1.0, 4.4); }
		if (e.type === "result" && e.why === "end" && e.boundary && e.runs >= 6) { this.shake = 0.35; this.slowUntil = this.real + 0.6; }
		if (e.type === "stumps" && e.end === 0 && game.phase !== "live") { this.shake = 0.3; this.slowUntil = this.real + 0.6; }
		if (e.type === "stumps" && e.end === 1) { at(0, 0.7, -15, 1.5, 0.5, 5, 1.9); }
		// Bat on ball: the picture stops for a few frames. Longer for a cleaner hit.
		if (e.type === "hit" && !this.v.reduced) { this.stopUntil = this.real + (e.edge ? 0 : e.label === "Perfect" ? 0.065 : 0.03); }
		if (e.type === "hit" && e.label === "Perfect") { this.shake = 0.22; }
	}
	// Slow motion also starts just before a six or a window that the ball is certain to reach.
	timeScale(game) {
		if (this.real < this.stopUntil) { return 0.02; }
		let want = this.real < this.slowUntil ? 0.32 : 1;
		if (game.phase === "live" && game.live.plan && game.live.plan.end && !game.holder) {
			const e = game.live.plan.end, left = e.t - (game.t - game.live.plan.at);
			if (left < 0.42 && left > 0 && game.t > 0.3 && ((e.kind === "end" && e.full) || e.kind === "window" || e.kind === "over")) { want = 0.34; }
		}
		if (this.v.reduced) { want = Math.max(want, 0.75); }
		this.scale += (want - this.scale) * 0.22;
		return this.scale;
	}
	update(game, rt) {
		this.real += rt;
		const c = this.cam, b = game.ball, k = r => 1 - Math.exp(-rt * r);
		if (game.side) {
			const run = game.phase === "runup" ? ease(cl((game.t - 0.35) / (game.plan.runup - 0.35))) : 0, fly = game.phase === "flight" ? ease(cl(game.t / 0.85)) : 0;
			this.home = bowlView(game.phase === "flight" || (game.swing && game.phase === "live") ? 1 + (game.phase === "live" ? 1 : fly) : run, this.v.reduced);
		}
		let p, l, f = BAT.f, kp = 5, kl = 7;
		if (this.title) {
			const a = this.v.reduced ? 0.6 : this.real * 0.11;
			p = [ 1.9 + Math.sin(a) * 1.3, 2.15 + Math.sin(a * 0.7) * 0.35, 4.6 ]; l = [ -0.9 + Math.sin(a * 0.8) * 0.5, 1.15, -9 ]; f = 47; kp = 1.6; kl = 1.6;
		} else if (this.shot && this.real < this.shot.until && !this.v.reduced) {
			const s = this.shot.at; p = [ s.x * 0.45 + this.shot.side, Math.max(1.5, s.y + 0.7), s.z + this.shot.back ]; l = [ s.x, s.y, s.z ]; f = 40; kp = 5.5; kl = 9;
		} else if (game.side && (game.phase === "live" || game.phase === "dead" || game.phase === "traffic")) { ({ p, l, f } = this.field(game)); kp = 3.4; kl = 7;
		} else if (game.phase === "live" || game.phase === "dead") {
			const run = game.run.dir !== 0 || game.run.runs > 0;
			if (this.v.reduced) { p = [ 0.5, 3.2, 5.4 ]; l = [ b.x * 0.4, 1, Math.min(-7, b.z * 0.6) ]; f = 46; kp = 3; }
			else if (run && game.phase === "live") { p = [ 0.4, 4.3, 4.6 ]; l = [ b.x * 0.35, 0.5, -10.5 + (b.z + 10) * 0.25 ]; f = 43; kp = 3.2; kl = 4; }
			else {
				const z = Math.max(-15, Math.min(BAT.p[2], b.z + 11.5));
				p = [ lerp(0.72, b.x * 0.3, cl(-b.z / 14)), 2.3 + cl(-b.z / 22) * 1.0, z ]; l = [ b.x * 0.92, Math.max(0.5, b.y * 0.86), b.z - 1 ]; f = 42; kp = 3.6; kl = 9;
				if (b.z > -1.2) { l = BAT.l; p = BAT.p; }
			}
		} else if (game.phase === "argue" && this.v.fight) { const F = this.v.fight; p = [ F.x * 0.7 + 0.5, 2.05, F.z + 5.2 ]; l = [ F.x, 0.85, F.z ]; f = 38; kp = 3; kl = 4;
		} else if (game.phase === "traffic") { p = [ 1.1, 2.4, 1.6 ]; l = [ 0.2, 0.7, -12 ]; f = 38; kp = 2.5; kl = 3; }
		else { p = this.home.p; l = this.home.l; f = this.home.f; kp = game.phase === "ready" ? 4 : 9; kl = kp; }
		if (game.side && !this.title && !this.deep && p !== this.home.p && p[2] > -21) { const s = this.shot && this.shot.at; if (s) { p[2] = Math.max(-31, s.z - this.shot.back); } }
		if (this.cut) { this.cut = false; this.pos.set(...p); this.look.set(...l); this.fov = f; }
		this.pos.lerp(new V3(...p), k(kp)); this.look.lerp(new V3(...l), k(kl)); this.fov += (f - this.fov) * k(5);
		c.position.copy(this.pos);
		if (this.shake > 0.01 && !this.v.reduced) { const s = this.shake * 0.05; c.position.x += Math.sin(this.real * 71) * s; c.position.y += Math.sin(this.real * 83) * s; this.shake *= Math.exp(-rt * 7); }
		c.lookAt(this.look);
		if (Math.abs(c.fov - this.fov) > 0.02) { c.fov = this.fov; c.updateProjectionMatrix(); }
	}
	// The ball comes towards the end wall, and the camera walks backwards in front of it.
	field(game) {
		const b = game.ball; if (this.v.reduced || game.phase === "traffic" || b.z > -0.9) { return { p: this.home.p, l: this.home.l, f: this.home.f }; }
		const z = Math.max(-31, Math.min(-20.5, b.z - 9.5)), near = cl((b.z - z) / 3 - 0.4), who = game.live && game.live.chaser, high = who && !game.holder ? ease(cl((b.y - 2.6) / 1.8)) : 0;
		const K = { p: [ lerp(1.2, b.x * 0.35, cl(-b.z / 16)), 3 + cl((-20 - b.z) / 8) * 0.55, z ], l: [ b.x * 0.9, Math.max(0.5, Math.min(3.7, b.y * 0.7)), lerp(z + 6, b.z, near) ], f: 46 };
		// One that comes down behind the camera: cut to the other side, as on TV, and look up at it from there.
		if (high > 0.2 && !this.deep && who.tz < -20 && b.z < who.tz + 7.6) { this.deep = true; this.cut = true; }
		if (this.deep && who) {
			const q = [ who.x * 0.3 + (who.x > 0 ? -1.6 : 1.6), 1.9, who.tz + 8.6 ], far = (o, h) => Math.atan2(h - q[1], Math.max(2.5, Math.hypot(o.x - q[0], o.z - q[2]))), up = far(b, b.y), down = far(who, 0), d = q[2] - who.z;
			return { p: q, l: [ lerp(b.x, who.x, 0.45), q[1] + Math.tan((up + down) / 2) * d, who.z ], f: Math.max(42, Math.min(84, (up - down) * 180 / Math.PI * 1.2 + 8)) };
		}
		if (!high) { return K; }
		// He stands behind the camera still: follow the ball alone.
		if (who.z < z + 2.5) { return { p: K.p, l: K.l.map((v, i) => lerp(v, [ b.x, b.y * 0.93, b.z ][i], high)), f: lerp(46, 52, high) }; }
		// A very high ball: the ball and the one under it stay in the picture together.
		const [ x, y ] = K.p, far = (o, h) => Math.atan2(h - y, Math.max(2, Math.hypot(o.x - x, o.z - z))), up = far(b, b.y), down = far(who, 0), mid = (up + down) / 2, d = Math.max(3, b.z - z);
		return { p: K.p, l: K.l.map((v, i) => lerp(v, [ lerp(b.x, who.x, 0.35), y + Math.tan(mid) * d, z + d ][i], high)), f: lerp(46, Math.max(46, Math.min(80, (up - down) * 180 / Math.PI * 1.22 + 6)), high) };
	}
}
const ease = u => u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u, cl = v => Math.max(0, Math.min(1, v));
