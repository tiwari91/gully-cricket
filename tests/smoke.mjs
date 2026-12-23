// One short browser run: the game loads, plays an over by itself, has no errors, and draws fast enough.
import { withPage } from "./browser.mjs";

const res = await withPage(async (page, errors) => {
	const title = await page.locator(".logo").innerText();
	await page.keyboard.press("Enter");                       // Play -> card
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
	await page.keyboard.press("r"); const again = await page.evaluate(() => window.__gully.app.game.bowled === 0 && window.__gully.app.state === "play");
	return { title, swung, paused, again, ...f, errors };
}, { limit: 85000 });
console.log(JSON.stringify(res, null, 1));
const ok = /Gully/.test(res.title) && res.swung === "loft" && res.paused === "pause" && res.again && !res.errors.length && res.median < 20;
console.log(ok ? "Smoke test passed" : "Smoke test FAILED"); process.exit(ok ? 0 : 1);
