// How long a picture takes and how much is drawn, in every kind of evening and weather and with the low setting.
import { withPage } from "./browser.mjs";

const res = await withPage(async (page, errors) => {
	const places = await page.evaluate(async () => {
		const G = window.__gully, a = G.app, wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
		for (const [ name, id, high, side ] of [ [ "day", 5, true ], [ "evening", 7, true ], [ "rain", 6, true ], [ "bowling", 0, true ], [ "terrace", 0, true, "bat" ], [ "terrace, bowling", 0, true, "bowl" ], [ "beach", 0, true, "bat" ], [ "beach, bowling", 0, true, "bowl" ], [ "maidan", 0, true, "bat" ], [ "maidan, bowling", 0, true, "bowl" ], [ "lamps", 0, true, "bat" ], [ "low", 7, false ] ]) {
			G.sc.quality(high); if (id) { G.openCard(id); G.play(); } else { a.set.place = side ? name.split(",")[0] : "day"; G.startMatch(side || "bowl"); while (a.state !== "play") { await wait(50); } } await wait(400); a.frames.length = 0; await wait(1300);
			const d = a.frames.slice(1).map((x, i) => x[0] - a.frames[i][0]).sort((x, y) => x - y), r = G.sc.renderer.info.render, draw = a.frames.map(x => x[1]).sort((x, y) => x - y);
			out[name] = { median: +d[Math.floor(d.length / 2)].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d[d.length - 1].toFixed(1), draw95: +draw[Math.floor(draw.length * 0.95)].toFixed(1), calls: r.calls, triangles: r.triangles };
		}
		G.sc.quality(true); return out;
	});
	return { places, errors };
}, { limit: 80000 });
console.table(res.places);
const ok = !res.errors.length && Object.values(res.places).every(p => p.median < 20 && p.calls <= 450);
console.log(ok ? "Frames test passed" : "Frames test FAILED", res.errors.slice(0, 3)); process.exit(ok ? 0 : 1);
