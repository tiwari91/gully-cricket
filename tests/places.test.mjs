// The places away from the lane: their walls, their own law, and that every place plays to the end. No browser needed.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../js/sim/game.js";
import { BowlGame } from "../js/sim/bowl.js";
import { makeBot } from "../js/sim/bot.js";
import { MATCHES } from "../js/sim/match.js";
import { SETTINGS, isOpen } from "../js/sim/settings.js";
import { PLACE_RULES } from "../js/sim/rules.js";
import { SITES, STAIRS, seaEdge } from "../js/sim/sites.js";
import { PLAYERS, playMatch } from "../tools/matches.mjs";

const until = (g, test, input = {}, max = 60 * 120) => { for (let i = 0; i < max * 2 && !test(g); i++) { g.step(input); } assert.ok(test(g), `stuck in ${g.phase}`); return g; };
// One ball hit from the crease with this speed, with the fielders far out of the way.
function hit(setting, vel, { from = [ 0, 0.5, -1.5 ], seed = 1, today = "none", field = null, input = {} } = {}) {
	const g = new Game({ seed, chase: 5, today, setting }), far = -g.site.half + 0.4; until(g, x => x.phase === "flight"); g.dogBall = g.roofBall = g.dark = false;
	g.fielders.forEach((f, i) => { const p = field && field[i] || [ far, -31 + i * 0.2 ]; f.x = f.hx = p[0]; f.z = f.hz = p[1]; }); g.bowler.x = far; g.bowler.z = -30; g.swing = { shot: "drive", press: 0, res: {} }; g.events.length = 0;
	g.startLive({ shot: "drive", label: "Perfect", reach: { x: from[0], y: from[1], z: from[2] }, vel: { vx: vel[0], vy: vel[1], vz: vel[2] } }); return until(g, x => x.phase === "dead" || x.phase === "over", input);
}
const away = Object.keys(SETTINGS).filter(k => SETTINGS[k].site);
test("places: every one is open from the start, has its own rules, and nothing stands on the pitch", () => {
	for (const k of away) {
		const S = SITES[SETTINGS[k].site]; assert.ok(isOpen({}, "lane", k)); assert.ok(PLACE_RULES[S.id].card.length >= 4); assert.ok(SETTINGS[k].going);
		for (const b of S.solid) { assert.ok(b.x0 > 1.9 || b.x1 < -1.9 || b.z1 < -26 || b.z0 > 2.4, `${k}: ${b.tag} is in the way`); }
		for (const [ x, z ] of [ [ 0, -3 ], [ 1.7, -14.2 ], [ -0.6, -0.8 ], [ 0, -20 ] ]) { assert.ok(!S.inDrain(x, z)); }
	}
});
test("places: full matches in every place come to an end, with every kind of player, and nobody leaves the ground", () => {
	for (const k of away) { for (let i = 0; i < 6; i++) { const { games } = playMatch(Object.values(MATCHES)[i % 3], Object.keys(PLAYERS)[i % 3], i, { setting: k }); for (const g of games) { assert.ok(g.log.length > 0); for (const f of g.everyone) { assert.ok(Math.abs(f.x) <= g.site.half && Number.isFinite(f.z)); } } } }
});
test("places: fielders never stand inside a wall, a tank or a hole", () => {
	for (const k of away) { for (const G of [ Game, BowlGame ]) { const g = new G({ seed: 5, endless: G === Game, chase: G === Game ? undefined : { ...MATCHES.friendly, target: null }, setting: k }), bot = makeBot({ seed: 5 }); let n = 0;
		for (let i = 0; i < 120 * 90 && g.phase !== "over"; i++) { g.step(G === Game ? bot(g) : {}); if (i % 12) { continue; } n++; for (const f of g.fielders) { for (const b of g.site.solid) { assert.ok(!(f.x > b.x0 && f.x < b.x1 && f.z > b.z0 && f.z < b.z1), `${k}: ${f.name} in ${b.tag}`); } } } assert.ok(n > 100); } }
});
test("terrace: over the edge is out without runs, the lane keeps its six and out", () => {
	const g = hit("terrace", [ 9, 8, -9 ]); assert.equal(g.last.out, "lost"); assert.equal(g.runs, 0); assert.equal(g.wickets, 1);
	assert.equal(hit("day", [ 9, 11, -9 ]).last.out, "over");
});
test("terrace: four down the stairs, four in the pigeon house, four and six at the far wall", () => {
	const mid = (STAIRS.z0 + STAIRS.z1) / 2, a = hit("terrace", [ -5, 0.2, (mid + 1.5) * 1.18 ], { field: [] }); assert.equal(a.last.why, "stairs"); assert.equal(a.runs, 4);
	const c = hit("terrace", [ 8, 1, -14 ]); assert.equal(c.last.why, "coop"); assert.equal(c.runs, 4); assert.ok(c.events.some(e => e.type === "coop"));
	assert.equal(hit("terrace", [ 0.4, 1.2, -26 ]).last.runs, 4); const s = hit("terrace", [ 0, 8.5, -26 ]); assert.equal(s.last.runs, 6); assert.equal(s.last.out, undefined);
});
test("beach: on the full into the sea is out; along the sand you run, three at most, while somebody swims", () => {
	const g = hit("beach", [ 12, 5, -6 ]); assert.equal(g.last.out, "lost"); assert.equal(g.last.why, "sea"); assert.equal(g.runs, 0);
	const e = hit("beach", [ 9, 0.4, -9 ], { input: { run: true } }); assert.ok(e.events.some(x => x.type === "drain")); assert.ok(!e.last.out || e.last.out === "runout"); assert.ok(e.last.runs <= 3, String(e.last.runs));
	for (let t = 0; t < 60; t += 0.7) { for (let z = 6; z > -32; z -= 2) { const x = seaEdge(z, t); assert.ok(x > 4.4 && x < 6.4, `the sea is at ${x}`); } }
});
test("beach: over the dune is 4, the castle is 4, past the old boat is 4 or 6 and never out", () => {
	assert.equal(hit("beach", [ -14, 7, -8 ]).last.why, "alley"); const c = hit("beach", [ 3.9, 1.4, -24 ]); assert.equal(c.last.why, "castle"); assert.equal(c.runs, 4);
	for (const x of [ 0, -5 ]) { const s = hit("beach", [ x, 9, -27 ]); assert.equal(s.last.runs, 6); assert.ok(!s.last.out); } assert.equal(hit("beach", [ -1, 2, -38 ]).last.runs, 4);
});
test("beach: a big wave stops play, everybody goes up the sand, and the same ball is bowled again", () => {
	let seen = 0; for (let s = 1; s < 60 && !seen; s++) { const g = new Game({ seed: s, endless: true, setting: "beach" }), bot = makeBot({ seed: s }); for (let i = 0; i < 120 * 100 && g.phase !== "over" && !seen; i++) { g.step(bot(g)); if (g.phase === "traffic" && g.traffic.kind === "wave") { seen++; const n = g.balls; for (let q = 0; q < 260; q++) { g.step({}); } assert.ok(g.traffic.reach > 0.9); assert.ok(g.fielders.every(f => f.x < -1)); until(g, y => y.phase === "flight"); assert.equal(g.balls, n); } } } assert.ok(seen);
});
test("maidan: over the chalk line is 4 along the ground and 6 on the full, on every side, and never out", () => {
	for (const v of [ [ 0, 2, -40 ], [ -5, 2, -38 ], [ 22, 1, -9 ], [ -22, 1, -7 ] ]) { const l = hit("maidan", v).last; assert.equal(l.runs, 4, String(v)); assert.ok(!l.out); }
	for (const v of [ [ 0, 11, -27 ], [ 18, 9, -9 ], [ -18, 9, -9 ] ]) { const l = hit("maidan", v).last; assert.equal(l.runs, 6, String(v)); assert.ok(!l.out); }
});
test("maidan: off the tree and into the hands is out", () => {
	let seen = 0; for (let s = 1; s < 40 && !seen; s++) { const g = hit("maidan", [ 7.6, 9.4, -22.6 + s * 0.05 ], { seed: s, field: [ [ 7.6, -19.4 ], [ 6.4, -19.2 ], [ 5, -20.6 ], [ 7.9, -18.4 ] ] }); if (g.events.some(e => e.type === "tree") && g.last.out === "caught") { seen++; } } assert.ok(seen);
});
test("maidan: a fielder with the wrong ball stands still for a moment", () => {
	let seen = 0; for (let s = 1; s < 60 && !seen; s++) { const g = new Game({ seed: s, endless: true, setting: "maidan" }), bot = makeBot({ seed: s }); for (let i = 0; i < 120 * 100 && g.phase !== "over" && !seen; i++) { g.step(bot(g)); const w = g.live && g.live.stray && g.live.stray.by; if (w && w.wrong > 1.4) { seen++; const x = w.x, z = w.z; for (let q = 0; q < 60; q++) { g.step(bot(g)); } if (w.wrong > 0) { assert.ok(Math.hypot(w.x - x, w.z - z) < 0.01); } assert.ok(g.holder !== w); } } } assert.ok(seen);
});
test("maidan: three balls on the pitch stop play, and the same ball is bowled again", () => {
	let seen = 0; for (let s = 1; s < 60 && !seen; s++) { const g = new Game({ seed: s, endless: true, setting: "maidan" }), bot = makeBot({ seed: s }); for (let i = 0; i < 120 * 100 && g.phase !== "over" && !seen; i++) { g.step(bot(g)); if (g.phase === "traffic" && g.traffic.kind === "balls") { seen++; const n = g.balls; until(g, y => y.phase === "flight"); assert.equal(g.balls, n); } } } assert.ok(seen);
});
test("terrace: a cut kite stops play, everybody runs, and the same ball is bowled again", () => {
	let seen = 0; for (let s = 1; s < 40 && !seen; s++) { const g = new Game({ seed: s, endless: true, setting: "terrace" }), bot = makeBot({ seed: s }); for (let i = 0; i < 120 * 100 && g.phase !== "over" && !seen; i++) { g.step(bot(g)); if (g.phase === "traffic") { seen++; const n = g.balls, x = g.fielders.map(f => f.x); assert.equal(g.traffic.kind, "kite"); for (let q = 0; q < 200; q++) { g.step({}); } assert.ok(g.fielders.some((f, j) => Math.abs(f.x - x[j]) > 0.5)); until(g, y => y.phase === "flight"); assert.equal(g.balls, n); } } } assert.ok(seen);
});
