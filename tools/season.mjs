// How often pretend players win each step of the season, and how long a season takes. node tools/season.mjs [seasons]
import { fileURLToPath } from "node:url";
import { STEPS, endMatch, endMission, endScene, goOn, matchOf, missionOf, newSeason, stepOf } from "../js/sim/season.js";
import { makeBowler } from "../js/sim/bowl.js";
import { makeBot } from "../js/sim/bot.js";
import { makeRng } from "../js/sim/rng.js";
import { PLAYERS } from "./matches.mjs";

const run = (g, bot) => { while (g.phase !== "over") { g.step(bot(g)); if (g.time > 900) { throw new Error(`never ends: ${g.phase}`); } g.events.length = 0; } };
// One season by one pretend player. tries: how often he tries a lost step again before he goes on by the side door.
export function playSeason(who, seed, { tries = 1, pick = null, watch = () => {}, old = null } = {}) {
	const S = old ? newSeason(old.n + 1, old) : newSeason(), r = makeRng(seed), P = PLAYERS[who], tally = []; let secs = 0, n = 0;
	while (!S.done) {
		const T = stepOf(S); watch(S, T); n++;
		if (T.type === "scene") { endScene(S, T.ask ? pick ? pick(T) : r.chance(0.5) ? 1 : 0 : 0); continue; }
		const bot = g => g.side ? makeBowler({ rng: makeRng(seed + n * 13), ...P.ball }) : makeBot({ seed: seed + n * 31, ...P.bat }); let won;
		if (T.type === "match") { const m = matchOf(S, { first: r.chance(0.5) ? "bat" : "bowl" }); while (!m.done) { const g = m.start(seed * 7 + n * 17 + m.half); run(g, bot(g)); secs += g.time; m.take(g); } won = m.won; const e = endMatch(S, m); tally.push([ T.id, won, e ]); }
		else { const g = missionOf(S, { seed: seed * 7 + n * 17 }); run(g, bot(g)); secs += g.time; won = g.result === "won"; endMission(S, won); tally.push([ T.id, won, {} ]); }
		if (!won && S.tries > tries) { goOn(S); }
	}
	return { S, tally, secs };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const N = Number(process.argv[2] || 60);
	for (const who of Object.keys(PLAYERS)) {
		const all = {}, dares = {}; let secs = 0, cup = 0, grown = 0; for (let i = 0; i < N; i++) { const { S, tally, secs: s } = playSeason(who, 100 + i); secs += s; cup += !!S.flags.cup; grown += Object.values(S.grow).reduce((a, b) => a + b, 0); for (const [ id, won, e ] of tally) { (all[id] ||= []).push(won ? 1 : 0); if (won && e.dare !== null && e.dare !== undefined) { (dares[id] ||= []).push(e.dare ? 1 : 0); } } }
		const pc = a => Math.round(100 * a.reduce((x, y) => x + y, 0) / a.length);
		console.log(who.padEnd(9), STEPS.filter(s => all[s.id]).map(s => `${s.id} ${pc(all[s.id])}%${dares[s.id] ? ` (extra ${pc(dares[s.id])}%)` : ""}`).join("  "), ` cup ${Math.round(100 * cup / N)}%  ${(secs / N / 60).toFixed(0)} min of play  steps better ${(grown / N).toFixed(1)}`);
	}
}
