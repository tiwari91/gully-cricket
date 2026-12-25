// ease: here the other side is a little weaker in the field. soft: how good they are with the bat here (more than 1 is better).
// When and where you play. The walls stay the same; the ground and the light change.
export const DRY = { e: 0.58, keep: 0.94, roll: 1.5, puddles: false };
export const SETTINGS = {
	day: { name: "Afternoon", text: "Warm sun, dry concrete.", ground: DRY },
	evening: { name: "Street bulb", text: "Evening. If the power goes, the ball still glows.", ground: DRY, powerCut: true },
	rain: { name: "After the rain", text: "Puddles stop the ball dead. Bring old shoes.", ground: { e: 0.54, keep: 0.92, roll: 1.9, puddles: true } },
	terrace: { name: "The terrace", text: "Hot tiles, quick bounce. Over the edge is out.", site: "terrace", going: "Up the stairs...", ground: { e: 0.64, keep: 0.95, roll: 1.25, puddles: false }, pitch: 1.07, ease: 0.7, soft: { grudge: 0.78 } },
	beach: { name: "The beach", text: "Slow bounce. In the air into the sea is out.", site: "beach", going: "Shoes off...", ground: { e: 0.48, keep: 0.85, roll: 2.2, puddles: false }, pitch: 0.86, ease: 0.9, soft: { friendly: 1.12 } },
	maidan: { name: "The maidan", text: "Big open field, ten matches at once. Which ball is ours?", site: "maidan", going: "Looking for a free corner...", ground: { e: 0.55, keep: 0.93, roll: 2, puddles: false }, pitch: 0.98 },
	parking: { name: "Society parking", text: "Parked cars, yellow bays, and an angry watchman.", site: "parking", going: "Checking the parked cars...", ground: DRY, pitch: 1.02 },
	// The final of the season. Who wins the cup may play here whenever he likes. night: nobody else plays here now.
	lamps: { name: "Under the lamps", text: "The maidan at night. One plug for everything.", site: "maidan", hidden: true, night: true, powerCut: true, going: "Switching on the lamps...", ground: { e: 0.55, keep: 0.93, roll: 2, puddles: false }, pitch: 0.98 }
};
export const PLACES = Object.fromEntries(Object.entries(SETTINGS).filter(([ , s ]) => !s.hidden));
export const placesOf = d => d.cups ? SETTINGS : PLACES;
// Bats never change the timing windows. power = speed off the bat, reach = how forgiving line and length are,
// calm = how much a poor hit stays down (lower is calmer).
export const BATS = {
	plank: { name: "The plank", text: "Your own bat. Honest wood.", power: 1, reach: 1, calm: 1, blade: "#e6c48f", grip: "#2d6fb0", mark: "#d8463c" },
	heavy: { name: "Cousin's heavy bat", text: "Hits harder. Fussy about the right shot.", power: 1.08, reach: 0.85, calm: 1, blade: "#b98a54", grip: "#2a2624", mark: "#f7b32b" },
	tape: { name: "Taped twice", text: "Poor hits stay low, but it is a little soft.", power: 0.95, reach: 1, calm: 0.6, blade: "#efe6d2", grip: "#c8372d", mark: "#2f8f5b" },
	long: { name: "Long handle", text: "Reaches balls that others cannot.", power: 0.98, reach: 1.35, calm: 1, blade: "#d9a86c", grip: "#7b4b8e", mark: "#3aa0b8" },
	gold: { name: "The wedding bat", text: "Painted gold. Nobody asks where it came from.", power: 1.05, reach: 1.1, calm: 0.85, blade: "#f3c53c", grip: "#a3282c", mark: "#a3282c" }
};
// What your stars open.
export const UNLOCKS = [
	{ at: 3, type: "bat", id: "heavy" }, { at: 6, type: "lane", id: "evening" }, { at: 9, type: "bat", id: "tape" }, { at: 12, type: "lane", id: "rain" },
	{ at: 15, type: "bowler", id: "didi" }, { at: 18, type: "bat", id: "long" }, { at: 23, type: "bat", id: "gold" }
];
export const starCount = stars => Object.values(stars).reduce((a, b) => a + b, 0);
export function isOpen(stars, type, id) { const u = UNLOCKS.find(x => x.type === type && x.id === id); return !u || starCount(stars) >= u.at; }
