// Plays many games with pretend players and prints how hard each chase is.
import { Game } from "../js/sim/game.js";
import { makeBot, playOut } from "../js/sim/bot.js";
import { SHOTS } from "../js/sim/batting.js";
import { CHASES } from "../js/sim/chases.js";

const N = Number(process.argv[2] || 300);
const pct = v => (100 * v).toFixed(0).padStart(3) + "%";
function run(chase, bot, n = N) {
	let won = 0, runs = 0, balls = 0, secs = 0;
	const outs = {}, whys = {}, shots = {};
	for (let i = 0; i < n; i++) {
		const g = playOut(new Game({ seed: 1000 + i * 17, chase }), makeBot({ seed: 5 + i * 31, ...bot }));
		won += g.result === "won"; runs += g.runs; balls += g.balls; secs += g.time;
		for (const l of g.log) {
			if (l.out) { outs[l.out] = (outs[l.out] || 0) + 1; }
			whys[l.why || "-"] = (whys[l.why || "-"] || 0) + 1;
			if (l.shot) { const s = shots[l.shot] || (shots[l.shot] = { n: 0, r: 0, w: 0 }); s.n++; s.r += l.runs; s.w += l.out ? 1 : 0; }
		}
	}
	return { win: won / n, rpb: runs / balls, secs: secs / n, outs, whys, shots };
}
console.log("Average player (timing error 52 ms, sometimes the wrong shot)");
for (const c of CHASES) {
	const a = run(c.id, {}), g = run(c.id, { sigma: 0.03, wrong: 0.08 }, N / 2), b = run(c.id, { sigma: 0.075, wrong: 0.4 }, N / 2);
	console.log(`chase ${c.id}  need ${c.target} in ${c.balls}  average ${pct(a.win)}  good ${pct(g.win)}  beginner ${pct(b.win)}  ${a.rpb.toFixed(2)} runs a ball  ${a.secs.toFixed(0)} s`);
	if (process.argv[3]) { console.log("   out:", JSON.stringify(a.outs), "\n   how:", JSON.stringify(a.whys)); }
}
console.log("\nOne shot for everything, all chases (average timing)");
for (const s of Object.keys(SHOTS)) {
	let w = 0, r = 0, o = 0, n = 0;
	for (const c of CHASES) { const x = run(c.id, { only: s }, N / 4); w += x.win; r += x.shots[s].r; o += x.shots[s].w; n += x.shots[s].n; }
	console.log(`${s.padEnd(6)} wins ${pct(w / 8)}  ${(r / n).toFixed(2)} runs a ball  out every ${(n / o).toFixed(1)} balls`);
}
console.log("\nChosen by the average player, all chases");
const all = {};
for (const c of CHASES) { const x = run(c.id, {}, N / 2); for (const [ k, v ] of Object.entries(x.shots)) { const a = all[k] || (all[k] = { n: 0, r: 0, w: 0 }); a.n += v.n; a.r += v.r; a.w += v.w; } }
for (const [ k, v ] of Object.entries(all)) { console.log(`${k.padEnd(6)} used ${v.n}  ${(v.r / v.n).toFixed(2)} runs a ball  out every ${(v.n / v.w).toFixed(1)} balls`); }
