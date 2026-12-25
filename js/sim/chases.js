// The ladder. target = runs needed, balls, wickets in hand.
// skill = hands and speed of the fielders, pace = bowling speed, wild = how badly they miss their spot.
export const CHASES = [
	{ id: 1, setting: "day", title: "My bat, so I bat first", intro: "Warm-up before homework.", target: 13, balls: 8, wickets: 3, bowlers: [ "spin" ], fielders: 3, fields: [ "ring", "off" ], skill: 0.78, pace: 0.96, wild: 1, today: "none", stumps: "bricks", glow: true, noBalls: [ "quick" ] },
	{ id: 2, setting: "day", title: "Raju has new shoes", intro: "He says they make him faster.", target: 17, balls: 10, wickets: 3, bowlers: [ "fast" ], fielders: 3, fields: [ "ring", "leg" ], skill: 0.82, pace: 0.94, wild: 1, today: "scooter", stumps: "bricks", glow: true },
	{ id: 3, setting: "day", title: "Loser buys the kulfi", intro: "You have four rupees. Do not lose.", target: 22, balls: 12, wickets: 3, bowlers: [ "spin", "mystery" ], fielders: 4, fields: [ "ring", "deep" ], skill: 0.86, pace: 0.98, wild: 1, today: "drainTwo", stumps: "chair", glow: true },
	{ id: 4, setting: "evening", title: "Five more minutes, Ma!", intro: "Dinner is ready. The match is not.", target: 21, balls: 12, wickets: 3, bowlers: [ "fast", "mystery" ], fielders: 4, fields: [ "ring", "off", "deep" ], skill: 0.9, pace: 1, wild: 0.95, today: "oneBounceOff", stumps: "bricks" },
	{ id: 5, setting: "day", title: "The next lane is watching", intro: "Collars up, everybody.", target: 29, balls: 14, wickets: 3, bowlers: [ "spin", "Pinky", "fast" ], fielders: 4, fields: [ "ring", "leg", "deep" ], skill: 0.94, pace: 1.02, wild: 0.9, today: "gateSix", stumps: "chair" },
	{ id: 6, setting: "rain", title: "Only one ball left in the house", intro: "Lose it and the tournament is over.", target: 22, balls: 14, wickets: 3, bowlers: [ "mystery", "fast" ], fielders: 5, fields: [ "ring", "off", "deep" ], skill: 0.98, pace: 1.03, wild: 0.9, today: "wallCatch", stumps: "bricks" },
	{ id: 7, setting: "evening", title: "Light is going", intro: "If you cannot see it, swing earlier.", target: 30, balls: 16, wickets: 3, bowlers: [ "fast", "Pinky", "spin", "mystery" ], fielders: 5, fields: [ "ring", "leg", "deep" ], skill: 1.02, pace: 1.05, wild: 0.85, today: "washing", stumps: "chair" },
	{ id: 8, setting: "evening", title: "The grudge final", intro: "Everyone remembers last summer.", target: 35, balls: 16, wickets: 3, bowlers: [ "fast", "mystery", "spin" ], fielders: 5, fields: [ "ring", "off", "leg", "deep" ], skill: 1.06, pace: 1.08, wild: 0.8, today: "lastDouble", stumps: "chair" }
];

// The first over: one shot at a time, slow balls, nobody can be out.
const L = { kind: "spin", type: "lesson", clue: null, tip: null, swing: 0, turn: 0, e: 0.62, x: 0.25, height: 2.05, style: "spin", runup: 1.3, from: -17.6, speed: 8.8 };
export const LESSON = {
	id: "lesson", title: "First over", intro: "Uncle ji teaches. He charges one samosa.", target: null, balls: Infinity, wickets: Infinity, bowlers: [ "spin" ], fielders: 3, fields: [ "deep" ], skill: 0.6, pace: 1, wild: 0, today: "none", stumps: "bricks", setting: "day",
	steps: [
		{ shot: "drive", text: "Full ball, straight at you. Press SPACE as it reaches you.", plan: { ...L, line: 0.02, len: 2.4 } },
		{ shot: "loft", text: "Full again. Hold UP, then press SPACE. That one goes in the air.", plan: { ...L, line: 0.02, len: 2.6, e: 0.66 } },
		{ shot: "cut", text: "Wide on the right. Hold RIGHT, then press SPACE. Let it come to you.", plan: { ...L, line: 0.68, len: 5, x: 0.4 } },
		{ shot: "pull", text: "Short and high. Hold LEFT, then press SPACE.", plan: { ...L, line: 0, len: 7.2, e: 0.74, speed: 10.5 } },
		{ shot: "flick", text: "On your legs. Hold DOWN, then press SPACE.", plan: { ...L, line: -0.42, len: 3.6, x: -0.1 } },
		{ shot: "run", text: "Hit it anywhere. Then press SPACE again and HOLD it to run.", plan: { ...L, line: 0.02, len: 2.6 } }
	]
};

