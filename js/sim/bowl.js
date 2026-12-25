// You bowl. The same lane, ball, fielders and rules as in game.js; only the keys do something else:
// choose a ball, aim the ring, press at the right moment. The batters of the other side all have a habit.
import { clamp, hyp } from "./rng.js";
import { FAR_STUMPS_Z, isWide } from "./layout.js";
import { SHOTS, SWING, fitOf } from "./batting.js";
import { OURS, buildFlight, flightAtZ } from "./bowling.js";
import { DT, Game } from "./game.js";

// turn: plus goes to the off side of the batter, which is the left of your screen.
export const BALLS = {
	fast: { key: "1", label: "Fast", speed: 15.2, swing: 0.4, turn: 0, e: 0.63 },
	slow: { key: "2", label: "Slow", speed: 9.2, swing: 0, turn: 0, e: 0.58 },
	left: { key: "3", label: "Spin left", speed: 10.8, swing: 0, turn: 1.45, e: 0.63 },
	right: { key: "4", label: "Spin right", speed: 10.8, swing: 0, turn: -1.45, e: 0.63 }
};
// How far from the perfect moment, in seconds, and how good that still is. lead: the perfect moment comes this
// long before the thing itself happens, so that a little too late is also possible.
export const PRESS = { perfect: 0.045, good: 0.1, poor: 0.17, lead: 0.17 };
export function pressQuality(e) {
	const a = Math.abs(e), P = PRESS; if (a <= P.perfect) { return 1; } if (a <= P.good) { return 1 - 0.3 * (a - P.perfect) / (P.good - P.perfect); }
	return a <= P.poor ? 0.7 - 0.45 * (a - P.good) / (P.poor - P.good) : 0.12;
}
export const pressLabel = e => { const a = Math.abs(e), way = e < 0 ? "early" : "late"; return a <= PRESS.perfect ? "Perfect" : a <= PRESS.good ? `A bit ${way}` : e < 0 ? "Too early" : "Too late"; };
export const AIM = { x0: -0.9, x1: 1.05, near: 1.5, far: 9.4 };
export const spotName = (len, type) => len <= 2.7 ? "YORKER" : len <= 4 ? "FULL" : len < 6.7 ? "GOOD" : type === "fast" ? "BOUNCER" : "SHORT";

// The other side with the bat. note: the habit that everybody can see. tip: the right ball, told only for the first batters you ever meet. love: the shot that comes out too often. fear: a ball that is not liked.
// hurry: seconds too early (minus) or too late, against the ball that shows it. nerve: how safe a run must be; below 0 is greedy.
export const RIVALS = {
	fast: { power: 1.03, reach: 1, calm: 1, sigma: 0.045, love: [ "pull", 0.6 ], note: "Pulls everything.", tip: "Bowl full and straight." },
	spin: { power: 0.95, reach: 1.05, calm: 0.85, sigma: 0.042, fear: "short", note: "Plays straight. Very careful with his glasses.", tip: "Bowl it short." },
	mystery: { power: 1, reach: 1, calm: 1.15, sigma: 0.052, love: [ "loft", 0.65 ], note: "Hits every ball up in the air.", tip: "Bowl it short." },
	Pinky: { power: 0.96, reach: 1, calm: 0.9, sigma: 0.045, nerve: -0.5, note: "Runs for everything.", tip: "Get ready to throw." },
	Sonu: { power: 0.98, reach: 1, calm: 1, sigma: 0.047, fear: "yorker", note: "New shoes. Looks at them all the time.", tip: "Bowl a yorker." },
	Munni: { power: 0.93, reach: 1, calm: 0.9, sigma: 0.047, love: [ "flick", 0.6 ], note: "Flicks everything off her legs.", tip: "Bowl away from them." },
	Tinku: { power: 0.93, reach: 0.95, calm: 1.05, sigma: 0.05, hurry: -0.075, note: "Always in a hurry.", tip: "Bowl slow." },
	Montu: { power: 1.05, reach: 1, calm: 1, sigma: 0.05, hurry: 0.075, note: "Half asleep since Sunday.", tip: "Bowl fast." },
	Golu: { power: 1.05, reach: 1, calm: 1.1, sigma: 0.045, love: [ "drive", 0.6 ], note: "Golu! He hits everything straight. You know that.", tip: "Bowl it wide of him, or short." },
	didi: { power: 1.03, reach: 1.1, calm: 0.8, sigma: 0.036, note: "Plays everything well. Remembers every ball.", tip: "Never bowl the same one twice." }
};
const dislikes = (fear, plan) => fear === "short" ? plan.len >= 6.7 : fear === "yorker" ? plan.len <= 2.7 : false;
// Where your friends stand while one of them bowls: clear of the cow, and of the bowler, who goes to the left of the lane after the ball.
const FIELD = { name: "Our field", hint: "Everybody awake", at: [ [ 2.9, -7.8 ], [ -3.2, -5.9 ], [ 2.4, -24.5 ], [ -2.9, -20.5 ] ] };

