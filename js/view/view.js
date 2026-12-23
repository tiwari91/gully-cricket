// Turns the state of the simulation into moving figures. It only reads the game; it never changes it.
import * as THREE from "three";
import { art, CAST, POSES, SWEET, clueOver } from "../art/index.js";
import { FAR_STUMPS_Z, PROPS } from "../sim/layout.js";
import { SCOOTER_PATH, onPath } from "../sim/game.js";
import { SHOTS, SWING } from "../sim/batting.js";
import { flightAtZ } from "../sim/bowling.js";
import { Bits, Trail } from "./scene.js";
import { Director } from "./director.js";

const V3 = THREE.Vector3, lerp = (a, b, u) => a + (b - a) * u, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u);
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
function turn(o, want, k) { let d = want - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * k; }

// Where the hands and blade are at the top of the backswing, at contact, and after it. Blade directions point from grip to toe.
const SWINGS = {
	drive: { d: [ 0.05, -1, -0.16 ], end: { h: [ 0.12, 1.22, -0.5 ], d: [ -0.35, 0.75, -0.55 ] } },
	loft: { d: [ 0.05, -0.93, -0.42 ], end: { h: [ 0.0, 1.42, -0.12 ], d: [ -0.45, 0.35, 0.82 ] } },
	cut: { d: [ 0.94, -0.16, -0.28 ], end: { h: [ 0.42, 1.02, -0.42 ], d: [ 0.1, 0.5, -0.86 ] } },
	pull: { d: [ 0.9, -0.1, -0.42 ], end: { h: [ -0.08, 1.12, -0.36 ], d: [ -0.86, 0.3, 0.3 ] } },
	flick: { d: [ 0.12, -0.97, -0.12 ], end: { h: [ 0.02, 0.98, -0.42 ], d: [ -0.75, 0.25, -0.6 ] } }
};

