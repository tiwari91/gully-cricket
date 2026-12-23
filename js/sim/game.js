// One chase, from the first ball to the result. No drawing, no clock, no Math.random:
// call step(input) 120 times for each second of play and read the state.
import { makeRng, clamp, lerp } from "./rng.js";
import { BALL_R, CREASE_Z, FAR_CREASE_Z, FAR_STUMPS_Z, HALF_W, PROPS, RUN_LEN, buildWorld } from "./layout.js";
import { SUB, exitOf, newBall, predict, stepBall } from "./physics.js";
import { RELEASE_Z, buildFlight, chooseBall, flightAt, flightAtZ } from "./bowling.js";
import { SWING, resolveShot } from "./batting.js";
import { rulesFor } from "./rules.js";
import { CHASES, FIELDS, FIELDER_NAMES, endlessAt } from "./chases.js";

export const DT = 1 / 120;
export const RUN_SPEED = 6.2, THROW = 14;
export const STUMPS = { bricks: { half: 0.19, h: 0.66 }, chair: { half: 0.23, h: 0.78 } };
const REACH = 0.62, REACH_Y = 1.8;
const COW_SPOTS = [ [ -2.9, -8.8 ], [ -2.6, -13.2 ], [ 2.5, -16.4 ], [ -2.4, -19.6 ] ];
export const SCOOTER_PATH = [ [ 7.5, -28.6 ], [ 3.4, -28.4 ], [ 1.5, -26.6 ], [ 1.2, -22 ], [ 1, -13 ], [ 0.2, -10.2 ], [ -2.2, -9.2 ], [ -8, -9.1 ] ];
const pathLen = SCOOTER_PATH.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - SCOOTER_PATH[i][0], p[1] - SCOOTER_PATH[i][1]), 0);

export function onPath(path, d) {
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (d <= l || i === path.length - 1) {
			const u = Math.min(1, d / l);
			return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
		}
		d -= l;
	}
}

export class Game {
	constructor({ seed = 1, chase = 1, endless = false, today = null } = {}) {
		this.seed = seed;
		this.rng = makeRng(seed);
		this.endless = endless;
		this.chase = endless ? endlessAt(0) : CHASES[chase - 1];
		this.today = today || this.chase.today;
		this.rules = rulesFor(this.today);
		this.stumps = STUMPS[this.chase.stumps];
		this.world = buildWorld();
		this.runs = 0; this.balls = 0; this.wickets = 0; this.bowled = 0;
		this.log = [];
		this.broken = [];
		this.stats = { fours: 0, sixes: 0, perfect: 0 };
		this.time = 0;
		this.events = [];
		this.result = null;
		this.ball = { ...newBall(0, 1, RELEASE_Z, 0, 0, 0), shown: false };
		this.run = { p: 0, dir: 0, runs: 0, atFar: false, armed: false };
		this.cow = { x: COW_SPOTS[0][0], z: COW_SPOTS[0][1], tx: COW_SPOTS[0][0], tz: COW_SPOTS[0][1], heading: 0, walking: false };
		this.dog = { on: false, x: -8, z: -9, state: "away" };
		this.traffic = null;
		this.bowler = { x: 0, z: -18, kind: this.chase.bowlers[0], name: "bowler", role: "bowler", cool: 0, vx: 0, vz: 0 };
		this.keeper = { x: 1.95, z: 0.7, name: "keeper", role: "keeper", cool: 0, vx: 0, vz: 0 };
		this.fielders = [];
		this.setField(true);
		this.enter("ready");
		this.readyFor = 2.4;
	}
	emit(type, data = {}) { this.events.push({ type, time: this.time, ...data }); }
	drain() { const e = this.events; this.events = []; return e; }
	enter(phase) { this.phase = phase; this.t = 0; }
	get need() { return this.chase.target === null ? null : Math.max(0, this.chase.target - this.runs); }
	get ballsLeft() { return this.chase.balls - this.balls; }
	get everyone() { return [ ...this.fielders, this.bowler, this.keeper ]; }

