// One chase, from the first ball to the result. No drawing, no clock, no Math.random:
// call step(input) 120 times for each second of play and read the state.
import { makeRng, clamp, hyp, lerp } from "./rng.js";
import { BALL_R, CREASE_Z, FAR_CREASE_Z, FAR_STUMPS_Z, RUN_LEN, TWO_LINE, WIDE, isWide } from "./layout.js";
import { SITES } from "./sites.js";
import { SUB, exitOf, newBall, predict, stepBall } from "./physics.js";
import { Batting, TEAM } from "./team.js";
import { RELEASE_Z, armOf, buildFlight, chooseBall, flightAt, flightAtZ } from "./bowling.js";
import { SWING, fitFor, resolveShot } from "./batting.js";
import { rulesFor } from "./rules.js";
import { BATS, SETTINGS } from "./settings.js";
import { CHASES, FIELDS, FIELDER_NAMES, LESSON, endlessAt } from "./chases.js";

export const DT = 1 / 120;
export const RUN_SPEED = 6.2, THROW = 14;
export const STUMPS = { bricks: { half: 0.19, h: 0.66 }, chair: { half: 0.23, h: 0.78 } };
const REACH = 0.62, REACH_Y = 1.8;
export const SCOOTER_PATH = [ [ 7.5, -28.6 ], [ 3.4, -28.4 ], [ 1.5, -26.6 ], [ 1.2, -22 ], [ 1, -13 ], [ 0.2, -10.2 ], [ -2.2, -9.2 ], [ -8, -9.1 ] ];
const pathLen = SCOOTER_PATH.slice(1).reduce((s, p, i) => s + hyp(p[0] - SCOOTER_PATH[i][0], p[1] - SCOOTER_PATH[i][1]), 0);

export function onPath(path, d) {
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], l = hyp(b[0] - a[0], b[1] - a[1]);
		if (d <= l || i === path.length - 1) {
			const u = Math.min(1, d / l);
			return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
		}
		d -= l;
	}
}

// Does the straight way from a to b go through this box?
function through(p, q, o) {
	let a = 0, b = 1;
	for (const [ s, d, lo, hi ] of [ [ p.x, q.x - p.x, o.x0, o.x1 ], [ p.z, q.z - p.z, o.z0, o.z1 ] ]) { if (Math.abs(d) < 1e-6) { if (s <= lo || s >= hi) { return false; } } else { const u = (lo - s) / d, w = (hi - s) / d; a = Math.max(a, Math.min(u, w)); b = Math.min(b, Math.max(u, w)); } }
	return b - a > 0.02;
}

export class Game {
	// chase: a number on the ladder, or a whole description of the same kind (one half of a match).
	constructor({ seed = 1, chase = 1, endless = false, lesson = false, today = null, bat = "plank", setting = null, bowlers = undefined, crew = null, gullyRules = null } = {}) {
		this.crew = crew;                      // another batting side than the usual five (the season)
		this.seed = seed;
		this.rng = makeRng(seed);
		this.endless = endless; this.lesson = lesson ? { step: 0, tries: 0 } : null; this.bowlers = bowlers;
		this.chase = lesson ? LESSON : endless ? endlessAt(0, bowlers) : typeof chase === "object" ? chase : CHASES[chase - 1];
		this.bat = BATS[bat] || BATS.plank; this.setting = setting || this.chase.setting || "day"; this.place = SETTINGS[this.setting]; this.site = SITES[this.place.site || "lane"];
		this.today = today || this.chase.today;
		this.rules = rulesFor(this.today, this.site.id);
		if (gullyRules) {
			if (gullyRules.oneTipHand) { this.rules.oneBounce = true; }
			if (gullyRules.trialBall) { this.rules.trialBall = true; }
			if (gullyRules.windowFine) { this.rules.windowOut = true; this.rules.windowFine = true; }
		}
		this.stumps = STUMPS[this.chase.stumps];
		this.runs = 0; this.balls = 0; this.wickets = 0; this.bowled = 0;
		this.log = [];
		// Everybody bats: short turns in a short chase.
		this.team = new Batting(lesson ? Infinity : endless ? 6 : Math.max(2, Math.ceil(this.chase.balls / 5)), this.roster);
		this.dispute = null; this.lastDispute = -9;
		this.habit = { shot: null, n: 0 };     // the shot you keep playing, and how many times in a row
		this.broken = [];
		this.stats = { fours: 0, sixes: 0, perfect: 0 };
		this.time = 0;
		this.events = [];
		this.result = null;
		this.ball = { ...newBall(0, 1, RELEASE_Z, 0, 0, 0), shown: false };
		this.run = { p: 0, dir: 0, runs: 0, atFar: false, armed: false };
		const c0 = this.cowSpots ? this.cowSpots.left[0] : [ -99, -99 ];
		this.cow = { x: c0[0], z: c0[1], tx: c0[0], tz: c0[1], heading: 0, walking: false, side: "left" };
		this.dark = false;
		this.dog = { on: false, x: -8, z: -9, state: "away" };
		this.traffic = null;
		this.bowler = somebody("bowler", "bowler", 0, -18, this.chase.bowlers[0]);
		this.keeper = somebody("keeper", "keeper", 1.95, 0.7);
		this.fielders = [];
		this.setField(true); this.nameField();
		this.enter("ready");
		this.readyFor = 2.4;
	}
	// Who bats, and what everybody is a little better or worse at.
	get roster() { return this.crew || TEAM; }
	// Who can field for the other side: never one of the batters, never somebody who bowls.
	get names() { return this.crew ? [ ...(this.chase.names || []), ...FIELDER_NAMES, "spin", "mystery" ].filter((n, i, all) => !this.crew[n] && !this.chase.bowlers.includes(n) && all.indexOf(n) === i) : FIELDER_NAMES; }
	emit(type, data = {}) { this.events.push({ ...data, type, time: this.time }); }
	drain() { const e = this.events; this.events = []; return e; }
	enter(phase) { this.phase = phase; this.t = 0; }
	get need() { return this.chase.target === null ? null : Math.max(0, this.chase.target - this.runs); }
	get ballsLeft() { return this.chase.balls - this.balls; }
	get everyone() { return [ ...this.fielders, this.bowler, this.keeper ]; }