export class View {
	constructor(sc, { reduced = false } = {}) {
		this.sc = sc; this.scene = sc.scene; this.reduced = reduced;
		this.t = 0;
		this.lane = art.lane(); this.scene.add(this.lane.root);
		this.bits = new Bits(this.scene); this.trail = new Trail(this.scene);
		this.people = {};
		for (const k of [ "batter", "partner", "fast", "spin", "mystery", "keeper", "Pinky", "Sonu", "Munni", "Tinku", "Montu", "aunty", "rider" ]) {
			const p = this.people[k] = art.person(k);
			p.root.visible = false; p.phase = Math.random() * 6; p.act = null; p.off = Math.random() * 10; this.scene.add(p.root);
		}
		const a = this.people.aunty; a.root.visible = true; a.root.position.copy(this.lane.anchors.aunty).x += 0.28; a.root.rotation.y = yawTo(1, 0.45);
		this.cow = art.cow(); this.dog = art.dog(); this.dog.root.visible = false; this.scene.add(this.cow.root, this.dog.root);
		this.moving = art.scooter("#c8472f"); this.moving.root.visible = false; this.scene.add(this.moving.root);
		this.parked = art.scooter("#3fa39a"); const s = PROPS.find(p => p.tag === "scooter"); this.parked.root.position.set((s.x0 + s.x1) / 2, 0, (s.z0 + s.z1) / 2); this.parked.root.rotation.y = 0.05; this.scene.add(this.parked.root);
		this.bat = art.bat(); this.scene.add(this.bat);
		this.ball = art.ball(); this.scene.add(this.ball);
		this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#1c120c", transparent: true, opacity: 0.5, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2; this.scene.add(this.blob);
		this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36), new THREE.MeshBasicMaterial({ color: "#fffbe0", transparent: true, opacity: 0, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.014; this.scene.add(this.ring);
		this.prev = {}; this.director = new Director(this);
		this.bx = { x: -0.5, z: -0.85 };
	}
	reset(game) {
		this.lane.mendWindows(); this.trail.clear(); this.ringT = null; this.ballPrev = null;
		for (const k of [ "sA", "sB" ]) { if (this[k]) { this.scene.remove(this[k].root); } }
		this.sA = art.stumps(game.chase.stumps); this.sB = art.stumps(game.chase.stumps); this.sB.root.position.z = FAR_STUMPS_Z; this.sB.root.rotation.y = Math.PI; this.scene.add(this.sA.root, this.sB.root);
		for (const p of Object.values(this.people)) { p.act = null; p.placed = false; }
		this.bx = { x: -0.5, z: -0.85 }; this.swingFrom = null;
		this.director.reset();
	}
	act(who, pose, dur, delay = 0) { const p = this.people[who]; if (p) { p.act = { pose, t0: this.t + delay, dur }; } }
	everyoneActs(pose, dur, list) { list.forEach(k => this.act(k, pose, dur, Math.random() * 0.3)); }
	kids(game) { return game.fielders.map(f => f.name); }

	onEvent(e, game) {
		const b = game.ball, side = [ ...this.kids(game), game.bowler.kind, "keeper" ];
		switch (e.type) {
			case "runup": this.sA.reset(); this.sB.reset(); this.trail.clear(); this.ringT = null; break;
			case "release": this.ringT = 0; this.ring.position.x = e.bounce.x; this.ring.position.z = e.bounce.z; this.act(game.bowler.kind, "after", 0.38); break;
			case "pitch": this.bits.burst(e.x, 0.03, e.z, 7, { colour: "#e9d7b3", size: 0.022, speed: 0.6, up: 0.7, life: 0.45, float: true }); break;
			case "hit": this.bits.burst(b.x, b.y, b.z, e.label === "Perfect" ? 12 : 5, { colour: [ "#fff6c9", "#f6a821" ], size: e.label === "Perfect" ? 0.03 : 0.02, speed: 1.8, up: 1.4, life: 0.35 }); break;
			case "bounce": if (e.v > 2) { this.bits.burst(e.x, 0.03, e.z, 6, { colour: "#e9d7b3", size: 0.03, speed: 0.7, up: 0.8, life: 0.5, float: true }); } break;
			case "knock": this.bits.burst(e.x, e.y, e.z, 6, { colour: e.tag === "end" ? "#e8d9b9" : e.tag === "cow" ? "#f3eadb" : "#d9c39c", size: 0.026, speed: 0.9, up: 0.8, life: 0.5 }); if (e.tag === "cow") { this.cowJolt = this.t; } if (e.tag === "balcony") { this.act("aunty", "scold", 3); } break;
			case "window": this.lane.breakWindow(e.id); this.bits.burst(e.x - e.side * 0.1, e.y, e.z, 46, { colour: [ "#d7f1f5", "#a9d5de", "#ffffff" ], size: 0.05, speed: 1.3, up: 1.8, life: 1.5, dir: [ -e.side * 1.6, 0 ], g: 8 }); this.act("aunty", "scold", 4); this.everyoneActs("ouch", 2.4, [ ...side, "partner" ]); break;
			case "drain": this.bits.burst(e.x, 0.05, e.z, 18, { colour: [ "#5d7a6b", "#3f5348" ], size: 0.035, speed: 0.8, up: 3, life: 0.7, g: 9 }); break;
			case "washing": this.lane.hitWashing(this.t); break;
			case "stumps": (e.end ? this.sB : this.sA).smash(e.end ? 1 : 1); this.bits.burst(0, 0.3, e.end ? FAR_STUMPS_Z : 0, 14, { colour: [ "#c26d47", "#e9d7b3" ], size: 0.03, speed: 1.4, up: 1.8 }); break;
			case "drop": this.act(e.by, "ouch", 1.3); break;
			case "throw": this.act(e.by, "throw", 0.45); break;
			case "result":
				if (e.out) { this.everyoneActs("cheer", 2.2, e.out === "window" || e.out === "over" ? [] : side.filter(k => !(e.out === "oneBounce" && k === e.by))); if (e.out !== "window") { this.act("partner", "ouch", 2); this.act("batter", "ouch", 2.2, 0.35); } }
				else if (e.boundary) { this.act("partner", "cheer", 2); this.everyoneActs("ouch", 1.6, side.filter(() => Math.random() < 0.5)); }
				break;
			case "dog": this.everyoneActs("ouch", 2, side); break;
			case "end": if (e.result === "won") { this.act("batter", "cheer", 6); this.act("partner", "cheer", 6); this.everyoneActs("ouch", 5, side); } else { this.everyoneActs("cheer", 5, side); this.act("batter", "ouch", 6); } break;
			default: break;
		}
		this.director.onEvent(e, game);
	}

	// k: how far between two simulation steps this frame falls. dt is game time, rt is real time.
	update(game, k, dt, rt) {
		this.t += dt;
		const t = this.t;
		this.lane.update(t, this.reduced);
		this.updateBall(game, k, dt);
		this.updateSide(game, dt);
		this.updateBatters(game, dt);
		this.updateLane(game, dt);
		this.sA.update(dt); this.sB.update(dt); this.bits.update(dt);
		this.director.update(game, rt, dt);
		// Nobody may stand with their face against the camera.
		const c = this.sc.camera.position;
		for (const p of Object.values(this.people)) { if (Math.hypot(p.root.position.x - c.x, p.root.position.z - c.z) < 2 && c.y < 2.4) { p.root.visible = false; } }
		this.bat.visible = this.people.batter.root.visible;
	}

	placePerson(p, f, dt, face) {
		p.root.visible = true;
		const sp = Math.hypot(f.vx || 0, f.vz || 0);
		p.root.position.set(f.x, 0, f.z);
		p.phase += sp * dt * 2 * Math.PI / (p.height * 1.15);
		const want = sp > 0.8 && !p.act ? yawTo(f.vx, f.vz) : yawTo(face.x - f.x, face.z - f.z);
		if (!p.placed) { p.root.rotation.y = want; p.placed = true; }
		turn(p.root, want, 1 - Math.exp(-dt * 11));
		return sp;
	}
	actPose(p) {
		const a = p.act; if (!a) { return null; }
		const u = (this.t - a.t0) / a.dur;
		if (u >= 1) { p.act = null; return null; }
		if (u < 0) { return null; }
		if (a.pose === "throw") { return POSES.throw(u); }
		if (a.pose === "after") { return POSES.bowl(1 + u * 0.8); }
		return POSES[a.pose](this.t + p.off);
	}
	updateSide(game, dt) {
		const t = this.t, b = game.ball, ballAt = new V3(b.x, b.y, b.z), live = game.phase === "live", waiting = game.phase === "flight" || game.phase === "runup";
		const home = { x: 0, z: 0 };
		for (const k of [ "fast", "spin", "mystery", "Pinky", "Sonu", "Munni", "Tinku", "Montu" ]) { this.people[k].root.visible = false; }
		for (const f of game.everyone) {
			const kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind], H = p.height;
			const runup = f.role === "bowler" && game.phase === "runup";
			const v = runup ? { x: f.x + 0.17, z: f.z, vx: 0, vz: (game.plan.speed > 14 ? 4.2 : 2.6) } : f;
			if (f.role === "bowler" && game.phase === "ready" && Math.hypot(f.vx, f.vz) < 0.8) { this.face(p, f, home, dt); }
			const sp = this.placePerson(p, v, dt, live || game.phase === "dead" ? ballAt : home);
			let pose = this.actPose(p);
			if (runup) {
				const left = game.plan.runup - game.t, u = 1 - left / 0.36;
				p.root.rotation.y = Math.PI;
				pose = u > 0 ? POSES.bowl(u, { low: game.plan.clue === "low" ? 1 : 0 }) : clueOver(POSES.run(p.phase, game.plan.speed > 14 ? 1 : 0.6), left > 0.4 ? game.plan.clue : null, t);
			} else if (pose) { /* an acted moment */ }
			else if (f === game.holder) { pose = game.last && game.last.out === "oneBounce" ? POSES.oneHand(1.02) : game.last && game.last.out === "caught" ? { ...POSES.cheer(t), jump: 0.02 } : POSES.throw(0.02); }
			else if (f.job === "dig") { pose = POSES.dig(t); }
			else {
				const d = Math.hypot(b.x - f.x, b.z - f.z);
				if (live && b.shown && d < 1.7 && b.y < 2.2 && game.live.chaser === f) { pose = b.y / H > 0.35 && game.live.bounces === 1 && game.rules.oneBounce ? POSES.oneHand(cl(b.y / H, 0.05, 1.12)) : POSES.take(cl(b.y / H, 0.02, 1.12)); }
				else if (sp > 0.6) { pose = POSES.run(p.phase, sp / 3.4); }
				else if (f.role === "keeper" && waiting) { pose = POSES.squat(t); }
				else if (waiting || live) { pose = POSES.ready(t + p.off); }
				else { pose = p.off % 2 < 1 ? POSES.hips(t + p.off) : POSES.stand(t + p.off); }
			}
			p.setPose(pose);
		}
		const au = this.people.aunty; au.setPose(this.actPose(au) || POSES.lean(t));
	}
	face(p, f, to, dt) { turn(p.root, yawTo(to.x - f.x, to.z - f.z), 1 - Math.exp(-dt * 6)); }

