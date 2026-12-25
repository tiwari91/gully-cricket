// Turns the state of the simulation into moving figures. It only reads the game; it never changes it.
import * as THREE from "three";
import { art, CAST, POSES, SWEET, clueOver, mirror, stride } from "../art/index.js";
import { FAR_STUMPS_Z } from "../sim/layout.js";
import { SITES } from "../sim/sites.js";
import { SCOOTER_PATH, onPath } from "../sim/game.js";
import { SHOTS, SWING } from "../sim/batting.js";
import { RELEASE_Z, armOf, flightAtZ, lengthName } from "../sim/bowling.js";
import { TEAM } from "../sim/team.js";
import { Bench, idle } from "./life.js";
import { Aim } from "./aim.js";
import { Bits, Trail } from "./scene.js";
import { Director } from "./director.js";
import { Replay } from "./replay.js";
import { plant } from "./feet.js";
import { mover, moveBody, onTheMove, runIn, wrap, yawTo } from "./mover.js";
import { FOLLOW, backswing, contact, swingAt } from "./swing.js";

const V3 = THREE.Vector3, lerp = (a, b, u) => a + (b - a) * u, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u);
function turn(o, want, k) { let d = want - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * k; }

// Seconds from the last stride to the ball leaving the hand, for each action.
const ACTION = { fast: 0.62, left: 0.6, spin: 0.55, chuck: 0.5, lob: 0.6 };
// Where a bowler starts: no further back than a person can run in the time.
const markOf = k => Math.max(armOf(k).from - 0.2, RELEASE_Z - 4.3 * armOf(k).runup);
// The hands sit this much higher on the handle than its middle.
const HIGH = 0.04;
const pickOf = (list, n) => list[(Math.imul(n, 2654435761) >>> 11) % list.length];
const LENGTH = { SHORT: "#ff9d5c", GOOD: "#fff6d8", FULL: "#7fe3ff" };
const PARTY = { fast: "plane", spin: "fist", mystery: "dance", didi: "fist", Pinky: "dance", Sonu: "plane", Munni: "cheer", Tinku: "dance", Montu: "fist", keeper: "cheer" };
const GLAD = [ "cheer", "plane", "dance", "fist", "batUp" ];
const MOOD = { cheer: "happy", plane: "happy", dance: "happy", fist: "happy", batUp: "happy", laugh: "happy", ouch: "shocked", appeal: "shocked", argue: "angry", scold: "angry", point: "angry", shrug: "sad" };
const KEEP = new Set([ "elbow", "floor", "toeR", "toeL", "palm", "hold", "free", "reach" ]);
// Between two poses, so that nobody jumps from one to the next.
function blend(a, b, u) {
	const o = { ...b };
	for (const k of Object.keys(b)) {
		if (KEEP.has(k) || b[k] === undefined) { continue; }
		if (Array.isArray(b[k])) { const f = a[k] || b[k]; o[k] = b[k].map((v, i) => lerp(f[i] ?? 0, v, u)); } else { o[k] = lerp(a[k] ?? 0, b[k], u); }
	}
	for (const k of [ "roll", "pitch", "jump", "lean", "twist", "side", "nod", "look", "tilt" ]) { if (a[k] && o[k] === undefined) { o[k] = a[k] * (1 - u); } }
	return o;
}

