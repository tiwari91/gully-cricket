// What if the models do not arrive? The game must still start and play with the simple shapes.
// Three ways: nothing arrives, some files are missing, and the player asked for the simple pictures.
import { withPage } from "./browser.mjs";

const port = Number(process.env.PORT) || 8880;
const play = async (page, path) => {
	await page.goto(`http://127.0.0.1:${port}/${path}`);
	await page.waitForFunction(() => window.__gully && window.__gully.app.frames.length > 3, null, { timeout: 20000 });
	return page.evaluate(async () => {
		const { makeBot } = await import("./js/sim/bot.js"), G = window.__gully, a = G.app; a.manual = true; G.openCard(2); G.play(); a.bot = makeBot({ seed: 4, sigma: 0.05 }); G.data.replays = true;
		for (let i = 0; i < 4000 && a.game.bowled < 5 && a.game.phase !== "over"; i++) { G.advance(1 / 30); }
		G.advance(0.5); return { failed: a.failed.length, balls: a.game.bowled, runs: a.game.runs };
	});
};
const res = await withPage(async (page, errors) => {
	const out = {}, shot = async n => { if (process.argv[2]) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.argv[2]}/${n}.png` }); } };
	await page.route("**/models/**", r => r.abort()); out.none = await play(page, "?none"); await shot("none"); await page.unroute("**/models/**");
	const lost = /(Chiku|lane|fast)\.glb|ground\.webp/; await page.route(lost, r => r.fulfill({ status: 404, body: "" })); out.some = await play(page, "?some"); await shot("some"); await page.unroute(lost);
	out.simple = await play(page, "?simple"); await shot("simple");
	return { ...out, errors: errors.filter(e => !/Failed to load resource/.test(e)) };
}, { port });
console.log(JSON.stringify(res));
const ok = [ "none", "some", "simple" ].every(k => res[k].balls >= 3) && res.some.failed === 4 && res.none.failed > 20 && !res.errors.length;
console.log(ok ? "Simple art test passed" : "Simple art test FAILED"); process.exit(ok ? 0 : 1);