export class BowlGame extends Game {
	constructor(opts) { super(opts); this.aimAt = { x: 0.1, len: 5 }; this.type = "fast"; this.wants = null; this.press = null; this.moment = null; this.memory = []; this.threw = false; }
	get side() { return "bowl"; }
	get roster() { return Object.fromEntries(this.chase.batters.map(k => [ k, RIVALS[k] ])); }
	// How your friends bowl. In the season they get better.
	get arms() { return this.chase.arms || OURS; }
	get rival() { return RIVALS[this.team.striker]; }
	// Two balls each, then the next friend takes the ball. The others are in the field.
	get nextKind() { const list = this.chase.bowlers; return list[Math.floor(this.bowled / Math.max(2, Math.ceil(this.chase.balls / list.length))) % list.length]; }
	setField(first) {
		this.fieldName = FIELD.name;
		FIELD.at.forEach(([ x, z ], i) => {
			const hx = x * (this.site.spread || 1) + this.rng.range(-0.3, 0.3), hz = z + this.rng.range(-0.5, 0.5), f = this.fielders[i] ||= this.somebody("", "fielder", hx, hz);
			Object.assign(f, { hx, hz, job: "home", tx: hx, tz: hz }); if (first) { f.x = hx; f.z = hz; }
		});
	}
	// The cow keeps her two places beside the pitch, so that she never stands in front of you or on a friend.
	get cowSpots() { return this.site.cow && { left: [ [ -3.1, -9.1 ] ], right: [ [ 3, -9 ] ] }; }
	nameField(was = null) {
		const now = this.bowler.kind, F = this.fielders; if (was) { const f = F.find(x => x.name === now); if (f) { f.name = was; } return; }
		const rest = this.chase.bowlers.filter(k => k !== now); if (!F[0].name) { F.forEach((f, i) => { f.name = rest[i]; }); }
	}