	// ---- between balls ----
	setField(first) {
		const c = this.chase, name = this.rng.pick(c.fields), F = FIELDS[name];
		this.fieldName = F.name;
		for (let i = 0; i < c.fielders; i++) {
			const [ x, z ] = F.at[i], hx = x + this.rng.range(-0.35, 0.35), hz = z + this.rng.range(-0.6, 0.6);
			if (!this.fielders[i]) { this.fielders[i] = { name: FIELDER_NAMES[i], role: "fielder", x: hx, z: hz, vx: 0, vz: 0, cool: 0 }; }
			Object.assign(this.fielders[i], { hx, hz, job: "home", tx: hx, tz: hz });
			if (first) { this.fielders[i].x = hx; this.fielders[i].z = hz; }
		}
	}
	nextBall() {
		if (this.endless) {
			const c = endlessAt(this.balls);
			this.chase = c;
		}
		const list = this.chase.bowlers, kind = this.endless ? list[0] : list[Math.floor(this.bowled / Math.ceil((this.chase.balls + 1) / list.length)) % list.length];
		if (kind !== this.bowler.kind) { this.bowler.kind = kind; this.emit("newBowler", { kind }); }
		this.setField(false);
		if (this.rng.chance(0.4)) {
			const s = this.rng.pick(COW_SPOTS);
			this.cow.tx = s[0]; this.cow.tz = s[1];
		}
		this.enter("ready");
		this.readyFor = 1.35;
	}
	startRunup() {
		this.plan = chooseBall(this.rng, this.bowler.kind, this.chase);
		this.flight = buildFlight(this.plan);
		this.swing = null;
		this.live = null;
		this.holder = null; this.thrown = null;
		this.dogBall = this.rng.chance(0.045);
		this.bowler.x = this.plan.x; this.bowler.z = this.plan.from;
		const due = this.bowled > 0 && this.time - (this.lastTraffic ?? -14) > 30;
		this.trafficAt = due && this.rng.chance(0.3) ? this.plan.runup * this.rng.range(0.35, 0.6) : null;
		Object.assign(this.run, { p: 0, dir: 0, runs: 0, atFar: false, armed: false });
		this.enter("runup");
		this.emit("runup", { kind: this.plan.kind, clue: this.plan.clue, tip: this.plan.tip });
	}
	startTraffic() {
		this.traffic = { d: 0, dur: pathLen / 8.2, t: 0 };
		this.lastTraffic = this.time;
		this.enter("traffic");
		for (const f of this.fielders) { f.tx = f.x >= 1 ? 3.6 : -3.4; f.tz = Math.abs(f.z + 9.2) < 2.4 && f.x < 1 ? -13.4 : f.z; if (f.z < -25 && f.x > 0) { f.tx = -3; } }
		this.bowler.tx = -2.2; this.bowler.tz = this.bowler.z;
		this.emit("traffic");
	}

