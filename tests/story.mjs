// The season in the browser: the letter, a choice, a match by the pretend player, the table, and all of it still there after the page is loaded again.
import { withPage } from "./browser.mjs";

async function facesOf(size) {
	const G = window.__gully, a = G.app, m = await import("./js/sim/season.js"), { Stage } = await import("./js/view/stage.js"), { Game } = await import("./js/sim/game.js"), { loadPlace } = await import("./js/art/index.js"), out = {}, R = G.sc.renderer, draw = R.render; R.render = () => {}; a.manual = true; a.state = "card"; await loadPlace("maidan", () => {});
	// A head with its hair is a quarter wider than the face.
	const look = (S, cast, lines, name, photo) => {
		const v = G.view, stage = new Stage(v, cast, photo); for (const [ i, l ] of lines.entries()) {
			if (l) { stage.speak(l.who, l.pose, l.others); } for (let q = 0; q < 40; q++) { stage.update(1 / 20, 1 / 20); }
			const cam = G.sc.camera; cam.updateMatrixWorld(true); const heads = cast.map(([ k ]) => { const p = v.people[k], h = p.anchors.head, f = h.children.find(c => c.isMesh), at = h.getWorldPosition(cam.position.clone()); at.y += 0.02; const far = at.distanceTo(cam.position), r = 1.25 * f.scale.x / far, s = at.project(cam); return { k, far, r: r / Math.tan(cam.fov * Math.PI / 360), x: s.x * cam.aspect, y: s.y, edge: Math.abs(s.x) }; });
			for (const b of heads) { if (photo ? b.x / cam.aspect < -0.86 || b.x / cam.aspect > 0.06 : b.edge > 0.97) { out[`${size}${name} ${i}: ${b.k} is outside`] = 1; } for (const f of heads) { const d = Math.hypot(f.x - b.x, f.y - b.y); if (f.far < b.far && d < f.r + b.r * 0.6) { out[`${size}${name} ${i}: ${f.k} hides ${b.k}`] = +(d / (f.r + b.r)).toFixed(2); } } }
		}
	};
	for (const T of m.STEPS.filter(s => s.type === "scene")) {
		G.setGame(new Game({ seed: 7, chase: 4, setting: T.place })); for (const flags of T.id === "end" ? [ { cup: true, gift: true, joined: "fast" }, { joined: "Munni" } ] : [ {} ]) {
			const S = Object.assign(m.newSeason(2), { flags, results: { home: false, terrace: false, beach: false, semi: false } }); for (const list of [ T.lines, ...(T.ask ? T.ask.options.map(o => o.then) : []) ]) { look(S, T.cast, m.linesOf(S, list), T.id); }
			if (T.id === "end") { for (const cup of [ true, false ]) { look(S, m.photoOf({ flags: { ...flags, cup } }), [ null ], `photo ${cup} ${flags.joined}`, cup ? "Chiku" : "Golu"); } }
		}
	}
	R.render = draw; G.view.stage = null; return out;
}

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
	// Every face can be seen: in every talk, for every line, in both window sizes, and in the photo at the end.
	const hidden = {}; for (const [ width, height ] of [ [ 1280, 720 ], [ 1000, 574 ] ]) {
		await page.setViewportSize({ width, height }); await page.waitForFunction(a => Math.abs(window.__gully.sc.camera.aspect - a) < 0.01, width / height); Object.assign(hidden, await page.evaluate(facesOf, `${width}: `));
	}
	return { seen, end, kept, hidden, bad, errors };
}, { limit: 60000 });
console.log(JSON.stringify(res));
const ok = !res.errors.length && !res.bad.length && !Object.keys(res.hidden).length && res.seen[0][1] === 1 && res.end.first === "Rani" && /win/i.test(res.end.title) && res.kept.at === res.end.at && res.kept.ball && res.kept.crew === "Rani";
console.log(ok ? "Story test passed" : "Story test FAILED"); process.exit(ok ? 0 : 1);