	updateBatters(game, dt) {
		const p = this.people.batter, q = this.people.partner, R = game.run, H = p.height, t = this.t;
		q.root.visible = p.root.visible = true;
		const run = game.phase === "live" && (R.dir !== 0 || R.runs > 0 || R.atFar) || R.p > 0 || (game.phase === "dead" && R.p > 0);
		// Partner waits at the bowler's end, on the off side.
		const pz = lerp(-14.25, -1.2, R.p), px = lerp(1.7, 1.15, Math.min(1, R.p * 3));
		q.root.position.set(px, 0, pz);
		if (R.dir) { q.phase += dt * 6.2 * 5.2 / q.height * 0.95; turn(q.root, R.dir > 0 ? Math.PI : 0, 1 - Math.exp(-dt * 16)); } else { turn(q.root, R.p > 0.5 ? 0 : Math.PI, 1 - Math.exp(-dt * 8)); }
		q.setPose(this.actPose(q) || (R.dir ? POSES.run(q.phase, 1.3) : game.phase === "runup" || game.phase === "flight" ? { ...POSES.stand(t), lean: 0.3, footL: [ -0.08, 0, -0.2 ] } : POSES.stand(t + 3)));

		if (run) {
			const x = lerp(this.bx.x, -0.75, Math.min(1, R.p * 4)), z = lerp(this.bx.z, -14.2, R.p);
			p.root.position.set(x, 0, z);
			if (R.dir) { p.phase += dt * 6.2 * 5.2 / H; turn(p.root, R.dir > 0 ? 0 : Math.PI, 1 - Math.exp(-dt * 16)); } else { turn(p.root, R.p > 0.5 ? Math.PI : 0, 1 - Math.exp(-dt * 8)); }
			const act = this.actPose(p);
			p.setPose(act || (R.dir ? POSES.run(p.phase, 1.35) : POSES.stand(t)));
			p.root.updateMatrixWorld(true);
			const h = p.handPos(new V3()), f = new V3(-Math.sin(p.root.rotation.y), 0, -Math.cos(p.root.rotation.y));
			this.setBat(h, new V3(f.x * 0.75, -0.65, f.z * 0.75), f);
			this.batIdle = null;
			return;
		}
		// At the crease. Work in lane coordinates; the body stands side-on.
		turn(p.root, 0, 1 - Math.exp(-dt * 14));
		const sw = game.swing, fl = game.phase === "flight" || (sw && (game.phase === "live" || game.phase === "dead"));
		const st = sw ? (game.phase === "flight" ? game.t - sw.press : this.swingClock = (this.swingClock || SWING) + dt) : null;
		if (sw && game.phase === "flight") { this.swingClock = st; }
		let want = { x: -0.5, z: -0.85 };
		let c = null;
		if (sw) { const at = sw.res.reach || sw.res.at; c = { x: at.x, y: Math.max(0.05, at.y), z: cl(at.z, -2, 0.1) }; const S = SHOTS[sw.shot]; if (sw.res.miss) { c = { x: sw.res.at.x + 0.1, y: Math.max(0.08, sw.res.at.y), z: S.cz }; } want = { x: c.x - (sw.shot === "cut" || sw.shot === "pull" ? 0.72 : 0.46), z: c.z + (sw.shot === "cut" || sw.shot === "pull" ? 0.22 : 0.34) }; }
		else if (game.phase === "flight" && game.t > game.flight.bounce.t * 0.6) { const a = flightAtZ(game.flight, -1); want = { x: cl(a.x, -0.7, 0.7) - 0.5, z: -0.85 }; }
		const k = 1 - Math.exp(-dt * (sw ? 26 : 7));
		this.bx.x += (cl(want.x, -1.35, 0.35) - this.bx.x) * k; this.bx.z += (want.z - this.bx.z) * k;
		p.root.position.set(this.bx.x, 0, this.bx.z);
		const W = (x, y, z) => [ (x - this.bx.x) / H, y / H, (z - this.bx.z) / H ];
		const lift = game.phase === "runup" ? cl((game.t - game.plan.runup + 0.45) / 0.45) * 0.55 : game.phase === "flight" ? 0.55 + 0.45 * cl(game.t / 0.3) : 0;
		const tap = game.phase === "runup" || game.phase === "ready" ? Math.max(0, Math.sin(t * 5.5)) * 0.03 : 0;
		// Three key moments for hands (h) and blade (d).
		const rest = { h: [ this.bx.x + 0.3, 0.6 + tap, this.bx.z - 0.02 ], d: [ 0.18, -1, -0.12 ] }, back = { h: [ this.bx.x + 0.24, 0.92, this.bx.z + 0.24 ], d: [ 0.25, 0.8, 0.62 ] };
		const L3 = (a, b2, u) => a.map((v, i) => lerp(v, b2[i], u));
		let h = L3(rest.h, back.h, ease(lift)), d = L3(rest.d, back.d, ease(lift)), lean = 0.32, twist = -1.25, nod = 0.1, front = -0.17, hip = 0.455, side = 0;
		if (sw) {
			const S = SWINGS[sw.shot], dl = Math.hypot(...S.d), cd = S.d.map(v => v / dl), ch = [ c.x - cd[0] * SWEET, c.y - cd[1] * SWEET, c.z - cd[2] * SWEET ];
			const end = { h: [ this.bx.x + 0.28 + S.end.h[0], S.end.h[1], this.bx.z + S.end.h[2] ], d: S.end.d };
			const a = cl(st / SWING), z = cl((st - SWING) / 0.24), i = a * a;
			if (st < SWING) { h = L3(back.h, ch, i); d = L3(back.d, cd, i); h[2] += Math.sin(a * Math.PI) * 0.1; }
			else { const o = 1 - (1 - z) * (1 - z); h = L3(ch, end.h, o); d = L3(cd, end.d, o); if (sw.shot === "drive" || sw.shot === "loft" || sw.shot === "flick") { d[2] -= Math.sin(z * Math.PI) * 1.1; } if (sw.shot === "pull") { d[2] -= Math.sin(z * Math.PI) * 1.0; } }
			const low = cl((0.55 - c.y) / 0.5) * (1 - z * 0.6);
			hip = 0.455 - low * 0.075; lean = 0.3 + low * 0.35 - (sw.shot === "loft" ? z * 0.35 : 0); twist = -1.25 + (sw.shot === "cut" ? -0.1 : 0.95) * ease(cl(st / 0.3)); front = sw.shot === "cut" || sw.shot === "pull" ? -0.14 : -0.27; nod = 0.18 - z * 0.3;
		}
		// Keep the grip within reach of the arms, however wild the ball.
		const D3 = new V3(...d).normalize(), h3 = new V3(...h), chest = new V3(this.bx.x + 0.1, H * 0.7, this.bx.z - 0.03), away = h3.clone().sub(chest), far = H * 0.4;
		if (away.length() > far) { h3.copy(chest).addScaledVector(away.normalize(), far); }
		const top = h3.clone().addScaledVector(D3, -0.055), bot = h3.clone().addScaledVector(D3, 0.055);
		const act = !sw && this.actPose(p);
		if (act) { p.setPose(act); p.root.updateMatrixWorld(true); const f = new V3(0, 0, -1); this.setBat(p.handPos(new V3()), new V3(0.2, 0.9, -0.2), f); return; }
		p.setPose({ hip: [ 0, hip, 0.01 ], lean, twist, nod, look: sw && fl ? 0.05 : 0, side, handR: W(bot.x, bot.y, bot.z), handL: W(top.x, top.y, top.z), footL: [ 0.02, 0, front ], footR: [ -0.02, 0, 0.12 ], toeL: -1.0, toeR: -1.45, knees: 0.9, elbow: [ 0.7, -0.5, 0.2 ] });
		const ang = sw ? SHOTS[sw.shot].angle * Math.PI / 180 : 0;
		this.setBat(h3, D3, new V3(Math.sin(ang), 0.05, -Math.cos(ang)));
	}
	setBat(pos, d, face) {
		const y = d.clone().normalize().negate(), z = face.clone().negate(); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) { z.set(1, 0, 0).addScaledVector(y, -y.x); } z.normalize();
		const x = new V3().crossVectors(y, z);
		this.bat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.bat.position.copy(pos);
	}

	updateBall(game, k, dt) {
		const b = game.ball, m = this.ball, cam = this.sc.camera.position;
		const now = new V3(b.x, b.y, b.z);
		if (game.phase === "runup" || game.phase === "ready" || game.phase === "traffic") {
			const p = this.people[game.bowler.kind]; p.root.updateMatrixWorld(true); p.handPos(m.position); m.visible = true; m.scale.setScalar(1.2); this.blob.visible = false; this.lastBall = null; this.fadeRing(dt); return;
		}
		if (game.holder && b.shown) { const f = game.holder, kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind]; p.root.updateMatrixWorld(true); p.handPos(now); }
		m.visible = b.shown && !b.gone;
		const last = this.lastBall && this.lastBall.distanceTo(now) < 3 ? this.lastBall : now;
		m.position.lerpVectors(last, now, game.holder ? 1 : k); this.lastBall = now;
		m.rotation.x -= dt * 14; m.rotation.z += dt * 5;
		// Never let the ball get too small to follow on screen.
		const r = Math.max(0.048, cam.distanceTo(m.position) * 0.0043); this.r = r; m.scale.setScalar(r / 0.036);
		m.position.y = Math.max(m.position.y, r * 0.9);
		this.blob.visible = m.visible && Math.abs(m.position.x) < 4.45; const hgt = m.position.y;
		this.blob.position.set(m.position.x, 0.02, m.position.z); this.blob.scale.setScalar(r * (1.15 + hgt * 0.22)); this.blob.material.opacity = 0.62 / (1 + hgt * 0.35);
		if (m.visible && !game.holder && dt > 0) { this.trail.push(m.position, cam, r); } else if (!m.visible || game.holder) { this.trail.clear(); }
		this.fadeRing(dt);
	}
	fadeRing(dt) {
		if (this.ringT === null || this.ringT === undefined) { this.ring.material.opacity = 0; return; }
		this.ringT += dt;
		const a = cl(this.ringT / 0.12), o = cl((this.ringT - 1) / 0.3);
		this.ring.material.opacity = 0.85 * a * (1 - o); this.ring.scale.setScalar(lerp(0.42, 0.2, cl(this.ringT / 0.5)));
	}
	updateLane(game, dt) {
		const c = game.cow, C = this.cow, t = this.t;
		C.root.position.set(c.x, 0, c.z); turn(C.root, c.walking ? yawTo(Math.sin(c.heading), Math.cos(c.heading)) : C.root.rotation.y, 1 - Math.exp(-dt * 2.5));
		C.update(t, c.walking && game.phase !== "live" && game.phase !== "dead", Math.max(0, 1 - (t - (this.cowJolt ?? -9)) * 0.9));
		const D = game.dog; this.dog.root.visible = D.on;
		if (D.on) { this.dog.root.position.set(D.x, 0, D.z); this.dog.root.rotation.y = D.heading + Math.PI; this.dog.update(t, true, D.has); }
		const T = game.traffic, r = this.people.rider; this.moving.root.visible = r.root.visible = !!T;
		if (T) {
			const at = onPath(SCOOTER_PATH, T.d); this.moving.root.position.set(at.x, 0, at.z);
			const y = yawTo(at.dx, at.dz); if (T.t < 0.05) { this.moving.root.rotation.y = y; } turn(this.moving.root, y, 1 - Math.exp(-dt * 7)); this.moving.update(T.d);
			r.root.position.copy(this.moving.root.position); r.root.rotation.y = this.moving.root.rotation.y; r.root.position.y = 0; r.root.translateZ(0.24); r.setPose(POSES.ride());
		}
	}
	// Screen position of a character's head, for speech bubbles.
	headOf(kind) {
		const p = this.people[kind]; if (!p || !p.root.visible) { return null; }
		const v = new V3(0, p.height * 1.16, 0).add(p.root.position).project(this.sc.camera);
		return v.z < 1 && Math.abs(v.x) < 1.1 ? { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } : null;
	}
}
export { CAST };
