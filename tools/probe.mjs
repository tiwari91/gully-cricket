// For each shot: what happens on suitable balls at each timing error.
import { Game } from "../js/sim/game.js";
import { SHOTS, SWING, bestShot, fitFor, resolveShot } from "../js/sim/batting.js";
const chase = Number(process.argv[2] || 5);
for (const shot of Object.keys(SHOTS)) {
	console.log("\n" + shot);
	for (const e of [ -0.12, -0.08, -0.05, -0.02, 0, 0.02, 0.05, 0.08, 0.12 ]) {
		const out = {}; let n = 0, runs = 0, w = 0, ang = 0, v = 0, el = 0;
		for (let s = 1; s < 1500 && n < 150; s++) {
			const g = new Game({ seed: s, chase });
			g.bowler.kind = [ "fast", "spin", "mystery" ][s % 3];
			while (g.phase !== "flight") { g.step(); }
			const b = bestShot(g.flight);
			if (b.shot !== shot || b.fit < 0.6) { continue; }
			n++;
			const at = fitFor(g.flight, shot).at;
			let k = 0;
			while (g.phase === "flight" || g.phase === "live") { const inp = { shot: null, run: false }; if (g.phase === "flight" && !g.swing && g.t >= at.t - SWING + e) { inp.shot = shot; } const r = g.runRisk(); if (r && g.run.dir === 0) { k = r.margin > 0.3; } inp.run = !!k && g.phase === "live" && g.t > 0.4; g.step(inp); }
			const r = g.swing && g.swing.res; if (r && r.vel) { ang += r.angle || 0; v += r.v || 0; el += r.el || 0; }
			const l = g.log[0], key = (l.out ? "OUT " + l.out : l.why || "-") + (l.runs ? " " + l.runs : "");
			out[key] = (out[key] || 0) + 1; runs += l.runs; w += l.out ? 1 : 0;
		}
		console.log(String(Math.round(e * 1000)).padStart(5), "n", n, "ang", (ang / n).toFixed(0).padStart(4), "v", (v / n).toFixed(1), "el", (el / n).toFixed(0).padStart(3), " runs", (runs / n).toFixed(2), " out", (100 * w / n).toFixed(0) + "%", " ", Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x.join(" x")).join(", "));
	}
}
