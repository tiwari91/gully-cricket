// The bowling half and the full match. node tests/bowl.test.mjs
import assert from "node:assert/strict";
import { BALLS, BowlGame, PRESS, RIVALS, makeBowler, pressQuality } from "../js/sim/bowl.js";
import { OURS } from "../js/sim/bowling.js";
import { Game } from "../js/sim/game.js";
import { MATCHES, Match } from "../js/sim/match.js";
import { makeRng } from "../js/sim/rng.js";
import { load, record, recordMatch, save, unlocked } from "../js/store.js";
import { playMatch } from "../tools/matches.mjs";

let n = 0; const test = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const game = (seed, more = {}, target = null) => new BowlGame({ seed, chase: { ...MATCHES.friendly, target, bowlers: Object.keys(OURS), fielders: 4, balls: 400, wickets: 400, ...more } });
// One ball: this type on this spot, pressed this many seconds from the perfect moment (null: no press at all).
function bowl(g, type, x, len, e = 0, field = 0) {
	while (g.phase !== "ready") { g.step({ press: g.phase === "argue" }); g.events.length = 0; if (g.phase === "over") { return null; } }
	const was = g.log.length; g.aimAt = { x, len }; g.step({ ball: type });
	for (let i = 0; g.log.length === was && i < 120 * 60; i++) { const m = g.moment, at = m && (m.kind === "ball" ? e : field); g.step({ press: !!m && at !== null && !g.press && g.t >= m.at + at }); g.events.length = 0; }
	return g.log[g.log.length - 1];
}

