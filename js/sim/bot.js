// A pretend player, for balancing and for the title screen.
// sigma = timing error in seconds, wrong = how often it picks the second best shot.
import { makeRng } from "./rng.js";
import { SHOTS, SWING, fitFor } from "./batting.js";

export function makeBot({ seed = 7, sigma = 0.052, bias = 0, wrong = 0.22, only = null, nerve = 0.35, block = 0 } = {}) {
	const rng = makeRng(seed);
	let key = -1, press = 0, shot = null, running = false;
	return game => {
		const input = { shot: null, run: false };
		if (game.phase === "flight") {
			if (key !== game.bowled + game.log.length * 1000) {
				key = game.bowled + game.log.length * 1000;
				// Judge the shot after the bounce, more or less, so a little error creeps in.
				const f = game.flight, need = game.need === null ? 9 : game.need, left = game.need === null ? 6 : game.ballsLeft;
				const list = Object.keys(SHOTS).map(s => {
					let v = fitFor(f, s).fit + rng.gauss() * 0.12;
					if (s === "loft") { v += need / left > 2.6 ? 0.12 : -0.18; }
					if (s === "flick") { v -= need / left > 3 ? 0.2 : 0.05; }
					return [ s, v ];
				}).sort((a, b) => b[1] - a[1]);
				shot = only || (rng.chance(wrong) ? list[1][0] : list[0][0]);
				const at = fitFor(f, shot).at;
				press = Math.max(0.05, at.t - SWING + bias + rng.gauss() * sigma);
				if (!only && list[0][1] < block) { press = 99; }
				running = false;
			}
			if (!game.swing && game.t >= press) { input.shot = shot; }
		}
		if (game.phase === "live") {
			const r = game.runRisk();
			if (r) {
				if (game.run.dir === 0) { running = r.margin > nerve && game.t > 0.45; }
				input.run = running;
			}
		}
		return input;
	};
}
export function playOut(game, bot, maxSeconds = 600) {
	const n = maxSeconds * 120;
	for (let i = 0; i < n && game.phase !== "over"; i++) { game.step(bot(game)); game.events.length = 0; }
	return game;
}
