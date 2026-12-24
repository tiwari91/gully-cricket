// A full match: both sides bat once. You bat, and you bowl.
import { Game } from "./game.js";
import { BowlGame } from "./bowl.js";
import { OURS } from "./bowling.js";
import { SETTINGS } from "./settings.js";

// skill, pace, wild: the other side in the field, as in chases.js. nous: how good they are with the bat. weak: how often they fall for the ball that they do not like.
export const MATCHES = {
	friendly: { id: "friendly", title: "Friendly match", intro: "Losers bring water. Winners also bring water.", balls: 10, wickets: 3, bowlers: [ "spin", "Pinky" ], batters: [ "Tinku", "fast", "Munni", "Sonu", "Pinky" ], fielders: 4, fields: [ "ring", "off", "leg" ], skill: 0.86, pace: 0.96, wild: 1, nous: 0.9, today: "none", stumps: "bricks", glow: true },
	serious: { id: "serious", title: "Serious match", intro: "Nobody is allowed to laugh. Everybody laughs.", balls: 12, wickets: 3, bowlers: [ "fast", "mystery", "Pinky" ], batters: [ "fast", "Montu", "mystery", "Sonu", "spin" ], fielders: 4, fields: [ "ring", "off", "leg", "deep" ], skill: 0.97, pace: 1, wild: 0.92, nous: 1.15, weak: 0.45, today: "none", stumps: "chair" },
	grudge: { id: "grudge", title: "Grudge match", intro: "About a kulfi, from last May.", balls: 12, wickets: 3, bowlers: [ "fast", "mystery", "spin", "Pinky" ], batters: [ "didi", "fast", "spin", "Pinky", "mystery" ], fielders: 5, fields: [ "ring", "off", "leg", "deep" ], skill: 1, pace: 1.05, wild: 0.85, nous: 1.2, weak: 0.45, today: "none", stumps: "chair" }
};
export class Match {
	// first: "bat" or "bowl", what you do in the first half.
	constructor(def, { first = "bat", bat = "plank", setting = null, today = null } = {}) { Object.assign(this, { def, first, bat, setting: setting || def.setting || "day", today: today || def.today, half: 1, us: null, them: null, done: false }); }
	get batting() { return (this.half === 1) === (this.first === "bat"); }
	get target() { return this.half === 1 ? null : (this.batting ? this.them : this.us).runs + 1; }
	// The half that is next, ready to play.
	start(seed) {
		const D = this.def, P = SETTINGS[this.setting], soft = D.id === "grudge" && P.grudge || 1, chase = { ...D, target: this.target, skill: D.skill * (P.ease ?? 1), nous: D.nous * soft }, opts = { seed, setting: this.setting, today: this.today };
		return this.batting ? new Game({ ...opts, chase, bat: this.bat }) : new BowlGame({ ...opts, chase: { ...chase, bowlers: Object.keys(OURS), fielders: 4, skill: D.ours ?? 0.92 } });
	}
	// Call this when a half is over.
	take(g) {
		const s = { runs: g.runs, wickets: g.wickets, balls: g.balls, by: { ...g.team.runs }, ...g.stats }; if (this.batting) { this.us = s; } else { this.them = s; }
		if (this.half === 1) { this.half = 2; } else { this.done = true; }
	}
	// Level scores: it is your bat, so you win. That is the law.
	get tie() { return this.done && this.us.runs === this.them.runs; }
	get won() { return this.done && this.us.runs >= this.them.runs; }
	// One for the win, one for a clear win, one for all wickets taken or none lost.
	get stars() { const clear = this.first === "bat" ? this.done && this.us.runs - this.them.runs >= 5 : this.done && this.def.balls - this.us.balls >= 2; return this.won ? 1 + clear + (this.them.wickets >= this.def.wickets || this.us.wickets === 0) : 0; }
}
