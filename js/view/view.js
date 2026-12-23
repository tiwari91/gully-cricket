// Turns the state of the simulation into moving figures. It only reads the game; it never changes it.
import * as THREE from "three";
import { art, CAST, POSES, SWEET, clueOver, mirror, stride } from "../art/index.js";
import { FAR_STUMPS_Z, PROPS } from "../sim/layout.js";
import { SCOOTER_PATH, onPath } from "../sim/game.js";
import { SHOTS, SWING } from "../sim/batting.js";
import { flightAtZ, lengthName } from "../sim/bowling.js";
import { Bits, Trail } from "./scene.js";
import { Director } from "./director.js";
import { Replay } from "./replay.js";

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

// Seconds from the last stride to the ball leaving the hand, for each action.
const ACTION = { fast: 0.62, left: 0.6, spin: 0.55, chuck: 0.5, lob: 0.6 };
const LENGTH = { SHORT: "#ff9d5c", GOOD: "#fff6d8", FULL: "#7fe3ff" };
const PARTY = { fast: "plane", spin: "fist", mystery: "dance", didi: "fist", Pinky: "dance", Sonu: "plane", Munni: "cheer", Tinku: "dance", Montu: "fist", keeper: "cheer" };
const GLAD = [ "cheer", "plane", "dance", "fist", "batUp" ];
const MOOD = { cheer: "happy", plane: "happy", dance: "happy", fist: "happy", batUp: "happy", laugh: "happy", ouch: "shocked", appeal: "shocked", argue: "angry", scold: "angry", point: "angry", shrug: "sad" };
const KEEP = new Set([ "elbow", "floor", "toeR", "toeL", "palm", "hold", "free", "reach" ]);
// Between two poses, so that nobody jumps from one to the next.
function blend(a, b, u) {
	const o = { ...b };
	for (const k of Object.keys(b)) {
		if (KEEP.has(k)) { continue; }
		if (Array.isArray(b[k])) { const f = a[k] || b[k]; o[k] = b[k].map((v, i) => lerp(f[i] ?? 0, v, u)); } else { o[k] = lerp(a[k] ?? 0, b[k], u); }
	}
	for (const k of [ "roll", "pitch", "jump", "lean", "twist", "side", "nod", "look", "tilt" ]) { if (a[k] && o[k] === undefined) { o[k] = a[k] * (1 - u); } }
	return o;
}