	// ---- the clock ----
	step(input = {}) {
		this.time += DT; this.t += DT;
		this.stepRunnerInput(input);
		switch (this.phase) {
			case "ready": this.stepReady(); break;
			case "runup": this.stepRunup(); break;
			case "traffic": this.stepTraffic(); break;
			case "flight": this.stepFlight(input); break;
			case "live": this.stepLive(input); break;
			case "dead": this.stepDead(input); break;
			default: break;
		}
		if (this.phase !== "live") { this.stepDog(); }
		return this.phase;
	}
	walkHome(speed) {
		for (const f of this.fielders) { f.tx = f.hx; f.tz = f.hz; this.move(f, speed); }
		this.keeper.tx = 1.95; this.keeper.tz = 0.7; this.move(this.keeper, speed);
		const c = this.cow, dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
		c.walking = d > 0.1;
		if (c.walking) { c.x += dx / d * 0.75 * DT; c.z += dz / d * 0.75 * DT; c.heading = Math.atan2(dx, dz); }
	}
	stepReady() {
		this.walkHome(3.4);
		const start = { fast: -23.5, spin: -17.6, mystery: -19 }[this.bowler.kind];
		this.bowler.tx = 0; this.bowler.tz = start; this.move(this.bowler, 4);
		if (this.run.p !== 0) { this.run.p = Math.max(0, this.run.p - DT * RUN_SPEED / RUN_LEN); this.run.dir = this.run.p > 0 ? -1 : 0; }
		if (this.t > this.readyFor && this.run.p === 0) { this.startRunup(); }
	}
	stepRunup() {
		this.walkHome(2.4);
		const u = clamp(this.t / this.plan.runup, 0, 1);
		this.bowler.x = lerp(0, this.plan.x, u);
		this.bowler.z = lerp(this.plan.from, RELEASE_Z - 0.45, u * u * 0.35 + u * 0.65);
		if (this.trafficAt !== null && this.t > this.trafficAt) { this.trafficAt = null; this.startTraffic(); return; }
		if (u >= 1) {
			this.ball = { ...newBall(this.plan.x, this.plan.height, RELEASE_Z, 0, 0, 0), shown: true };
			this.pitched = false;
			this.enter("flight");
			this.emit("release", { kind: this.plan.kind, type: this.plan.type, bounce: this.flight.bounce });
		}
	}
	stepTraffic() {
		const s = this.traffic;
		s.t += DT;
		s.d = pathLen * clamp(s.t / s.dur, 0, 1);
		for (const f of [ ...this.fielders, this.bowler ]) { this.move(f, 4.2); }
		if (s.t > s.dur + 0.4) {
			this.traffic = null;
			this.emit("trafficEnd");
			this.enter("ready"); this.readyFor = 1.2;
		}
	}
	stepFlight(input) {
		const f = this.flight;
		if (input.shot && !this.swing) {
			const res = resolveShot(this.rng, f, input.shot, this.t);
			this.swing = { shot: input.shot, press: this.t, res };
			this.emit("swing", { shot: input.shot });
		}
		const p = flightAt(f, this.t), b = this.ball, pz = b.z;
		b.vx = (p.x - b.x) / DT; b.vy = (p.y - b.y) / DT; b.vz = (p.z - b.z) / DT;
		b.x = p.x; b.y = p.y; b.z = p.z;
		if (!this.pitched && this.t >= f.bounce.t) { this.pitched = true; this.emit("pitch", { x: f.bounce.x, z: f.bounce.z }); }
		this.followThrough();
		const s = this.swing;
		if (s && !s.done && this.t >= s.press + SWING) {
			s.done = true;
			if (s.res.vel && b.z < 1.1) { this.startLive(s.res); return; }
			this.emit("miss", { why: s.res.why || "Too late", res: s.res });
		}
		if (pz < 0 && b.z >= 0) {
			const at = flightAtZ(f, 0);
			if (Math.abs(at.x) < this.stumps.half + BALL_R * 0.8 && at.y < this.stumps.h + BALL_R) {
				this.emit("stumps", { end: 0 });
				this.finish({ out: "bowled" });
				return;
			}
			this.wide = !s && (at.x > 1.0 || at.x < -0.85 || at.y > 2);
		}
		if (b.z > 1.55) {
			this.emit("keeper");
			b.shown = false;
			this.finish(this.wide ? { runs: 1, wide: true } : { runs: 0, why: s ? "miss" : "leave" });
		}
	}
	followThrough() {
		const B = this.bowler;
		B.tx = -1.8; B.tz = -12.4; this.move(B, 3);
	}