export class View {
	constructor(sc, { reduced = false } = {}) {
		this.sc = sc; this.scene = sc.scene; this.reduced = reduced;
		this.t = 0;
		this.places = {}; this.goTo("lane");
		this.bits = new Bits(this.scene); this.trail = new Trail(this.scene);
		this.people = {};
		for (const k of [ ...Object.keys(TEAM), "fast", "spin", "mystery", "didi", "keeper", "Pinky", "Sonu", "Munni", "Tinku", "Montu", "aunty", "rider" ]) {
			const p = this.people[k] = art.person(k);
			p.kind = k; p.root.visible = false; p.phase = Math.random() * 6; p.pace = p.gaze = 0; p.act = null; p.off = Math.random() * 10; this.scene.add(p.root);
		}
		const a = this.people.aunty; a.root.visible = true; a.root.rotation.y = yawTo(1, 0.45);
		this.cow = art.cow(); this.dog = art.dog(); this.dog.root.visible = false; this.scene.add(this.cow.root, this.dog.root);
		this.moving = art.scooter("#c8472f"); this.moving.root.visible = false; this.scene.add(this.moving.root);
		this.parked = art.scooter("#3fa39a"); const s = SITES.lane.props.find(p => p.tag === "scooter"); this.parked.root.position.set((s.x0 + s.x1) / 2, 0, (s.z0 + s.z1) / 2); this.parked.root.rotation.y = 0.05; this.scene.add(this.parked.root);
		this.bats = {}; for (const k of Object.keys(TEAM)) { this.bats[k] = art.bat(); this.scene.add(this.bats[k]); } this.aim = new Aim(this.scene); this.bench = new Bench(this);
		this.ball = art.ball(); this.scene.add(this.ball);
		this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: "#1c120c", transparent: true, opacity: 0.5, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2; this.scene.add(this.blob);
		this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36), new THREE.MeshBasicMaterial({ color: "#fffbe0", transparent: true, opacity: 0, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.014; this.scene.add(this.ring);
		// Low graphics: one soft dark spot under everybody who moves, all in one draw call.
		const soft = document.createElement("canvas"); soft.width = soft.height = 64; const sx = soft.getContext("2d"), sg = sx.createRadialGradient(32, 32, 4, 32, 32, 32); sg.addColorStop(0, "rgba(24,15,10,.92)"); sg.addColorStop(0.55, "rgba(24,15,10,.6)"); sg.addColorStop(1, "rgba(24,15,10,0)"); sx.fillStyle = sg; sx.fillRect(0, 0, 64, 64);
		this.spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false }), 20); this.spots.frustumCulled = false; this.spots.visible = false; this.scene.add(this.spots);
		this.words = Object.fromEntries(Object.entries(LENGTH).map(([ k, c ]) => { const w = art.word(k, c); w.visible = false; w.position.y = 0.016; w.scale.set(0.95, 2.3, 1); this.scene.add(w); return [ k, w ]; }));
		this.hints = true; this.dark = 0; this.place = "day"; this.brokenBefore = []; this.replay = new Replay(this);
		// Everything that flies off is remembered, so the replay can throw it again.
		const burst = this.bits.burst.bind(this.bits); this.bits.burst = (...a) => { this.replay.effect(() => burst(...a)); burst(...a); };
		this.prev = {}; this.director = new Director(this);
		this.bx = { x: -0.62, z: -0.85 };
	}
	// Another place: its walls, its ground and its light. Each one is built once and kept.
	goTo(id) {
		this.site = SITES[id]; for (const p of Object.values(this.places)) { p.root.visible = false; }
		if (!this.places[id]) { this.places[id] = art.place(id); this.scene.add(this.places[id].root); } this.lane = this.places[id]; this.lane.root.visible = true; this.graded = null;
	}
	// "batter" and "partner" are places. This gives the friend who stands there now.
	who(k) { const T = this.game && this.game.team; return T && k === "batter" ? T.on[0] : T && k === "partner" ? T.on[1] : k; }
	reset(game) {
		this.stage = null; for (const m of Object.values(this.props || {})) { m.visible = false; }
		if (this.site !== game.site) { this.goTo(game.site.id); } this.parked.root.visible = game.site.id === "lane"; this.cow.root.visible = !!game.cowSpots; this.people.aunty.root.position.copy(this.lane.anchors.aunty).x += 0.28;
		this.lane.mendWindows(); this.trail.clear(); this.ringT = null; this.ballPrev = null;
		for (const k of [ "sA", "sB" ]) { if (this[k]) { this.scene.remove(this[k].root); } }
		for (const b of Object.values(this.bats)) { this.scene.remove(b); } this.bats = {}; for (const k of game.team.all) { this.bats[k] = art.bat(game.bat); this.scene.add(this.bats[k]); }
		this.sA = art.stumps(game.chase.stumps); this.sB = art.stumps(game.chase.stumps); this.sB.root.position.z = FAR_STUMPS_Z; this.sB.root.rotation.y = Math.PI; this.scene.add(this.sA.root, this.sB.root);
		for (const p of Object.values(this.people)) { p.act = null; p.m = null; p.held = null; p.feeling = null; p.last = p.from = p.src = null; p.gaze = 0; p.seat = undefined; p.sits = false; }
		this.leaving = this.left = this.from = this.bowling = null; this.partnerZ = undefined; this.atCrease = game.team.on[0]; this.people[this.atCrease].root.rotation.set(0, 0, 0); this.goes = null; this.keeperHas = this.started = false; for (const p of Object.values(this.people)) { p.root.visible = false; } this.people.aunty.root.visible = true;
		this.bx = { x: -0.62, z: -0.85 }; this.swingFrom = null; this.game = game; this.sc.setSide(game.side === "bowl"); this.aim.hide(); this.dark = 0; this.place = game.setting; this.setLight(0); this.replay.clear(); this.replay.nodes();
		this.director.reset(); this.graded = null;
	}
	// Follows the Graphics setting: in low, only things that stand still throw a real shadow.
	grade() {
		const high = this.sc.high, list = [ ...Object.values(this.people), this.cow, this.dog, this.moving ];
		if (this.graded !== high) {
			this.graded = high; this.spots.visible = !high;
			for (const r of [ ...list.map(p => p.root), ...Object.values(this.bats), this.ball, this.sA && this.sA.root, this.sB && this.sB.root ]) { if (r) { r.traverse(o => { if (o.isMesh) { o.userData.casts ??= o.castShadow; o.castShadow = high && o.userData.casts; } }); } }
			this.sc.renderer.shadowMap.needsUpdate = true;
		}
		if (high) { return; }
		let n = 0; const m = this.spotAt || (this.spotAt = new THREE.Matrix4());
		for (const p of list) { const r = p.root; if (!r.visible) { continue; } const w = p.height ? p.height * 0.62 : p === this.dog ? 0.8 : 1.3, l = p.height ? w : w * 1.7; m.makeRotationY(r.rotation.y).scale(new V3(w, 1, l)).setPosition(r.position.x, r.position.y + 0.013, r.position.z); this.spots.setMatrixAt(n++, m); }
		this.spots.count = n; this.spots.instanceMatrix.needsUpdate = true;
	}
	setLight(d) { this.sc.setPlace(this.place, d); this.lane.setPlace(this.place, d); art.night(d); this.ball.material.emissiveIntensity = 0.35 + (this.place === "evening" || this.place === "lamps" ? 0.35 : 0) + d * 1.5; }
	// Shows everybody for one picture, so the graphics card has all of it before the first ball.
	warm(draw) {
		const list = [ ...Object.values(this.people), this.cow, this.dog, this.moving ].map(p => p.root), was = list.map(r => r.visible);
		list.forEach(r => { r.visible = true; }); draw(); list.forEach((r, i) => { r.visible = was[i]; });
	}
	brokenNow() { return this.game ? this.game.broken : []; }
	act(who, pose, dur, delay = 0) { who = this.who(who); const p = this.people[who]; if (p) { p.act = { pose, t0: this.t + delay, dur }; if (MOOD[pose]) { this.feel(who, MOOD[pose], dur + 0.4, delay); } } }
	feel(who, mood, dur = 1.5, delay = 0) { const p = this.people[this.who(who)]; if (p) { p.feeling = { mood, from: this.t + delay, to: this.t + delay + dur }; } }
	party(list, dur) { list.forEach(k => this.act(k, PARTY[k] || "cheer", dur, Math.random() * 0.25)); }
	everyoneActs(pose, dur, list) { list.forEach(k => this.act(k, pose, dur, Math.random() * 0.3)); }
	kids(game) { return game.fielders.map(f => f.name); }

	onEvent(e, game) {
		const R = this.replay; if (this.lane.onEvent) { this.lane.onEvent(e); }
		const b = game.ball, side = [ ...this.kids(game), game.bowler.kind, "keeper" ];
		switch (e.type) {
			case "runup": this.keeperHas = false; this.sA.reset(); this.sB.reset(); this.trail.clear(); this.ringT = null; R.clear(); this.brokenBefore = [ ...game.broken ]; break;
			case "release": { const st = game.plan.style, p = this.people[game.bowler.kind]; if (this.ringT === null && !game.side) { this.ringT = 0; } this.act(game.bowler.kind, "after", ACTION[st] * 0.8); p.handAt = p.handPos(new V3(), st === "left" ? "L" : "R"); break; }
			case "keeper": this.keeperHas = true; break;
			case "argue": case "settled": this.dispute(e, game); break;
			case "miss": R.mark("hit"); if (Math.abs(e.res.at.x) < 0.5 && Math.random() < 0.6) { this.act("keeper", "appeal", 1, 0.25); this.act(game.bowler.kind, "appeal", 1.1, 0.3); } else { this.feel(game.bowler.kind, "happy", 1.2); } break;
			case "line": this.bits.burst(e.x, 0.03, -19, 9, { colour: "#fffaf0", size: 0.03, speed: 0.9, up: 0.8, life: 0.5, float: true }); break;
			case "splash": this.bits.burst(e.x, 0.04, e.z, 16, { colour: [ "#cfe3ec", "#8fb4c4", "#ffffff" ], size: 0.03, speed: 1.2, up: 2.4, life: 0.6, g: 9 }); break;
			case "dive": this.feel(e.by, "shocked", 0.9); break;
			case "roof": this.kids(game).forEach(k => this.feel(k, "shocked", 1.6)); this.act("aunty", "point", 1.8); break;
			case "roofDrop": this.bits.burst(e.x, e.y, e.z, 8, { colour: "#d9c39c", size: 0.03, speed: 0.6, up: 0.5, life: 0.7 }); break;
			case "powercut": this.everyoneActs("shrug", 1.4, side); break;
			case "stairs": this.act(game.fielders[0].name, "ouch", 1.8, 0.2); break;
			case "coop": R.effect(() => this.lane.onEvent(e)); this.act("aunty", "scold", 3); this.everyoneActs("ouch", 1.4, side); break;
			case "traffic": if (e.kind === "kite") { this.party(this.kids(game), 0.9); } if (e.kind === "wave") { this.everyoneActs("ouch", 1, this.kids(game)); this.act("batter", "ouch", 2.6, 1.2); this.act("partner", "ouch", 2.4, 1); this.act("keeper", "ouch", 2.6, 1.3); } if (e.kind === "balls") { this.kids(game).slice(0, 3).forEach(k => this.act(k, "shrug", 1.2, 3.4)); this.act(game.bowler.kind, "argue", 1.8, 0.4); this.act("keeper", "laugh", 2.4, 0.8); this.act("partner", "shrug", 1.6, 1); } if (e.kind === "cow") { this.act(game.bowler.kind, "shrug", 2.4, 0.3); this.act("keeper", "laugh", 2.2, 0.5); } break;
			case "stop": if (e.dive) { this.feel(e.by, "happy", 1.6); } break;
			case "pitch": this.bits.burst(e.x, 0.03, e.z, 7, { colour: "#e9d7b3", size: 0.022, speed: 0.6, up: 0.7, life: 0.45, float: true }); break;
			case "hit": R.mark("hit"); if (e.q > 0.85) { this.feel("batter", "happy", 2.2, 0.1); this.feel(game.bowler.kind, "shocked", 1.6, 0.1); } this.bits.burst(b.x, b.y, b.z, e.label === "Perfect" ? 12 : 5, { colour: [ "#fff6c9", "#f6a821" ], size: e.label === "Perfect" ? 0.03 : 0.02, speed: 1.8, up: 1.4, life: 0.35 }); break;
			case "bounce": if (e.v > 2) { this.bits.burst(e.x, 0.03, e.z, 6, { colour: "#e9d7b3", size: 0.03, speed: 0.7, up: 0.8, life: 0.5, float: true }); } break;
			case "knock": this.bits.burst(e.x, e.y, e.z, 6, { colour: e.tag === "end" ? "#e8d9b9" : e.tag === "cow" ? "#f3eadb" : "#d9c39c", size: 0.026, speed: 0.9, up: 0.8, life: 0.5 }); if (e.tag === "cow") { this.cowJolt = this.t; } if (e.tag === "balcony") { this.act("aunty", "scold", 3); } break;
			case "window": this.lane.breakWindow(e.id); { const id = e.id; R.effect(() => this.lane.breakWindow(id)); } this.bits.burst(e.x - e.side * 0.1, e.y, e.z, 46, { colour: [ "#d7f1f5", "#a9d5de", "#ffffff" ], size: 0.05, speed: 1.3, up: 1.8, life: 1.5, dir: [ -e.side * 1.6, 0 ], g: 8 }); this.act("aunty", "scold", 4); this.everyoneActs("ouch", 2.4, [ ...side, "partner", "batter" ]); break;
			case "wrongBall": this.act(e.by, "shrug", 1.1, 0.5); this.feel(e.by, "shocked", 1.4); this.act("partner", "laugh", 1.5, 0.3); this.act("keeper", "ouch", 1.4, 0.4); break;
			case "tree": this.bits.burst(e.x, e.y, e.z, e.y > 3 ? 22 : 7, { colour: [ "#7fae4a", "#5f8a3c", "#c9b458" ], size: 0.05, speed: 1.1, up: 0.6, life: 2.2, g: 1.6, float: true }); break;
			case "sea": this.bits.burst(e.x, 0.1, e.z, 34, { colour: [ "#ffffff", "#cfe9e6", "#7fc0be" ], size: 0.05, speed: 1.3, up: 4.4, life: 0.9, g: 9 }); break;
			case "castle": R.effect(() => this.lane.onEvent(e)); this.bits.burst(e.x, 0.25, e.z, 40, { colour: [ "#d2aa76", "#b98f5e" ], size: 0.045, speed: 1.6, up: 2.4, life: 0.9, g: 7 }); this.act("Munni", "ouch", 2.4, 0.2); this.act(game.bowler.kind, "shrug", 2, 0.3); break;
			case "drain": this.bits.burst(e.x, 0.05, e.z, 18, { colour: game.rules.sea ? [ "#ffffff", "#cfe9e6", "#7fc0be" ] : [ "#5d7a6b", "#3f5348" ], size: 0.035, speed: 0.8, up: 3, life: 0.7, g: 9 }); break;
			case "washing": this.lane.hitWashing(this.t); break;
			case "stumps": (e.end ? this.sB : this.sA).smash(e.end ? 1 : 1); this.bits.burst(0, 0.3, e.end ? FAR_STUMPS_Z : 0, 14, { colour: [ "#c26d47", "#e9d7b3" ], size: 0.03, speed: 1.4, up: 1.8 }); break;
			case "drop": this.act(e.by, "ouch", 1.3); this.act(game.bowler.kind, "argue", 1.6, 0.2); break;
			case "throw": this.act(e.by, "throw", 0.34); break;
			case "result":
				R.choose(e, game);
				if (e.out && e.out !== "window") {
					if (e.out === "lost") { this.everyoneActs("shrug", 2.2, side); this.act("aunty", "point", 2.6); } else if (e.out === "over") { this.everyoneActs("laugh", 2.4, side); } else { this.party(side.filter(k => !(e.out === "oneBounce" && k === e.by)), 2.4); }
					const cross = e.out === "oneBounce" || e.out === "runout"; this.act("partner", cross ? "argue" : "ouch", 2.2, 0.2); this.act("batter", cross ? "argue" : e.out === "over" || e.out === "lost" ? "shrug" : "ouch", 2.3, 0.4);
				}
				if (!e.out && (e.boundary || e.runs >= 2)) { this.bench.cheer(game, e.runs >= 6 ? 2.4 : 1.7); } else if (e.out) { this.bench.cheer(game, 1.6, [ "ouch", "shrug", "ouch" ]); } else if (e.wide) { this.bench.cheer(game, 1.3, [ "wide", "clap", "clap" ]); }
				if (!e.out && !e.wide && !e.runs) { for (const k of this.kids(game)) { if (Math.random() < 0.4) { this.act(k, "clap", 1 + Math.random() * 0.6, Math.random() * 0.6); } } } else if (e.runs === 1 && !e.wide) { this.act("partner", "clap", 0.9, 0.3); }
				if (e.out) { /* done */ }
				else if (e.boundary && e.runs >= 6) { this.act("partner", "dance", 2.2); this.act("batter", "batUp", 2, 0.3); this.act(game.bowler.kind, "ouch", 2); this.everyoneActs("shrug", 1.6, this.kids(game)); }
				else if (e.boundary) { this.act("partner", "fist", 1.8); this.feel("batter", "happy", 2); this.act(game.bowler.kind, Math.random() < 0.5 ? "shrug" : "ouch", 1.7); }
				else if (e.wide) { { const u = game.team.wait[0] || game.team.out[0]; if (u) { this.act(u, "wide", 1.9, 0.05); } } this.act("partner", "wide", 1.2, 0.5); this.act(game.bowler.kind, Math.random() < 0.5 ? "argue" : "ouch", 1.2, 0.2); this.feel("partner", "happy", 1.4); }
				break;
			case "dog": this.everyoneActs("ouch", 2, side); break;
			case "end": if (game.side ? e.result === "lost" : e.result !== "lost") { this.act("batter", "batUp", 6); this.act("partner", "dance", 6); this.everyoneActs("shrug", 5, side); } else { this.party(side, 5); this.act("batter", "ouch", 6); } break;
			default: break;
		}
		this.director.onEvent(e, game);
	}

	// k: how far between two simulation steps this frame falls. dt is game time, rt is real time.
	update(game, k, dt, rt) {
		const R = this.replay;
		this.t += dt;
		const t = this.t;
		this.lane.update(t, this.reduced, game);
		const dk = this.dark + ((game.dark ? 1 : 0) - this.dark) * (1 - Math.exp(-dt * 14)); if (Math.abs(dk - this.dark) > 0.002) { this.dark = dk; this.setLight(dk); }
		this.updateBall(game, k, dt);
		this.updateSide(game, dt);
		this.updateBatters(game, dt); this.bench.update(game, dt);
		this.updateLane(game, dt); this.aim.update(game, dt, this.sc.camera); this.grade();
		this.sA.update(dt); this.sB.update(dt); this.bits.update(dt);
		for (const p of Object.values(this.people)) { const f = p.feeling; p.setMood(f && t >= f.from && t < f.to ? f.mood : "calm"); p.live(dt); }
		this.director.update(game, rt, dt);
		// Nobody may stand with their face against the camera.
		const c = this.sc.camera.position;
		for (const p of Object.values(this.people)) { if (Math.hypot(p.root.position.x - c.x, p.root.position.z - c.z) < 2 && c.y < 2.4) { p.root.visible = false; } }
		for (const [ k, b ] of Object.entries(this.bats)) { b.visible = this.people[k].root.visible; }
		if (game.phase === "flight" || game.phase === "live" || (game.phase === "dead" && game.t < 1)) { R.record(dt); }
	}

	// Takes a body one picture further towards its place, and turns the legs by exactly the ground it covered.
	placePerson(p, to, dt, face, cap) {
		p.root.visible = true;
		if (!p.m) { p.m = mover(to.x, to.z, yawTo(face.x - to.x, face.z - to.z)); }
		const m = p.m; moveBody(m, to, yawTo(face.x - m.x, face.z - m.z), dt, cap);
		p.root.position.set(m.x, this.site.floorAt ? this.site.floorAt(m.x, m.z) : 0, m.z); p.root.rotation.y = m.yaw;
		p.pace = lerp(p.pace, cl(m.speed / 3.4), 1 - Math.exp(-dt * 12)); p.phase += m.gone * 2 * Math.PI / (p.height * stride(p.pace));
		// The head follows the ball as far as a neck can turn.
		const g = wrap(yawTo(face.x - m.x, face.z - m.z) - m.yaw); p.gaze += ((Math.abs(g) > 2.3 ? 0 : cl(g, -1, 1)) - p.gaze) * (1 - Math.exp(-dt * 8));
		return Math.abs(m.along) > 0.35 ? m.speed : 0;
	}
	// Running legs, with the eyes on the ball and with whatever the arms are busy with.
	running(p, act) { const r = POSES.run(p.phase, p.pace), q = act ? onTheMove(r, act) : r; q.look = cl((q.look || 0) * 0.4 + p.gaze, -1.1, 1.1); return q; }
	plant(p, pose, dt) { const o = p.root.position; return plant(p, pose, { x: o.x, z: o.z, yaw: p.root.rotation.y }, dt); }
	actPose(p) {
		const a = p.act; if (!a) { return null; }
		const u = (this.t - a.t0) / a.dur;
		if (u >= 1) { p.act = null; return null; }
		if (u < 0) { return null; }
		if (a.pose === "throw") { return POSES.throw(0.42 + u * 0.58); }
		if (a.pose === "after") { return POSES.bowl(1 + u * 0.8, p.bowl); }
		return POSES[a.pose](this.t + p.off);
	}
	updateSide(game, dt) {
		const t = this.t, b = game.ball, ballAt = new V3(b.x, b.y, b.z), live = game.phase === "live", waiting = game.phase === "flight" || game.phase === "runup";
		const home = { x: 0, z: 0 };
		for (const [ k, p ] of Object.entries(this.people)) { if (k !== "aunty" && k !== "rider") { p.root.visible = false; } }
		this.changeOver(game, dt);
		for (const f of game.everyone) {
			const kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind], H = p.height;
			const runup = f.role === "bowler" && game.phase === "runup";
			if (!p.m && this.started) { p.m = mover(...this.site.home, -Math.PI / 2); }      // joins from the chai lane, or up the stairs
			const way = (game.phase === "argue" && this.quarrel(game, kind, p)) || (f.role === "bowler" ? this.leaving !== kind && this.left !== kind && this.bowlerWay(game, p, dt) : this.fielderWay(game, f, p));
			if (f.role === "bowler" && (this.leaving === kind || this.left === kind)) { continue; }
			const sp = this.placePerson(p, way || f, dt, way && way.face || (f === game.holder && live ? { x: 0, z: f.z < FAR_STUMPS_Z / 2 ? FAR_STUMPS_Z : 0 } : 0) || ((live || game.phase === "dead" || game.phase === "flight") && (!way || game.phase === "flight") ? ballAt : home), way ? way.cap : f.dive ? 9 : 7);
			if (!f.dive && f !== game.holder) { p.lead = null; }
			let pose = this.actPose(p), src = p.act && pose ? p.act.pose : null;
			if (src === "after") {
				// The arm swings through while the legs run it out.
				const u = cl((t - p.act.t0) / 0.22), run = this.running(p, pose);
				if (sp > 0.6) { pose = { ...run, hip: blend(pose, run, u).hip, footR: blend(pose, run, u).footR, footL: blend(pose, run, u).footL, lean: pose.lean, twist: pose.twist }; }
			}
			else if (src && sp > 0.6) { pose = this.running(p, GLAD.includes(src) ? { handR: [ 0.2, 1.05, -0.05 ], handL: [ -0.2, 1.05, -0.05 ], elbow: [ 1, 0, 0 ] } : pose); src = "run " + src; }
			if (f.dive) {
				// Turn so that the stretch goes the way of the dive, chest towards the batter if possible.
				const D = f.dive; let y = Math.atan2(-D.dz, D.dx), left = false; const fx = -Math.sin(y), fz = -Math.cos(y); if (fx * (0 - f.x) + fz * (0 - f.z) < 0) { y += Math.PI; left = true; }
				p.m.yaw += wrap(y - p.m.yaw) * (1 - Math.exp(-dt * 22)); p.m.spin = 0; p.root.rotation.y = p.m.yaw; pose = POSES.dive(cl(D.t / 0.95), cl(D.y / H)); if (left) { pose = mirror(pose); } p.lead = left ? "L" : "R"; src = "dive";
			} else if (runup) {
				p.lead = null;
				const P = game.plan, dur = ACTION[P.style] * (P.clue === "jog" ? 1.25 : 1), left = P.runup - game.t, u = 1 - left / dur;
				p.bowl = { style: P.style, low: P.clue === "low" ? 1 : 0, high: P.clue === "long" ? 1 : 0, dip: P.clue === "shoes" ? 1 : 0 }; src = u > 0 ? "bowl" : "run";
				if (u > 0) { pose = { ...POSES.bowl(u, p.bowl), reach: 0.42 }; }
				else {
					pose = clueOver(sp > 0.6 ? this.running(p) : POSES.stand(t), left > dur ? P.clue : null, t);
					// Uncle ji turns the ball from hand to hand while he walks in.
					if (P.style === "spin" && !P.clue) { const k = Math.sin(t * 9); pose.handR = [ 0.07, 0.6 + Math.max(0, k) * 0.07, -0.2 ]; pose.handL = [ -0.07, 0.6 + Math.max(0, -k) * 0.07, -0.2 ]; }
				}
			} else if (game.phase === "argue" && way && sp <= 0.6) { pose = this.fighting(game, kind, p); src = "row " + p.row; }
			else if (pose) { /* an acted moment */ }
			else if (f === game.holder) { pose = game.last && game.last.out === "oneBounce" ? POSES.oneHand(1.02) : game.last && game.last.out === "caught" ? { ...POSES.cheer(t), jump: 0.02 } : null;
				// Both hands round the ball, look up, then the arm goes back; the ball leaves as the arm comes over.
				if (!pose) { const h = f.hold, go = game.run.dir !== 0 && live; pose = go && h < 0.24 ? POSES.throw(h > 0.1 ? 0 : 0.42 * (1 - Math.max(0, h) / 0.1)) : h > 0 ? POSES.gather(t) : POSES.keep(t + p.off); src = go && h < 0.24 ? "wind" : h > 0 ? "gather" : "keep";  if (sp > 0.8 && src === "gather") { pose = this.running(p, pose); src = "run"; } } }
			else if (f.job === "dig") { pose = POSES.dig(t); }
			else {
				const d = Math.hypot(b.x - f.x, b.z - f.z);
				if (live && b.shown && d < 1.7 && b.y < 2.2 && game.live.chaser === f) { pose = b.y / H > 0.35 && game.live.bounces === 1 && game.rules.oneBounce ? POSES.oneHand(cl(b.y / H, 0.05, 1.12)) : POSES.take(cl(b.y / H, 0.02, 1.12)); }
				else if (sp > 0.6) { pose = this.running(p); }
				else if (f.role === "keeper" && waiting) { pose = POSES.squat(t); }
				// Not all at once: each one bends down in his own time.
				else if (live || (waiting && (game.phase === "flight" || game.t > p.off * 0.08))) { pose = POSES.ready(t + p.off); }
				// Your own bowler shows the ball: a little throw from the hand to the hand.
				else if (f.role === "bowler" && game.side) { pose = { ...POSES.stand(t), handR: [ 0.27, 0.66 + Math.max(0, Math.sin(t * 2.6)) * 0.05, -0.06 ], elbow: [ 1, 0, 0.3 ] }; src = "ball"; }
				else { pose = idle(p, t, f.role); src = p.idling; }
			}
			this.pose(p, pose, src || (sp > 0.6 ? "run" : f === game.holder ? "hold" : "idle" + (waiting || live)), dt);
		}
		this.started = true; const au = this.people.aunty; au.setPose(this.actPose(au) || POSES.lean(t));
	}
	// Where the bowler's body goes. Between balls he turns and jogs back to his mark; then he runs in from
	// wherever he got to, faster and faster, and lets go at exactly the time and place of the simulation.
	bowlerWay(game, p, dt) {
		const f = game.bowler, P = game.plan, m = p.m, T = game.phase === "runup" && P.runup;
		if (game.phase === "runup") {
			// The arm, not the body, is in line with the ball. He also runs beside the wicket, not through it.
			const arm = P.style === "left" ? -0.17 : 0.17, end = RELEASE_Z - 0.12, v = 1.12 * (end - P.from) / T;
			if (!this.from) {
				// A few steps further back for a long run-up: that is the clue.
				const tight = (end - m.z) / Math.max(0.1, T - game.t) > 6;
				if (!tight && P.clue === "long" && game.t < 0.3) { return { x: 0.05, z: m.z - 3, vx: 0, vz: 0, cap: 4.2 }; }
				if (!tight && Math.abs(wrap(m.yaw - Math.PI)) > 0.5 && game.t < T * 0.45) { return { x: m.x, z: m.z, vx: 0, vz: 0, cap: 1 }; }
				this.from = { x: m.x, z: Math.min(m.z, end - 1), t: game.t };
			}
			const S = T - this.from.t, u = cl((game.t - this.from.t) / S), [ z, vz ] = runIn(u, S, this.from.z, end, v), past = z0 => (P.x < 0 ? -0.62 : 0.62) * Math.exp(-(((z0 - FAR_STUMPS_Z) / 1.4) ** 2));
			const x = lerp(this.from.x, P.x + arm, ease(cl(u * 1.25))) + past(z), late = cl((u - 0.55) / 0.45);
			// Over the last strides he is exactly on his line.
			if (m && late > 0) { m.x += (x - m.x) * late * late; m.z += (z - m.z) * late * late; }
			return { x, z, vx: 0, vz, cap: 9 };
		}
		this.from = null;
		// He cannot stop at once: the run-up carries him a few steps down the lane.
		if (game.phase === "flight") { return { x: -1.55, z: -11.7, vx: 0, vz: 0, cap: 1.6 + 4.6 * Math.exp(-game.t * 3) }; }
		if (game.phase === "traffic" && m) { return { x: game.traffic && game.traffic.kind === "scooter" ? -2.2 : m.x, z: cl(m.z, -23, -13.4), vx: 0, vz: 0, cap: 4.2 }; }
		const out = game.last && [ "bowled", "caught", "oneBounce", "runout" ].includes(game.last.out);
		if (game.phase === "ready" || game.phase === "argue" || (game.phase === "dead" && !game.result && !game.dispute && f !== game.holder && !f.dive && game.t > (out ? 1.25 : 0.3))) {
			const slot = game.phase === "dead" && game.nextKind !== f.kind && game.fielders.find(o => o.name === game.nextKind); if (slot) { return { x: slot.hx, z: slot.hz, vx: 0, vz: 0, cap: 3.6 }; }
			// Late: he hurries to his mark.
			const far = m ? Math.abs(m.z - markOf(f.kind)) + Math.abs(m.x) * 0.5 : 0, time = game.phase === "ready" ? Math.max(0.3, game.readyFor - game.t - 0.45) : 9, cap = cl(far / time, 4.2, 6.6);
			if (m && m.z > -14.9) { const right = m.x > 1.9; return { x: right ? 2.4 : -0.95, z: -16.4, vx: 0, vz: 0, cap }; }      // round the stumps
			return { x: 0.05, z: markOf(f.kind), vx: 0, vz: 0, cap };
		}
		return null;
	}
	// Fielders walk in a few steps as the bowler comes. The keeper goes across to take the ball.
	fielderWay(game, f, p) {
		if (f.dive || !p.m) { return null; }
		// He bowls next: off to his mark already.
		if (game.phase === "dead" && !game.result && !game.dispute && f !== game.holder && f.name === game.nextKind && game.t > (game.last.out ? 1.25 : 0.3)) { return { x: 0.05, z: markOf(f.name), vx: 0, vz: 0, cap: 4.6 }; }
		if (f.role === "keeper") {
			if (game.phase === "flight" && !(game.swing && game.swing.res.vel)) {
				const F = game.flight, a = flightAtZ(F, 1.5), wide = Math.abs(a.x) > 0.8; if (game.t < (wide ? F.bounce.t : flightAtZ(F, -0.7).t)) { return null; }
				return { x: cl(a.x + 0.12, -1.5, 1.9), z: 1.62, vx: 0, vz: 0, cap: 5.5 };
			}
			if (this.keeperHas && game.phase === "dead" && !(game.last && game.last.out)) { return { x: p.m.x, z: p.m.z, vx: 0, vz: 0, cap: 1 }; }
			return null;
		}
		const in_ = game.phase === "runup" ? ease(cl((game.t - game.plan.runup + 0.9) / 0.9)) : game.phase === "flight" ? 1 : 0; if (!in_) { return null; }
		const d = Math.hypot(f.x, f.z) || 1, k = 0.55 * in_; return { x: f.x - f.x / d * k, z: f.z - f.z / d * k, vx: f.vx, vz: f.vz, cap: 7 };
	}
	// ---- an argument: both sides come together, everybody talks at once, then it is settled ----
	dispute(e, game) {
		if (e.type === "argue") {
			const near = game.fielders.map(f => ({ k: f.name, d: Math.hypot(f.x - e.x, f.z - e.z) })).filter(f => f.d < 12).sort((a, b) => a.d - b.d).slice(0, 2).map(f => f.k);
			const at = {}, ours = [ [ -0.62, 0.05 ], [ -0.95, 0.9 ] ], theirs = [ [ 0.55, 0 ], [ 0.95, 0.8 ], [ 0.55, -1 ], [ -0.5, -1.05 ] ];
			game.team.on.forEach((k, i) => { at[k] = ours[i]; }); [ game.bowler.kind, "keeper", ...near ].forEach((k, i) => { at[k] ??= theirs[i]; });
			this.fight = { x: e.x, z: e.z, at, how: e.how, kind: e.kind }; for (const p of Object.values(this.people)) { p.act = null; }
			this.bench.cheer(game, 1.8, [ "point", "argue", "shrug", "folded" ]);
		} else {
			const F = this.fight; if (!F) { return; } F.done = true;
			const ours = e.kind === "wide" || !e.stands; this.act("batter", ours ? "fist" : "shrug", 1.4); this.act("partner", ours ? "clap" : "ouch", 1.4, 0.15); this.act(game.bowler.kind, ours ? "shrug" : "fist", 1.4); this.act("keeper", ours ? "laugh" : "clap", 1.4, 0.2);
		}
	}
	quarrel(game, kind, p) { const F = this.fight, a = F && F.at[kind], D = game.dispute; if (D && D.done && game.t > D.done + 0.7) { return null; } return a && p.m ? { x: F.x + a[0], z: F.z + a[1], vx: 0, vz: 0, cap: 4.8, face: { x: F.x - a[0], z: F.z + a[1] * 0.2 } } : null; }
	fighting(game, kind, p) {
		const F = this.fight, t = this.t + p.off, act = this.actPose(p); if (act) { p.row = p.act.pose; return act; }
		const ours = game.team.on.includes(kind), left = 4.2 - game.t, settling = left < 1.5 && !F.done;
		if (settling) { p.row = F.how === "oath" && kind === (F.kind === "wide" ? game.team.on[1] : game.bowler.kind) ? "oath" : F.how === "toss" && kind === "keeper" ? "toss" : F.how === "elder" ? "stand" : "folded"; return POSES[p.row](F.how === "toss" ? 1.5 - left : t); }
		p.row = pickOf(ours ? [ "argue", "oath", "push", "shrug", "point", "argue" ] : [ "argue", "point", "push", "argue", "scold", "shrug" ], Math.floor(t / 1.05) + Math.floor(p.off * 31)); return POSES[p.row](t);
	}
	// Another bowler: the new one jogs out of the side lane by the end wall, the old one leaves by the chai lane.
	changeOver(game, dt) {
		const S = this.site, now = game.bowler.kind, fields = k => game.fielders.some(f => f.name === k), soon = game.phase === "dead" && !game.result && game.t > 0.3 ? game.nextKind : now, next = fields(soon) ? now : soon;
		const fresh = this.bowling && this.bowling !== now; if (fresh && this.people[this.bowling].m && !fields(this.bowling)) { this.leaving ||= this.bowling; }
		this.bowling = now; if (game.phase !== "dead") { this.left = null; }
		if (next !== now) {
			const q = this.people[next]; if (!q.m) { q.m = mover(...S.far, 0.9); q.came = false; } if (game.holder !== game.bowler && this.left !== now) { this.leaving = now; }
			const sp = this.placePerson(q, (q.came ||= Math.hypot(q.m.x - S.in[0], q.m.z - S.in[1]) < 0.7) ? { x: 0.05, z: markOf(next) } : { x: S.in[0], z: S.in[1] }, dt, { x: 0, z: 0 }, 4.2); this.pose(q, sp > 0.6 ? this.running(q) : POSES.stand(this.t), sp > 0.6 ? "run" : "idle", dt);
		}
		else if (fresh && !this.people[now].m) { this.people[now].m = mover(...S.in, 0.9); }
		const k = this.leaving; if (!k) { return; }
		const p = this.people[k]; if (k === game.bowler.kind && next === now) { this.leaving = null; return; }
		if (this.goes !== k) { this.goes = k; p.leg = 0; } const way = S.leave[p.leg], exit = S.leave.at(-1); if (p.leg < S.leave.length - 1 && Math.hypot(p.m.x - way[0], p.m.z - way[1]) < 0.45) { p.leg++; }
		const sp = this.placePerson(p, { x: way[0], z: way[1] }, dt, { x: exit[0], z: exit[1] }, 4), act = this.actPose(p); this.pose(p, sp > 0.6 ? this.running(p, act) : act || POSES.stand(this.t), sp > 0.6 ? "run" : "idle", dt);
		if (Math.hypot(p.m.x - exit[0], p.m.z - exit[1]) < 0.4) { this.goes = null; this.leaving = null; this.left = k; p.m = null; p.root.visible = false; }
	}
	// Sets a pose, easing out of the last one when the kind of movement changes.
	pose(p, pose, src, dt) {
		if (p.src !== src && p.last && src !== "after") { p.from = p.last; p.mix = 0; p.soft = /^idle|^sit|^wait/.test(src) || /^idle|^sit|^wait/.test(p.src || "") ? 0.34 : 0.14; } p.src = src;
		if (p.from) { p.mix += dt / (p.soft || 0.14); if (p.mix >= 1) { p.from = null; } else { pose = blend(p.from, pose, ease(p.mix)); } }
		p.last = pose; p.setPose(this.plant(p, pose, dt));
	}

	updateBatters(game, dt) {
		const T = game.team, p = this.people[T.on[0]], q = this.people[T.on[1]], R = game.run, H = p.height, t = this.t;
		if (game.phase === "argue") {
			this.atCrease = null; this.partnerZ = undefined;
			for (const k of T.on) {
				const o = this.people[k], way = this.quarrel(game, k, o), sp = this.placePerson(o, way || { x: o.m.x, z: o.m.z, vx: 0, vz: 0 }, dt, way ? way.face : { x: this.fight.x, z: this.fight.z }, 4.8), act = way ? this.fighting(game, k, o) : idle(o, t);
				this.carry(o, sp > 0.6 ? this.running(o, act) : act, sp > 0.6 ? "run" : way ? "row " + o.row : o.idling, dt);
			}
			return;
		}
		const run = game.phase === "live" && (R.dir !== 0 || R.runs > 0 || R.atFar) || R.p > 0;
		// The partner waits at the bowler's end, on the off side.
		if (this.partnerIs !== T.on[1]) { this.partnerIs = T.on[1]; this.partnerZ = undefined; }
		const pz = lerp(-14.25, -1.2, R.p), px = lerp(game.side ? 2.75 : 1.7, 1.15, Math.min(1, R.p * 3));
		const pace = dt > 0 && R.dir ? { vx: 0, vz: (pz - (this.partnerZ ?? pz)) / dt } : {}; this.partnerZ = pz;
		const qs = this.placePerson(q, { x: px, z: pz, ...pace }, dt, { x: px, z: R.p > 0.5 ? -30 : 0 }, R.dir ? 8.5 : 5.4), qa = this.actPose(q), busy = game.phase === "runup" || game.phase === "flight";
		this.carry(q, qs > 0.6 ? this.running(q, qa) : qa || (busy ? { ...POSES.stand(t), lean: 0.3, footL: [ -0.08, 0, -0.2 ] } : idle(q, t)), qs > 0.6 ? "run" : qa && q.act ? q.act.pose : busy ? "idle" : q.idling, dt);

		if (run || this.atCrease !== p.kind) {
			// Running, walking in, or coming back to the crease.
			if (this.atCrease === p.kind) { this.batZ = undefined; } this.atCrease = null;
			const x = run ? lerp(-0.62, -0.75, Math.min(1, R.p * 4)) : -0.62, z = run ? lerp(-0.85, -14.2, R.p) : -0.85;
			const sp = this.placePerson(p, { x, z, vx: 0, vz: dt > 0 && R.dir ? (z - (this.batZ ?? z)) / dt : 0 }, dt, { x, z: R.p > 0.5 ? 0 : -15 }, R.dir ? 8.5 : 5.4), act = this.actPose(p); this.batZ = z;
			this.carry(p, sp > 0.6 ? this.running(p, act) : act || POSES.stand(t), sp > 0.6 ? "run" : act && p.act ? p.act.pose : "idle", dt);
			if (!run && ((Math.hypot(p.m.x - x, p.m.z - z) < 0.1 && p.m.speed < 0.5) || game.phase === "flight")) { this.atCrease = p.kind; this.bx = { x: p.m.x, z: p.m.z }; this.swingClock = 0; }
			return;
		}
		p.root.visible = true;
		// At the crease. Work in lane coordinates; the body stands side-on.
		turn(p.root, 0, 1 - Math.exp(-dt * 14));
		const sw = game.swing, fl = game.phase === "flight" || (sw && (game.phase === "live" || game.phase === "dead"));
		const st = sw ? (game.phase === "flight" ? game.t - sw.press : this.swingClock = (this.swingClock || SWING) + dt) : null;
		if (sw && game.phase === "flight") { this.swingClock = st; }
		let want = { x: -0.62, z: -0.85 }, hit = null;
		if (sw) {
			const at = sw.res.reach || sw.res.at, c = sw.res.miss ? { x: sw.res.at.x + 0.1, y: Math.max(0.08, sw.res.at.y), z: SHOTS[sw.shot].cz } : { x: at.x, y: Math.max(0.05, at.y), z: cl(at.z, -2, 0.1) };
			hit = contact(sw.shot, c, H, SWEET + HIGH); want = { x: hit.stand.x, z: Math.min(-0.46, hit.stand.z) };
		}
		else if (game.phase === "flight" && game.t > game.flight.bounce.t * 0.6) { const a = flightAtZ(game.flight, -1); want = { x: cl(a.x, -0.7, 0.7) - 0.5, z: -0.85 }; }
		want.x = cl(want.x, -1.35, 0.35);
		const k = 1 - Math.exp(-dt * (sw ? 26 : 7));
		this.bx.x += (want.x - this.bx.x) * k; this.bx.z += (want.z - this.bx.z) * k;
		p.root.position.set(this.bx.x, 0, this.bx.z); p.m = mover(this.bx.x, this.bx.z, p.root.rotation.y);
		const W = (x, y, z) => [ (x - this.bx.x) / H, y / H, (z - this.bx.z) / H ];
		const lift = game.phase === "runup" ? cl((game.t - game.plan.runup + 0.75) / 0.75) * 0.55 : game.phase === "flight" ? 0.55 + 0.45 * cl(game.t / 0.3) : 0;
		const tap = game.phase === "runup" || game.phase === "ready" ? Math.max(0, Math.sin(t * 6.5)) * Math.max(0, Math.sin(t * 1.1 + 1)) * 0.09 : 0;
		// Side-on, hands by the front thigh, the toe of the bat on the ground behind the back foot.
		const drop = 0.43 * H, slope = cl((drop - 0.03) / 0.71, 0, 0.97), rest = { h: [ this.bx.x + 0.19 * H, drop, this.bx.z - 0.07 * H ], d: [ -0.06, -slope + tap, Math.sqrt(1 - slope * slope) ] }, back = backswing(this.bx, H);
		const L3 = (a, b2, u) => a.map((v, i) => lerp(v, b2[i], u));
		let h = L3(rest.h, back.h, ease(lift)), d = L3(rest.d, back.d, ease(lift)), lean = 0.36, twist = -1.25, nod = 0.12, front = -0.18, hip = 0.435;
		if (sw) {
			({ h, d } = swingAt(sw.shot, st, SWING, hit, want, H));
			const z = cl((st - SWING) / FOLLOW), cross = sw.shot === "cut" || sw.shot === "pull", low = cl((0.55 - hit.h[1] + 0.25) / 0.4) * (1 - z * 0.6);
			hip = 0.45 - low * 0.05; lean = 0.24 + low * 0.3 - (sw.shot === "loft" ? z * 0.3 : z * 0.12); twist = -1.25 + (sw.shot === "cut" ? 0.55 : 1.05) * ease(cl(st / 0.42)); front = cross ? -0.14 : -0.24; nod = 0.18 - z * 0.3;
		}
		// Keep the grip within reach of the arms, however wild the ball.
		const D3 = new V3(...d).normalize(), h3 = new V3(...h), chest = new V3(this.bx.x + 0.1, H * 0.7, this.bx.z - 0.03), away = h3.clone().sub(chest), far = H * 0.42;
		if (away.length() > far) { h3.copy(chest).addScaledVector(away.normalize(), far); }
		const top = h3.clone().addScaledVector(D3, -0.05), bot = h3.clone().addScaledVector(D3, 0.045);
		const act = (!sw || (game.phase === "dead" && game.t > 0.3 && st > 0.6) || game.phase === "over") && this.actPose(p);
		if (act) { const down = p.act && (p.act.pose === "argue" || p.act.pose === "shrug" || p.act.pose === "ouch"), dir = down ? [ 0.25, -0.9, -0.3 ] : [ 0.2, 0.9, -0.2 ]; this.pose(p, { ...act, hold: { R: { dir, face: [ 0, 0, -1 ] } } }, p.act ? p.act.pose : "act", dt); this.batInHand(p, down ? [ 0.25, -0.9, -0.3 ] : [ 0.2, 0.9, -0.2 ], p.root.rotation.y); return; }
		p.src = "crease";
		const ang = sw ? SHOTS[sw.shot].angle * Math.PI / 180 : 0, turned = sw ? ease(cl(st / (SWING * 0.85))) : 0, FA = L3([ 0.8, 0.05, -0.6 ], [ Math.sin(ang), 0.05, -Math.cos(ang) ], turned);
		const stance = { hip: [ 0, hip, 0.01 ], lean, twist, nod, look: sw && fl ? 0.05 : 0, handR: W(bot.x, bot.y, bot.z), handL: W(top.x, top.y, top.z), footL: [ 0.02, 0, front ], footR: [ -0.02, 0, 0.12 ], toeL: -1.0, toeR: -1.45, hold: { R: { dir: D3.toArray(), face: FA }, L: { dir: D3.toArray(), face: FA } }, knees: 0.9, elbowR: [ 0.5, -0.45, 0.75 ], elbowL: [ -0.15, sw ? 0.1 : -0.25, -1 ], reach: 0.09 };
		// If the arms are too short for the ball, the body goes with them, so that the hands stay on the handle.
		p.setPose(this.plant(p, stance, dt));
		for (let i = 0; i < 3 && p.short && p.short().length() > 0.004; i++) { const m = p.short(), q = stance.hip; stance.hip = [ cl(q[0] + m.x / H * 1.1, -0.16, 0.16), cl(q[1] + m.y / H, 0.34, 0.475), cl(q[2] + m.z / H * 1.1, -0.16, 0.16) ]; p.setPose(this.plant(p, stance, 0)); }
		this.setBat(h3.addScaledVector(D3, HIGH), D3, new V3(...FA));
	}
	V(x, y, z) { return new V3(x, y, z); }
	// Somebody with a bat in the right hand: running, waiting, celebrating.
	carry(p, pose, src, dt) {
		const up = pose.handR[1] > 0.8, dir = src === "hug" ? [ 0.04, -0.97, -0.16 ] : src === "shoulder" ? [ 0.3, 0.42, 0.86 ] : src === "run" ? [ 0.12, -0.5, -0.85 ] : up ? [ 0.2, 0.9, -0.2 ] : [ 0.3, -0.86, -0.36 ];
		this.pose(p, { ...pose, hold: { R: { dir, face: [ 0, 0, -1 ] } } }, src, dt); this.batInHand(p, dir, p.root.rotation.y);
	}
	// dir points from the grip to the toe, in the body's own directions.
	batInHand(p, dir, yaw) {
		p.root.updateMatrixWorld(true); const c = Math.cos(yaw), s = Math.sin(yaw), w = (x, y, z) => new V3(x * c + z * s, y, -x * s + z * c);
		this.setBat(p.gripPos ? p.gripPos(new V3()) : p.handPos(new V3()), w(...dir), w(0, 0, -1), p.kind);
	}
	setBat(pos, d, face, who = this.who("batter")) {
		const bat = this.bats[who];
		const y = d.clone().normalize().negate(), z = face.clone().negate(); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) { z.set(1, 0, 0).addScaledVector(y, -y.x); } z.normalize();
		const x = new V3().crossVectors(y, z);
		bat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); bat.position.copy(pos);
	}

	updateBall(game, k, dt) {
		if (game.phase === "runup" && !game.side && this.ringT === null && game.plan.runup - game.t < 0.28) { this.markLanding(game); }
		const b = game.ball, m = this.ball, cam = this.sc.camera.position;
		const now = new V3(b.x, b.y, b.z);
		if (game.phase === "runup" || game.phase === "ready" || game.phase === "traffic") {
			const p = this.people[game.bowler.kind]; p.root.updateMatrixWorld(true); p.handPos(m.position, game.phase === "runup" && game.plan.style === "left" ? "L" : "R"); m.visible = true; m.scale.setScalar(1.2); this.blob.visible = false; this.lastBall = null; this.fadeRing(dt); return;
		}
		if (game.holder && b.shown) { const f = game.holder, kind = f.role === "bowler" ? game.bowler.kind : f.role === "keeper" ? "keeper" : f.name, p = this.people[kind]; p.root.updateMatrixWorld(true); p.handPos(now, p.lead || "R"); }
		if (this.keeperHas && !b.shown && game.phase === "dead") { const p = this.people.keeper; p.root.updateMatrixWorld(true); p.handPos(m.position, "R"); m.visible = p.root.visible; m.scale.setScalar(1.2); this.blob.visible = false; this.lastBall = null; this.trail.clear(); return; }
		m.visible = b.shown && !b.gone;
		const last = this.lastBall && this.lastBall.distanceTo(now) < 3 ? this.lastBall : now;
		m.position.lerpVectors(last, now, game.holder ? 1 : k); this.lastBall = now;
		// Out of the hand and onto its path, without a jump.
		if (game.phase === "flight" && game.t < 0.16) { const p = this.people[game.bowler.kind], w = ease(cl(1 - game.t / 0.16)); if (p.handAt) { const q0 = game.flight.pts[0]; m.position.x += (p.handAt.x - q0[0]) * w; m.position.y += (p.handAt.y - q0[1]) * w; m.position.z += (p.handAt.z - q0[2]) * w; } }
		// It turns as fast as it travels, and lies still when it stops.
		if (!game.holder) { const v = Math.min(22, Math.hypot(b.vx || 0, b.vz || 0)); m.rotation.x += dt * v * 2.4 * Math.sign(b.vz || 1); m.rotation.z -= dt * v * 0.5; }
		// Never let the ball get too small to follow on screen.
		const r = Math.max(0.048, cam.distanceTo(m.position) * 0.0043); this.r = r; m.scale.setScalar(r / 0.036);
		m.position.y = Math.max(m.position.y, r * 0.9);
		this.blob.visible = m.visible && Math.abs(m.position.x) < this.site.half - 0.05; const hgt = m.position.y;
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
		const c = game.cow, C = this.cow, t = this.t; if (game.cowSpots) {
			C.root.position.set(c.x, 0, c.z); turn(C.root, c.walking ? yawTo(Math.sin(c.heading), Math.cos(c.heading)) : C.root.rotation.y, 1 - Math.exp(-dt * 2.5));
			C.update(t, c.walking && game.phase !== "live" && game.phase !== "dead", Math.max(0, 1 - (t - (this.cowJolt ?? -9)) * 0.9));
		}
		const w = game.live && game.live.stray; if (w && w.on && w.by && this.lane.stray && this.people[w.by.name]) { this.people[w.by.name].handPos(this.lane.stray.position, "R"); this.lane.shine.position.copy(this.lane.stray.position); }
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
		const p = this.people[this.who(kind)]; if (!p || !p.root.visible) { return null; }
		const v = new V3(0, p.height * 1.16, 0).add(p.root.position).project(this.sc.camera);
		return v.z < 1 && Math.abs(v.x) < 1.1 ? { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } : null;
	}
}
export { CAST };