export class View {
	constructor(sc, { reduced = false } = {}) {
		this.sc = sc; this.scene = sc.scene; this.reduced = reduced;
		this.t = 0;
		this.lane = art.lane(); this.scene.add(this.lane.root);
		this.bits = new Bits(this.scene); this.trail = new Trail(this.scene);
		this.people = {};
		for (const k of [ "batter", "partner", "fast", "spin", "mystery", "didi", "keeper", "Pinky", "Sonu", "Munni", "Tinku", "Montu", "aunty", "rider" ]) {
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
		this.words = Object.fromEntries(Object.entries(LENGTH).map(([ k, c ]) => { const w = art.word(k, c); w.visible = false; w.position.y = 0.016; w.scale.set(0.95, 2.3, 1); this.scene.add(w); return [ k, w ]; }));
		this.hints = true; this.dark = 0; this.place = "day"; this.brokenBefore = []; this.replay = new Replay(this);
		// Everything that flies off is remembered, so the replay can throw it again.
		const burst = this.bits.burst.bind(this.bits); this.bits.burst = (...a) => { this.replay.effect(() => burst(...a)); burst(...a); };
		this.prev = {}; this.director = new Director(this);
		this.bx = { x: -0.5, z: -0.85 };
	}
	reset(game) {
		this.lane.mendWindows(); this.trail.clear(); this.ringT = null; this.ballPrev = null;
		for (const k of [ "sA", "sB" ]) { if (this[k]) { this.scene.remove(this[k].root); } }
		this.scene.remove(this.bat); this.bat = art.bat(game.bat); this.scene.add(this.bat);
		this.sA = art.stumps(game.chase.stumps); this.sB = art.stumps(game.chase.stumps); this.sB.root.position.z = FAR_STUMPS_Z; this.sB.root.rotation.y = Math.PI; this.scene.add(this.sA.root, this.sB.root);
		for (const p of Object.values(this.people)) { p.act = null; p.placed = false; p.feeling = null; p.last = p.from = p.src = null; p.ox = 0; }
		this.bx = { x: -0.5, z: -0.85 }; this.swingFrom = null; this.game = game; this.dark = 0; this.place = game.setting; this.setLight(0); this.replay.clear(); this.replay.nodes();
		this.director.reset();
	}
	setLight(d) { this.sc.setPlace(this.place, d); this.lane.setPlace(this.place, d); art.night(d); this.ball.material.emissiveIntensity = 0.35 + (this.place === "evening" ? 0.35 : 0) + d * 1.5; }
	// Shows everybody for one picture, so the graphics card has all of it before the first ball.
	warm(draw) {
		const list = [ ...Object.values(this.people), this.cow, this.dog, this.moving ].map(p => p.root), was = list.map(r => r.visible);
		list.forEach(r => { r.visible = true; }); draw(); list.forEach((r, i) => { r.visible = was[i]; });
	}
	brokenNow() { return this.game ? this.game.broken : []; }
	act(who, pose, dur, delay = 0) { const p = this.people[who]; if (p) { p.act = { pose, t0: this.t + delay, dur }; if (MOOD[pose]) { this.feel(who, MOOD[pose], dur + 0.4, delay); } } }
	feel(who, mood, dur = 1.5, delay = 0) { const p = this.people[who]; if (p) { p.feeling = { mood, from: this.t + delay, to: this.t + delay + dur }; } }
	party(list, dur) { list.forEach(k => this.act(k, PARTY[k] || "cheer", dur, Math.random() * 0.25)); }
	everyoneActs(pose, dur, list) { list.forEach(k => this.act(k, pose, dur, Math.random() * 0.3)); }
	kids(game) { return game.fielders.map(f => f.name); }

	onEvent(e, game) {
		const R = this.replay;
		const b = game.ball, side = [ ...this.kids(game), game.bowler.kind, "keeper" ];
		switch (e.type) {
			case "runup": this.sA.reset(); this.sB.reset(); this.trail.clear(); this.ringT = null; R.clear(); this.brokenBefore = [ ...game.broken ]; break;
			case "release": { const st = game.plan.style, p = this.people[game.bowler.kind]; if (this.ringT === null) { this.ringT = 0; } this.act(game.bowler.kind, "after", ACTION[st] * 0.8); p.handAt = p.handPos(new V3(), st === "left" ? "L" : "R"); break; }
			case "miss": R.mark("hit"); if (Math.abs(e.res.at.x) < 0.5 && Math.random() < 0.6) { this.act("keeper", "appeal", 1, 0.25); this.act(game.bowler.kind, "appeal", 1.1, 0.3); } else { this.feel(game.bowler.kind, "happy", 1.2); } break;
			case "line": this.bits.burst(e.x, 0.03, -19, 9, { colour: "#fffaf0", size: 0.03, speed: 0.9, up: 0.8, life: 0.5, float: true }); break;
			case "splash": this.bits.burst(e.x, 0.04, e.z, 16, { colour: [ "#cfe3ec", "#8fb4c4", "#ffffff" ], size: 0.03, speed: 1.2, up: 2.4, life: 0.6, g: 9 }); break;
			case "dive": this.feel(e.by, "shocked", 0.9); break;
			case "roof": this.kids(game).forEach(k => this.feel(k, "shocked", 1.6)); this.act("aunty", "point", 1.8); break;
			case "roofDrop": this.bits.burst(e.x, e.y, e.z, 8, { colour: "#d9c39c", size: 0.03, speed: 0.6, up: 0.5, life: 0.7 }); break;
			case "powercut": this.everyoneActs("shrug", 1.4, side); break;
			case "traffic": if (e.kind === "cow") { this.act(game.bowler.kind, "shrug", 2.4, 0.3); this.act("keeper", "laugh", 2.2, 0.5); } break;
			case "stop": if (e.dive) { this.feel(e.by, "happy", 1.6); } break;
			case "pitch": this.bits.burst(e.x, 0.03, e.z, 7, { colour: "#e9d7b3", size: 0.022, speed: 0.6, up: 0.7, life: 0.45, float: true }); break;
			case "hit": R.mark("hit"); if (e.q > 0.85) { this.feel("batter", "happy", 2.2, 0.1); this.feel(game.bowler.kind, "shocked", 1.6, 0.1); } this.bits.burst(b.x, b.y, b.z, e.label === "Perfect" ? 12 : 5, { colour: [ "#fff6c9", "#f6a821" ], size: e.label === "Perfect" ? 0.03 : 0.02, speed: 1.8, up: 1.4, life: 0.35 }); break;
			case "bounce": if (e.v > 2) { this.bits.burst(e.x, 0.03, e.z, 6, { colour: "#e9d7b3", size: 0.03, speed: 0.7, up: 0.8, life: 0.5, float: true }); } break;
			case "knock": this.bits.burst(e.x, e.y, e.z, 6, { colour: e.tag === "end" ? "#e8d9b9" : e.tag === "cow" ? "#f3eadb" : "#d9c39c", size: 0.026, speed: 0.9, up: 0.8, life: 0.5 }); if (e.tag === "cow") { this.cowJolt = this.t; } if (e.tag === "balcony") { this.act("aunty", "scold", 3); } break;
			case "window": this.lane.breakWindow(e.id); { const id = e.id; R.effect(() => this.lane.breakWindow(id)); } this.bits.burst(e.x - e.side * 0.1, e.y, e.z, 46, { colour: [ "#d7f1f5", "#a9d5de", "#ffffff" ], size: 0.05, speed: 1.3, up: 1.8, life: 1.5, dir: [ -e.side * 1.6, 0 ], g: 8 }); this.act("aunty", "scold", 4); this.everyoneActs("ouch", 2.4, [ ...side, "partner", "batter" ]); break;
			case "drain": this.bits.burst(e.x, 0.05, e.z, 18, { colour: [ "#5d7a6b", "#3f5348" ], size: 0.035, speed: 0.8, up: 3, life: 0.7, g: 9 }); break;
			case "washing": this.lane.hitWashing(this.t); break;
			case "stumps": (e.end ? this.sB : this.sA).smash(e.end ? 1 : 1); this.bits.burst(0, 0.3, e.end ? FAR_STUMPS_Z : 0, 14, { colour: [ "#c26d47", "#e9d7b3" ], size: 0.03, speed: 1.4, up: 1.8 }); break;
			case "drop": this.act(e.by, "ouch", 1.3); this.act(game.bowler.kind, "argue", 1.6, 0.2); break;
			case "throw": this.act(e.by, "throw", 0.45); break;
			case "result":
				R.choose(e, game);
				if (e.out && e.out !== "window") {
					if (e.out === "over") { this.everyoneActs("laugh", 2.4, side); } else { this.party(side.filter(k => !(e.out === "oneBounce" && k === e.by)), 2.4); }
					const cross = e.out === "oneBounce" || e.out === "runout"; this.act("partner", cross ? "argue" : "ouch", 2.2, 0.2); this.act("batter", cross ? "argue" : e.out === "over" ? "shrug" : "ouch", 2.3, 0.4);
				}
				else if (e.boundary && e.runs >= 6) { this.act("partner", "dance", 2.2); this.act("batter", "batUp", 2, 0.3); this.act(game.bowler.kind, "ouch", 2); this.everyoneActs("shrug", 1.6, this.kids(game)); }
				else if (e.boundary) { this.act("partner", "fist", 1.8); this.feel("batter", "happy", 2); this.act(game.bowler.kind, Math.random() < 0.5 ? "shrug" : "ouch", 1.7); }
				else if (e.wide) { this.act(game.bowler.kind, "argue", 1.2); this.feel("partner", "happy", 1); }
				break;
			case "dog": this.everyoneActs("ouch", 2, side); break;
			case "end": if (e.result !== "lost") { this.act("batter", "batUp", 6); this.act("partner", "dance", 6); this.everyoneActs("shrug", 5, side); } else { this.party(side, 5); this.act("batter", "ouch", 6); } break;
			default: break;
		}
		this.director.onEvent(e, game);
	}

	// k: how far between two simulation steps this frame falls. dt is game time, rt is real time.
	update(game, k, dt, rt) {
		const R = this.replay;
		this.t += dt;
		const t = this.t;
		this.lane.update(t, this.reduced);
		const dk = this.dark + ((game.dark ? 1 : 0) - this.dark) * (1 - Math.exp(-dt * 14)); if (Math.abs(dk - this.dark) > 0.002) { this.dark = dk; this.setLight(dk); }
		this.updateBall(game, k, dt);
		this.updateSide(game, dt);
		this.updateBatters(game, dt);
		this.updateLane(game, dt);
		this.sA.update(dt); this.sB.update(dt); this.bits.update(dt);
		for (const p of Object.values(this.people)) { const f = p.feeling; p.setMood(f && t >= f.from && t < f.to ? f.mood : "calm"); p.live(dt); }
		this.director.update(game, rt, dt);
		// Nobody may stand with their face against the camera.
		const c = this.sc.camera.position;
		for (const p of Object.values(this.people)) { if (Math.hypot(p.root.position.x - c.x, p.root.position.z - c.z) < 2 && c.y < 2.4) { p.root.visible = false; } }
		this.bat.visible = this.people.batter.root.visible;
		if (game.phase === "flight" || game.phase === "live" || (game.phase === "dead" && game.t < 1)) { R.record(dt); }
	}

	placePerson(p, f, dt, face) {
		p.root.visible = true;
		const sp = Math.hypot(f.vx || 0, f.vz || 0);
		this.walk(p, f.x, f.z, f.vz === 4.2 ? 1 : f.vz === 2.6 && !f.vx ? 0.6 : sp / 3.4);
		const want = sp > 0.8 && !p.act ? yawTo(f.vx, f.vz) : yawTo(face.x - f.x, face.z - f.z);
		if (!p.placed) { p.root.rotation.y = want; p.placed = true; }
		turn(p.root, want, 1 - Math.exp(-dt * 11));
		return sp;
	}
	// Moves someone, and turns their legs by exactly the ground they covered.
	walk(p, x, z, speed) {
		const o = p.root.position, d = Math.hypot(x - o.x, z - o.z); o.set(x, 0, z); p.pace = speed;
		if (d < 0.6) { p.phase += d * 2 * Math.PI / (p.height * stride(speed)); }
	}
	// Keeps a foot where it was put down. When the body has moved or turned too far, that foot takes a small step.
	plant(p, pose, dt) {
		const F = p.feet || (p.feet = { R: {}, L: {} }), H = p.height, y = p.root.rotation.y, c = Math.cos(y), s = Math.sin(y), o = p.root.position;
		if (pose.free || pose.roll || pose.pitch || (pose.jump || 0) > 0.01) { F.R.at = F.L.at = null; return pose; }
		const out = { ...pose }, far = (pose.reach || 0.11) * H;
		for (const k of [ "R", "L" ]) {
			const f = pose["foot" + k], S = F[k], other = F[k === "R" ? "L" : "R"], toe = pose["toe" + k] ?? (k === "R" ? -0.12 : 0.12);
			if (f[1] > 0.03) { S.at = null; continue; }
			const wx = o.x + (f[0] * c + f[2] * s) * H, wz = o.z + (-f[0] * s + f[2] * c) * H, yaw = y + toe;
			if (!S.at || Math.hypot(S.at[0] - wx, S.at[1] - wz) > 0.75 * H) { S.at = [ wx, wz, yaw ]; S.go = 0; }
			const off = Math.hypot(S.at[0] - wx, S.at[1] - wz), spin = Math.abs(Math.atan2(Math.sin(yaw - S.at[2]), Math.cos(yaw - S.at[2])));
			if (!S.go && (off > far || spin > 0.6) && !(other.go > 0 && other.go < 0.6 && off < far * 2.2)) { S.go = 0.001; S.from = [ ...S.at ]; }
			let lift = 0;
			if (S.go) { S.go = Math.min(1, S.go + dt / (off > far * 2 ? 0.11 : 0.17)); const u = ease(S.go); S.at = [ lerp(S.from[0], wx, u), lerp(S.from[1], wz, u), S.from[2] + Math.atan2(Math.sin(yaw - S.from[2]), Math.cos(yaw - S.from[2])) * u ]; lift = Math.sin(S.go * Math.PI) * 0.05; if (S.go >= 1) { S.go = 0; } }
			const dx = (S.at[0] - o.x) / H, dz = (S.at[1] - o.z) / H;
			out["foot" + k] = [ dx * c - dz * s, f[1] + lift, dx * s + dz * c, (f[3] || 0) - lift * 5 ]; out["toe" + k] = S.at[2] - y;
		}
		return out;
	}
	actPose(p) {
		const a = p.act; if (!a) { return null; }
		const u = (this.t - a.t0) / a.dur;
		if (u >= 1) { p.act = null; return null; }
		if (u < 0) { return null; }
		if (a.pose === "throw") { return POSES.throw(u); }
		if (a.pose === "after") { return POSES.bowl(1 + u * 0.8, p.bowl); }
		return POSES[a.pose](this.t + p.off);
	}
	updateSide(game, dt) {
		const t = this.t, b = game.ball, ballAt = new V3(b.x, b.y, b.z), live = game.phase === "live", waiting = game.phase === "flight" || game.phase === "runup";
		const home = { x: 0, z: 0 };
		for (const k of [ "fast", "spin", "mystery", "didi", "Pinky", "Sonu", "Munni", "Tinku", "Montu" ]) { this.people[k].root.visible = false; }
		for (const f of game.everyone) {
			const kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind], H = p.height;
			const runup = f.role === "bowler" && game.phase === "runup";
			// The arm, not the body, is in line with the ball.
			// He also runs beside the wicket, not through it.
			const past = runup ? (game.plan.x < 0 ? -0.62 : 0.62) * Math.exp(-(((f.z - FAR_STUMPS_Z) / 0.95) ** 2)) : 0, off = runup ? (game.plan.style === "left" ? -0.17 : 0.17) + past : 0; p.ox = runup ? off : (p.ox || 0) * Math.exp(-dt * 3);
			const v = runup ? { x: f.x + off, z: f.z, vx: 0, vz: (game.plan.speed > 14 ? 4.2 : 2.6) } : { x: f.x + p.ox, z: f.z, vx: f.vx, vz: f.vz };
			if (f.role === "bowler" && game.phase === "ready" && Math.hypot(f.vx, f.vz) < 0.8) { this.face(p, f, home, dt); }
			const sp = this.placePerson(p, v, dt, live || game.phase === "dead" ? ballAt : home);
			if (!f.dive && f !== game.holder) { p.lead = null; }
			let pose = this.actPose(p), src = p.act && pose ? p.act.pose : null;
			if (src && GLAD.includes(src) && sp > 1.2) { pose = { ...POSES.run(p.phase, p.pace), handR: [ 0.2, 1.05, -0.05 ], handL: [ -0.2, 1.05, -0.05 ], elbow: [ 1, 0, 0 ] }; src = "runup"; }
			if (f.dive) {
				// Turn so that the stretch goes the way of the dive, chest towards the batter if possible.
				const D = f.dive; let y = Math.atan2(-D.dz, D.dx), left = false; const fx = -Math.sin(y), fz = -Math.cos(y); if (fx * (0 - f.x) + fz * (0 - f.z) < 0) { y += Math.PI; left = true; }
				p.root.rotation.y = y; pose = POSES.dive(cl(D.t / 0.95), cl(D.y / H)); if (left) { pose = mirror(pose); } p.lead = left ? "L" : "R"; src = "dive";
			} else if (runup) {
				p.lead = null;
				const P = game.plan, dur = ACTION[P.style] * (P.clue === "jog" ? 1.25 : 1), left = P.runup - game.t, u = 1 - left / dur;
				p.bowl = { style: P.style, low: P.clue === "low" ? 1 : 0, high: P.clue === "long" ? 1 : 0, dip: P.clue === "shoes" ? 1 : 0 }; src = u > 0 ? "bowl" : "run";
				p.root.rotation.y = Math.PI;
				if (u > 0) { pose = { ...POSES.bowl(u, p.bowl), reach: 0.42 }; }
				else {
					pose = clueOver(POSES.run(p.phase, p.pace), left > dur ? P.clue : null, t);
					// Uncle ji turns the ball from hand to hand while he walks in.
					if (P.style === "spin" && !P.clue) { const k = Math.sin(t * 9); pose.handR = [ 0.07, 0.6 + Math.max(0, k) * 0.07, -0.2 ]; pose.handL = [ -0.07, 0.6 + Math.max(0, -k) * 0.07, -0.2 ]; }
				}
			} else if (pose) { /* an acted moment */ }
			else if (f === game.holder) { pose = game.last && game.last.out === "oneBounce" ? POSES.oneHand(1.02) : game.last && game.last.out === "caught" ? { ...POSES.cheer(t), jump: 0.02 } : POSES.throw(0.02); }
			else if (f.job === "dig") { pose = POSES.dig(t); }
			else {
				const d = Math.hypot(b.x - f.x, b.z - f.z);
				if (live && b.shown && d < 1.7 && b.y < 2.2 && game.live.chaser === f) { pose = b.y / H > 0.35 && game.live.bounces === 1 && game.rules.oneBounce ? POSES.oneHand(cl(b.y / H, 0.05, 1.12)) : POSES.take(cl(b.y / H, 0.02, 1.12)); }
				else if (sp > 0.6) { pose = POSES.run(p.phase, p.pace); }
				else if (f.role === "keeper" && waiting) { pose = POSES.squat(t); }
				else if (waiting || live) { pose = POSES.ready(t + p.off); }
				else { pose = p.off % 2 < 1 ? POSES.hips(t + p.off) : POSES.stand(t + p.off); }
			}
			this.pose(p, pose, src || (sp > 0.6 ? "run" : f === game.holder ? "hold" : "idle" + (waiting || live)), dt);
		}
		const au = this.people.aunty; au.setPose(this.actPose(au) || POSES.lean(t));
	}
	// Sets a pose, easing out of the last one when the kind of movement changes.
	pose(p, pose, src, dt) {
		if (p.src !== src && p.last && src !== "bowl" && src !== "after") { p.from = p.last; p.mix = 0; } p.src = src;
		if (p.from) { p.mix += dt / 0.14; if (p.mix >= 1) { p.from = null; } else { pose = blend(p.from, pose, ease(p.mix)); } }
		p.last = pose; p.setPose(this.plant(p, pose, dt));
	}
	face(p, f, to, dt) { turn(p.root, yawTo(to.x - f.x, to.z - f.z), 1 - Math.exp(-dt * 6)); }