	// ---- ball in play ----
	startLive(res) {
		const p = res.reach, b = this.ball;
		Object.assign(b, newBall(p.x, Math.max(BALL_R, p.y), Math.min(p.z, -0.2), res.vel.vx, res.vel.vy, res.vel.vz), { shown: true });
		this.live = { bounces: 0, high: false, wall: false, plan: null, replanIn: 0, chaser: null, search: null, capped: false, still: 0 };
		if (res.label === "Perfect") { this.stats.perfect++; }
		this.enter("live");
		const c = this.cow, long = Math.abs(Math.sin(c.heading)) > 0.7;
		this.cowBox = { tag: "cow", x0: c.x - (long ? 0.95 : 0.36), x1: c.x + (long ? 0.95 : 0.36), y0: 0, y1: 1.35, z0: c.z - (long ? 0.36 : 0.95), z1: c.z + (long ? 0.36 : 0.95), e: 0.12, k: 0.3 };
		this.boxes = [ ...this.world.boxes, this.cowBox ];
		this.emit("hit", { shot: res.shot, label: res.label, q: res.q, edge: !!res.edge, res });
		this.replan();
	}
	replan() {
		const L = this.live, { path, end } = predict(this.ball, this.boxes, L);
		L.plan = { path, end, at: this.t };
		L.replanIn = 0.3;
		let best = null;
		const react = Math.max(0, 0.38 / this.chase.skill - this.t);
		for (const f of this.everyone) {
			if (f.role === "keeper" && !path.some(p => p.z > -4 && p.t > 0.3)) { continue; }
			const speed = this.speedOf(f);
			let first = null;
			for (const p of path) {
				if (first !== null && p.t > first + 0.9) { break; }
				if (p.y > REACH_Y) { continue; }
				const d = Math.max(0, Math.hypot(p.x - f.x, p.z - f.z) - REACH * 0.7);
				if (d / speed + react <= p.t) {
					// A fair catch is worth a small wait.
					first ??= p.t;
					const catchable = p.bounces === 0 && L.bounces === 0 && (!p.wall || this.rules.wallCatch);
					const one = this.rules.oneBounce && p.bounces === 1 && p.high && (!p.wall || this.rules.wallCatch) && p.y > 0.5 && p.y < 1.4;
					const score = p.t - (catchable ? 0.8 : one ? 0.6 : 0);
					if (!best || score < best.score) { best = { f, p, score }; }
				}
			}
		}
		if (!best && path.length) {
			const p = path[path.length - 1];
			let near = null;
			for (const f of this.fielders.concat(this.bowler)) {
				const d = Math.hypot(p.x - f.x, p.z - f.z);
				if (!near || d < near.d) { near = { f, d }; }
			}
			best = { f: near.f, p: { ...p, t: Math.max(p.t, near.d / this.speedOf(near.f)) } };
		}
		if (!best) { return; }
		L.chaser = best.f; L.meet = best.p; L.eta = best.p.t;
		for (const f of this.everyone) {
			if (f === best.f) { f.job = "chase"; f.tx = clamp(best.p.x, -HALF_W + 0.3, HALF_W - 0.3); f.tz = clamp(best.p.z, -31.6, 2.5); }
			else if (f === this.bowler) { f.job = "cover"; f.tx = -0.55; f.tz = FAR_STUMPS_Z - 0.35; }
			else if (f === this.keeper) { f.job = "cover"; f.tx = 0.6; f.tz = 0.35; }
			else { f.job = "back"; f.tx = lerp(f.hx, clamp(best.p.x, -3.8, 3.8), 0.35); f.tz = lerp(f.hz, best.p.z, 0.3); }
		}
		if (best.f === this.bowler && this.fielders[0]) {
			let c = null;
			for (const f of this.fielders) { const d = Math.hypot(f.x, f.z - FAR_STUMPS_Z); if (!c || d < c.d) { c = { f, d }; } }
			c.f.job = "cover"; c.f.tx = -0.55; c.f.tz = FAR_STUMPS_Z - 0.35;
		}
	}
	speedOf(f) { return (f.role === "bowler" ? 3.4 : 4.3) * (0.55 + 0.45 * this.chase.skill); }

