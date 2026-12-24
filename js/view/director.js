// The camera, and slow motion. Batting view first; after a hit it follows the ball.
import * as THREE from "three";

const V3 = THREE.Vector3;
const BAT = { p: [ 0.66, 2.5, 4.6 ], l: [ 0.1, 0.62, -8 ], f: 36 };
export class Director {
	constructor(view) { this.v = view; this.cam = view.sc.camera; this.pos = new V3(...BAT.p); this.look = new V3(...BAT.l); this.fov = BAT.f; this.scale = 1; this.title = false; this.reset(); }
	reset() { this.shot = null; this.shake = 0; this.slowUntil = 0; this.stopUntil = 0; this.real = 0; if (!this.title) { this.pos.set(...BAT.p); this.look.set(...BAT.l); this.fov = BAT.f; } }
	// Which moment deserves a closer look.
	onEvent(e, game) {
		const at = (x, y, z, dur, slow, back = 3.6, side = 0.5) => { this.shot = { at: new V3(x, y, z), until: this.real + dur, back, side }; this.slowUntil = this.real + slow; };
		if (e.type === "runup") { this.shot = null; }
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
		let p, l, f = BAT.f, kp = 5, kl = 7;
		if (this.title) {
			const a = this.v.reduced ? 0.6 : this.real * 0.11;
			p = [ 1.9 + Math.sin(a) * 1.3, 2.15 + Math.sin(a * 0.7) * 0.35, 4.6 ]; l = [ -0.9 + Math.sin(a * 0.8) * 0.5, 1.15, -9 ]; f = 47; kp = 1.6; kl = 1.6;
		} else if (this.shot && this.real < this.shot.until && !this.v.reduced) {
			const s = this.shot.at; p = [ s.x * 0.45 + this.shot.side, Math.max(1.5, s.y + 0.7), s.z + this.shot.back ]; l = [ s.x, s.y, s.z ]; f = 40; kp = 5.5; kl = 9;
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
		else { p = BAT.p; l = BAT.l; kp = game.phase === "ready" ? 4 : 9; kl = kp; }
		this.pos.lerp(new V3(...p), k(kp)); this.look.lerp(new V3(...l), k(kl)); this.fov += (f - this.fov) * k(5);
		c.position.copy(this.pos);
		if (this.shake > 0.01 && !this.v.reduced) { const s = this.shake * 0.05; c.position.x += Math.sin(this.real * 71) * s; c.position.y += Math.sin(this.real * 83) * s; this.shake *= Math.exp(-rt * 7); }
		c.lookAt(this.look);
		if (Math.abs(c.fov - this.fov) > 0.02) { c.fov = this.fov; c.updateProjectionMatrix(); }
	}
}
const lerp = (a, b, u) => a + (b - a) * u, cl = v => Math.max(0, Math.min(1, v));