// Endless: three wickets, no target. It gets harder every six balls.
export function endlessAt(balls, bowlers = [ "spin", "fast", "Pinky", "mystery" ]) {
	const over = Math.floor(balls / 6), k = Math.min(1, over / 7);
	return { id: 0, title: "Endless", intro: "Bat until the street lights come on.", target: null, balls: Infinity, wickets: 3,
		bowlers: [ bowlers[over % bowlers.length] ], fielders: over < 1 ? 3 : over < 4 ? 4 : 5, fields: over < 2 ? [ "ring", "off" ] : [ "ring", "off", "leg", "deep" ],
		skill: 0.8 + 0.28 * k, pace: 0.96 + 0.14 * k, wild: 1 - 0.2 * k, today: "none", stumps: "bricks", glow: false };
}

// Fielding positions [ x, z ]. A chase uses the first `fielders` of them.
export const FIELDS = {
	ring: { name: "Ring field", hint: "Straight is open", at: [ [ 3, -7.9 ], [ -3, -9.4 ], [ 2.6, -26 ], [ -3.2, -18.5 ], [ 3, -14.5 ] ] },
	off: { name: "Off side packed", hint: "Leg side is open", at: [ [ 3.1, -7 ], [ 2.9, -11.6 ], [ -3.3, -23.5 ], [ 3, -19 ], [ -2.9, -12.4 ] ] },
	leg: { name: "Leg side packed", hint: "Off side is open", at: [ [ -3.2, -8 ], [ -2.9, -12.4 ], [ 3.3, -23.5 ], [ -3, -19 ], [ 3, -11 ] ] },
	deep: { name: "Everyone back", hint: "Take the easy runs", at: [ [ 2, -28 ], [ -1.9, -27 ], [ 3.2, -15 ], [ -3.2, -13.5 ], [ 3.2, -21 ] ] }
};
export const FIELDER_NAMES = [ "Pinky", "Sonu", "Munni", "Tinku", "Montu" ];

// Local YYYY-MM-DD key so every player gets the same Daily Gully Challenge on a given calendar day.
export function todayKey(now = new Date()) {
	const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

const DAILY_PLACES = [ "day", "evening", "rain", "terrace", "beach", "maidan", "parking" ];
const DAILY_RULES = [ "scooter", "drainTwo", "oneBounceOff", "gateSix", "wallCatch", "washing", "lastDouble" ];
const DAILY_BOWLERS = [ [ "spin", "fast" ], [ "fast", "mystery" ], [ "spin", "Pinky", "fast" ], [ "mystery", "Pinky" ], [ "fast", "spin", "didi" ] ];

// Deterministic 12-ball Daily Challenge seeded from YYYY-MM-DD.
export function dailyChase(dateStr = todayKey()) {
	let h = 2166136261;
	for (let i = 0; i < dateStr.length; i++) { h ^= dateStr.charCodeAt(i); h = Math.imul(h, 16777619); }
	const u = (h >>> 0);
	const setting = DAILY_PLACES[u % DAILY_PLACES.length];
	const today = setting === "terrace" || setting === "beach" || setting === "maidan" || setting === "parking" ? "none" : DAILY_RULES[(u >>> 4) % DAILY_RULES.length];
	const bowlers = DAILY_BOWLERS[(u >>> 8) % DAILY_BOWLERS.length];
	const target = 21 + ((u >>> 12) % 8);
	return {
		id: "daily",
		date: dateStr,
		seed: (u & 0x7fffffff) || 101,
		setting,
		title: `Daily Challenge · ${dateStr}`,
		intro: "Same venue, same bowlers, same 12 balls for everyone today.",
		target,
		balls: 12,
		wickets: 3,
		bowlers,
		fielders: 4,
		fields: [ "ring", "off", "leg", "deep" ],
		skill: 0.92,
		pace: 1.01,
		wild: 0.9,
		today,
		stumps: (u & 1) ? "chair" : "bricks",
		glow: false
	};
}

// Wordle-style emoji scorecard for Daily Challenge, Chases, or Endless runs.
export function buildShareCard(s, c, log = [], placeName = "Afternoon lane", streak = 0) {
	const cell = l => l.out ? "🟥" : l.wide ? "⬜" : l.replay ? "🔄" : l.runs >= 6 ? "6️⃣" : l.runs >= 4 ? "4️⃣" : l.runs === 3 ? "3️⃣" : l.runs === 2 ? "2️⃣" : l.runs === 1 ? "1️⃣" : "⚪";
	const cells = log.map(cell);
	const strip = cells.length > 6 ? `${cells.slice(0, 6).join("")} | ${cells.slice(6).join("")}` : cells.join("");
	const isDaily = c && c.id === "daily";
	const won = s.result === "won";
	const streakTag = isDaily && streak > 1 ? ` · 🔥 ${streak}-day streak` : "";
	const header = isDaily ? `🏏 Gully Cricket · Daily ${c.date}${streakTag}` : c && c.id ? `🏏 Gully Cricket · Chase ${c.id}` : "🏏 Gully Cricket · Endless";
	const status = !c || !c.id ? `${s.runs} runs (${s.balls} balls)` : won ? `Won! ${"⭐".repeat(s.stars || 1)}` : `Short (${s.runs}/${c.target})`;
	const line2 = `📍 ${placeName} · ${status}`;
	const line3 = `Score: ${s.runs}/${s.wickets} (${s.balls} balls) · 4s: ${s.fours} · 6s: ${s.sixes}`;
	const url = "https://shankartiwar.itch.io/gully-cricket";
	return [ header, line2, line3, strip || "⚪", `Play free: ${url}` ].join("\n");
}