	stepLive(input) {
		const L = this.live, b = this.ball;
		// The first moments: nobody has moved yet.
		const awake = this.t > 0.36 / this.chase.skill;
		if (!this.holder && !this.thrown && !L.search && b.shown) {
			for (let i = 0; i < Math.round(DT / SUB) && !this.over; i++) {
				stepBall(b, this.boxes, (k, d) => this.onContact(k, d));
				if (this.phase !== "live" || L.search) { break; }
				const out = exitOf(b);
				if (out) { this.leftLane(out); break; }
				if (awake || L.bounces > 0) { this.tryHands(); }
				if (this.holder || this.phase !== "live") { break; }
			}
			if (this.phase !== "live") { return; }
			L.replanIn -= DT; L.eta = Math.max(0, L.eta - DT);
			if (L.replanIn <= 0 && !this.holder && !L.search) { this.replan(); }
		}
		for (const f of this.everyone) {
			if (f === this.holder) { continue; }
			f.cool = Math.max(0, f.cool - DT);
			if (awake) { this.move(f, this.speedOf(f)); }
		}
		this.stepDog();
		if (this.phase !== "live") { return; }
		if (L.search) { this.stepSearch(); }
		if (this.holder) { this.stepHolder(input); }
		if (this.thrown) { this.stepThrow(); }
		if (this.phase !== "live") { return; }
		this.stepRunners(input);
		if (this.t > 16 && this.phase === "live") { this.finish({ runs: this.run.runs, why: "time" }); }
	}
	onContact(kind, d) {
		const L = this.live, b = this.ball, R = this.rules;
		if (kind === "ground") {
			if (L.bounces === 0 && b.top > 1) { L.high = true; }
			L.bounces++;
			this.emit("bounce", { v: d.v, x: b.x, z: b.z });
			if (L.bounces === 1) { L.replanIn = 0; }
			return;
		}
		if (kind === "drain") {
			this.emit("drain", { x: b.x, z: b.z });
			if (R.drainRuns) { this.finish({ runs: Math.max(R.drainRuns, this.run.runs), why: "drain" }); return; }
			L.search = { t: this.rng.range(2.3, 4.2), x: b.x, z: b.z, there: false };
			L.wasInDrain = true;
			b.shown = false;
			this.sendSearcher();
			return;
		}
		if (kind === "wire") { this.emit("wire"); this.finish({ replay: true, why: "wire" }); return; }
		if (kind === "washing") {
			this.emit("washing");
			if (R.washing) { this.finish({ runs: R.washing, boundary: true, why: "washing" }); return; }
			L.wall = true; L.replanIn = 0;
			return;
		}
		if (kind === "window") {
			const w = d.window;
			if (this.broken.includes(w.id)) { b.gone = true; b.shown = false; this.finish({ runs: this.run.runs, why: "oldWindow" }); return; }
			this.broken.push(w.id);
			this.emit("window", { id: w.id, x: b.x, y: b.y, z: b.z, side: w.side });
			b.gone = true; b.shown = false;
			this.finish(R.windowOut ? { out: "window" } : { runs: -4, why: "windowFree" });
			return;
		}
		const onFull = L.bounces === 0 && !L.wall;
		this.emit("knock", { tag: d.tag, v: d.v, x: b.x, y: b.y, z: b.z });
		if (d.tag === "end") { this.finish({ runs: onFull ? 6 : 4, boundary: true, why: "end" }); return; }
		if (d.tag === "gate") { this.finish({ runs: R.gate, boundary: true, why: "gate" }); return; }
		if (d.tag === "scooter" && R.scooter) { this.finish({ runs: R.scooter, boundary: true, why: "scooter" }); return; }
		if (d.tag === "balcony" && d.axis === "y" && b.y > 3) { b.shown = false; this.finish({ runs: this.run.runs, why: "aunty" }); return; }
		L.wall = true; L.replanIn = Math.min(L.replanIn, 0.12);
	}
	leftLane(how) {
		if (how === "alley") { this.finish({ runs: this.rules.alley, boundary: true, why: "alley" }); }
		else if (how === "over") { this.emit("over"); this.finish({ runs: 6, boundary: true, out: this.rules.overOut ? "over" : null, why: "over" }); }
		else { this.finish({ runs: 0, why: "behind" }); }
	}
	tryHands() {
		const L = this.live, b = this.ball, speed = Math.hypot(b.vx, b.vy, b.vz);
		for (const f of this.everyone) {
			if (f.cool > 0) { continue; }
			const d = Math.hypot(b.x - f.x, b.z - f.z);
			if (d > (speed < 1.5 ? 1 : REACH) || b.y > REACH_Y) { continue; }
			const skill = this.chase.skill, stretch = Math.min(1, d / REACH);
			const air = L.bounces === 0 && (!L.wall || this.rules.wallCatch);
			const one = this.rules.oneBounce && L.bounces === 1 && L.high && (!L.wall || this.rules.wallCatch) && b.y > 0.3;
			// Wait half a moment for a ball that is coming up nicely off its one bounce.
			if (!air && !one && this.rules.oneBounce && L.bounces === 1 && L.high && !L.wall && b.vy > 1.5) { continue; }
			f.cool = 0.55;
			if (air || one) {
				const p = air ? clamp((1.1 - 0.024 * speed - 0.22 * stretch) * (0.35 + 0.65 * skill), 0.08, 0.97) : clamp((0.9 - 0.035 * speed - 0.2 * stretch) * skill, 0.05, 0.85);
				if (this.rng.chance(p)) {
					this.holder = f; b.vx = b.vy = b.vz = 0;
					this.emit("catch", { by: f.name, one, x: b.x, y: b.y, z: b.z });
					this.finish({ out: one ? "oneBounce" : "caught", by: f.name });
					return;
				}
				if (air) {
					this.emit("drop", { by: f.name, x: b.x, y: b.y, z: b.z });
					b.vx *= 0.22; b.vz *= 0.22; b.vy = 1.2; L.bounces = 2; L.replanIn = 0.15; b.rolling = false;
					return;
				}
			}
			const p = clamp(1.18 - 0.036 * speed - 0.2 * stretch, 0.25, 0.98) * (0.4 + 0.6 * skill) + (speed < 6 ? 0.2 : 0);
			if (this.rng.chance(p)) {
				this.holder = f; f.hold = 0.58; f.vx = f.vz = 0;
				b.vx = b.vy = b.vz = 0;
				this.emit("stop", { by: f.name });
			} else {
				this.emit("fumble", { by: f.name });
				b.vx = b.vx * 0.35 + this.rng.range(-0.8, 0.8); b.vz *= 0.35; b.vy = Math.min(1.5, Math.abs(b.vy) + 0.6); b.rolling = false; L.replanIn = 0.12;
				L.bounces = Math.max(2, L.bounces);
			}
			return;
		}
	}
	sendSearcher() {
		const L = this.live;
		let near = null;
		for (const f of this.fielders) { const d = Math.hypot(f.x - L.search.x, f.z - L.search.z); if (!near || d < near.d) { near = { f, d }; } }
		L.chaser = near.f; near.f.job = "search";
		near.f.tx = L.search.x - Math.sign(L.search.x) * 0.45; near.f.tz = L.search.z;
	}
	stepSearch() {
		const L = this.live, s = L.search, f = L.chaser;
		if (!s.there) {
			if (Math.hypot(f.x - f.tx, f.z - f.tz) < 0.35) { s.there = true; f.job = "dig"; this.emit("search", { by: f.name }); }
			return;
		}
		s.t -= DT;
		if (s.t <= 0) {
			L.search = null; this.holder = f; f.hold = 0.4; f.job = "chase";
			Object.assign(this.ball, { shown: true, x: f.x, y: 0.9, z: f.z });
			this.emit("found", { by: f.name });
		}
	}
	stepHolder(input) {
		const f = this.holder, b = this.ball, R = this.run;
		f.hold -= DT;
		b.x = f.x + 0.16; b.y = 1.05; b.z = f.z + 0.1;
		if (f.hold > 0) { return; }
		if (R.dir === 0 && !(input.run && R.armed)) {
			this.live.still += DT;
			if (this.live.still > 0.45) { this.finish({ runs: R.runs, why: "held" }); }
			return;
		}
		this.live.still = 0;
		if (R.dir === 0) { return; }
		// Throw at the end that is nearer.
		const d0 = Math.hypot(f.x, f.z), d1 = Math.hypot(f.x, f.z - FAR_STUMPS_Z), end = d0 < d1 ? 0 : 1, dist = Math.min(d0, d1);
		const tz = end ? FAR_STUMPS_Z : 0;
		if (dist < 1.1) { this.breakStumps(end); if (this.phase === "live") { f.hold = 0.3; } return; }
		const direct = this.rng.chance(clamp(0.66 - 0.022 * dist, 0.16, 0.6) * this.chase.skill);
		this.thrown = { x: b.x, y: b.y, z: b.z, tx: 0, tz, end, t: 0, dur: Math.max(0.12, dist / THROW), dist, direct };
		f.cool = 0.8;
		this.holder = null;
		this.emit("throw", { by: f.name, end });
	}
	stepThrow() {
		const T = this.thrown, b = this.ball;
		T.t += DT;
		const u = clamp(T.t / T.dur, 0, 1);
		b.x = lerp(T.x, T.tx, u); b.z = lerp(T.z, T.tz, u);
		b.y = lerp(T.y, 0.5, u) + 4 * u * (1 - u) * (0.12 + T.dist * 0.035);
		if (u < 1) { return; }
		this.thrown = null;
		if (T.direct) { this.breakStumps(T.end); if (this.phase !== "live") { return; } }
		let near = null;
		for (const f of this.everyone) { const d = Math.hypot(f.x, f.z - T.tz); if (!near || d < near.d) { near = { f, d }; } }
		if (near.d < 1.4 && this.rng.chance(0.93)) {
			this.holder = near.f; near.f.hold = T.direct ? 0.35 : 0.24;
			this.emit("stop", { by: near.f.name });
			return;
		}
		// Nobody there: it runs on, and there may be an extra run in it.
		const dx = T.tx - T.x, dz = T.tz - T.z, d = Math.hypot(dx, dz) || 1;
		Object.assign(b, { vx: dx / d * 4.5, vz: dz / d * 4.5, vy: 0.4, rolling: false, y: 0.4, top: 0.4 });
		if (T.end === 0) { b.vx = 1.2; b.vz = Math.min(b.vz, 0) - 0.4; }
		this.live.bounces = 2; this.live.replanIn = 0;
		this.emit("overthrow");
	}
	breakStumps(end) {
		const R = this.run, short = R.p > 0.03 && R.p < 0.97;
		this.emit("stumps", { end });
		if (short) { this.emit("runout", { end }); this.finish({ out: "runout", runs: R.runs }); }
	}

