// How often pretend players win a full match, and what happens to the balls they bowl. node tools/matches.mjs [matches] [place]
import { fileURLToPath } from "node:url";
import { MATCHES, Match } from "../js/sim/match.js";
import { makeBowler } from "../js/sim/bowl.js";
import { makeBot } from "../js/sim/bot.js";
import { makeRng } from "../js/sim/rng.js";

export const PLAYERS = { careful: { bat: { sigma: 0.03, wrong: 0.08 }, ball: { wise: 0.9, sigma: 0.035 } }, average: { bat: {}, ball: { wise: 0.5, sigma: 0.06 } }, careless: { bat: { sigma: 0.075, wrong: 0.4 }, ball: { wise: 0.05, sigma: 0.11 } } };
export function playMatch(def, who, i, opts = {}) {
	const m = new Match(def, { first: i % 2 ? "bat" : "bowl", ...opts }), games = [];
	while (!m.done) {
		const g = m.start(1000 + i * 17 + m.half), bot = m.batting ? makeBot({ seed: 5 + i * 31, ...PLAYERS[who].bat }) : makeBowler({ rng: makeRng(9 + i * 13), ...PLAYERS[who].ball });
		while (g.phase !== "over") { g.step(bot(g)); if (g.time > 900) { throw new Error(`never ends: ${g.phase}`); } g.events.length = 0; } m.take(g); games.push(g);
	}
	return { m, games };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const N = Number(process.argv[2] || 200), setting = process.argv[3] || null;
	for (const D of Object.values(MATCHES)) {
		for (const who of Object.keys(PLAYERS)) {
			let w = 0, us = 0, them = 0, wk = 0, secs = 0, ties = 0, balls = 0; const outs = {}, runs = {}, why = {};
			for (let i = 0; i < N; i++) { const { m, games } = playMatch(D, who, i, { setting }); w += m.won; ties += !!m.super; us += m.us.runs; for (const l of games.find(g => !g.side).log) { why[l.out || l.why || "-"] = (why[l.out || l.why || "-"] || 0) + 1; } them += m.them.runs; wk += m.them.wickets; secs += games.reduce((s, g) => s + g.time, 0); for (const l of games.find(g => g.side === "bowl").log) { balls++; if (l.out) { outs[l.out] = (outs[l.out] || 0) + 1; } const k = l.wide ? "wd" : l.runs; runs[k] = (runs[k] || 0) + 1; } }
			console.log(D.id.padEnd(9), who.padEnd(9), `wins ${(100 * w / N).toFixed(0).padStart(3)}%  ties ${ties}  we ${(us / N).toFixed(1)}  they ${(them / N).toFixed(1)} for ${(wk / N).toFixed(1)}  ${(secs / N).toFixed(0)} s `, JSON.stringify(outs), "we bat", JSON.stringify(why), JSON.stringify(Object.fromEntries(Object.entries(runs).map(([ k, v ]) => [ k, Math.round(100 * v / balls) ]))));
		}
	}
}
