// The ladder. target = runs needed, balls, wickets in hand.
// skill = hands and speed of the fielders, pace = bowling speed, wild = how badly they miss their spot.
export const CHASES = [
	{ id: 1, title: "My bat, so I bat first", intro: "Warm-up before homework.", target: 13, balls: 8, wickets: 3, bowlers: [ "spin" ], fielders: 3, fields: [ "ring", "off" ], skill: 0.78, pace: 0.96, wild: 1, today: "none", stumps: "bricks", glow: true, noBalls: [ "quick" ] },
	{ id: 2, title: "Raju has new shoes", intro: "He says they make him faster.", target: 17, balls: 10, wickets: 3, bowlers: [ "fast" ], fielders: 3, fields: [ "ring", "leg" ], skill: 0.82, pace: 0.94, wild: 1, today: "scooter", stumps: "bricks", glow: true },
	{ id: 3, title: "Loser buys the kulfi", intro: "You have four rupees. Do not lose.", target: 24, balls: 12, wickets: 3, bowlers: [ "spin", "mystery" ], fielders: 4, fields: [ "ring", "deep" ], skill: 0.86, pace: 0.98, wild: 1, today: "drainTwo", stumps: "chair" },
	{ id: 4, title: "Five more minutes, Ma!", intro: "Dinner is ready. The match is not.", target: 22, balls: 12, wickets: 3, bowlers: [ "fast", "mystery" ], fielders: 4, fields: [ "ring", "off", "deep" ], skill: 0.9, pace: 1, wild: 0.95, today: "oneBounceOff", stumps: "bricks" },
	{ id: 5, title: "The next lane is watching", intro: "Collars up, everybody.", target: 30, balls: 14, wickets: 3, bowlers: [ "spin", "fast" ], fielders: 4, fields: [ "ring", "leg", "deep" ], skill: 0.94, pace: 1.02, wild: 0.9, today: "gateSix", stumps: "chair" },
	{ id: 6, title: "Only one ball left in the house", intro: "Lose it and the tournament is over.", target: 27, balls: 14, wickets: 3, bowlers: [ "mystery", "fast" ], fielders: 5, fields: [ "ring", "off", "deep" ], skill: 0.98, pace: 1.03, wild: 0.9, today: "wallCatch", stumps: "bricks" },
	{ id: 7, title: "Light is going", intro: "If you cannot see it, swing earlier.", target: 32, balls: 15, wickets: 3, bowlers: [ "fast", "spin", "mystery" ], fielders: 5, fields: [ "ring", "leg", "deep" ], skill: 1.02, pace: 1.05, wild: 0.85, today: "washing", stumps: "chair" },
	{ id: 8, title: "The grudge final", intro: "Everyone remembers last summer.", target: 40, balls: 16, wickets: 3, bowlers: [ "fast", "mystery", "spin" ], fielders: 5, fields: [ "ring", "off", "leg", "deep" ], skill: 1.06, pace: 1.08, wild: 0.8, today: "lastDouble", stumps: "chair" }
];

// Endless: three wickets, no target. It gets harder every six balls.
export function endlessAt(balls) {
	const over = Math.floor(balls / 6), k = Math.min(1, over / 7);
	const order = [ "spin", "fast", "mystery" ];
	return { id: 0, title: "Endless", intro: "Bat until the street lights come on.", target: null, balls: Infinity, wickets: 3,
		bowlers: [ order[over % 3] ], fielders: over < 1 ? 3 : over < 4 ? 4 : 5, fields: over < 2 ? [ "ring", "off" ] : [ "ring", "off", "leg", "deep" ],
		skill: 0.8 + 0.28 * k, pace: 0.96 + 0.14 * k, wild: 1 - 0.2 * k, today: "none", stumps: "bricks", glow: false };
}

// Fielding positions [ x, z ]. A chase uses the first `fielders` of them.
export const FIELDS = {
	ring: { name: "Ring field", at: [ [ 3, -7.9 ], [ -3, -9.4 ], [ 1.7, -24.5 ], [ -2.6, -17 ], [ 2.7, -16.5 ] ] },
	off: { name: "Off side packed", at: [ [ 3.1, -7 ], [ 2.6, -11.6 ], [ -1.8, -25 ], [ 2.3, -20 ], [ -2.9, -12.4 ] ] },
	leg: { name: "Leg side packed", at: [ [ -3.2, -8 ], [ -2.6, -12.4 ], [ 1.9, -25 ], [ -2.2, -20 ], [ 2.9, -11 ] ] },
	deep: { name: "Everyone back", at: [ [ 1.8, -28 ], [ -1.9, -27 ], [ 3, -15 ], [ -3, -13.5 ], [ 0, -21 ] ] }
};
export const FIELDER_NAMES = [ "Pinky", "Sonu", "Munni", "Tinku", "Montu" ];
