// Rules, fairness and repeatability. Runs in Node with no browser: npm test
import assert from "node:assert/strict";
import { DT, Game } from "../js/sim/game.js";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { GOOD, MISS, PERFECT, POOR, SHOTS, SWING, bestShot, fitFor, resolveShot } from "../js/sim/batting.js";
import { BOWLERS, buildFlight, chooseBall } from "../js/sim/bowling.js";
import { gzipSync } from "node:zlib";
import { ALLEYS, BALL_R, DRAINS, GATE, HALF_W, HOUSES, PUDDLES, TWO_LINE, WIDE, WINDOWS, isWide } from "../js/sim/layout.js";
import { SUB, newBall } from "../js/sim/physics.js";
import { CHASES, LESSON } from "../js/sim/chases.js";
import { BATS, UNLOCKS, isOpen } from "../js/sim/settings.js";
import { Batting, TEAM } from "../js/sim/team.js";
import { TODAY, rulesFor } from "../js/sim/rules.js";
import { makeBot } from "../js/sim/bot.js";
import { mover, moveBody, runIn, wrap, yawTo } from "../js/view/mover.js";
import { fresh, load, record, save, unlocked } from "../js/store.js";
import { LINES, pickLine } from "../js/lines.js";
import { makeRng } from "../js/sim/rng.js";
import { contact } from "../js/view/swing.js";
import { ballOf, plant } from "../js/view/feet.js";
import { POSES, stride } from "../js/art/poses.js";

// "node tests/sim.test.mjs 2/4" runs every fourth test, starting with the second: tools/check.mjs runs all four parts at the same time.
const [ part, parts ] = (process.argv[2] || "1/1").split("/").map(Number);
let passed = 0, count = 0;
const test = (name, fn) => { if (count++ % parts !== part - 1) { return; } try { fn(); passed++; console.log("ok   " + name); } catch (e) { console.log("FAIL " + name + "\n     " + e.message); process.exitCode = 1; } };
const until = (g, f, input = () => ({}), secs = 40) => { for (let i = 0; i < secs / DT && !f(g); i++) { g.step(input(g)); } assert.ok(f(g), `never got there (phase ${g.phase})`); return g; };
const seen = (g, type) => g.events.some(e => e.type === type);

// A game with a ball already hit: put the ball anywhere, moving any way.
function hit(vel, { from = [ 0, 0.5, -1.5 ], seed = 1, chase = 5, today = "none", field = null, skill = null, setup = null } = {}) {
	const g = new Game({ seed, chase, today });
	if (skill !== null) { g.chase = { ...g.chase, skill }; }
	until(g, x => x.phase === "flight");
	g.dogBall = false; g.roofBall = false; g.dark = false; g.cow.x = g.cow.tx = -4; g.cow.z = g.cow.tz = 5;
	if (field) { g.fielders.forEach((f, i) => { const p = field[i] || [ -3.9, -31 ]; f.x = f.hx = p[0]; f.z = f.hz = p[1]; }); g.bowler.x = -3.9; g.bowler.z = -30.5; }
	if (setup) { setup(g); }
	g.swing = { shot: "drive", press: 0, res: {} };
	g.events.length = 0;
	g.startLive({ shot: "drive", label: "Perfect", reach: { x: from[0], y: from[1], z: from[2] }, vel: { vx: vel[0], vy: vel[1], vz: vel[2] } });
	return g;
}
const AWAY = [ [ -3.9, -31 ], [ -3.9, -30.8 ], [ -3.9, -30.6 ], [ -3.9, -30.4 ], [ -3.9, -30.2 ] ];
const done = (g, input) => until(g, x => x.phase === "dead" || x.phase === "over", input);
const towards = (x, y, z, t, from = [ 0, 0.5, -1.5 ]) => [ (x - from[0]) / t, (y - from[1]) / t + 4.905 * t, (z - from[2]) / t ];