	updateBatters(game, dt) {
		const p = this.people.batter, q = this.people.partner, R = game.run, H = p.height, t = this.t;
		q.root.visible = p.root.visible = true;
		const run = game.phase === "live" && (R.dir !== 0 || R.runs > 0 || R.atFar) || R.p > 0 || (game.phase === "dead" && R.p > 0);
		// Partner waits at the bowler's end, on the off side.
		const pz = lerp(-14.25, -1.2, R.p), px = lerp(1.7, 1.15, Math.min(1, R.p * 3));
		this.walk(q, px, pz, R.dir ? 1 : 0.4);
		if (R.dir) { turn(q.root, R.dir > 0 ? Math.PI : 0, 1 - Math.exp(-dt * 16)); } else { turn(q.root, R.p > 0.5 ? 0 : Math.PI, 1 - Math.exp(-dt * 8)); }
		const qa = this.actPose(q); this.pose(q, qa || (R.dir ? POSES.run(q.phase, 1) : game.phase === "runup" || game.phase === "flight" ? { ...POSES.stand(t), lean: 0.3, footL: [ -0.08, 0, -0.2 ] } : POSES.stand(t + 3)), qa && q.act ? q.act.pose : R.dir ? "run" : "idle", dt);

		if (run) {
			const x = lerp(this.bx.x, -0.75, Math.min(1, R.p * 4)), z = lerp(this.bx.z, -14.2, R.p);
			this.walk(p, x, z, 1);
			if (R.dir) { turn(p.root, R.dir > 0 ? 0 : Math.PI, 1 - Math.exp(-dt * 16)); } else { turn(p.root, R.p > 0.5 ? Math.PI : 0, 1 - Math.exp(-dt * 8)); }
			const act = this.actPose(p);
			const yaw = p.root.rotation.y, hold = { dir: [ 0.12, -0.5, -0.85 ], face: [ 0, 0, -1 ] };
			this.pose(p, act || (R.dir ? { ...POSES.run(p.phase, 1), hold: { R: hold } } : { ...POSES.stand(t), hold: { R: hold } }), act && p.act ? p.act.pose : R.dir ? "run" : "idle", dt);
			p.root.updateMatrixWorld(true);
			this.batInHand(p, act ? [ 0.2, -0.75, -0.5 ] : hold.dir, yaw);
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
		if (sw) { const at = sw.res.reach || sw.res.at; c = { x: at.x, y: Math.max(0.05, at.y), z: cl(at.z, -2, 0.1) }; const S = SHOTS[sw.shot]; if (sw.res.miss) { c = { x: sw.res.at.x + 0.1, y: Math.max(0.08, sw.res.at.y), z: S.cz }; } want = { x: c.x - (sw.shot === "cut" || sw.shot === "pull" ? 0.72 : 0.46), z: Math.min(-0.8, c.z) + (sw.shot === "cut" || sw.shot === "pull" ? 0.22 : 0.34) }; }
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
		const top = h3.clone().addScaledVector(D3, -0.05), bot = h3.clone().addScaledVector(D3, 0.045);
		const act = (!sw || (game.phase === "dead" && game.t > 0.3 && st > 0.6) || game.phase === "over") && this.actPose(p);
		if (act) { const down = p.act && (p.act.pose === "argue" || p.act.pose === "shrug" || p.act.pose === "ouch"), dir = down ? [ 0.25, -0.9, -0.3 ] : [ 0.2, 0.9, -0.2 ]; this.pose(p, { ...act, hold: { R: { dir, face: [ 0, 0, -1 ] } } }, p.act ? p.act.pose : "act", dt); this.batInHand(p, down ? [ 0.25, -0.9, -0.3 ] : [ 0.2, 0.9, -0.2 ], p.root.rotation.y); return; }
		p.last = null; p.src = null;
		const ang = sw ? SHOTS[sw.shot].angle * Math.PI / 180 : 0, FA = [ Math.sin(ang), 0.05, -Math.cos(ang) ];
		p.setPose(this.plant(p, { hip: [ 0, hip, 0.01 ], lean, twist, nod, look: sw && fl ? 0.05 : 0, side, handR: W(bot.x, bot.y, bot.z), handL: W(top.x, top.y, top.z), footL: [ 0.02, 0, front ], footR: [ -0.02, 0, 0.12 ], toeL: -1.0, toeR: -1.45, hold: { R: { dir: D3.toArray(), face: FA }, L: { dir: D3.toArray(), face: FA } }, knees: 0.9, elbow: [ 0.7, -0.5, 0.2 ], reach: 0.09 }, dt));
		this.setBat(h3, D3, new V3(...FA));
	}
	// The bat in the right hand only. dir points from the grip to the toe, in the body's own directions.
	batInHand(p, dir, yaw) {
		p.root.updateMatrixWorld(true); const c = Math.cos(yaw), s = Math.sin(yaw), w = (x, y, z) => new V3(x * c + z * s, y, -x * s + z * c);
		this.setBat(p.gripPos ? p.gripPos(new V3()) : p.handPos(new V3()), w(...dir), w(0, 0, -1));
	}
	setBat(pos, d, face) {
		const y = d.clone().normalize().negate(), z = face.clone().negate(); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) { z.set(1, 0, 0).addScaledVector(y, -y.x); } z.normalize();
		const x = new V3().crossVectors(y, z);
		this.bat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.bat.position.copy(pos);
	}