	// ---- your keys ----
	// input: ball (a key of BALLS), aim { x, y } in lane directions (y: plus is towards the batter), press (true once).
	step(input = {}) {
		const say = { shot: null, run: false };
		if (this.phase === "ready" || this.phase === "runup" || this.phase === "traffic") {
			const a = input.aim; if (a && (a.x || a.y)) { this.aimAt.x = clamp(this.aimAt.x + a.x * 1.15 * DT, AIM.x0, AIM.x1); this.aimAt.len = clamp(this.aimAt.len - a.y * 4.6 * DT, AIM.near, AIM.far); }
		}
		if (this.phase === "ready") {
			if (input.ball) { this.type = input.ball; }
			if (input.ball || input.press) { this.wants = this.type; }
		}
		else if (input.press && this.moment && !this.press && this.t > this.moment.from) { const e = this.t - this.moment.at; this.press = { e, q: pressQuality(e) }; this.emit("pressed", { kind: this.moment.kind, ...this.press, label: pressLabel(e) }); }
		if ((this.phase === "dead" || this.phase === "argue") && input.press) { say.shot = "drive"; }
		if (this.phase === "flight" && this.plan.mind.shot && !this.swing && this.t >= this.plan.mind.at) { say.shot = this.plan.mind.shot; }
		if (this.phase === "live") { say.run = this.wantsRun(); }
		return super.step(say);
	}
	wantsBall() { return !!this.wants; }
	startRunup() { const A = this.arms[this.bowler.kind], at = A.runup - PRESS.lead; super.startRunup(); this.moment = { kind: "ball", at, from: at - 1.05 }; this.press = null; }
	pickBall() { return this.planned(this.wants); }
	// The ball that comes out. q: how good the press was (1 is perfect). Without a random generator nothing is left to chance: that is the line you see on the ground.
	// Early: it leaves the hand too soon and goes further. Late: it is dug in shorter.
	planned(type = this.type, q = 1, e = 0, rng = null) {
		const B = BALLS[type], A = this.arms[this.bowler.kind], miss = 1 - q, g = () => rng ? rng.gauss() * A.spray : 0, len = clamp(this.aimAt.len + Math.sign(e) * miss * 1.9 + g() * (0.12 + miss * 0.7), 0.9, 10.6);
		return { kind: this.bowler.kind, type, clue: null, tip: null, x: A.x, height: A.height, style: A.style, runup: A.runup, from: A.from,
			line: this.aimAt.x + g() * (0.035 + miss * 0.26), len, speed: B.speed * A.pace * (this.chase.arm ?? 1) * (0.93 + 0.07 * q), swing: B.swing, turn: B.turn * A.turn * (0.45 + 0.55 * q), e: (this.place.pitch || 1) * B.e + clamp((len - 5) * 0.022, -0.1, 0.09) };
	}
	letGo() {
		const p = this.press || { e: this.rng.chance(0.5) ? 0.2 : -0.2, q: 0.12 };
		this.plan = { ...this.planned(this.wants, p.q, p.e, this.rng), quality: p.q }; this.flight = buildFlight(this.plan); this.plan.mind = this.think(p.q);
		this.memory.push({ type: this.wants, len: this.plan.len, speed: this.plan.speed }); this.wants = null; this.moment = null; this.press = null;
	}
	// ---- the batter's head ----
	think(q) {
		const R = this.rival, P = this.plan, F = this.flight, r = this.rng, M = this.memory, skill = this.chase.nous ?? 1, weak = this.chase.weak ?? 1, need = this.need === null ? 9 : this.need, left = Math.max(1, this.ballsLeft);
		// The same ball again: it is no longer a surprise. Another speed than the last one: it is.
		const last = M[M.length - 1], same = M.slice(-2).filter(m => m.type === P.type && Math.abs(m.len - P.len) < 1.3).length, change = last ? (P.speed - last.speed) / 12 : 0;
		let sigma = R.sigma / skill * (0.72 + 0.42 * q) * [ 1, 0.78, 0.55 ][same], bias = clamp(change, -0.5, 0.5) * 0.05 + (Math.abs(P.turn) > 0.5 ? 0.012 * q : 0);
		if (R.hurry) { bias += weak * R.hurry * ((R.hurry < 0 ? P.speed < 11.5 : P.speed > 13) ? 1 : 0.3); }
		const afraid = dislikes(R.fear, P); if (afraid) { sigma *= 1 + 0.7 * weak; }
		if (isWide(flightAtZ(F, 0)) && r.chance(0.75)) { return { shot: null, at: 99, same }; }
		// The choice is made before the ball has turned all the way.
		const list = Object.keys(SHOTS).map(s => {
			const p = flightAtZ(F, SHOTS[s].cz); let v = fitOf(s, p.x - P.turn * 0.07 * q, p.y, R.reach) + r.gauss() * 0.1;
			if (s === "loft") { v += need / left > 2.6 ? 0.1 : -0.2; } return [ s, v ];
		}).sort((a, b) => b[1] - a[1]);
		let shot = list[r.chance(afraid ? 0.6 * weak : 0.16 / skill) ? 1 : 0][0]; if (R.love && r.chance(R.love[1] * weak)) { shot = R.love[0]; }
		return { shot, at: Math.max(0.05, flightAtZ(F, SHOTS[shot].cz).t - SWING + bias + r.gauss() * sigma), afraid, same };
	}
	wantsRun() { const r = this.runRisk(); if (!r) { return false; } if (this.run.dir === 0) { this.going = this.t > 0.45 && r.margin > (this.rival.nerve ?? 0.12); } return this.going; }

