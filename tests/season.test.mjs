// The season: every way through the story, what players learn, the table, and old saves. No browser needed.
import assert from "node:assert/strict";
import { GROW, GROUP, SIDE_DOOR, STEPS, TOP, arms, batters, bringFirst, buyKulfi, endMatch, endMission, endScene, goOn, grow, linesOf, matchOf, missionOf, newSeason, stepOf, tableOf, waits } from "../js/sim/season.js";
import { nameOf } from "../js/sim/team.js";
import { POSES } from "../js/art/poses.js";
import { SETTINGS } from "../js/sim/settings.js";
import { load, save } from "../js/store.js";
import { playSeason } from "../tools/season.mjs";

let n = 0; const test = (name, run) => { run(); n++; console.log("ok ", name); };
const at = (id, more = {}) => Object.assign(newSeason(), more, { at: STEPS.findIndex(s => s.id === id) });
const half = (runs, wickets = 0, by = {}, log = []) => ({ runs, wickets, balls: 8, log, team: { runs: by }, stats: { fours: 1, sixes: 0 } });
const played = (S, us, them, by = {}, wickets = 0) => { const m = matchOf(S); m.take(half(us, 0, by)); m.take(half(them, wickets)); return m; };

test("a match that is won: the story goes on, the best batter and one bowler learn, the extra pays", () => {
	const S = at("home"), e = endMatch(S, played(S, 14, 9, { Rani: 8, Chiku: 6 }, 2)); assert.ok(e.won && e.dare); assert.deepEqual(e.grew.length, 2); assert.equal(e.grew[0], "Rani"); assert.equal(S.grow.Rani, 1); assert.equal(S.money, 20); assert.equal(stepOf(S).id, "homework"); assert.deepEqual(tableOf(S).map(t => t.points), [ 2, 2, 0, 0 ]); assert.ok(tableOf(S)[0].us);
	for (const l of linesOf(S)) { assert.ok(l.text && !/undefined/.test(l.text)); }
});
test("a match that is lost never ends the season: again, or on by the side door with four runs against you", () => {
	const S = at("home"), e = endMatch(S, played(S, 6, 9)); assert.ok(!e.won); assert.equal(stepOf(S).id, "home"); goOn(S); assert.equal(stepOf(S).id, "homework"); assert.equal(S.head, SIDE_DOOR); endScene(S, 0); assert.equal(stepOf(S).id, "terrace");
	const m = matchOf(S, { first: "bowl" }), g = m.start(3); assert.equal(g.runs, SIDE_DOOR); g.runs = 9; m.take(g); assert.equal(m.target, 10); m.take(half(10)); assert.ok(endMatch(S, m).won); assert.equal(S.head, 0); assert.equal(tableOf(S).find(t => t.us).points, 2);
});
test("two times lost in the same place: the other side gets a little tired, and a mission asks for a little less", () => {
	const S = at("terrace"), fresh = matchOf(S); S.tries = 1; assert.equal(matchOf(S).def.nous, fresh.def.nous); S.tries = 2; assert.ok(matchOf(S).def.nous < fresh.def.nous && matchOf(S).def.skill < fresh.def.skill);
	const P = at("practice", { tries: 2 }), H = at("hold", { tries: 3 }); assert.equal(missionOf(P, { seed: 1 }).chase.target, 13); assert.equal(missionOf(H, { seed: 1 }).chase.target, 14); assert.equal(stepOf(P).chase.target, 14);
});
test("the choices: rupees, bat, ball, homework and practice all do what the note says", () => {
	const bat = endScene(newSeason(), 0), ball = endScene(newSeason(), 1); assert.equal(bat.money, 0); assert.ok(batters(bat).Chiku.power > batters(ball).Chiku.power); assert.ok(arms(ball).Rani.turn > arms(bat).Rani.turn); assert.equal(stepOf(bat).id, "home");
	const maths = endScene(at("homework"), 0), nets = endScene(at("homework"), 1); assert.ok(batters(maths).Bunty.calm < batters(nets).Bunty.calm); assert.equal(stepOf(maths).id, "terrace"); assert.equal(stepOf(nets).id, "practice"); endMission(nets, true); assert.equal(nets.grow.Rani, 1); assert.equal(stepOf(nets).id, "terrace");
});
test("the gift for Golu, his place in the team, and a team that won nothing is still in the semi-final", () => {
	const plank = newSeason(), gift = endScene(Object.assign(at("golu"), { flags: { bat: true } }), 0), over = endScene(at("golu"), 1); assert.equal(gift.money, 30); assert.ok(batters(gift).Chiku.power < batters(plank).Chiku.power); assert.equal(over.grow.Rani, 1); assert.equal(over.grow.Appu, 1);
	for (const [ i, k ] of [ [ 0, "fast" ], [ 1, "Munni" ] ]) { const S = endScene(at("rival"), i); assert.equal(S.crew.length, 5); assert.ok(S.crew.includes(k) && !S.crew.includes("Golu")); }
	const say = won => linesOf(at("corner", { results: { home: won, terrace: won, beach: won } })).filter(l => /We play for them/.test(l.text)).length; assert.equal(say(false), 1); assert.equal(say(true), 0);
});
test("a player learns three times at most, and every step helps a little", () => {
	const S = newSeason(); for (const k of S.crew) { let b = batters(S)[k], a = arms(S)[k]; for (let i = 0; i < TOP; i++) { assert.ok(grow(S, k)); const b2 = batters(S)[k], a2 = arms(S)[k]; assert.notDeepEqual(GROW[k].ball ? a : b, GROW[k].ball ? a2 : b2); a = a2; b = b2; } assert.equal(grow(S, k), false); assert.ok(b.power < 1.2 && a.spray > 0.2); }
});
test("you choose who bats first, and kulfi costs ten rupees", () => {
	const S = at("home"); bringFirst(S, "Appu"); const g = matchOf(S).start(1); assert.equal(g.team.striker, "Appu"); assert.equal(g.team.all.length, 5); assert.ok(buyKulfi(S)); assert.equal(S.money, 0); assert.equal(buyKulfi(S), false);
});
test("nobody plays for both sides, everybody has a name, and every place is known", () => {
	for (const T of STEPS) {
		assert.ok(SETTINGS[T.place], T.id); const S = at(T.id, T.id === "home" || T.id === "terrace" ? {} : {}); if (STEPS.indexOf(T) > STEPS.findIndex(s => s.id === "rival")) { S.crew = [ "Chiku", "Bunty", "Rani", "Appu", STEPS.indexOf(T) % 2 ? "fast" : "Munni" ]; }
		if (T.type === "scene") { for (const [ who ] of [ ...T.lines, ...(T.ask ? T.ask.options.flatMap(o => o.then) : []) ]) { assert.ok(T.cast.some(c => c[0] === who), `${T.id}: ${who} speaks but is not there`); assert.ok(nameOf(who)); }
			for (const l of [ ...T.lines, ...(T.ask ? T.ask.options.flatMap(o => o.then) : []) ]) { for (const [ k, v ] of Object.entries(l[4] || {})) { if (k === "letter" || k === "bat") { assert.ok(!v || T.cast.some(c => c[0] === v)); } else { assert.ok(T.cast.some(c => c[0] === k) && POSES[v], `${T.id}: ${k} ${v}`); } } if (typeof l[2] === "string") { assert.ok(POSES[l[2]], l[2]); } } assert.ok(T.cast.every(c => !c[3] || POSES[c[3]]));
			 continue; }
		const games = T.type === "match" ? [ "bat", "bowl" ].map(first => matchOf(S, { first }).start(5)) : [ missionOf(S, { seed: 5 }) ];
		for (const g of games) { const people = [ ...g.team.all, ...g.fielders.map(f => f.name), g.side ? g.bowler.kind : null, ...(g.side ? [] : g.chase.bowlers) ].filter(Boolean); if (!g.side) { const mine = new Set(g.team.all); assert.ok(!g.fielders.some(f => mine.has(f.name)) && !g.chase.bowlers.some(k => mine.has(k)), T.id); } assert.equal(new Set([ ...g.team.all, ...g.fielders.map(f => f.name) ]).size, g.team.all.length + g.fielders.length, T.id); assert.ok(!people.includes(undefined)); }
	}
});
test("pretend players get through the season with any answers, and the table always adds up", () => {
	for (const [ who, seed ] of [ [ "careless", 3 ], [ "average", 4 ], [ "careful", 5 ] ]) { const { S } = playSeason(who, seed, { tries: 0, watch: S => { const t = tableOf(S), days = GROUP.filter(id => S.results[id] !== undefined).length; assert.equal(t.reduce((a, r) => a + r.points, 0), days * 4); assert.ok(t.every(r => r.played === days)); } }); assert.ok(S.done || waits(S)); }
});
test("an old save opens with everything it had, and a season is kept from one visit to the next", () => {
	const old = { stars: { 1: 3, 2: 2 }, best: { 1: 7 }, endless: { runs: 61, balls: 40 }, lanes: { beach: { runs: 30, balls: 22 } }, matches: { friendly: { won: 2, lost: 1, stars: 3 } }, bat: "tape", lane: "beach", taught: true, bowled: true, replays: false, sound: false, high: false, hints: false };
	const keep = { "gully-cricket-v1": JSON.stringify(old) }, box = { getItem: k => keep[k] ?? null, setItem: (k, v) => { keep[k] = v; } }; const d = load(box); for (const [ k, v ] of Object.entries(old)) { if (k === "lanes") { assert.deepEqual(d.lanes.beach, v.beach); } else { assert.deepEqual(d[k], v, k); } } assert.equal(d.season, null);
	d.season = endScene(newSeason(), 1); save(d, box); const e = load(box); assert.deepEqual(e.season, d.season); assert.equal(stepOf(e.season).id, "home"); assert.deepEqual(e.matches, old.matches);
	keep["gully-cricket-v1"] = JSON.stringify({ ...old, season: { at: 99 } }); assert.equal(load(box).season, null); assert.deepEqual(load(box).stars, old.stars);
});
console.log(`${n} season tests passed`);