	// ---- running ----
	// p goes from 0 (your end) to 1 (bowler's end). Your partner is always at the mirror position.
	stepRunnerInput(input) {
		if (!input.run && this.phase === "live") { this.run.armed = true; }
	}
	get cap() { return this.live && this.live.wasInDrain ? this.rules.drainCap : 6; }
	stepRunners(input) {
		const R = this.run, want = !!input.run && R.armed;
		if (R.dir === 0) {
			if (want && R.runs < this.cap && this.t > 0.12) { R.dir = R.atFar ? -1 : 1; R.turned = false; this.emit("run"); }
			return;
		}
		const from = R.atFar ? 1 : 0, done = Math.abs(R.p - from);
		// Let go early and you turn back. Past the middle you must finish the run.
		const forward = R.atFar ? -1 : 1;
		if (!want && done < 0.42 && R.dir === forward) { R.dir = -forward; R.turned = true; this.emit("sentBack"); }
		if (want && R.turned && R.dir !== forward) { R.dir = forward; R.turned = false; }
		R.p += R.dir * RUN_SPEED / RUN_LEN * DT;
		if (R.p <= 0 || R.p >= 1) {
			const now = R.p >= 1;
			R.p = now ? 1 : 0;
			if (now !== R.atFar) {
				R.atFar = now; R.runs++;
				this.emit("ran", { runs: R.runs });
				if (R.runs >= this.cap) { this.emit("cap"); this.finish({ runs: R.runs, why: "cap" }); return; }
				if (this.need !== null && R.runs >= this.need) { this.finish({ runs: R.runs, why: "held" }); return; }
			}
			R.dir = 0; R.turned = false;
		}
	}
	// Seconds until the stumps could be broken, and seconds the runners still need. For the running guide and the bot.
	runRisk() {
		const L = this.live, R = this.run;
		if (this.phase !== "live") { return null; }
		const from = R.atFar ? 1 : 0, left = R.dir === 0 ? 1 : R.dir > 0 ? 1 - R.p : R.p;
		const need = left * RUN_LEN / RUN_SPEED;
		let have;
		if (this.thrown) { have = this.thrown.dur - this.thrown.t + (this.thrown.direct ? 0 : 0.24); }
		else {
			const f = this.holder || L.chaser, at = this.holder ? f : L.search || L.meet || f;
			const d = Math.min(Math.hypot(at.x, at.z), Math.hypot(at.x, at.z - FAR_STUMPS_Z));
			const wait = this.holder ? Math.max(0, f.hold) : L.search ? (L.search.there ? L.search.t : 3) + 0.4 : L.eta + 0.58;
			have = wait + d / THROW + 0.2;
		}
		return { need, have, margin: have - need, from };
	}

