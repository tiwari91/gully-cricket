// House rules. Every ruling in the game reads these flags, so "today's rule" is only a small change.
export const HOUSE_RULES = {
	oneBounce: true,     // one hand, one bounce is out (only if the ball went up first)
	wallCatch: false,    // a catch off a wall is normally not out
	windowOut: true,
	overOut: true,       // over a roof or a wall: six AND out
	scooter: 0,          // runs for hitting the parked scooter
	gate: 4,
	alley: 4,
	drainCap: 3,         // most runs you may take while they look in the drain
	drainRuns: 0,        // fixed runs for the drain; 0 means "run for it"
	washing: 0,
	lastDouble: false
};

// The card that everybody can read.
export const RULE_CARD = [
	[ "End wall", "4 along the ground, 6 on the full." ],
	[ "The chalk 2 line", "Roll the ball past the line behind the bowler: two runs, even if you stand still." ],
	[ "Gate or side lane", "4. The number is painted there, nobody can argue." ],
	[ "Over any roof or wall", "Six AND out. But if it rolls back off the roof, play on." ],
	[ "Window broken", "Out. Also, run home." ],
	[ "Catch", "Out. One hand, one bounce is also out if the ball went up first." ],
	[ "Off the wall, then caught", "Not out." ],
	[ "Drain", "Keep running while they look. Three runs is the limit." ],
	[ "Overhead wire", "Ball does not count. Bowl it again." ],
	[ "Behind the wicket", "No runs. There is only a wall and homework there." ],
	[ "Leg before", "No such thing. Nobody would ever agree." ]
];

export const TODAY = {
	none: { text: "Today: normal house rules. For once.", flags: {} },
	scooter: { text: "Today: hitting the parked scooter is 4. Do not tell the owner.", flags: { scooter: 4 } },
	oneBounceOff: { text: "Today: one-bounce catches do not count. Tinku cried last time.", flags: { oneBounce: false } },
	wallCatch: { text: "Today: a catch off the wall IS out. The bowler's house, the bowler's rule.", flags: { wallCatch: true } },
	gateSix: { text: "Today: the iron gate is 6. The Vermas are out of town.", flags: { gate: 6 } },
	drainTwo: { text: "Today: ball in the drain is 2, straight away. Nobody wants to put a hand in.", flags: { drainRuns: 2 } },
	washing: { text: "Today: hitting the washing is 4. Clean hit, clean clothes.", flags: { washing: 4 } },
	lastDouble: { text: "Today: the last ball counts double. Drama is free.", flags: { lastDouble: true } },
	windowFree: { text: "Today: a broken window is not out, but costs you 4 runs.", flags: { windowOut: false } }
};
export const rulesFor = today => ({ ...HOUSE_RULES, ...(TODAY[today] || TODAY.none).flags });