test("a press is best at the perfect moment and gets worse on both sides", () => {
	assert.equal(pressQuality(0), 1); let last = 1;
	for (let e = 0; e < 0.3; e += 0.01) { const q = pressQuality(e); assert.ok(q <= last + 1e-9); assert.equal(q, pressQuality(-e)); last = q; }
	assert.ok(pressQuality(PRESS.poor + 0.01) < 0.2);
});
test("a good press lands in the ring, a bad press does not, early is fuller and late is shorter", () => {
	const off = e => { const g = game(3); let d = 0, way = 0; for (let i = 0; i < 60; i++) { const x = i % 2 ? 0.1 : 0.3; const seen = g.log.length; g.step(); bowl(g, "fast", x, 5, e); assert.ok(g.log.length > seen); d += Math.abs(g.plan.len - 5) + Math.abs(g.plan.line - x); way += 5 - g.plan.len; } return [ d / 60, way / 60 ]; };
	const [ good ] = off(0), [ early, up ] = off(-0.14), [ late, down ] = off(0.14); assert.ok(good < 0.4, `${good}`); assert.ok(early > good * 2 && late > good * 2); assert.ok(up < 0 && down > 0 || up > 0 && down < 0);
});
test("the four balls are different in the air and off the ground", () => {
	const g = game(1); g.aimAt = { x: 0, len: 5 }; const p = Object.fromEntries(Object.keys(BALLS).map(k => [ k, g.planned(k) ]));
	assert.ok(p.fast.speed > p.slow.speed + 4); assert.ok(p.left.turn > 1 && p.right.turn < -1); assert.equal(p.slow.turn, 0);
});
// Runs and wickets of one batter against one kind of ball, 90 balls each.
const against = (who, type, x, len) => { const g = game(7, { batters: [ who, "Tinku", "Munni" ], turnBalls: 9999 }); let runs = 0, outs = 0; for (let i = 0; i < 90; i++) { g.team.on[0] = who; g.memory.length = 0; const l = bowl(g, type, x, len); runs += l.runs; outs += !!l.out; } return runs - outs * 6; };
test("the note about a batter is true: the ball he does not like costs less", () => {
	const T = { fast: [ [ "fast", 0.03, 2.2 ], [ "fast", 0.1, 7.4 ] ], spin: [ [ "fast", 0.05, 7.4 ], [ "slow", 0.1, 3.4 ] ], mystery: [ [ "fast", 0.05, 7.2 ], [ "slow", 0.05, 3 ] ], Sonu: [ [ "fast", 0.03, 2.2 ], [ "slow", 0.1, 5 ] ], Munni: [ [ "fast", 0.25, 5 ], [ "fast", -0.35, 4.6 ] ], Tinku: [ [ "slow", 0.05, 4 ], [ "fast", 0.1, 5 ] ], Montu: [ [ "fast", 0.05, 3.6 ], [ "slow", 0.1, 5 ] ] };
	const bad = []; for (const [ who, [ right, wrong ] ] of Object.entries(T)) { const a = against(who, ...right), b = against(who, ...wrong); console.log(`     ${who.padEnd(8)} right ball ${a}, wrong ball ${b}`); if (a >= b) { bad.push(who); } }
	assert.deepEqual(bad, []); for (const r of Object.values(RIVALS)) { assert.ok(r.note && r.tip); }
});
test("the same ball again and again gets hit", () => { const mean = keep => { let r = 0; for (let s = 0; s < 5; s++) { const g = game(20 + s, { batters: [ "didi", "Tinku", "Munni" ] }); for (let i = 0; i < 50; i++) { g.team.on[0] = "didi"; if (!keep) { g.memory.length = 0; } const l = bowl(g, "fast", 0.1, 4.6); r += l.runs - (l.out ? 6 : 0); } } return r; }; assert.ok(mean(true) > mean(false)); });
test("a press in the field pays: more catches are held", () => {
	const caught = field => { let c = 0; for (let s = 0; s < 6; s++) { const g = game(40 + s, { batters: [ "mystery", "Tinku", "Munni" ] }); for (let i = 0; i < 60; i++) { g.team.on[0] = "mystery"; c += bowl(g, i % 2 ? "fast" : "slow", 0.05, 7.4, 0, field).out === "caught"; } } return c; };
	const good = caught(0), none = caught(null); console.log(`     caught with a press ${good}, without ${none}`); assert.ok(good > none * 1.3);
});
test("1,500 balls of every kind: it always goes on, and nobody is nowhere", () => {
	const r = makeRng(5), g = game(9, { batters: Object.keys(RIVALS) }); for (let i = 0; i < 300; i++) { bowl(g, r.pick(Object.keys(BALLS)), r.range(-0.9, 1), r.range(1.5, 9.4), r.chance(0.1) ? null : r.gauss() * 0.08, r.chance(0.3) ? null : r.gauss() * 0.08); for (const f of g.everyone) { assert.ok(Number.isFinite(f.x + f.z)); } }
	for (let i = 0; i < 8; i++) { for (const D of Object.values(MATCHES)) { playMatch(D, "average", 50 + i); } }
});
test("the same seed gives the same half", () => { const run = () => { const g = new Match(MATCHES.serious, { first: "bowl" }).start(77), b = makeBowler({ rng: makeRng(3) }); while (g.phase !== "over") { g.step(b(g)); } return JSON.stringify([ g.log, g.runs, g.wickets ]); }; assert.equal(run(), run()); });
test("a full match: two halves, the target is the other score and one more, level scores bring a super over", () => {
	const m = new Match(MATCHES.friendly, { first: "bowl" }); const a = m.start(1); assert.ok(a instanceof BowlGame); assert.equal(a.chase.target, null); assert.ok(a.need === null);
	Object.assign(a, { runs: 12, wickets: 1 }); m.take(a); assert.equal(m.target, 13); const b = m.start(2); assert.ok(b instanceof Game && !(b instanceof BowlGame)); assert.equal(b.chase.target, 13); Object.assign(b, { runs: 12 }); m.take(b); assert.ok(!m.done && m.level && m.half === 3 && m.batting && !m.won); assert.equal(m.target, null);
	const c = m.start(3); assert.equal(c.chase.balls, 3); assert.equal(c.chase.target, null); Object.assign(c, { runs: 5 }); m.take(c); assert.ok(!m.batting && m.target === 6); const d = m.start(4); assert.ok(d instanceof BowlGame); Object.assign(d, { runs: 5 }); m.take(d); assert.ok(m.done && m.tie && m.won && m.stars >= 1); assert.equal(m.us.runs, 12);
	const n = new Match(MATCHES.friendly, { first: "bat" }), half = runs => n.take({ ...a, runs, team: a.team, stats: {} }); half(7); half(7); assert.ok(n.half === 3 && !n.batting); half(9); assert.ok(n.batting && n.target === 10); half(8); assert.ok(n.done && !n.won && !n.tie && n.stars === 0);
	const l = new Match(MATCHES.friendly, { first: "bat" }); l.take({ ...a, runs: 4, team: a.team, stats: {} }); l.take({ ...a, runs: 5, team: a.team, stats: {} }); assert.ok(l.done && !l.won && l.stars === 0);
});
test("a save from before the matches loses nothing, and matches are kept", () => {
	const old = { stars: { 1: 3, 2: 2, 5: 1 }, best: { 1: 7 }, endless: { runs: 61, balls: 40 }, lanes: { day: { runs: 61, balls: 40 }, evening: { runs: 20, balls: 19 } }, bat: "tape", lane: "evening", taught: true, replays: false, sound: false, high: false, hints: false };
	const keep = {}, box = { getItem: k => keep[k] ?? null, setItem: (k, v) => { keep[k] = v; } }; keep["gully-cricket-v1"] = JSON.stringify(old);
	const d = load(box); for (const k of Object.keys(old)) { assert.deepEqual(d[k], old[k], k); } assert.deepEqual(d.matches, {}); assert.ok(unlocked(d, 6));
	assert.equal(recordMatch(d, "friendly", true, 2), true); assert.equal(recordMatch(d, "friendly", true, 1), false); recordMatch(d, "grudge", false, 0); save(d, box);
	const e = load(box); assert.deepEqual(e.matches.friendly, { won: 2, lost: 0, stars: 2 }); assert.deepEqual(e.stars, old.stars); assert.ok(record(e, { chase: 3, stars: 1, result: "won", balls: 9 }));
	// The oldest saves had one endless score and no lanes; and a broken one must not stop the game.
	keep["gully-cricket-v1"] = JSON.stringify({ stars: { 1: 1 }, endless: { runs: 30, balls: 20 } }); assert.deepEqual(load(box).lanes.day, { runs: 30, balls: 20 }); keep["gully-cricket-v1"] = "{oops"; assert.deepEqual(load(box).stars, {});
});
console.log(`${n} bowling tests passed`);
