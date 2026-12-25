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
// When the scores are level: three balls for each side.
export const SUPER = { balls: 3, wickets: 2 };
export class Match {
	// first: "bat" or "bowl", what you do in the first half.
	constructor(def, { first = "bat", bat = "plank", setting = null, today = null } = {}) { Object.assign(this, { def, first, bat, setting: setting || def.setting || "day", today: today || def.today, half: 1, us: null, them: null, super: null, done: false }); }
	// Halves 1 and 2 are the match, 3 and 4 the super over. The side that batted last goes on batting.
	get batting() { return (this.half === 1 || this.half === 4) === (this.first === "bat"); }
	get target() { const S = this.half > 2 ? this.super : this; return this.half % 2 ? null : (this.batting ? S.them : S.us).runs + 1; }
	get level() { return !!this.us && !!this.them && this.us.runs === this.them.runs; }
	// The half that is next, ready to play. head: runs that the other side gets for nothing (the season's side door).
	start(seed) {
		const D = this.def, P = SETTINGS[this.setting], soft = P.soft && P.soft[D.id] || 1, chase = { ...D, ...(this.half > 2 ? SUPER : {}), target: this.target, skill: D.skill * (P.ease ?? 1), nous: D.nous * soft }, opts = { seed, setting: this.setting, today: this.today, crew: D.crew };
		if (this.batting) { return new Game({ ...opts, chase, bat: this.bat }); }
		const arms = D.arms || OURS, g = new BowlGame({ ...opts, crew: null, chase: { ...chase, arms, bowlers: Object.keys(arms), fielders: Object.keys(arms).length - 1, skill: D.ours ?? 0.92 } });
		if (D.head && this.half < 3) { g.runs = D.head; } return g;
	}
	// Call this when a half is over.
	take(g) {
		const s = { runs: g.runs, wickets: g.wickets, balls: g.balls, log: g.log, by: { ...g.team.runs }, ...g.stats }; const S = this.half > 2 ? this.super : this; S[this.batting ? "us" : "them"] = s;
		// Level scores after both halves: a super over.
		if (this.half === 2 && this.level) { this.super = { us: null, them: null }; }
		if (this.half === 2 && !this.super || this.half === 4) { this.done = true; } else { this.half++; }
	}
	// Level again, even after the super over: it is your bat, so you win. That is the law.
	get tie() { return this.done && !!this.super && this.super.us.runs === this.super.them.runs; }
	get won() { const S = this.super || this; return this.done && S.us.runs >= S.them.runs; }
	// One for the win, one for a clear win, one for all wickets taken or none lost.
	get stars() { const clear = this.super ? false : this.first === "bat" ? this.done && this.us.runs - this.them.runs >= 5 : this.done && this.def.balls - this.us.balls >= 2; return this.won ? 1 + clear + (this.them.wickets >= this.def.wickets || this.us.wickets === 0) : 0; }
}