	// ---- one press in the field ----
	startLive(res) { this.moment = null; this.press = null; this.going = this.threw = false; super.startLive(res); }
	replan() {
		super.replan(); const L = this.live, m = L.meet; if (!m || this.holder || (this.press && this.moment)) { return; }
		const end = L.plan.end, on = L.bounces === 0 && m.bounces === 0 && (!m.wall || this.rules.wallCatch) && !(end && end.t < L.eta);
		if (on && (this.moment || L.eta > 0.5)) { const at = this.t + L.eta - PRESS.lead; this.moment = { kind: "catch", by: L.chaser.name, at, from: this.moment ? Math.min(this.moment.from, at - 0.35) : Math.max(this.t, at - 1.05) }; }
		else { this.moment = null; }
	}
	// Good hands hold nearly everything. Without a press it is only luck.
	hands(p) { const had = this.moment && this.moment.kind === "catch", q = this.press ? this.press.q : 0; this.moment = this.press = null; return !had ? p : q > 0.9 ? 0.97 : q > 0.6 ? 0.82 : q > 0 ? 0.3 : p * 0.45; }
	stepHolder(input) {
		const f = this.holder; if (this.moment && this.moment.kind === "catch") { this.moment = this.press = null; }
		if (this.run.dir !== 0 && !this.threw && hyp(f.x, f.z) > 1.1 && hyp(f.x, f.z - FAR_STUMPS_Z) > 1.1) { this.threw = true; f.hold = Math.max(f.hold, 0.66); this.press = null; this.moment = { kind: "throw", by: f.name, at: this.t + f.hold - PRESS.lead, from: this.t }; }
		super.stepHolder(input);
	}
	aim(p) { const q = this.press ? this.press.q : 0, had = this.moment && this.moment.kind === "throw"; this.moment = this.press = null; this.threw = false; return !had ? p : q > 0.9 ? 0.95 : q > 0.6 ? 0.7 : q > 0 ? 0.12 : p * 0.6; }
	finish(r) { super.finish(r); this.moment = this.press = null; }

	// ---- the result, from your side ----
	verdict(there) { return this.chase.target === null ? "set" : there ? "lost" : "won"; }
}

// A pretend bowler, for the tests and for pictures. wise: how often it bowls what the batter does not like. sigma: how far from the right moment.
export function makeBowler({ rng, wise = 0.5, sigma = 0.05 }) {
	let key = "", want = null, seen = null, wait = 0;
	return g => {
		const k = `${g.bowled}/${g.log.length}`;
		if (g.phase === "ready") {
			if (k !== key) { key = k; want = rng.chance(wise) ? against(g, rng) : { type: rng.pick(Object.keys(BALLS)), x: rng.range(-0.5, 0.6), len: rng.range(2, 8) }; }
			const a = { x: Math.abs(want.x - g.aimAt.x) < 0.02 ? 0 : Math.sign(want.x - g.aimAt.x), y: Math.abs(want.len - g.aimAt.len) < 0.05 ? 0 : -Math.sign(want.len - g.aimAt.len) };
			return { aim: a, ball: a.x || a.y ? null : want.type };
		}
		const m = g.moment; if (!m) { seen = null; return { press: g.phase === "argue" }; }
		if (seen !== m.kind) { seen = m.kind; wait = rng.gauss() * sigma; }
		return { press: !g.press && g.t >= m.at + wait };
	};
}
// What a player who reads the note would bowl.
function against(g, rng) {
	const R = g.rival, last = g.memory[g.memory.length - 1], other = list => rng.pick(list.filter(t => !last || t !== last.type));
	if (R.fear === "short") { return { type: "fast", x: rng.range(-0.1, 0.2), len: 7.4 }; }
	if (R.fear === "yorker" || (R.love && R.love[0] === "pull")) { return { type: other([ "fast", "slow" ]), x: 0.03, len: 2.2 }; }
	if (R.love && R.love[0] === "loft") { return { type: "fast", x: 0.05, len: 7.2 }; }
	if (R.love && R.love[0] === "flick") { return { type: other([ "fast", "left" ]), x: 0.2, len: 5 }; }
	if (R.hurry) { return R.hurry < 0 ? { type: other([ "slow", "left", "right" ]), x: 0.05, len: rng.range(3, 5) } : { type: "fast", x: 0.05, len: rng.range(2.2, 5) }; }
	return { type: other(Object.keys(BALLS)), x: rng.range(-0.05, 0.2), len: rng.range(2.4, 5.5) };
}
