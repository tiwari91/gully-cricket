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
	lastDouble: false,
	lost: false,         // over the edge is out without runs
	stairs: 0, coop: 0, castle: 0, car: 0,
	tree: false,         // a catch that comes off the tree is out
	sea: false           // on the full into the water is out; along the sand you run while they swim
};
// Each place has its own law on top.
export const PLACE_RULES = {
	terrace: { flags: { lost: true, stairs: 4, coop: 4 }, card: [
		[ "Over the edge", "Out, and no runs. It is three floors down. The ball is lost." ],
		[ "The far wall", "4 along the ground, 6 on the full. The wall is lower here than you think." ],
		[ "Down the stairs", "4. Everybody counts the steps." ],
		[ "Pigeon house", "4, and forty angry pigeons." ],
		[ "Washing", "It kills the ball. Play on." ],
		[ "A cut kite", "Play stops. Everybody runs. That is not a rule, that is nature." ]
	], skip: [ "End wall", "Gate or side lane", "Over any roof or wall", "Window broken", "Drain", "Overhead wire", "Behind the wicket" ] },
	beach: { flags: { sea: true, castle: 4 }, card: [
		[ "Into the sea on the full", "Out, and no runs. The sea does not throw back." ],
		[ "Rolls into the sea", "Run while somebody gets wet. Three runs is the limit." ],
		[ "The old boat", "Past the boat line: 4 along the sand, 6 on the full." ],
		[ "Over the dune", "4. The coconut seller throws it back." ],
		[ "Sandcastle", "4, and you say sorry to Munni." ],
		[ "Fishing net", "It holds the ball better than Tinku. Play on, but no catch." ],
		[ "A big wave", "Play stops. Lift your shoes." ]
	], skip: [ "End wall", "Gate or side lane", "Over any roof or wall", "Window broken", "Off the wall, then caught", "Drain", "Overhead wire" ],
	said: { cap: "That is the limit in the sea.", alley: "Over the dune!", castle: "Sorry, Munni.", six: "On the full past the old boat.", end: "All the way to the old boat.", tip: "In the water! Keep running. Three is the limit." } },
	maidan: { flags: { tree: true }, card: [
		[ "The chalk line", "All round the field: 4 along the ground, 6 on the full." ],
		[ "The tree", "It is nobody's friend. Caught off the tree is out." ],
		[ "Wrong ball", "Ten matches, ten balls. If they pick up the wrong one, run!", "day" ],
		[ "Three balls on the pitch", "Play stops until everybody has their own.", "day" ],
		[ "The old roller", "Nobody can move it. Play on." ],
		[ "Behind the wicket", "No runs. The next match is there, and they are angry already." ]
	], skip: [ "End wall", "Gate or side lane", "Over any roof or wall", "Window broken", "Off the wall, then caught", "Drain", "Overhead wire", "Behind the wicket" ],
	said: { six: "On the full over the chalk line.", end: "Over the chalk line." } },
	parking: { flags: { car: 4, drainRuns: 1 }, card: [
		[ "Hit a parked car", "4 runs — and the car alarm goes off! The watchman is coming." ],
		[ "Under a parked car", "Automatic 1 run while everybody crawls under to fish it out." ],
		[ "Society gate", "4 along the concrete, 6 on the full." ],
		[ "One-tip one-hand", "One bounce, one hand is out — classic society rules." ]
	], skip: [ "Gate or side lane", "Window broken", "Drain", "Overhead wire" ],
	said: { cap: "Ball under Sharma ji's car — 1 run.", tip: "Ball rolled under a parked car! Automatic 1 run.", six: "On the full over the society gate!", end: "All the way to the society gate!" } }
};

// The card that everybody can read.
export const RULE_CARD = [
	[ "Turns", "Everybody bats. The board shows how many balls are left in your turn. Then the next one walks in." ],
	[ "One run or three", "The two of you change ends, so your friend bats the next ball." ],
	[ "Wide", "Outside the chalk lines beside the wicket, or far over your head, and nobody touches it: one run, and the ball does not count. A swing and a miss changes nothing." ],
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
	[ "A close call", "Both sides may shout about it. An oath, a toss or an elder settles it. Sometimes the ball is bowled again." ],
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
export const rulesFor = (today, place) => ({ ...HOUSE_RULES, ...(PLACE_RULES[place] || {}).flags, ...(TODAY[today] || TODAY.none).flags });