	// ---- everyone on foot ----
	move(f, speed) {
		const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz), v = Math.min(speed, d * 5);
		const wx = d > 0.02 ? dx / d * v : 0, wz = d > 0.02 ? dz / d * v : 0, k = Math.min(1, DT * 9);
		f.vx += (wx - f.vx) * k; f.vz += (wz - f.vz) * k;
		f.x += f.vx * DT; f.z += f.vz * DT;
		f.x = clamp(f.x, -HALF_W + 0.25, HALF_W - 0.25);
		for (const o of PROPS) { if (o.y0 < 1) { pushOut(f, o.x0 - 0.2, o.x1 + 0.2, o.z0 - 0.2, o.z1 + 0.2); } }
		const c = this.cow;
		if (this.cowBox && this.phase === "live") { const o = this.cowBox; pushOut(f, o.x0 - 0.2, o.x1 + 0.2, o.z0 - 0.2, o.z1 + 0.2); }
		else { pushOut(f, c.x - 0.75, c.x + 0.75, c.z - 0.75, c.z + 0.75); }
	}
	stepDog() {
		const D = this.dog, b = this.ball, L = this.live;
		if (this.phase === "live" && this.dogBall && !D.on && L.bounces > 0 && this.t > 0.9 && b.shown && !this.holder && !this.thrown && Math.hypot(b.vx, b.vz) < 9 && b.z < -5) {
			Object.assign(D, { on: true, x: -6.5, z: -9.2, state: "fetch" });
			this.emit("dogComes");
		}
		if (!D.on) { return; }
		const target = D.state === "fetch" ? [ b.x, b.z ] : D.x > -3.4 && Math.abs(D.z + 9.2) > 1.6 ? [ -3, -9.2 ] : [ -9, -9.2 ];
		const dx = target[0] - D.x, dz = target[1] - D.z, d = Math.hypot(dx, dz) || 1;
		D.x += dx / d * 7.6 * DT; D.z += dz / d * 7.6 * DT; D.heading = Math.atan2(dx, dz);
		if (D.state === "fetch") {
			if (this.phase !== "live" || this.holder || this.thrown || L.search) { D.state = "leave"; }
			else if (d < 0.35 && b.y < 0.7) {
				D.state = "carry"; b.shown = false; D.has = true;
				this.emit("dog");
				this.finish({ runs: this.run.runs + 2, why: "dog" });
			}
		} else if (D.x < -7.5) { D.on = false; D.has = false; D.state = "away"; }
	}

	// ---- the end of the ball ----
	finish(r) {
		if (this.phase === "dead" || this.phase === "over") { return; }
		const last = !this.endless && this.ballsLeft === 1 && !r.wide && !r.replay;
		let runs = r.runs || 0;
		if (r.boundary) { runs = Math.max(runs, this.run.runs); }
		if (last && this.rules.lastDouble && runs > 0) { runs *= 2; r.doubled = true; }
		this.runs = Math.max(0, this.runs + runs);
		if (!r.replay) { this.bowled++; if (!r.wide) { this.balls++; } }
		if (r.out) { this.wickets++; }
		if (r.boundary && runs >= 4) { if (r.why === "over" || (r.why === "end" && r.runs === 6) || (r.runs === 6)) { this.stats.sixes++; } else { this.stats.fours++; } }
		this.last = { ...r, runs, shot: this.swing ? this.swing.shot : null, swing: this.swing };
		this.log.push({ runs, out: r.out || null, wide: !!r.wide, replay: !!r.replay, why: r.why || null, shot: this.last.shot });
		this.run.dir = 0;
		this.enter("dead");
		this.deadFor = r.out ? 2.6 : r.boundary ? 2.3 : r.why === "dog" ? 2.8 : 1.25;
		this.emit("result", this.last);
		const c = this.chase;
		if (c.target !== null && this.runs >= c.target) { this.result = "won"; }
		else if (this.wickets >= c.wickets || this.ballsLeft <= 0) { this.result = "lost"; }
	}
	stepDead(input) {
		const b = this.ball, r = this.last;
		if (r.out || r.boundary || r.why === "behind") {
			// Let the ball finish its flight for the camera.
			if (b.shown && !this.holder && !b.gone && this.boxes && this.live) { for (let i = 0; i < 2; i++) { stepBall(b, this.boxes, () => {}); if (b.y < 0) { b.shown = false; } } }
		}
		if (r.out === "bowled" && b.shown) { b.z = Math.min(b.z + 2 * DT, 1.4); b.y = Math.max(BALL_R, b.y - 1.5 * DT); }
		const skip = input.shot && this.t > 0.6;
		if (this.t > this.deadFor || skip) {
			b.shown = false; this.holder = null; this.thrown = null;
			if (this.result) { this.enter("over"); this.emit("over_" + this.result); this.emit("end", { result: this.result }); }
			else { this.nextBall(); }
		}
	}
	summary() {
		return { result: this.result, runs: this.runs, balls: this.balls, wickets: this.wickets, target: this.chase.target, chase: this.chase.id, stars: this.stars(), ...this.stats };
	}
	stars() {
		if (this.result !== "won") { return 0; }
		return 1 + (this.ballsLeft >= 2 ? 1 : 0) + (this.wickets === 0 ? 1 : 0);
	}
}
// Keeps people out of solid things, and slides them round the lane side instead of getting stuck.
function pushOut(f, x0, x1, z0, z1) {
	if (f.x <= x0 || f.x >= x1 || f.z <= z0 || f.z >= z1) { return; }
	const l = f.x - x0, r = x1 - f.x, n = f.z - z0, s = z1 - f.z;
	const inner = (x0 + x1) / 2 > 0 ? -1 : 1;
	if (inner < 0 ? l < Math.min(n, s) : r < Math.min(n, s)) { f.x = inner < 0 ? x0 : x1; return; }
	if (n < s) { f.z = z0; } else { f.z = z1; }
	if (Math.abs(f.tz - f.z) > 0.3) { f.x += inner * 3.2 * DT; }
}