	// ---- between balls ----
	somebody(...a) { return somebody(...a); }
	setField(first) {
		const c = this.chase, name = this.rng.pick(c.fields), F = FIELDS[name];
		this.fieldName = F.name;
		for (let i = 0; i < c.fielders; i++) {
			const [ x0, z ] = F.at[i], x = x0 * (this.site.spread || 1), hx = x + this.rng.range(-0.35, 0.35), hz = z + this.rng.range(-0.6, 0.6);
			if (!this.fielders[i]) { this.fielders[i] = somebody(this.names[i], "fielder", hx, hz); }
			Object.assign(this.fielders[i], { hx, hz, job: "home", tx: hx, tz: hz });
			if (first) { this.fielders[i].x = hx; this.fielders[i].z = hz; }
		}
	}
	// She strolls about on one side. Crossing the pitch stops play. Not every place has a cow.
	get cowSpots() { return this.site.cow; }
	// Who bowls the next ball.
	get nextKind() {
		if (this.endless) { return endlessAt(this.balls, this.bowlers).bowlers[0]; }
		const list = this.chase.bowlers; return this.lesson ? list[0] : list[Math.floor(this.bowled / Math.ceil((this.chase.balls + 1) / list.length)) % list.length];
	}
	nextBall() {
		if (this.endless) {
			const c = endlessAt(this.balls, this.bowlers);
			this.chase = c;
		}
		const kind = this.nextKind;
		const over = kind !== this.bowler.kind; if (over) { const was = this.bowler.kind; this.bowler.kind = kind; this.setField(false); this.nameField(was); this.emit("newBowler", { kind }); }
		else { this.setField(false); this.nameField(); }
		this.changeEnds();
		if (this.dark) { this.dark = false; this.emit("lightsBack"); }
		else if (this.place.powerCut && !this.lesson && this.time - (this.lastCut ?? -20) > 45 && this.rng.chance(0.2)) { this.dark = true; this.lastCut = this.time; this.emit("powercut"); }
		if (this.cowSpots && this.rng.chance(0.4)) {
			const s = this.rng.pick(this.cowSpots[this.cow.side]);
			this.cow.tx = s[0]; this.cow.tz = s[1];
		}
		this.enter("ready");
		// A bowler who ran after the ball first needs to walk back.
		this.readyFor = Math.max(over ? 2.6 : this.came ? 2 : 1.35, 1.35 + clamp((this.bowler.z + 11.8) * 0.22, 0, 1.6));
	}
	// Who stands where. The bowlers of the other side who do not bowl now are in the field; children fill the rest.
	nameField(was = null) {
		const F = this.fielders, now = this.bowler.kind, all = this.endless ? this.bowlers || [ "spin", "fast", "Pinky", "mystery" ] : this.chase.bowlers;
		if (was) { const f = F.find(x => x.name === now); if (f) { f.name = was; } }
		const used = new Set([ now ]);
		F.forEach((f, i) => {
			if (f.name && !used.has(f.name) && f.set) { used.add(f.name); return; }
			const rest = this.lesson || i >= F.length - 1 ? [] : all, name = [ ...rest, ...this.names ].find(n => !used.has(n) && !F.some(x => x !== f && x.set && x.name === n)); f.name = name; f.set = true; used.add(name);
		});
	}
	// An odd run brings the other one on strike. After a wicket, or when a turn is over, the next friend walks in.
	changeEnds() {
		const R = this.run, r = this.last || {}, crossed = R.p > 0.5; this.came = null;
		if (this.lesson) { return; }
		this.came = this.team.after({ out: !!r.out, crossed });
		if (crossed) { R.p = 1 - R.p; R.atFar = false; }
		if (this.came) { this.emit("newBatter", this.came); }
	}
	// The same shot again and again: the bowler has seen it, and looks for a ball that does not suit it.
	pickBall() {
		const draw = () => { const p = chooseBall(this.rng, this.bowler.kind, this.chase); if (this.place.pitch) { p.e *= this.place.pitch; } return p; }, H = this.habit;
		let plan = draw(); if (H.n < 2) { return plan; }
		let fit = fitFor(buildFlight(plan), H.shot).fit;
		for (let i = 0; i < Math.min(3, H.n); i++) { const p = draw(), F = buildFlight(p), f = fitFor(F, H.shot).fit; if (f < fit && !isWide(flightAtZ(F, 0))) { plan = p; fit = f; } }
		return { ...plan, seen: H.n === 2 };
	}
	startRunup() {
		this.plan = this.lesson ? { ...LESSON.steps[this.lesson.step].plan } : this.pickBall();
		this.flight = buildFlight(this.plan);
		this.swing = null; this.wide = false;
		this.live = null;
		this.holder = null; this.thrown = null;
		this.dogBall = !this.lesson && this.site.dog && this.rng.chance(0.045);
		this.strayBall = !!this.site.stray && !this.place.night && !this.lesson && this.rng.chance(this.site.stray);
		this.roofBall = this.rng.chance(0.35);      // a ball on a roof may roll back down
		for (const f of this.everyone) { f.dive = null; f.wrong = 0; }
		this.bowler.x = this.plan.x; this.bowler.z = this.plan.from;
		const due = !this.lesson && this.bowled > 0 && this.time - (this.lastTraffic ?? -14) > 30;
		this.trafficAt = due && this.rng.chance(0.3) ? this.plan.runup * this.rng.range(0.35, 0.6) : null;
		this.trafficKind = this.rng.chance(0.4) || this.place.night ? this.site.stops.at(-1) : this.site.stops[0];
		Object.assign(this.run, { p: 0, dir: 0, runs: 0, atFar: false, armed: false });
		this.enter("runup");
		this.emit("runup", { kind: this.plan.kind, clue: this.plan.clue, tip: this.plan.tip, seen: !!this.plan.seen });
	}
	startTraffic() {
		this.lastTraffic = this.time;
		this.enter("traffic");
		if (this.trafficKind === "cow") {
			const c = this.cow, to = c.side === "left" ? "right" : "left", s = this.cowSpots[to][0], d = hyp(s[0] - c.x, s[1] - c.z);
			c.side = to; c.tx = s[0]; c.tz = s[1];
			this.traffic = { kind: "cow", d: 0, t: 0, dur: d / 1.55 };
			this.bowler.tx = this.bowler.x; this.bowler.tz = this.bowler.z;
			for (const f of this.fielders) { f.tx = f.x; f.tz = Math.abs(f.z - s[1]) < 1.6 ? s[1] - 2.4 : f.z; }
			this.emit("traffic", { kind: "cow" });
			return;
		}
		if (this.trafficKind === "kite") {
			// Somebody's kite is cut. It sails across, and everybody runs after it. Nobody ever gets it.
			const s = this.rng.chance(0.5) ? 1 : -1, z = this.rng.range(-17, -8); this.traffic = { kind: "kite", d: 0, t: 0, dur: 3.4, s, z, x: -s * 7, y: 5 };
			this.bowler.tx = this.bowler.x; this.bowler.tz = this.bowler.z; this.emit("traffic", { kind: "kite" }); return;
		}
		if (this.trafficKind === "balls") {
			// Three other matches, three balls, one pitch.
			const H = this.site.half, balls = [ 0, 1, 2 ].map(i => { const s = i % 2 ? -1 : 1, z = -5 - i * 4.4 + this.rng.range(-1, 1); return { x: s * (H + 1.5), z, vx: -s * this.rng.range(5.6, 7), vz: this.rng.range(-0.8, 0.8), late: i * 0.35 }; });
			this.traffic = { kind: "balls", d: 0, t: 0, dur: 4.6, balls }; this.bowler.tx = this.bowler.x; this.bowler.tz = this.bowler.z; this.emit("traffic", { kind: "balls" }); return;
		}
		if (this.trafficKind === "wave") {
			// One big wave comes over the pitch. Everybody runs up the sand.
			this.traffic = { kind: "wave", d: 0, t: 0, dur: 5.2, reach: 0 }; this.bowler.tx = -4.2; this.bowler.tz = this.bowler.z; this.fielders.forEach((f, i) => { f.tx = -4.6 + (i % 3) * 0.7; f.tz = f.z; }); this.emit("traffic", { kind: "wave" }); return;
		}
		this.traffic = { kind: "scooter", d: 0, dur: pathLen / 8.2, t: 0 };
		for (const f of this.fielders) { f.tx = f.x >= 1 ? 3.6 : -3.4; f.tz = Math.abs(f.z + 9.2) < 2.4 && f.x < 1 ? -13.4 : f.z; if (f.z < -25 && f.x > 0) { f.tx = -3; } }
		this.bowler.tx = -2.2; this.bowler.tz = this.bowler.z;
		this.emit("traffic", { kind: "scooter" });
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
			case "argue": this.stepArgue(input); break;
			default: break;
		}
		if (this.phase !== "live") { this.stepDog(); }
		return this.phase;
	}
	walkHome(speed) {
		for (const f of this.fielders) { f.tx = f.hx; f.tz = f.hz; this.move(f, speed); }
		this.keeper.tx = 1.95; this.keeper.tz = 0.7; this.move(this.keeper, speed);
		this.walkCow(0.75);
	}
	walkCow(v) {
		const c = this.cow, dx = c.tx - c.x, dz = c.tz - c.z, d = hyp(dx, dz);
		c.walking = d > 0.1;
		if (c.walking) { c.x += dx / d * v * DT; c.z += dz / d * v * DT; c.heading = Math.atan2(dx, dz); }
	}
	stepReady() {
		this.walkHome(3.4);
		this.bowler.tx = 0; this.bowler.tz = armOf(this.bowler.kind).from; this.move(this.bowler, 4);
		if (this.run.p !== 0) { this.run.p = Math.max(0, this.run.p - DT * RUN_SPEED / RUN_LEN); this.run.dir = this.run.p > 0 ? -1 : 0; }
		if (this.t > this.readyFor && this.run.p === 0 && this.wantsBall()) { this.startRunup(); }
	}
	// The other side bowls when it is ready. When you bowl, you decide (see bowl.js).
	wantsBall() { return true; }
	stepRunup() {
		this.walkHome(2.4);
		const u = clamp(this.t / this.plan.runup, 0, 1);
		this.bowler.x = lerp(0, this.plan.x, u);
		this.bowler.z = lerp(this.plan.from, RELEASE_Z - 0.12, u * u * 0.35 + u * 0.65);
		if (this.trafficAt !== null && this.t > this.trafficAt) { this.trafficAt = null; this.startTraffic(); return; }
		if (u >= 1) {
			this.letGo();
			this.ball = { ...newBall(this.plan.x, this.plan.height, RELEASE_Z, 0, 0, 0), shown: true };
			this.pitched = false;
			this.enter("flight");
			this.emit("release", { kind: this.plan.kind, ball: this.plan.type, bounce: this.flight.bounce });
		}
	}
	// The last moment before the ball leaves the hand.
	letGo() {}
	stepTraffic() {
		const s = this.traffic;
		s.t += DT;
		if (s.kind === "cow") { this.walkCow(1.55); }
		s.d = pathLen * clamp(s.t / s.dur, 0, 1);
		if (s.kind === "kite") {
			const u = clamp(s.t / s.dur, 0, 1); s.x = s.s * lerp(-7, 8, u); s.y = 4.4 - 2.3 * Math.sin(u * 2.7); s.zz = s.z + Math.sin(s.t * 2.1) * 1.3;
			this.fielders.forEach((f, i) => { if (s.t < s.dur * 0.8) { f.tx = clamp(s.x - s.s * (0.4 + i * 0.55), -this.site.half + 0.6, this.site.half - 0.6); f.tz = s.zz + (i - 1.5) * 1.1; } else { f.tx = f.hx; f.tz = f.hz; } });
		}
		if (s.kind === "balls") {
			s.balls.forEach((q, i) => { if (s.t < q.late) { return; } q.x += q.vx * DT; q.z += q.vz * DT; const f = this.fielders[i]; if (f && s.t < s.dur * 0.72) { f.tx = clamp(q.x - Math.sign(q.vx) * 0.5, -this.site.half + 0.4, this.site.half - 0.4); f.tz = q.z; } });
			if (s.t > s.dur * 0.72) { for (const f of this.fielders) { f.tx = f.hx; f.tz = f.hz; } }
		}
		if (s.kind === "wave") {
			const u = clamp(s.t / s.dur, 0, 1), e = v => v * v * (3 - 2 * v); s.reach = u < 0.4 ? e(u / 0.4) : u < 0.5 ? 1 : 1 - e((u - 0.5) / 0.5);
			if (u > 0.72) { for (const f of this.fielders) { f.tx = f.hx; f.tz = f.hz; } }
		}
		for (const f of [ ...this.fielders, this.bowler ]) { this.move(f, 4.2); }
		if (s.t > s.dur + 0.4) {
			this.traffic = null;
			this.emit("trafficEnd", { kind: s.kind });
			this.enter("ready"); this.readyFor = 1.2;
		}
	}
	// Everybody holds the same bat a little differently.
	get batNow() { const b = this.bat, m = this.roster[this.team.striker]; return this.lesson ? b : { ...b, power: b.power * m.power, reach: (b.reach ?? 1) * m.reach, calm: (b.calm ?? 1) * m.calm }; }
	stepFlight(input) {
		const f = this.flight;
		if (input.shot && !this.swing) {
			const res = resolveShot(this.rng, f, input.shot, this.t, { bat: this.batNow, gap: input.shot === "drive" ? this.straightGap() : null });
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
			this.wide = isWide(at);
		}
		if (b.z > 1.55) {
			this.emit("keeper", { x: b.x, y: b.y });
			b.shown = false;
			this.finish(this.wide ? { runs: 1, wide: true } : { runs: 0, why: s ? "miss" : "leave" });
		}
	}
	// The widest open angle straight down the lane, seen from the bat.
	straightGap() {
		let best = 1, room = -9;
		for (let a = -9; a <= 10; a += 1) {
			const s = Math.tan(a * Math.PI / 180);
			let near = 9;
			for (const f of [ ...this.fielders, this.bowler ]) {
				const x = -(f.z + 1.5) * s, late = Math.min(1.6, Math.max(0, -f.z - 8) * 0.09);    // far fielders have time to move across
				near = Math.min(near, Math.abs(f.x - x) - late);
			}
			if (near > room + 0.05) { room = near; best = a; }
		}
		return best;
	}
	followThrough() {
		const B = this.bowler;
		B.tx = -1.8; B.tz = -12.4; this.move(B, 3);
	}

	// ---- ball in play ----
	startLive(res) {
		const p = res.reach, b = this.ball;
		Object.assign(b, newBall(p.x, Math.max(BALL_R, p.y), Math.min(p.z, -0.2), res.vel.vx, res.vel.vy, res.vel.vz), { shown: true, ground: this.place.ground, site: this.site, clock: this.time });
		this.live = { near: b.z > TWO_LINE + 2, line: false, bounces: 0, high: false, wall: false, plan: null, replanIn: 0, chaser: null, search: null, capped: false, still: 0, roof: null };
		if (res.label === "Perfect") { this.stats.perfect++; }
		this.enter("live");
		const c = this.cow, long = Math.abs(Math.sin(c.heading)) > 0.7;
		this.cowBox = { tag: "cow", x0: c.x - (long ? 0.95 : 0.36), x1: c.x + (long ? 0.95 : 0.36), y0: 0, y1: 1.35, z0: c.z - (long ? 0.36 : 0.95), z1: c.z + (long ? 0.36 : 0.95), e: 0.12, k: 0.3 };
		if (!this.cowSpots) { this.cowBox = null; }
		this.boxes = this.cowBox ? [ ...this.site.boxes, this.cowBox ] : this.site.boxes;
		this.emit("hit", { shot: res.shot, label: res.label, q: res.q, kph: Math.round(hyp(b.vx, b.vy, b.vz) * 3.6), edge: !!res.edge, res });
		this.replan();
	}
	replan() {
		const L = this.live, { path, end } = predict(this.ball, this.boxes, L);
		L.plan = { path, end, at: this.t };
		L.replanIn = 0.3;
		let best = null;
		const react = Math.max(0, 0.38 / this.chase.skill - this.t);
		for (const f of this.everyone) {
			if (f.wrong > 0) { continue; }
			if (f.role === "keeper" && !path.some(p => p.z > -4 && p.t > 0.3)) { continue; }
			const speed = this.speedOf(f);
			let first = null;
			for (const p of path) {
				if (first !== null && p.t > first + 0.9) { break; }
				if (p.y > REACH_Y) { continue; }
				const d = Math.max(0, hyp(p.x - f.x, p.z - f.z) - REACH * 0.7);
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
				if (f.wrong > 0) { continue; } const d = hyp(p.x - f.x, p.z - f.z);
				if (!near || d < near.d) { near = { f, d }; }
			}
			best = { f: near.f, p: { ...p, t: Math.max(p.t, near.d / this.speedOf(near.f)) } };
		}
		if (!best) { return; }
		L.chaser = best.f; L.meet = best.p; L.eta = best.p.t;
		for (const f of this.everyone) {
			if (f === best.f) { f.job = "chase"; f.tx = clamp(best.p.x, -this.site.half + 0.3, this.site.half - 0.3); f.tz = clamp(best.p.z, -31.6, 2.5); }
			else if (f === this.bowler) { f.job = "cover"; f.tx = -0.55; f.tz = FAR_STUMPS_Z - 0.35; }
			else if (f === this.keeper) { f.job = "cover"; f.tx = 0.6; f.tz = 0.35; }
			else { f.job = "back"; f.tx = lerp(f.hx, clamp(best.p.x, -3.8, 3.8), 0.35); f.tz = lerp(f.hz, best.p.z, 0.3); }
		}
		if (best.f === this.bowler && this.fielders[0]) {
			let c = null;
			for (const f of this.fielders) { const d = hyp(f.x, f.z - FAR_STUMPS_Z); if (!c || d < c.d) { c = { f, d }; } }
			c.f.job = "cover"; c.f.tx = -0.55; c.f.tz = FAR_STUMPS_Z - 0.35;
		}
	}
	speedOf(f) { return (f.role === "bowler" ? 3.4 : 4.3) * (0.55 + 0.45 * this.chase.skill) * (this.dark ? 0.85 : 1); }

	stepLive(input) {
		const L = this.live, b = this.ball;
		// The first moments: nobody has moved yet.
		const awake = this.t > 0.36 / this.chase.skill;
		if (!this.holder && !this.thrown && !L.search && !L.roof && b.shown) {
			for (let i = 0; i < Math.round(DT / SUB) && !this.over; i++) {
				stepBall(b, this.boxes, (k, d) => this.onContact(k, d));
				if (this.phase !== "live" || L.search) { break; }
				if (L.near && !L.line && !L.high && !L.wall && !L.wasOnRoof && b.z < TWO_LINE && b.y < 1.2 && L.bounces > 0) { L.line = true; this.emit("line", { x: b.x }); }
				const out = exitOf(b);
				if (out) { this.leftLane(out); break; }
				if (awake || L.bounces > 0) { this.tryHands(); }
				if (this.holder || this.phase !== "live") { break; }
			}
			if (this.phase !== "live") { return; }
			if (L.roof) { return; }
			L.replanIn -= DT; L.eta = Math.max(0, L.eta - DT);
			if (L.replanIn <= 0 && !this.holder && !L.search) { this.replan(); }
		}
		for (const f of this.everyone) {
			if (f === this.holder) { continue; }
			f.cool = Math.max(0, f.cool - DT);
			if (f.wrong > 0) { f.wrong -= DT; f.vx = f.vz = 0; continue; }
			if (awake) { this.move(f, this.speedOf(f)); }
		}
		this.stepDog(); if (this.strayBall) { this.stepStray(); }
		if (this.phase !== "live") { return; }
		if (L.search) { this.stepSearch(); }
		if (L.roof) { this.stepRoof(); }
		this.stepDives();
		if (this.phase !== "live") { return; }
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
			this.emit(d.wet ? "splash" : "bounce", { v: d.v, x: b.x, z: b.z });
			if (L.bounces === 1) { L.replanIn = 0; }
			return;
		}
		if (kind === "drain" && R.stairs) { this.emit("stairs", { x: b.x, z: b.z }); b.shown = false; this.finish({ runs: R.stairs, boundary: true, why: "stairs" }); return; }
		if (kind === "drain" && R.sea && L.bounces === 0 && !L.wall) { this.emit("sea", { x: b.x, z: b.z }); b.shown = false; this.finish({ runs: 0, out: "lost", why: "sea" }); return; }
		if (kind === "drain") {
			this.emit("drain", { x: b.x, z: b.z });
			if (R.drainRuns) { this.finish({ runs: Math.max(R.drainRuns, this.run.runs), why: "drain" }); return; }
			L.search = { t: R.sea ? this.rng.range(1.2, 2.4) : this.rng.range(2.3, 4.2), x: b.x, z: b.z, there: false };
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
			this.finish(R.windowFine ? { out: "window", runs: -4 } : R.windowOut ? { out: "window" } : { runs: -4, why: "windowFree" });
			return;
		}
		const onFull = L.bounces === 0 && !L.wall;
		this.emit("knock", { tag: d.tag, v: d.v, x: b.x, y: b.y, z: b.z });
		if (d.tag === "end") { this.finish({ runs: onFull ? 6 : 4, boundary: true, why: "end" }); return; }
		if (d.tag === "gate") { this.finish({ runs: R.gate, boundary: true, why: "gate" }); return; }
		if ((d.tag === "coop" || d.tag === "castle") && R[d.tag]) { this.emit(d.tag, { x: b.x, y: b.y, z: b.z }); this.finish({ runs: R[d.tag], boundary: true, why: d.tag }); return; }
		if (d.tag === "scooter" && R.scooter) { this.finish({ runs: R.scooter, boundary: true, why: "scooter" }); return; }
		if (d.tag === "car" && R.car) { this.emit("carAlarm", { x: b.x, y: b.y, z: b.z }); this.finish({ runs: R.car, boundary: true, why: "car" }); return; }
		if (d.tag === "balcony" && d.axis === "y" && b.y > 3) { b.shown = false; this.finish({ runs: this.run.runs, why: "aunty" }); return; }
		if (R.tree && (d.tag === "crown" || d.tag === "trunk")) { this.emit("tree", { x: b.x, y: b.y, z: b.z }); L.high = true; L.replanIn = 0; return; }
		L.wall = true; L.replanIn = Math.min(L.replanIn, 0.12);
	}
	// A ball from the next match rolls to the same place at the same moment. The fielder may take the wrong one.
	stepStray() {
		const L = this.live, b = this.ball; let s = L.stray;
		if (!s) {
			const f = L.chaser; if (this.t < 0.45 || !f || f.role !== "fielder" || !L.meet || L.eta < 0.9 || this.holder) { return; }
			const x = lerp(f.x, L.meet.x, 0.72), z = lerp(f.z, L.meet.z, 0.72), side = x >= 0 ? 1 : -1, T = Math.max(0.7, L.eta * 0.7), from = { x: side * (this.site.half + 0.8), z: z + this.rng.range(-3, 1.5) };
			s = L.stray = { ...from, vx: (x - from.x) / T, vz: (z - from.z) / T, on: true, by: null }; this.emit("stray", { x: from.x, z: from.z }); return;
		}
		if (!s.on) { return; }
		if (s.by) { if (s.by.wrong > 0) { s.x = s.by.x; s.z = s.by.z; } else { s.on = false; } return; }
		s.x += s.vx * DT; s.z += s.vz * DT; const slow = 1 - 0.25 * DT; s.vx *= slow; s.vz *= slow;
		if (hyp(s.vx, s.vz) < 0.5 || Math.abs(s.x) > this.site.half + 2) { s.on = false; return; }
		for (const f of this.fielders) {
			if (f.wrong > 0 || f.dive || f === this.holder || hyp(f.x - s.x, f.z - s.z) > 0.85 || (b.shown && hyp(f.x - b.x, f.z - b.z) < 1.1) || L.bounces === 0) { continue; }
			s.by = f; f.wrong = 1.5; f.vx = f.vz = 0; L.replanIn = 0; this.emit("wrongBall", { by: f.name }); break;
		}
	}
	leftLane(how) {
		const R = this.rules;
		if (how === "line") { this.emit("knock", { tag: "line", v: 4, x: this.ball.x, y: this.ball.y, z: this.ball.z }); this.finish({ runs: this.live.bounces === 0 && !this.live.wall ? 6 : 4, boundary: true, why: "end" }); }
		else if (how === "alley") { this.finish({ runs: this.rules.alley, boundary: true, why: "alley" }); }
		else if (how === "over" && this.roofBall && !this.live.wasOnRoof && Math.abs(this.ball.x) > this.site.half && this.site.roofAt(Math.sign(this.ball.x), this.ball.z)) {
			// On a flat roof. It rolls about, thinks, and drops back into the lane: play on.
			const b = this.ball, s = Math.sign(b.x), h = this.site.roofAt(s, b.z);
			this.live.roof = { t: this.rng.range(1.2, 2), x: s * 4.3, y: h + 0.25, z: b.z, s }; this.live.wasOnRoof = true;
			b.shown = false; b.vx = b.vy = b.vz = 0; b.x = s * 4.6; b.y = h + 0.2;
			this.emit("roof", { x: b.x, y: h, z: b.z });
			this.fielders.forEach((f, i) => { if (Math.abs(f.z - b.z) < 8) { f.job = "back"; f.tx = s * (2.8 - 0.6 * i); f.tz = b.z + (i - 1) * 0.9; } });
			this.live.chaser = this.fielders.reduce((a, f) => Math.abs(f.z - b.z) < Math.abs(a.z - b.z) ? f : a); this.live.meet = { x: s * 3, z: b.z };
		}
		else if (how === "over" && R.lost) { this.emit("over"); this.finish({ runs: 0, out: "lost", why: "over" }); }
		else if (how === "over") { this.emit("over"); this.finish({ runs: 6, boundary: true, out: this.rules.overOut ? "over" : null, why: "over" }); }
		else { this.finish({ runs: 0, why: "behind" }); }
	}
	stepRoof() {
		const R = this.live.roof, b = this.ball;
		R.t -= DT; this.live.eta = R.t + 0.9;
		if (R.t > 0) { return; }
		Object.assign(b, { x: R.x, y: R.y, z: R.z, vx: -R.s * 1.5, vy: 0.3, vz: 0.4, rolling: false, shown: true, top: 0 });
		this.live.roof = null; this.live.bounces = 2;
		this.emit("roofDrop", { x: b.x, y: b.y, z: b.z });
		this.replan();
	}
	// A dive starts when the ball will pass just out of normal reach. It works or it does not;
	// either way the fielder is on the ground for a moment.
	tryDive(f, d) {
		const b = this.ball, L = this.live, vx = b.vx - f.vx, vz = b.vz - f.vz, v2 = vx * vx + vz * vz;
		if (f.role === "keeper" || f.dive || v2 < 16 || d > 4) { return; }
		const rx = b.x - f.x, rz = b.z - f.z, t = -(rx * vx + rz * vz) / v2;
		if (t < 0.05 || t > 0.24) { return; }
		const cx = rx + vx * t, cz = rz + vz * t, c = hyp(cx, cz), y = b.y + b.vy * t - 4.9 * t * t;
		if (c < REACH * 0.95 || c > 1.55 || y > 1.35) { return; }
		const speed = Math.sqrt(v2), air = L.bounces === 0 && !L.wall, p = clamp((air ? 0.74 : 0.95) - 0.018 * speed - 0.22 * (c - REACH), 0.08, 0.8) * (0.25 + 0.7 * this.chase.skill) * (this.dark ? 0.8 : 1);
		f.dive = { t: 0, at: t, dx: cx / c, dz: cz / c, reach: Math.min(0.75, c - 0.5), y: Math.max(0.05, y), good: this.rng.chance(p) };
		f.cool = 1.1; f.vx = f.vz = 0;
		this.emit("dive", { by: f.name });
	}
	stepDives() {
		const b = this.ball, L = this.live;
		for (const f of this.everyone) {
			const D = f.dive; if (!D) { continue; }
			const was = D.t; D.t += DT;
			if (D.t < 0.3) { f.x = clamp(f.x + D.dx * D.reach / 0.3 * DT, -this.site.half + 0.3, this.site.half - 0.3); f.z = clamp(f.z + D.dz * D.reach / 0.3 * DT, -31.6, 5); if (this.site.id !== "lane") { this.round(f); } }
			if (D.good && was < D.at && D.t >= D.at && !this.holder && !this.thrown && !L.search && !L.roof && b.shown && hyp(b.x - f.x, b.z - f.z) < 1.8) {
				const air = L.bounces === 0 && (!L.wall || this.rules.wallCatch), one = this.rules.oneBounce && L.bounces === 1 && L.high && !L.wall && b.y > 0.25;
				this.holder = f; f.hold = 0.95; b.vx = b.vy = b.vz = 0;
				if (air || one) { this.emit("catch", { by: f.name, one: !air, dive: true, x: b.x, y: b.y, z: b.z }); this.finish({ out: air ? "caught" : "oneBounce", by: f.name, dive: true }); return; }
				this.emit("stop", { by: f.name, dive: true });
			}
			if (D.t > 0.95) { f.dive = null; }
		}
	}
	tryHands() {
		const L = this.live, b = this.ball, speed = hyp(b.vx, b.vy, b.vz);
		for (const f of this.everyone) {
			if (f.cool > 0) { continue; }
			const d = hyp(b.x - f.x, b.z - f.z);
			if (f.dive || f.wrong > 0) { continue; }
			if (d > (speed < 1.5 ? 1 : REACH) || b.y > REACH_Y) { this.tryDive(f, d); continue; }
			const skill = this.chase.skill * (this.dark ? 0.8 : 1), stretch = Math.min(1, d / REACH);
			const air = L.bounces === 0 && (!L.wall || this.rules.wallCatch);
			const one = this.rules.oneBounce && L.bounces === 1 && L.high && (!L.wall || this.rules.wallCatch) && b.y > 0.3;
			// Wait half a moment for a ball that is coming up nicely off its one bounce.
			if (!air && !one && this.rules.oneBounce && L.bounces === 1 && L.high && !L.wall && b.vy > 1.5) { continue; }
			f.cool = 0.55;
			if (air || one) {
				const p = air ? clamp((1.1 - 0.024 * speed - 0.22 * stretch) * (0.35 + 0.65 * skill), 0.08, 0.97) : clamp((0.9 - 0.035 * speed - 0.2 * stretch) * skill, 0.05, 0.85);
				if (this.rng.chance(this.hands(p, f))) {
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
	// The chance that a catch sticks, and that a throw hits.
	hands(p) { return p; }
	aim(p) { return p; }
	sendSearcher() {
		const L = this.live;
		let near = null;
		for (const f of this.fielders) { const d = hyp(f.x - L.search.x, f.z - L.search.z); if (!near || d < near.d) { near = { f, d }; } }
		L.chaser = near.f; near.f.job = "search";
		near.f.tx = L.search.x - Math.sign(L.search.x) * 0.45; near.f.tz = L.search.z;
	}
	stepSearch() {
		const L = this.live, s = L.search, f = L.chaser;
		if (!s.there) {
			if (hyp(f.x - f.tx, f.z - f.tz) < 0.35) { s.there = true; f.job = "dig"; this.emit("search", { by: f.name }); }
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
		const d0 = hyp(f.x, f.z), d1 = hyp(f.x, f.z - FAR_STUMPS_Z), end = d0 < d1 ? 0 : 1, dist = Math.min(d0, d1);
		const tz = end ? FAR_STUMPS_Z : 0;
		if (dist < 1.1) { this.breakStumps(end); if (this.phase === "live") { f.hold = 0.3; } return; }
		const direct = this.rng.chance(this.aim(clamp(0.66 - 0.022 * dist, 0.16, 0.6) * this.chase.skill, f));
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
		for (const f of this.everyone) { const d = hyp(f.x, f.z - T.tz); if (!near || d < near.d) { near = { f, d }; } }
		if (near.d < 1.4 && this.rng.chance(0.93)) {
			this.holder = near.f; near.f.hold = T.direct ? 0.35 : 0.24;
			this.emit("stop", { by: near.f.name });
			return;
		}
		// Nobody there: it runs on, and there may be an extra run in it.
		const dx = T.tx - T.x, dz = T.tz - T.z, d = hyp(dx, dz) || 1;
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
		R.p += R.dir * RUN_SPEED * (this.roster[this.team.striker].legs || 1) / RUN_LEN * DT;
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
		const need = left * RUN_LEN / (RUN_SPEED * (this.roster[this.team.striker].legs || 1));
		let have;
		if (this.thrown) { have = this.thrown.dur - this.thrown.t + (this.thrown.direct ? 0 : 0.24); }
		else {
			const f = this.holder || L.chaser, at = this.holder ? f : L.search || L.meet || f;
			const d = Math.min(hyp(at.x, at.z), hyp(at.x, at.z - FAR_STUMPS_Z));
			const wait = this.holder ? Math.max(0, f.hold) : L.search ? (L.search.there ? L.search.t : 3) + 0.4 : L.eta + 0.58;
			have = wait + d / THROW + 0.2;
		}
		return { need, have, margin: have - need, from };
	}

	// ---- everyone on foot ----
	// Nobody walks or dives through a thing that stands there.
	round(f) { for (const o of this.site.solid) { if (f.z > o.z0 - 0.2 && f.z < o.z1 + 0.2) { pushOut(f, o.x0 - 0.2, o.x1 + 0.2, o.z0 - 0.2, o.z1 + 0.2); } } }
	// Something stands between him and where he wants to go: the corner that he walks to first.
	way(f) {
		const to = { x: f.tx, z: f.tz }, H = this.site.half - 0.25; if (this.site.id === "lane") { return to; }
		for (const o of this.cowBox && this.phase === "live" ? [ ...this.site.solid, this.cowBox ] : this.site.solid) {
			const m = 0.22, B = { x0: o.x0 - m, x1: o.x1 + m, z0: o.z0 - m, z1: o.z1 + m };
			if ((to.x > B.x0 && to.x < B.x1 && to.z > B.z0 && to.z < B.z1) || !through(f, to, B)) { continue; }
			let best = null; for (const x of [ B.x0 - 0.12, B.x1 + 0.12 ]) { for (const z of [ B.z0 - 0.12, B.z1 + 0.12 ]) {
				const c = { x, z }, near = hyp(x - f.x, z - f.z); if (Math.abs(x) > H || near < 0.12) { continue; }
				c.d = near + hyp(x - to.x, z - to.z) + (through(f, c, B) ? 9 : 0) + (through(c, to, B) ? 2 : 0); if (!best || c.d < best.d) { best = c; } } }
			if (best) { return best; }
		}
		return to;
	}
	move(f, speed) {
		if (f.dive && f.dive.t < 0.9) { return; }
		const to = this.way(f), dx = to.x - f.x, dz = to.z - f.z, d = hyp(dx, dz), v = Math.min(speed, (to.d ?? d) * 5);
		const wx = d > 0.02 ? dx / d * v : 0, wz = d > 0.02 ? dz / d * v : 0, k = Math.min(1, DT * 9);
		f.vx += (wx - f.vx) * k; f.vz += (wz - f.vz) * k;
		f.x += f.vx * DT; f.z += f.vz * DT;
		f.x = clamp(f.x, -this.site.half + 0.25, this.site.half - 0.25); f.z = Math.max(-31.7, f.z);
		this.round(f);
		const c = this.cow;
		if (this.cowBox && this.phase === "live") { const o = this.cowBox; pushOut(f, o.x0 - 0.2, o.x1 + 0.2, o.z0 - 0.2, o.z1 + 0.2); }
		else if (this.cowSpots) { pushOut(f, c.x - 0.8, c.x + 0.8, c.z - 1, c.z + 1); }
	}
	stepDog() {
		const D = this.dog, b = this.ball, L = this.live;
		if (this.phase === "live" && this.dogBall && !D.on && L.bounces > 0 && this.t > 0.9 && b.shown && !this.holder && !this.thrown && hyp(b.vx, b.vz) < 9 && b.z < -5) {
			Object.assign(D, { on: true, x: -6.5, z: -9.2, state: "fetch" });
			this.emit("dogComes");
		}
		if (!D.on) { return; }
		const target = D.state === "fetch" ? [ b.x, b.z ] : D.x > -3.4 && Math.abs(D.z + 9.2) > 1.6 ? [ -3, -9.2 ] : [ -9, -9.2 ];
		const dx = target[0] - D.x, dz = target[1] - D.z, d = hyp(dx, dz) || 1;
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
		if (this.lesson) { this.finishLesson(r); return; }
		const last = !this.endless && this.ballsLeft === 1 && !r.wide && !r.replay;
		let runs = r.runs || 0;
		if (r.boundary) { runs = Math.max(runs, this.run.runs); }
		if (this.rules.trialBall && this.balls === 0 && !this.lesson && r.out) {
			r = { replay: true, why: "trialBall", runs: 0 };
			runs = 0;
		}
		if (this.live && this.live.line && !r.out && !r.replay && runs >= 0 && runs < 2) { runs = 2; r.line = true; }
		if (last && this.rules.lastDouble && runs > 0) { runs *= 2; r.doubled = true; }
		const had = this.runs; this.runs = Math.max(0, this.runs + runs); const gain = this.runs - had;
		if (!r.replay) { this.bowled++; if (!r.wide) { this.balls++; } }
		if (r.out) { this.wickets++; }
		if (r.boundary && runs >= 4) { if (r.why === "over" || (r.why === "end" && r.runs === 6) || (r.runs === 6)) { this.stats.sixes++; } else { this.stats.fours++; } }
		this.last = { ...r, runs, gain, shot: this.swing ? this.swing.shot : null, swing: this.swing };
		const T = this.team, name = T.striker; T.count(gain, !r.wide && !r.replay);
		this.log.push({ runs, by: name, bowler: this.bowler.kind, out: r.out || null, wide: !!r.wide, replay: !!r.replay, why: r.why || null, shot: this.last.shot });
		if (this.last.shot) { const H = this.habit; H.n = H.shot === this.last.shot ? H.n + 1 : 1; H.shot = this.last.shot; }
		this.run.dir = 0;
		this.enter("dead");
		this.deadFor = r.out ? 2.6 : r.boundary ? 2.3 : r.why === "dog" ? 2.8 : 1.25;
		this.emit("result", this.last);
		const c = this.chase;
		if (c.target !== null && this.runs >= c.target) { this.result = this.verdict(true); }
		else if (this.wickets >= c.wickets || this.ballsLeft <= 0) { this.result = this.verdict(false); }
		this.dispute = this.result ? null : this.isClose(r);
	}

	// there: the batting side has its runs. Without a target the innings only ends.
	verdict(there) { return there ? "won" : this.chase.target === null && !this.endless ? "set" : "lost"; }

	// ---- was it out? ----
	// Only a close call is worth a fight: never in the first over, once in a chase, and in Endless not twice in four overs.
	// The decision is always shown first.
	isClose(r) {
		if (this.bowled <= 6 || (this.lastDispute > 0 && (!this.endless || this.bowled - this.lastDispute < 24))) { return null; }
		const R = this.run, at = r.wide ? flightAtZ(this.flight, 0) : null; let kind = null, p = 0;
		if (r.out === "runout" && Math.min(R.p, 1 - R.p) * RUN_LEN < 3) { kind = "runout"; p = 1; }
		else if (r.out === "oneBounce") { kind = "oneBounce"; p = 1; }
		else if (r.wide) { const near = Math.min(Math.abs(at.x - WIDE.off), Math.abs(at.x - WIDE.leg)) < 0.15; kind = "wide"; p = near ? 1 : 0.4; }
		else if (r.out === "caught" && this.live && Math.abs(this.ball.x) > this.site.half - 1.4) { kind = "wall"; p = 1; }
		else if (r.out === "caught" && this.live && this.ball.y < 0.75) { kind = "ground"; p = 1; }
		if (!kind || !this.rng.chance(p)) { return null; }
		this.lastDispute = this.bowled;
		// A wide stays a wide. A close wicket sometimes ends in a gully compromise: bowl it again.
		const how = r.wide ? this.rng.pick([ "oath", "toss" ]) : this.rng.pick([ "oath", "toss", "elder", "again" ]);
		const b = this.ball, far = kind === "runout" && b.z < -7;
		return { kind, how, stands: how !== "again", x: kind === "wide" ? clamp(at.x, -0.6, 0.6) : clamp(b.x * 0.5, -1.6, 1.6), z: kind === "wide" ? -2.7 : kind === "runout" ? (far ? -12.4 : -2.6) : clamp(b.z, -20, -2.6) };
	}
	stepArgue(input) {
		const D = this.dispute; if (input.shot && this.t > 0.35 && !D.done) { D.done = this.t; this.settle(); }
		if (!D.done && this.t > 4.2) { D.done = this.t; this.settle(); }
		if (D.done && this.t > D.done + 1.5) { const z = D.z; this.dispute = null; this.nextBall(); this.readyFor = Math.max(this.readyFor, z > -9 ? 2.8 : 1.6); }
	}
	settle() {
		const D = this.dispute, r = this.last;
		if (!D.stands) {
			// As if the ball was never bowled.
			const l = this.log[this.log.length - 1], T = this.team; this.wickets--; this.balls--; this.runs -= r.gain; T.runs[l.by] -= r.gain; T.faced[l.by]--;
			Object.assign(l, { runs: 0, out: null, replay: true }); this.last = { ...r, runs: 0, out: null, replay: true }; this.run.p = 0;
		}
		this.emit("settled", { how: D.how, stands: D.stands, kind: D.kind });
	}
	// In the first over nothing counts. A clean hit with the right shot moves you on; so do three honest tries.
	finishLesson(r) {
		const L = this.lesson, step = LESSON.steps[L.step], s = this.swing, ran = this.run.runs > 0;
		const good = step.shot === "run" ? ran : !!s && s.shot === step.shot && s.res.tq >= 0.7 && !s.res.miss;
		L.tries++;
		this.bowled++; this.run.dir = 0;
		this.last = { ...r, out: null, runs: r.runs || 0, shot: s ? s.shot : null, swing: s, lesson: true, good, wrongShot: !!s && step.shot !== "run" && s.shot !== step.shot };
		this.log.push({ runs: this.last.runs, out: null, why: r.why || null, shot: this.last.shot });
		if (good || L.tries >= 3) { L.step++; L.tries = 0; }
		this.enter("dead"); this.deadFor = 1.7;
		this.emit("result", this.last);
		if (L.step >= LESSON.steps.length) { L.step = LESSON.steps.length - 1; this.result = "taught"; }
	}
	// Out: the whole team runs to the hero.
	huddle() {
		const r = this.last;
		if (![ "bowled", "caught", "oneBounce", "runout" ].includes(r.out) || this.t < 0.35) { return; }
		const h = this.holder || this.bowler, list = this.everyone.filter(f => f !== h && f.role !== "keeper");
		list.forEach((f, i) => { const a = i / list.length * 6.28 + 0.6; f.tx = clamp(h.x + Math.cos(a) * 0.95, -4, 4); f.tz = clamp(h.z + Math.sin(a) * 0.95, -31.4, 3); this.move(f, 4.6); });
	}
	stepDead(input) {
		this.huddle();
		for (const f of this.everyone) { if (f.dive) { f.dive.t += DT; if (f.dive.t > 0.95) { f.dive = null; } } }
		const b = this.ball, r = this.last;
		if (r.out || r.boundary || r.why === "behind") {
			// Let the ball finish its flight for the camera.
			if (b.shown && !this.holder && !b.gone && this.boxes && this.live) { for (let i = 0; i < 2; i++) { stepBall(b, this.boxes, () => {}); if (b.y < 0) { b.shown = false; } } }
		}
		if (r.out === "bowled" && b.shown) { b.z = Math.min(b.z + 2 * DT, 1.4); b.y = Math.max(BALL_R, b.y - 1.5 * DT); }
		const skip = input.shot && this.t > 0.6;
		if (this.t > this.deadFor || skip) {
			b.shown = false; this.holder = null; this.thrown = null;
			if (this.result) { this.enter("over"); this.emit("end", { result: this.result }); }
			else if (this.dispute) { this.enter("argue"); this.emit("argue", { ...this.dispute }); }
			else { this.nextBall(); }
		}
	}
	summary() {
		return { result: this.result, runs: this.runs, balls: this.balls, wickets: this.wickets, target: this.chase.target, chase: this.chase.id, setting: this.setting, stars: this.stars(), ...this.stats };
	}
	stars() {
		if (this.result !== "won") { return 0; }
		return 1 + (this.ballsLeft >= 2 ? 1 : 0) + (this.wickets === 0 ? 1 : 0);
	}
}
// All of them have the same fields from the start: that keeps the inner loop fast.
function somebody(name, role, x, z, kind = null) { return { x, z, vx: 0, vz: 0, tx: x, tz: z, hx: x, hz: z, cool: 0, hold: 0, name, role, kind, job: null, dive: null, set: false }; }
// Keeps people out of solid things, and slides them round the lane side instead of getting stuck.
function pushOut(f, x0, x1, z0, z1) {
	if (f.x <= x0 || f.x >= x1 || f.z <= z0 || f.z >= z1) { return; }
	const l = f.x - x0, r = x1 - f.x, n = f.z - z0, s = z1 - f.z;
	const inner = (x0 + x1) / 2 > 0 ? -1 : 1;
	if (inner < 0 ? l < Math.min(n, s) : r < Math.min(n, s)) { f.x = inner < 0 ? x0 : x1; return; }
	if (n < s) { f.z = z0; } else { f.z = z1; }
	if (Math.abs(f.tz - f.z) > 0.3) { f.x += inner * 3.2 * DT; }
}
