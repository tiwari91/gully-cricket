// A full match in the browser: one ball bowled with real keys, then both halves by the pretend player, up to the last screen.
import { withPage } from "./browser.mjs";

const res = await withPage(async (page, errors) => {
	await page.evaluate(() => { window.__gully.data.replays = false; window.__gully.startMatch("bowl"); });
	await page.waitForFunction(() => window.__gully.app.game.phase === "ready" && window.__gully.app.game.t > 0.2); const x0 = await page.evaluate(() => window.__gully.app.game.aimAt.x);
	// The key stays down until the ring has moved: a fixed time is too short when the computer is busy.
	await page.keyboard.down("ArrowRight"); await page.waitForFunction(x => window.__gully.app.game.aimAt.x < x - 0.1, x0, { timeout: 5000, polling: "raf" }).catch(() => {}); await page.keyboard.up("ArrowRight"); await page.keyboard.press("2");
	await page.waitForFunction(() => { const g = window.__gully.app.game; return g.phase === "runup" && g.t > g.moment.at - 0.05; }, null, { timeout: 15000, polling: "raf" }); await page.keyboard.press("Space"); await page.waitForTimeout(400);
	const bowled = await page.evaluate(x => { const g = window.__gully.app.game; return { aimed: g.aimAt.x < x - 0.1, type: g.plan.type, quality: g.plan.quality }; }, x0);
	const match = await page.evaluate(async () => {
		const G = window.__gully, a = G.app, { makeBot } = await import("./js/sim/bot.js"), { makeBowler } = await import("./js/sim/bowl.js"), { makeRng } = await import("./js/sim/rng.js"), text = () => document.querySelector(".board h2").textContent, all = () => document.getElementById("ui").textContent, bad = [], seen = []; a.manual = true; const R = G.sc.renderer, draw = R.render; R.render = () => {};
		for (let half = 0; half < 2; half++) { a.bot = half ? makeBot({ seed: 6 }) : makeBowler({ rng: makeRng(6) }); for (let i = 0; i < 60 * 300 && a.state === "play"; i++) { G.advance(1 / 60); if (i % 30 === 0 && /undefined|NaN|\[object/.test(all())) { bad.push(all().slice(0, 200)); } } seen.push(text()); if (!half) { document.querySelector("[data-act=play]").click(); } }
		R.render = draw; a.manual = false; return { seen, bad, kept: JSON.parse(localStorage.getItem("gully-cricket-v1")).matches };
	});
	return { bowled, match, errors };
}, { limit: 60000 });
console.log(JSON.stringify(res));
const ok = !res.errors.length && res.bowled.aimed && res.bowled.type === "slow" && res.bowled.quality > 0.6 && res.match.seen[0] === "Half time" && /win/.test(res.match.seen[1]) && !res.match.bad.length && res.match.kept.friendly;
console.log(ok ? "Match test passed" : "Match test FAILED"); process.exit(ok ? 0 : 1);