test("bowled: a straight ball that is left alone hits the wicket", () => {
	const g = new Game({ seed: 2 });
	until(g, x => x.phase === "flight");
	g.flight = buildFlight({ ...g.plan, line: 0, len: 2, swing: 0, turn: 0, e: 0.4, speed: 14, x: 0 });
	done(g);
	assert.equal(g.last.out, "bowled"); assert.equal(g.wickets, 1); assert.equal(g.balls, 1);
});
test("a ball that misses the wicket is not out", () => {
	const g = new Game({ seed: 2 });
	until(g, x => x.phase === "flight");
	g.flight = buildFlight({ ...g.plan, line: 0.6, len: 4, swing: 0, turn: 0, speed: 14, x: 0.5 });
	done(g);
	assert.equal(g.last.out, undefined); assert.equal(g.runs, 0);
});
test("wide: one run and the ball does not count", () => {
	const g = new Game({ seed: 2 });
	until(g, x => x.phase === "flight");
	g.flight = buildFlight({ ...g.plan, line: 1.5, len: 4, swing: 0, turn: 0.4, speed: 14, x: 0.5 });
	done(g);
	assert.equal(g.runs, 1); assert.equal(g.balls, 0); assert.ok(g.log[0].wide);
});
test("caught: a ball in the air taken by a fielder is out", () => {
	let caught = 0;
	for (let s = 1; s <= 30; s++) { const g = hit(towards(2, 1.2, -14, 1.5), { seed: s, field: [ [ 2, -14 ] ], skill: 1.05 }); done(g); caught += g.last.out === "caught"; }
	assert.ok(caught >= 24, `only ${caught} of 30 easy catches`);
});
test("one hand, one bounce: out, but only after the ball went up", () => {
	let high = 0, low = 0;
	for (let s = 1; s <= 60; s++) {
		const a = hit(towards(2, 0.05, -9.5, 1.3), { seed: s, field: [ [ 2.1, -13.4 ] ], skill: 1.05 }); done(a); high += a.last.out === "oneBounce"; if (process.env.DBG) { console.log(a.last.out, a.last.why, a.events.map(e => e.type + (e.by || "") + (e.x ? "@" + e.x.toFixed(1) + "," + e.z.toFixed(1) : "")).join(" ")); } assert.notEqual(a.last.out, "caught");
		const b = hit([ 2, -1.5, -11 ], { seed: s, from: [ 0, 0.3, -1.5 ], field: [ [ 2.1, -12.2 ] ], skill: 1.05 }); done(b); low += !!b.last.out;
	}
	assert.ok(high > 12, `one-bounce catches ${high} of 60`); assert.equal(low, 0);
});
test("one-bounce catches can be switched off for the day", () => {
	for (let s = 1; s <= 40; s++) { const g = hit(towards(2, 0.05, -10, 1.3), { seed: s, field: [ [ 2.1, -12.2 ] ], today: "oneBounceOff", skill: 1.05 }); done(g); assert.notEqual(g.last.out, "oneBounce"); }
});
test("a catch off the wall is not out, unless today's rule says so", () => {
	let normal = 0, special = 0;
	const v = towards(4.6, 3, -11, 0.7);
	for (let s = 1; s <= 80; s++) {
		for (const today of [ "none", "wallCatch" ]) {
			const g = hit(v, { seed: s, today, field: [ [ 2.6, -13.2 ], [ 3, -15 ] ], skill: 1.05 }); done(g);
			if (g.last.out === "caught") { if (today === "none") { normal++; } else { special++; } }
		}
	}
	assert.equal(normal, 0); assert.ok(special > 5, `wall catches ${special}`);
});
test("window broken is out; the same window a second time is only a lost ball", () => {
	const w = WINDOWS[4], v = towards(HALF_W, (w.y0 + w.y1) / 2, (w.z0 + w.z1) / 2, 0.6);
	const g = hit(v, { field: AWAY }); done(g);
	assert.equal(g.last.out, "window"); assert.deepEqual(g.broken, [ w.id ]); assert.ok(seen(g, "window"));
	const h = hit(v, { field: AWAY, setup: x => x.broken.push(w.id) }); done(h);
	assert.equal(h.last.out, undefined); assert.equal(h.last.why, "oldWindow");
	const f = hit(v, { field: AWAY, today: "windowFree", setup: x => { x.runs = 10; } }); done(f);
	assert.equal(f.last.out, undefined); assert.equal(f.runs, 6);
});
test("every window can be broken", () => {
	for (const w of WINDOWS) { const zc = (w.z0 + w.z1) / 2, from = [ 0, 1, zc + 2 ], t = 0.4, g = hit(towards(w.side * HALF_W, (w.y0 + w.y1) / 2, zc, t, from), { from, field: AWAY }); done(g); assert.equal(g.last.out, "window", w.id); }
});
test("over a roof is six and out", () => {
	const g = hit(towards(-6.5, 7, -17, 1.2), { field: AWAY }); done(g);
	assert.equal(g.last.out, "over"); assert.equal(g.runs, 6); assert.equal(g.wickets, 1);
});
test("six and out still wins the chase if six is enough", () => {
	const g = hit(towards(-6.5, 7, -17, 1.2), { field: AWAY, setup: x => { x.runs = x.chase.target - 5; x.wickets = x.chase.wickets - 1; } });
	until(g, x => x.phase === "over"); assert.equal(g.result, "won");
});
test("end wall: 6 on the full, 4 along the ground", () => {
	const a = hit(towards(2, 5, -32, 1.15), { field: AWAY }); done(a); assert.equal(a.runs, 6); assert.equal(a.last.out, undefined);
	const b = hit([ 0.5, -1, -28 ], { field: AWAY, skill: 0.1 }); done(b); assert.equal(b.runs, 4); assert.equal(b.last.why, "end");
});
test("gate and side lanes are 4; gate is 6 on the day", () => {
	const v = towards(HALF_W + 0.1, 0.8, (GATE.z0 + GATE.z1) / 2, 0.4);
	const a = hit(v, { field: AWAY }); done(a); assert.equal(a.runs, 4); assert.equal(a.last.why, "gate");
	const b = hit(v, { field: AWAY, today: "gateSix" }); done(b); assert.equal(b.runs, 6);
	const c = hit(towards(-5.2, 0.3, (ALLEYS[0].z0 + ALLEYS[0].z1) / 2, 0.5), { field: AWAY }); done(c); assert.equal(c.runs, 4); assert.equal(c.last.why, "alley");
});
test("parked scooter is 4 only when today's rule says so", () => {
	const v = towards(3.1, 0.6, -12.3, 0.6);
	const a = hit(v, { field: AWAY, today: "scooter" }); done(a); assert.equal(a.last.why, "scooter"); assert.equal(a.runs, 4);
	const b = hit(v, { field: AWAY }); done(b); assert.notEqual(b.last.why, "scooter");
});
test("overhead wire: the ball is bowled again", () => {
	const g = hit([ 0, 0.3, -8 ], { from: [ 0, 6.6, -20.5 ], field: AWAY }); done(g);
	assert.ok(g.last.replay, g.last.why); assert.equal(g.balls, 0); assert.equal(g.runs, 0);
});
test("drain: runs keep counting while they look, up to three", () => {
	const d = DRAINS[0], x = (d.x0 + d.x1) / 2, g = hit([ 0, -1, 0 ], { from: [ x, 0.4, -17 ], field: AWAY });
	done(g, y => ({ run: y.live && y.t > 0.05 }));
	assert.ok(seen(g, "drain")); assert.equal(g.runs, 3); assert.equal(g.last.why, "cap");
	const h = hit([ 0, -1, 0 ], { from: [ x, 0.4, -17 ], field: AWAY, today: "drainTwo" }); done(h); assert.equal(h.runs, 2);
});
test("runs: hold to run, let go to stop, let go early to turn back", () => {
	const slow = { from: [ 0, 0.2, -20 ], field: AWAY.map((_, i) => [ 3.9, -31 + i * 0.1 ]) };
	const one = hit([ 0, 0, -3 ], slow); done(one, g => ({ run: g.phase === "live" && g.t > 0.05 && g.run.runs < 1 })); assert.equal(one.runs, 1);
	const none = hit([ 0, 0, -3 ], slow); done(none, g => ({ run: g.phase === "live" && g.t > 0.05 && g.t < 0.6 })); assert.equal(none.runs, 0); assert.ok(seen(none, "sentBack")); assert.equal(none.last.out, undefined);
	const held = hit([ 0, 0, -3 ], slow); held.run.armed = false;
	for (let i = 0; i < 60; i++) { held.step({ run: true }); } assert.equal(held.run.dir, 0, "the press that hit the ball must not start a run");
});
test("run out: between the wickets when the stumps are broken", () => {
	let outs = 0;
	for (let s = 1; s <= 30; s++) { const g = hit([ 0, -0.5, -9 ], { seed: s, field: [ [ 0.3, -8 ], [ -0.3, -16.5 ] ], skill: 1.05 }); done(g, x => ({ run: x.phase === "live" && x.t > 0.05 })); outs += g.last.out === "runout"; }
	assert.ok(outs > 15, `run outs ${outs} of 30`);
});
test("behind the wicket: no runs", () => { const g = hit([ 1, 1, 6 ], { from: [ 0.5, 0.5, -0.5 ], field: AWAY }); done(g); assert.equal(g.last.why, "behind"); assert.equal(g.runs, 0); });
test("passing scooter stops play, and the ball is bowled again from the start", () => {
	const g = new Game({ seed: 4 });
	until(g, x => x.phase === "runup"); g.trafficAt = 0.4; g.trafficKind = "scooter";
	until(g, x => x.phase === "traffic"); assert.ok(seen(g, "traffic"));
	until(g, x => x.phase === "flight"); assert.equal(g.balls, 0); assert.equal(g.traffic, null);
	let far = true; const h = new Game({ seed: 4 }); until(h, x => x.phase === "runup"); h.trafficAt = 0.4; h.trafficKind = "scooter"; until(h, x => x.phase === "traffic");
	until(h, x => { if (x.traffic && x.traffic.t > 1.2) { for (const f of x.fielders) { if (Math.abs(f.x - 1.2) < 0.7 && f.z < -12) { far = false; } } } return x.phase !== "traffic"; });
	assert.ok(far, "a child stood in front of the scooter");
});
test("dog takes the ball: two extra runs", () => {
	const g = hit([ 0, 0, -4 ], { from: [ -1, 0.2, -12 ], field: AWAY.map((_, i) => [ 3.9, -31 + i * 0.1 ]), setup: x => { x.dogBall = true; } }); g.dogBall = true; done(g);
	assert.equal(g.last.why, "dog"); assert.equal(g.runs, 2);
});
test("aunty keeps a ball that lands on her balcony", () => { const g = hit([ 0, -1, 0 ], { from: [ -4, 4.6, -17 ], field: AWAY }); done(g); assert.equal(g.last.why, "aunty"); });
test("last ball counts double on the day", () => { const g = hit([ 0.5, -1, -28 ], { field: AWAY, skill: 0.1, today: "lastDouble", setup: x => { x.balls = x.chase.balls - 1; } }); done(g); assert.equal(g.runs, 8); assert.ok(g.last.doubled); });
test("win and lose", () => {
	const a = hit(towards(2, 5, -32, 1.15), { field: AWAY, setup: x => { x.runs = x.chase.target - 6; } }); until(a, x => x.phase === "over"); assert.equal(a.result, "won"); assert.ok(a.stars() >= 1);
	const b = hit([ 0, 0, -0.5 ], { setup: x => { x.balls = x.chase.balls - 1; } }); until(b, x => x.phase === "over"); assert.equal(b.result, "lost"); assert.equal(b.stars(), 0);
	const c = new Game({ seed: 2 }); c.wickets = c.chase.wickets - 1; until(c, x => x.phase === "flight"); c.finish({ out: "bowled" }); until(c, x => x.phase === "over"); assert.equal(c.result, "lost");
});
test("every rule of the day exists and changes something", () => { const base = JSON.stringify(rulesFor("none")); for (const k of Object.keys(TODAY)) { if (k !== "none") { assert.notEqual(JSON.stringify(rulesFor(k)), base, k); } } });
test("shot must suit the ball, and timing decides how clean it is", () => {
	const plan = { kind: "fast", x: 0, height: 2, speed: 15, swing: 0, turn: 0, e: 0.62 }, rng = makeRng(3);
	const full = buildFlight({ ...plan, line: 0, len: 2.4 }), wide = buildFlight({ ...plan, line: 0.7, len: 6.4 }), short = buildFlight({ ...plan, line: 0, len: 7.6, e: 0.7 }), leg = buildFlight({ ...plan, line: -0.45, len: 4.4 });
	assert.ok([ "drive", "loft" ].includes(bestShot(full).shot)); assert.equal(bestShot(wide).shot, "cut"); assert.equal(bestShot(short).shot, "pull"); assert.equal(bestShot(leg).shot, "flick");
	const at = fitFor(full, "drive").at.t - SWING, q = e => resolveShot(rng, full, "drive", at + e);
	assert.equal(q(0).label, "Perfect"); assert.ok(q(0).q > q(0.06).q && q(0.06).q > q(0.09).q); assert.ok(q(0.3).miss && q(-0.3).miss);
	assert.ok(q(-0.09).angle < q(0).angle - 8, "early goes to the leg side"); assert.ok(q(0.08).angle > q(0).angle + 8, "late goes to the off side");
});
test("every bowler can bowl every ball, and it reaches the batter", () => {
	const rng = makeRng(8);
	for (const k of Object.keys(BOWLERS)) { for (let i = 0; i < 200; i++) { const f = buildFlight(chooseBall(rng, k, {})), e = f.pts[f.pts.length - 1]; assert.ok(e[2] > 2, `${k} ball stopped`); assert.ok(f.pts.length * SUB < 4); } }
});
test("same seed and same keys give the same game", () => {
	const play = () => { const g = new Game({ seed: 77, chase: 6 }), bot = makeBot({ seed: 9 }); let h = 0; while (g.phase !== "over" && g.time < 400) { g.step(bot(g)); h = (h * 31 + Math.round(g.ball.x * 1e4) + Math.round(g.ball.z * 1e4) * 7 + Math.round(g.bowler.x * 1e4)) | 0; } return JSON.stringify([ h, g.log, g.time ]); };
	assert.equal(play(), play());
});
test("2,000 balls: no bad numbers, nobody leaves the lane, every ball ends", () => {
	let balls = 0, seed = 1;
	while (balls < 2000) {
		const g = new Game({ seed: seed * 101, chase: (seed % 8) + 1, today: seed % 3 ? null : Object.keys(TODAY)[seed % 9] }), bot = makeBot({ seed, sigma: 0.03 + (seed % 5) * 0.02, wrong: 0.4, nerve: -0.2 }); seed++;
		let since = 0;
		while (g.phase !== "over") {
			const n = g.bowled; g.step(bot(g)); since = g.bowled === n ? since + DT : 0; g.events.length = 0;
			assert.ok(since < 60, "a ball never ended");
			const list = [ g.ball, g.cow, g.dog, g.keeper, ...g.everyone ];
			for (const o of list) { if (!Number.isFinite(o.x + o.z)) { throw new Error(`bad position in ${g.phase}, seed ${seed}`); } }
			if (!Number.isFinite(g.ball.y + g.ball.vx + g.ball.vy + g.ball.vz + g.run.p + g.runs)) { throw new Error("bad ball"); }
			for (const f of g.everyone) { if (Math.abs(f.x) > HALF_W || f.z < -32 || f.z > 6) { throw new Error(`${f.name} left the lane at ${f.x.toFixed(1)}, ${f.z.toFixed(1)}`); } }
		}
		balls += g.bowled;
	}
	assert.ok(balls >= 2000 && BALL_R > 0);
});
test("results are saved, best kept, damaged data ignored", () => {
	const m = new Map(), box = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
	const d = fresh(); assert.ok(unlocked(d, 1) && !unlocked(d, 2));
	assert.ok(record(d, { chase: 1, result: "won", stars: 2, balls: 6 })); assert.ok(!record(d, { chase: 1, result: "won", stars: 1, balls: 7 })); assert.ok(!record(d, { chase: 2, result: "lost", stars: 0, balls: 7 }));
	assert.ok(record(d, { chase: 0, runs: 31, balls: 20 })); save(d, box);
	const e = load(box); assert.equal(e.stars[1], 2); assert.equal(e.best[1], 6); assert.equal(e.endless.runs, 31); assert.ok(unlocked(e, 2) && !unlocked(e, 3));
	m.set("gully-cricket-v1", "{broken"); assert.deepEqual(load(box), fresh()); assert.equal(Object.keys(SHOTS).length, 5);
});
// ---- version 2 ----
test("version 1 feel is pinned: timing windows, ball speeds, run-ups, batting camera, pace of play", () => {
	assert.deepEqual([ SWING, PERFECT, GOOD, POOR, MISS ], [ 0.13, 0.03, 0.065, 0.105, 0.14 ]);
	const speeds = { fast: { stock: 16.4, short: 16.8, yorker: 17, slower: 12, wideOff: 16 }, spin: { stock: 10.6, other: 10.4, flight: 8.4, quick: 13.4, wideOff: 10.6 }, mystery: { stock: 12.4, moon: 7, grubber: 13.4, zigzag: 11.4, bounceBall: 11.2 } };
	for (const [ k, list ] of Object.entries(speeds)) { for (const [ b, v ] of Object.entries(list)) { assert.equal(BOWLERS[k].balls[b].speed, v, `${k} ${b}`); } }
	assert.deepEqual([ "fast", "spin", "mystery" ].map(k => [ BOWLERS[k].runup, BOWLERS[k].from, BOWLERS[k].height ]), [ [ 1.75, -23.5, 2.1 ], [ 1.3, -17.6, 2.05 ], [ 1.5, -19, 1.55 ] ]);
	assert.deepEqual(CHASES.map(c => c.pace), [ 0.96, 0.94, 0.98, 1, 1.02, 1.03, 1.05, 1.08 ]);
	assert.match(readFileSync(new URL("../js/view/director.js", import.meta.url), "utf8"), /const BAT = \{ p: \[ 0\.66, 2\.5, 4\.6 \], l: \[ 0\.1, 0\.62, -8 \], f: 36 \};/);
	const g = new Game({ seed: 3 }); assert.equal(g.readyFor, 2.4); g.nextBall(); assert.equal(g.readyFor, 1.35);
	// The swing is judged the same way whatever bat you hold and wherever you play.
	const f = buildFlight({ kind: "fast", x: 0, height: 2, speed: 15, swing: 0, turn: 0, e: 0.62, line: 0, len: 2.4 }), at = fitFor(f, "drive").at.t - SWING;
	for (const e of [ -0.13, -0.06, 0, 0.04, 0.1, 0.139, 0.141 ]) { const want = resolveShot(makeRng(1), f, "drive", at + e); for (const b of Object.values(BATS)) { const r = resolveShot(makeRng(1), f, "drive", at + e, { bat: b, gap: 5 }); assert.deepEqual([ r.label, r.tq, !!r.miss ], [ want.label, want.tq, !!want.miss ]); } }
});
test("events keep their own names", () => { const g = new Game({ seed: 2 }); until(g, x => x.phase === "flight"); assert.ok(seen(g, "runup") && seen(g, "release")); g.emit("x", { type: "y" }); assert.ok(seen(g, "x")); });
test("new balls stay near the version 1 speeds", () => { for (const B of Object.values(BOWLERS)) { for (const b of Object.values(B.balls)) { assert.ok(b.speed >= 7 && b.speed <= 17); } } });
test("every shot has a ball it is right for and a ball it is wrong for", () => {
	const fits = {}; for (const s of Object.keys(SHOTS)) { fits[s] = []; }
	for (const [ k, B ] of Object.entries(BOWLERS)) { for (const [ type, b ] of Object.entries(B.balls)) { const f = buildFlight({ kind: k, type, x: B.x, height: B.height, ...b }), best = bestShot(f).shot; for (const s of Object.keys(SHOTS)) { fits[s].push({ v: fitFor(f, s).fit, best: best === s }); } } }
	for (const [ s, l ] of Object.entries(fits)) { assert.ok(l.some(x => x.best && x.v > 0.75), `${s} is never the best shot`); assert.ok(l.filter(x => x.v < 0.35).length >= 3, `${s} works on nearly everything`); }
});
test("a drive on time looks for the gap", () => {
	const f = buildFlight({ kind: "fast", x: 0, height: 2, speed: 15, swing: 0, turn: 0, e: 0.62, line: 0, len: 2.4 }), at = fitFor(f, "drive").at.t - SWING;
	const mean = (gap, e) => { const rng = makeRng(4); let a = 0; for (let i = 0; i < 60; i++) { a += resolveShot(rng, f, "drive", at + e, { gap }).angle / 60; } return a; };
	assert.ok(mean(8, 0) - mean(-7, 0) > 12); assert.ok(mean(8, 0.09) - mean(-7, 0.09) < 6, "a late drive must not be steered");
});
test("chalk line: past it along the ground is two; in the air or short of it is not", () => {
	const wall = AWAY.map((_, i) => [ i % 2 ? 3.9 : -3.9, -31 ]);
	const a = hit([ 0, -0.5, -9.5 ], { field: wall, skill: 0.1 }); done(a); assert.equal(a.runs, 2); assert.ok(a.last.line); assert.ok(seen(a, "line"));
	const b = hit([ 0, -0.5, -5 ], { field: wall, skill: 0.1 }); done(b); assert.ok(b.ball.z > TWO_LINE); assert.equal(b.runs, 0);
	const c = hit([ 0, 7, -12 ], { field: wall, skill: 0.1 }); done(c); assert.ok(!seen(c, "line"));
});
test("dive: reaches a ball that hands cannot, and then the fielder is down for a moment", () => {
	let dives = 0, stops = 0;
	for (let s = 1; s <= 60; s++) { const g = hit([ 0, -0.6, -15 ], { seed: s, field: [ [ 1.2, -9 ] ], skill: 1.05 }); g.fielders[0].cool = 0; done(g); dives += seen(g, "dive"); stops += g.events.some(e => e.type === "stop" && e.dive); assert.ok(!g.last.out); }
	assert.ok(dives > 20, `dives ${dives}`); assert.ok(stops > 5 && stops < dives, `stops ${stops} of ${dives}`);
});
test("roof: sometimes the ball rolls back down and play goes on", () => {
	const v = towards(-6.5, 7, -17, 1.2), g = hit(v, { field: AWAY, setup: x => { x.roofBall = true; } }); done(g);
	assert.ok(seen(g, "roof") && seen(g, "roofDrop")); assert.equal(g.last.out, undefined); assert.ok(HOUSES.length > 3);
});
test("cow crossing: play stops, she ends on the other side, the ball is bowled again", () => {
	const g = new Game({ seed: 4 }), side = g.cow.side;
	until(g, x => x.phase === "runup"); g.trafficAt = 0.4; g.trafficKind = "cow";
	until(g, x => x.phase === "traffic"); assert.equal(g.traffic.kind, "cow");
	until(g, x => x.phase === "flight"); assert.equal(g.balls, 0); assert.notEqual(g.cow.side, side); assert.ok(Math.abs(g.cow.x) > 1.6, `cow stands on the pitch at ${g.cow.x}`);
});
test("power cut: only in the evening, lasts one ball, fielders are slower", () => {
	let cuts = 0;
	for (let s = 1; s <= 12; s++) { for (const setting of [ "day", "evening" ]) { const g = new Game({ seed: s, endless: true, setting }), bot = makeBot({ seed: s }); while (g.phase !== "over" && g.balls < 14) { g.step(bot(g)); } const n = g.events.filter(e => e.type === "powercut").length, m = g.events.filter(e => e.type === "lightsBack").length; if (setting === "day") { assert.equal(n, 0); } else { cuts += n; assert.ok(n - m <= 1); } } }
	assert.ok(cuts > 3, `cuts ${cuts}`);
	const g = new Game({ seed: 1 }), f = g.fielders[0], v = g.speedOf(f); g.dark = true; assert.ok(g.speedOf(f) < v);
});
test("puddles: after rain the ball stops in them", () => {
	const p = PUDDLES[2], from = [ p[0], 0.4, p[1] + 5 ], far = s => { const g = hit([ 0, -1, -9 ], { from, field: AWAY, skill: 0.1, setup: x => { x.place = { ground: { ...x.place.ground, ...(s ? { e: 0.54, keep: 0.92, roll: 1.9, puddles: true } : {}) } }; } }); while (g.phase === "live" && g.t < 1.6) { g.step({}); } return { z: g.ball.z, wet: seen(g, "splash") }; };
	const wet = far(true), dry = far(false); assert.ok(wet.wet && !dry.wet); assert.ok(wet.z > dry.z + 1, `${wet.z} ${dry.z}`);
});
test("first over: six steps, nobody is out, a clean right shot moves on, three tries move on too", () => {
	const g = new Game({ seed: 5, lesson: true }), seenSteps = [];
	while (g.phase !== "over" && g.time < 200) {
		const step = LESSON.steps[g.lesson.step], input = {};
		if (g.phase === "flight") { if (!seenSteps.includes(step.shot)) { seenSteps.push(step.shot); assert.ok(step.shot === "run" || bestShot(g.flight).shot === step.shot || fitFor(g.flight, step.shot).fit > 0.8, step.shot); } const shot = step.shot === "run" ? "drive" : step.shot; if (!g.swing && g.t >= fitFor(g.flight, shot).at.t - SWING) { input.shot = shot; } }
		input.run = step.shot === "run" && g.phase === "live" && g.t > 0.1; g.step(input);
	}
	assert.equal(g.result, "taught"); assert.equal(seenSteps.length, 6); assert.equal(g.wickets, 0); assert.ok(g.bowled <= 9, `took ${g.bowled} balls`);
	const idle = new Game({ seed: 5, lesson: true }); until(idle, x => x.phase === "over", undefined, 300); assert.equal(idle.bowled, 18); assert.equal(idle.wickets, 0);
});
test("stars open bats, lanes and a bowler, and all of them can be reached", () => {
	assert.ok(!isOpen({}, "bat", "heavy") && isOpen({}, "bat", "plank") && isOpen({}, "lane", "day")); assert.ok(isOpen({ 1: 3 }, "bat", "heavy"));
	for (const u of UNLOCKS) { assert.ok(u.at <= 24); } assert.equal(new Set(UNLOCKS.map(u => u.at)).size, UNLOCKS.length);
});
test("chases get harder: a middling player wins less often each time", () => {
	const wins = CHASES.map(c => { let w = 0; for (let i = 0; i < 60; i++) { const g = new Game({ seed: 1000 + i * 17, chase: c.id }), b = makeBot({ seed: 5 + i * 31 }); while (g.phase !== "over") { g.step(b(g)); } w += g.result === "won"; } return w / 60; });
	// Sixty games is a small sample, so compare halves, not neighbours.
	const avg = l => l.reduce((a, b) => a + b, 0) / l.length; assert.ok(wins[0] > 0.65, `first ${wins[0]}`); assert.ok(wins[7] < 0.4, `last ${wins[7]}`); assert.ok(avg(wins.slice(0, 3)) > avg(wins.slice(3, 5)) && avg(wins.slice(3, 5)) > avg(wins.slice(5)), wins.map(w => w.toFixed(2)).join(" "));
});
test("the same shot again and again stops working, and a repeated shot gets a different ball", () => {
	const rate = (only, n) => { let w = 0; for (const c of CHASES) { for (let i = 0; i < n; i++) { const g = new Game({ seed: 1000 + i * 17, chase: c.id }), b = makeBot({ seed: 5 + i * 31, only }); while (g.phase !== "over") { g.step(b(g)); } w += g.result === "won"; } } return w / n / 8; };
	for (const s of [ "loft", "pull", "drive" ]) { const r = rate(s, 25); assert.ok(r <= 0.2, `${s} wins ${r}`); }
	const fit = n => { let f = 0; for (let i = 0; i < 300; i++) { const g = new Game({ seed: 50 + i, chase: 5 }); g.habit = { shot: "loft", n }; f += fitFor(buildFlight(g.pickBall()), "loft").fit; } return f / 300; };
	assert.ok(fit(3) < fit(0) * 0.75, `${fit(3)} against ${fit(0)}`); const g = new Game({ seed: 4, chase: 5 }); g.habit = { shot: "loft", n: 2 }; assert.ok(g.pickBall().seen);
});
test("swings: at the ball the hands are between waist and shoulder and the blade is where the ball is", () => {
	const r = makeRng(3), H = 1.42, long = 0.47;
	for (const kind of [ "fast", "spin", "mystery", "Pinky", "didi" ]) {
		for (let i = 0; i < 150; i++) {
			const f = buildFlight(chooseBall(r, kind, CHASES[4]));
			for (const s of Object.keys(SHOTS)) {
				const { at, fit } = fitFor(f, s); if (fit < 0.6) { continue; }
				const q = contact(s, at, H, long), hands = q.h[1] / H, cross = s === "cut" || s === "pull";
				assert.ok(hands >= 0.379 && hands <= (cross ? 0.811 : 0.721), `${s}: hands at ${hands.toFixed(2)} of body height`);
				// Nearest point of the blade to the ball, for every ball that a bat of this length can reach from there.
				const v = [ at.x - q.h[0], at.y - q.h[1], at.z - q.h[2] ], u = Math.max(0.15, Math.min(0.66, v[0] * q.d[0] + v[1] * q.d[1] + v[2] * q.d[2]));
				const gap = Math.hypot(...v.map((n, k) => n - q.d[k] * u)); assert.ok(gap < 0.12 || at.y < 0.12, `${s}: the blade is ${gap.toFixed(2)} m from a ball at ${at.y.toFixed(2)}`);
				if (s === "drive" && at.y < 0.6) { assert.ok(q.d[1] < -0.75, `drive: blade not upright (${q.d[1].toFixed(2)}) for a ball at ${at.y.toFixed(2)}`); }
			}
		}
	}
});
test("feet: a planted foot does not slide, in the run-up, the bowling action and a run", () => {
	const H = 1.7, dt = 1 / 60;
	const spot = (at, out, k) => { const [ x, z ] = ballOf(out["foot" + k], out["toe" + k]), c = Math.cos(at.yaw), s = Math.sin(at.yaw); return [ at.x + (x * c + z * s) * H, at.z + (-x * s + z * c) * H ]; };
	for (const style of [ "fast", "left", "spin", "chuck", "lob" ]) {
		const p = { height: H }, v = style === "fast" || style === "left" ? 4.2 : 2.6; let z = -20, ph = 0, worst = 0, held = 0; const last = {};
		for (let i = 0; i < 150; i++) {
			z += v * dt; ph += v * dt * 2 * Math.PI / (H * stride(v / 4.2)); const u = (i - 90) / 36, at = { x: 0, z, yaw: Math.PI };
			const out = plant(p, u > 0 ? { ...POSES.bowl(Math.min(u, 1), { style }), reach: 0.42 } : POSES.run(ph, v / 4.2), at, dt);
			for (const k of [ "R", "L" ]) { const now = p.feet[k].down ? spot(at, out, k) : null, f = out["foot" + k], leg = Math.hypot(f[0] - out.hip[0] - (k === "R" ? 0.062 : -0.062), f[1] + 0.04 - out.hip[1] + 0.012, f[2] - (out.hip[2] || 0)); if (now) { assert.ok(leg < 0.437, `${style}: the leg cannot reach (${leg.toFixed(3)})`); } if (now && last[k]) { held++; worst = Math.max(worst, Math.hypot(now[0] - last[k][0], now[1] - last[k][1]) / dt); } last[k] = now; }
		}
		assert.ok(held > 30, `${style}: feet are hardly ever down (${held})`); assert.ok(worst < 0.1, `${style}: planted foot moves at ${worst.toFixed(2)} m/s`);
	}
});
test("models: every file the game asks for is there, and all of them together stay small", () => {
	const root = new URL("../models/", import.meta.url), has = [ ...readdirSync(root), ...readdirSync(new URL("tex/", root)) ];
	for (const n of [ "Chiku", "Bunty", "Rani", "Golu", "Appu", "keeper", "Pinky", "Sonu", "Munni", "Tinku", "Montu", "fast", "spin", "mystery", "didi", "aunty", "rider", "lane", "things", "terrace", "beach", "maidan" ]) { assert.ok(has.includes(n + ".glb"), n); }
	for (const h of HOUSES) { assert.ok(has.includes(h.id + ".webp"), h.id); assert.ok(has.includes(`side-${h.colour}.webp`), h.colour); } for (const n of [ "end", "back", "ground" ]) { assert.ok(has.includes(n + ".webp"), n); }
	// GitHub Pages sends the models packed (gzip); pictures are packed already. The limit is on what a player downloads.
	const files = [ root, new URL("tex/", root) ].flatMap(d => readdirSync(d).filter(f => f.includes(".")).map(f => ({ name: f, data: readFileSync(new URL(f, d)) }))), size = l => l.reduce((a, b) => a + b.length, 0) / 1e6;
	// The other places are fetched only when somebody goes there: each has its own, smaller limit.
	const load = (keep, sentMax, diskMax, what) => { const l = files.filter(f => keep(f.name)).map(f => f.data), disk = size(l), sent = size(l.map(f => gzipSync(f))); assert.ok(sent < sentMax && disk < diskMax, `${what}: ${sent.toFixed(2)} MB sent, ${disk.toFixed(2)} MB on disk`); };
	const away = [ "terrace", "beach", "maidan" ]; load(n => !away.some(p => n.startsWith(p)), 6, 9.2, "the start"); for (const p of away) { load(n => n.startsWith(p), 2.5, 4.4, p); }
});
test("lines: every moment has at least three, and none comes back before all were used", () => {
	for (const [ k, l ] of Object.entries(LINES)) { assert.ok(l.length >= 3, k); for (let r = 0; r < 4; r++) { let last = null; const set = new Set(); for (let i = 0; i < l.length; i++) { const t = pickLine(k).text; assert.notEqual(t, last, k); last = t; set.add(t); } assert.equal(set.size, new Set(l.map(x => x[1])).size, k); } }
});
test("bodies: somebody sent the other way stops, turns and then runs, and never runs backwards", () => {
	for (const fps of [ 60, 144 ]) {
		const m = mover(0, 0, 0); let worst = 0, far = 0, step = 0;
		for (let i = 0; i < fps * 6; i++) {
			const t = i / fps, to = { x: t < 3 ? 0 : 1.5, z: t < 1.5 ? -6 : t < 3 ? 4 : -8, vx: 0, vz: 0 }; const x = m.x, z = m.z;
			moveBody(m, to, 0, 1 / fps); step = Math.max(step, Math.hypot(m.x - x, m.z - z) * fps);
			if (m.speed > 1.05) { worst = Math.max(worst, Math.abs(wrap(yawTo(m.vx, m.vz) - m.yaw))); } far = Math.hypot(to.x - m.x, to.z - m.z);
		}
		assert.ok(worst < Math.PI / 2, `turned ${worst}`); assert.ok(far < 0.05, `stopped ${far} m short`); assert.ok(step < 7.2);
	}
	const [ z0, v0 ] = runIn(0, 1.5, -21, -13.7, 6), [ z1, v1 ] = runIn(1, 1.5, -21, -13.7, 6); assert.deepEqual([ z0, v0, z1 ], [ -21, 0, -13.7 ]); assert.ok(Math.abs(v1 - 6) < 1e-9);
	let last = -21; for (let u = 0; u <= 1; u += 0.05) { const z = runIn(u, 1.5, -21, -13.7, 6)[0]; assert.ok(z >= last - 1e-9, "the run-up never goes backwards"); last = z; }
});
// A ball that goes past the stumps at exactly x and y.
function past(x, y, { shot = null, late = 0.4, setup = null, chase = 5 } = {}) {
	const g = new Game({ seed: 3, chase }); if (setup) { setup(g); } until(g, a => a.phase === "flight");
	const n = 130, pts = Array.from({ length: n + 40 }, (_, i) => [ x, y, -13.6 + i * 13.6 / n ]); g.flight = { plan: { ...g.plan, speed: 13.6 / (n * SUB) }, pts, bounce: { x, z: -5, t: 80 * SUB } };
	const at = fitFor(g.flight, shot || "drive").at.t - SWING + late; let sent = false;
	done(g, a => { const go = shot && !sent && a.phase === "flight" && a.t >= at; sent ||= go; return { shot: go ? shot : null }; }); return g;
}
test("wide: just inside and just outside the chalk, on both sides and over the head", () => {
	for (const [ x, y, wide ] of [ [ WIDE.off - 0.01, 0.6, false ], [ WIDE.off + 0.01, 0.6, true ], [ WIDE.leg + 0.01, 0.6, false ], [ WIDE.leg - 0.01, 0.6, true ], [ 0.3, WIDE.high - 0.01, false ], [ 0.3, WIDE.high + 0.01, true ] ]) {
		const g = past(x, y); assert.equal(!!g.last.wide, wide, `${x}, ${y}`); assert.equal(isWide({ x, y }), wide); assert.equal(g.runs, wide ? 1 : 0); assert.equal(g.balls, wide ? 0 : 1); assert.equal(g.team.faced.Chiku, wide ? 0 : 1);
	}
	const lane = readFileSync(new URL("../js/art/lane.js", import.meta.url), "utf8"); assert.ok(lane.includes("[ WIDE.leg, WIDE.off ]"), "the chalk uses the numbers of the rule");
});
test("wide: a swing and a miss changes nothing, but bat on ball does", () => {
	for (const shot of [ "drive", "pull", "cut" ]) { const g = past(WIDE.off + 0.1, 0.7, { shot, late: 0.2 }); assert.ok(g.last.wide && g.swing.res.miss, shot); assert.equal(g.runs, 1); }
	const inside = past(WIDE.off - 0.1, 0.7, { shot: "cut", late: 0.2 }); assert.ok(!inside.last.wide); assert.equal(inside.balls, 1);
	const g = past(WIDE.off + 0.1, 0.7, { shot: "cut", late: 0 }); assert.ok(!g.last.wide); assert.equal(g.balls, 1); assert.ok(seen(g, "hit"));
});
test("wide: on the last ball it is bowled again, and it can win the chase", () => {
	const last = past(WIDE.off + 0.2, 0.6, { setup: g => { g.balls = g.chase.balls - 1; g.runs = 3; } }); assert.equal(last.result, null); assert.equal(last.ballsLeft, 1); assert.equal(last.runs, 4);
	const won = past(WIDE.off + 0.2, 0.6, { setup: g => { g.balls = g.chase.balls - 1; g.runs = g.chase.target - 1; } }); assert.equal(won.result, "won");
});
test("wide: nobody lives from wides by swinging at everything", () => {
	for (const k of Object.keys(BOWLERS)) { const r = makeRng(8); let n = 0; for (let i = 0; i < 800; i++) { const f = buildFlight(chooseBall(r, k, CHASES[4])), z = f.pts.findIndex(p => p[2] >= 0), p = f.pts[z]; n += isWide({ x: p[0], y: p[1] }); } assert.ok(n / 800 < 0.1, `${k}: ${n / 8}% wide`); }
});
test("the whole team bats: turns, wickets, and a change of ends after odd runs", () => {
	const all = Object.keys(TEAM), t = new Batting(2); assert.deepEqual([ t.striker, t.on[1], t.next ], [ "Chiku", "Bunty", "Rani" ]);
	t.count(1, true); assert.equal(t.after({ out: false, crossed: true }), null); assert.equal(t.striker, "Bunty");
	t.count(0, true); t.count(0, true); assert.deepEqual(t.after({ out: false, crossed: false }), { came: "Rani", went: "Bunty", why: "turn" }); assert.deepEqual(t.wait, [ "Golu", "Appu", "Bunty" ]);
	t.count(0, true); assert.deepEqual(t.after({ out: true, crossed: false }), { came: "Golu", went: "Rani", why: "out" }); assert.deepEqual(t.out, [ "Rani" ]); assert.equal(new Set([ ...t.on, ...t.wait, ...t.out ]).size, 5);
	let everybody = 0, n = 0; for (const c of CHASES) { for (let i = 0; i < 12; i++) { const g = new Game({ seed: 60 + i * 7, chase: c.id }), b = makeBot({ seed: i }); while (g.phase !== "over") { g.step(b(g)); } assert.equal(all.reduce((s, k) => s + g.team.runs[k], 0), g.runs); if (g.balls >= c.balls - 2) { n++; everybody += g.team.batted.size >= 4; } } }
	assert.ok(everybody / n > 0.95, `${everybody} of ${n} long chases had four or five batters`);
});
test("the other side takes turns with the ball, and nobody is in two places", () => {
	for (const c of CHASES) { const g = new Game({ seed: 5, chase: c.id }), b = makeBot({ seed: 2, sigma: 0.02 }), used = new Set(); while (g.phase !== "over") { g.step(b(g)); used.add(g.bowler.kind); const names = [ g.bowler.kind, ...g.fielders.map(f => f.name) ]; assert.equal(new Set(names).size, names.length, names.join()); } if (c.bowlers.length > 1 && g.balls > c.balls * 0.7) { assert.ok(used.size > 1, `chase ${c.id}`); } }
});
test("arguments: only close calls, not often, short, a key ends them, and the call is clear", () => {
	const kinds = {}, hows = {}; let balls = 0, rows = 0;
	for (let i = 0; i < 260; i++) {
		const g = new Game({ seed: 900 + i, chase: 1 + i % 8 }), b = makeBot({ seed: i }); let from = -99, t0 = 0, called = null;
		while (g.phase !== "over") {
			const was = g.phase, skip = i % 2 === 1; g.step(g.phase === "argue" ? { shot: skip && g.t > 0.5 ? "drive" : null } : b(g));
			if (g.phase === "argue" && was !== "argue") {
				rows++; assert.ok(g.last.out || g.last.wide); assert.ok(g.events.some(e => e.type === "result"), "the call comes first"); assert.ok(g.bowled > 6, "never in the first over"); assert.ok(from < 0, "one argument in a chase is enough"); from = g.bowled; t0 = g.time; const D = g.dispute; kinds[D.kind] = (kinds[D.kind] || 0) + 1; hows[D.how] = (hows[D.how] || 0) + 1;
				called = { w: g.wickets, balls: g.balls, runs: g.runs, by: g.team.striker, stands: D.stands, wide: g.last.wide, r: g.last.runs };
			}
			if (was === "argue" && g.phase !== "argue") {
				assert.ok(g.time - t0 < (skip ? 2.2 : 5.9), `${g.time - t0} s`);
				if (called.stands) { assert.deepEqual([ g.wickets, g.balls, g.runs ], [ called.w, called.balls, called.runs ]); } else { assert.deepEqual([ g.wickets, g.balls, g.runs, g.team.striker ], [ called.w - 1, called.balls - 1, called.runs - called.r, called.by ]); }
				if (called.wide) { assert.ok(called.stands, "a wide stays a wide"); }
			}
		}
		balls += g.bowled;
	}
	assert.ok(rows / balls > 0.015 && rows / balls < 0.08, `${rows} in ${balls} balls`); for (const k of [ "runout", "oneBounce", "wide" ]) { assert.ok(kinds[k], k); } for (const k of [ "oath", "toss", "elder", "again" ]) { assert.ok(hows[k], k); }
});
test("endless keeps a best score for each lane, and old saves still load", () => {
	const d = fresh(); assert.ok(record(d, { chase: 0, runs: 20, balls: 15, setting: "day" })); assert.ok(record(d, { chase: 0, runs: 9, balls: 8, setting: "rain" })); assert.ok(!record(d, { chase: 0, runs: 8, balls: 8, setting: "rain" }));
	assert.equal(d.lanes.day.runs, 20); assert.equal(d.lanes.rain.runs, 9); assert.equal(d.endless.runs, 20);
	const old = load({ getItem: () => JSON.stringify({ stars: { 1: 2 }, best: { 1: 6 }, endless: { runs: 31, balls: 20 }, sound: false }) }); assert.equal(old.lanes.day.runs, 31); assert.equal(old.bat, "plank"); assert.equal(old.sound, false); assert.equal(old.stars[1], 2);
});
console.log(`\n${passed} passed${process.exitCode ? ", with failures" : ""}`);
