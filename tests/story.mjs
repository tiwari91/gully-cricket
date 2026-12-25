// The season in the browser: the letter, a choice, a match by the pretend player, the table, and all of it still there after the page is loaded again.
import { withPage } from "./browser.mjs";

const res = await withPage(async (page, errors) => {
	const seen = [], bad = [], look = async () => { const t = await page.evaluate(() => document.getElementById("ui").textContent); if (/undefined|NaN|\[object/.test(t)) { bad.push(t.slice(0, 200)); } return t; };
	await page.click("[data-act=season]"); await page.waitForSelector(".says"); await look(); for (let i = 0; i < 3; i++) { await page.keyboard.press("Space"); } seen.push([ "letter", await page.locator(".paper").count() ]);
	await page.click("[data-act=skipScene]"); await page.click("[data-act=answer][data-v='1']"); await page.keyboard.press("Space"); await page.waitForSelector(".team"); await look(); await page.click("[data-act=firstBat][data-v=Rani]");
	await page.click("[data-act=seasonGo][data-v=bat]"); await page.waitForFunction(() => window.__gully.app.state === "play");
	const end = await page.evaluate(async () => {
		const G = window.__gully, a = G.app, { makeBot } = await import("./js/sim/bot.js"), { makeBowler } = await import("./js/sim/bowl.js"), { makeRng } = await import("./js/sim/rng.js"); a.manual = true; G.data.replays = false; const R = G.sc.renderer, draw = R.render, first = a.game.team.striker; R.render = () => {};
		for (let half = 0; half < 4 && a.state !== "result"; half++) { a.bot = a.game.side ? makeBowler({ rng: makeRng(6), wise: 0.9, sigma: 0.03 }) : makeBot({ seed: 6, sigma: 0.02, wrong: 0.02 }); for (let i = 0; i < 60 * 300 && a.state === "play"; i++) { G.advance(1 / 60); } const b = document.querySelector("[data-act=play]"); if (b) { b.click(); } }
		R.render = draw; a.manual = false; return { first, title: document.querySelector(".board h2").textContent, won: G.data.season.won, at: G.data.season.at };
	});
	await look(); await page.reload(); await page.waitForFunction(() => window.__gully && window.__gully.app.loaded); const kept = await page.evaluate(() => { const s = window.__gully.data.season; return { at: s.at, ball: s.flags.ball, crew: s.crew[0] }; });
	await page.click("[data-act=season]"); await page.waitForSelector(".says, .team"); await look(); if (!end.won.length) { await page.click("[data-act=cupTable]"); } await look();
	return { seen, end, kept, bad, errors };
}, { limit: 60000 });
console.log(JSON.stringify(res));
const ok = !res.errors.length && !res.bad.length && res.seen[0][1] === 1 && res.end.first === "Rani" && /win/i.test(res.end.title) && res.kept.at === res.end.at && res.kept.ball && res.kept.crew === "Rani";
console.log(ok ? "Story test passed" : "Story test FAILED"); process.exit(ok ? 0 : 1);
