// One short browser run: the game loads, plays an over by itself, has no errors, and draws fast enough.
import { withPage } from "./browser.mjs";

const res = await withPage(async (page, errors) => {
	const title = await page.locator("h1.logo").innerText();
	await page.keyboard.press("Enter");                       // First over
	await page.waitForFunction(() => window.__gully.app.game.lesson && window.__gully.app.state === "play");
	await page.locator("[data-act=skipLesson]").click();      // straight to the card of chase 1
	await page.waitForSelector(".today");
	await page.keyboard.press("Enter");                       // card -> play
	await page.waitForFunction(() => window.__gully.app.state === "play");
	// Real keys for the first ball.
	await page.waitForFunction(() => window.__gully.app.game.phase === "flight", null, { timeout: 15000 });
	await page.keyboard.down("ArrowUp"); await page.waitForTimeout(500); await page.keyboard.press("Space"); await page.keyboard.up("ArrowUp");
	await page.waitForTimeout(60);
	const swung = await page.evaluate(() => window.__gully.app.game.swing && window.__gully.app.game.swing.shot);
	await page.keyboard.press("p"); const paused = await page.evaluate(() => window.__gully.app.state); await page.keyboard.press("p");
	// The rest by the pretend player, in the real clock.
	await page.evaluate(async () => { const { makeBot } = await import("./js/sim/bot.js"); const a = window.__gully.app; a.bot = makeBot({ seed: 4, sigma: 0.03 }); a.frames.length = 0; });
	await page.waitForFunction(() => window.__gully.app.game.bowled >= 6 || window.__gully.app.game.phase === "over", null, { timeout: 60000 });
	const f = await page.evaluate(() => { const a = window.__gully.app.frames, d = a.slice(1).map((x, i) => x[0] - a[i][0]).sort((x, y) => x - y), c = a.map(x => x[1]).sort((x, y) => x - y), q = (l, p) => l[Math.floor(l.length * p)]; return { frames: a.length, median: q(d, 0.5), p95: q(d, 0.95), p99: q(d, 0.99), drawCall: q(c, 0.95), info: { ...window.__gully.sc.renderer.info.render }, log: window.__gully.app.game.log }; });
	// Evening is the heaviest place to draw. Then a wicket, its replay, and SPACE to skip back to the same batting view.
	const evening = await page.evaluate(async () => {
		const G = window.__gully, a = G.app, wait = ms => new Promise(r => setTimeout(r, ms)); G.openCard(4); G.play(); a.bot = null; await wait(1200); a.frames.length = 0; await wait(2500);
		const d = a.frames.slice(1).map((x, i) => x[0] - a.frames[i][0]).sort((x, y) => x - y), calls = G.sc.renderer.info.render.calls;
		while (a.game.phase !== "flight") { await wait(20); } await wait(300); a.game.finish({ out: "bowled" });
		for (let i = 0; i < 200 && !a.replaying; i++) { await wait(30); } const started = a.replaying; await wait(500);
		return { median: d[Math.floor(d.length / 2)], p95: d[Math.floor(d.length * 0.95)], calls, started, balls: a.game.balls };
	});
	await page.keyboard.press("Space"); await page.waitForTimeout(120);
	const back = await page.evaluate(() => { const G = window.__gully, c = G.sc.camera; return { replaying: G.app.replaying, cam: c.position.toArray().map(v => Math.round(v * 100) / 100), fov: c.fov, balls: G.app.game.balls, swing: !!G.app.game.swing && G.app.game.phase === "flight" }; });
	// Every kind of evening and weather, and the low setting: how long a picture takes and how much is drawn.
	const places = await page.evaluate(async () => {
		const G = window.__gully, a = G.app, wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
		for (const [ name, id, high ] of [ [ "day", 5, true ], [ "evening", 7, true ], [ "rain", 6, true ], [ "low", 7, false ] ]) {
			G.sc.quality(high); G.openCard(id); G.play(); await wait(1500); a.frames.length = 0; await wait(3500);
			const d = a.frames.slice(1).map((x, i) => x[0] - a.frames[i][0]).sort((x, y) => x - y), r = G.sc.renderer.info.render;
			out[name] = { median: d[Math.floor(d.length / 2)], p95: d[Math.floor(d.length * 0.95)], worst: d[d.length - 1], calls: r.calls, triangles: r.triangles };
		}
		G.sc.quality(true); return out;
	});
	// Size after unpacking. What a player downloads is about 5.3 MB (measured in npm test).
	const loaded = await page.evaluate(() => ({ ms: window.__gully.app.loaded, failed: window.__gully.app.failed, megabytes: performance.getEntriesByType("resource").filter(r => r.name.includes("/models/")).reduce((s, r) => s + r.decodedBodySize, 0) / 1e6 }));
	await page.keyboard.press("r"); const again = await page.evaluate(() => window.__gully.app.game.bowled === 0 && window.__gully.app.state === "play");
	return { title, swung, paused, again, loaded, places, evening, back, ...f, errors };
}, { limit: 100000 });
console.log(JSON.stringify(res, null, 1));
const ok = /Gully/.test(res.title) && res.swung === "loft" && res.paused === "pause" && res.again && !res.errors.length && res.median < 20 && !res.loaded.failed.length && res.loaded.megabytes < 9.2 && Object.values(res.places).every(p => p.median < 20 && p.calls <= 450) && res.evening.median < 20 && res.evening.started && !res.back.replaying && res.back.cam.join() === "0.66,2.5,4.6";
console.log(ok ? "Smoke test passed" : "Smoke test FAILED"); process.exit(ok ? 0 : 1);