	updateBall(game, k, dt) {
		if (game.phase === "runup" && this.ringT === null && game.plan.runup - game.t < 0.28) { this.markLanding(game); }
		const b = game.ball, m = this.ball, cam = this.sc.camera.position;
		const now = new V3(b.x, b.y, b.z);
		if (game.phase === "runup" || game.phase === "ready" || game.phase === "traffic") {
			const p = this.people[game.bowler.kind]; p.root.updateMatrixWorld(true); p.handPos(m.position, game.phase === "runup" && game.plan.style === "left" ? "L" : "R"); m.visible = true; m.scale.setScalar(1.2); this.blob.visible = false; this.lastBall = null; this.fadeRing(dt); return;
		}
		if (game.holder && b.shown) { const f = game.holder, kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind]; p.root.updateMatrixWorld(true); p.handPos(now, p.lead || "R"); }
		m.visible = b.shown && !b.gone;
		const last = this.lastBall && this.lastBall.distanceTo(now) < 3 ? this.lastBall : now;
		m.position.lerpVectors(last, now, game.holder ? 1 : k); this.lastBall = now;
		// Out of the hand and onto its path, without a jump.
		if (game.phase === "flight" && game.t < 0.16) { const p = this.people[game.bowler.kind], w = ease(cl(1 - game.t / 0.16)); if (p.handAt) { const q0 = game.flight.pts[0]; m.position.x += (p.handAt.x - q0[0]) * w; m.position.y += (p.handAt.y - q0[1]) * w; m.position.z += (p.handAt.z - q0[2]) * w; } }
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
		if (this.ringT === null || this.ringT === undefined) { this.showLanding(0); return; }
		this.ringT += dt;
		const a = cl(this.ringT / 0.12), o = cl((this.ringT - 1.25) / 0.3);
		this.showLanding(0.85 * a * (1 - o)); this.ring.scale.setScalar(lerp(0.42, 0.22, cl(this.ringT / 0.5)));
	}
	// Where the ball will land, and whether that is short, good or full. Shown as the arm comes over.
	showLanding(o) {
		this.ring.material.opacity = o; const w = this.landing; for (const [ k, m ] of Object.entries(this.words)) { m.visible = o > 0.01 && this.hints && k === w; m.material.opacity = Math.min(1, o * 1.2); }
	}
	markLanding(game) {
		const b = game.flight.bounce, w = this.landing = lengthName(game.plan.len), m = this.words[w]; this.ringT = 0; this.ring.position.x = b.x; this.ring.position.z = b.z; this.ring.material.color.set(LENGTH[w]);
		// About the same size on screen wherever it lands.
		const far = 4.6 - b.z, wide = far * 0.092; m.scale.set(wide, wide * Math.min(3.6, far * 0.34), 1);
		m.position.x = b.x + (0.34 + wide * 0.5); m.position.z = b.z;
	}
	updateLane(game, dt) {
		const c = game.cow, C = this.cow, t = this.t;
		C.root.position.set(c.x, 0, c.z); turn(C.root, c.walking ? yawTo(Math.sin(c.heading), Math.cos(c.heading)) : C.root.rotation.y, 1 - Math.exp(-dt * 2.5));
		C.update(t, c.walking && game.phase !== "live" && game.phase !== "dead", Math.max(0, 1 - (t - (this.cowJolt ?? -9)) * 0.9));
		const D = game.dog; this.dog.root.visible = D.on;
		if (D.on) { this.dog.root.position.set(D.x, 0, D.z); this.dog.root.rotation.y = D.heading + Math.PI; this.dog.update(t, true, D.has); }
		const T = game.traffic && game.traffic.kind === "scooter" ? game.traffic : null, r = this.people.rider; this.moving.root.visible = r.root.visible = !!T;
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
