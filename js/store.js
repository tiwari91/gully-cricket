// Best results and settings, kept in this browser only.
const KEY = "gully-cricket-v1";
export const fresh = () => ({ stars: {}, best: {}, endless: { runs: 0, balls: 0 }, lanes: {}, bat: "plank", lane: "day", taught: false, replays: true, sound: true, high: true, hints: true });
export function load(box = globalThis.localStorage) {
	try {
		const d = JSON.parse(box.getItem(KEY) || "null"), f = fresh();
		return d && typeof d === "object" ? { ...f, ...d, stars: { ...d.stars }, best: { ...d.best }, endless: { ...f.endless, ...d.endless }, lanes: { ...(d.endless && d.endless.runs ? { day: d.endless } : {}), ...d.lanes } } : f;
	} catch { return fresh(); }
}
export function save(data, box = globalThis.localStorage) { try { box.setItem(KEY, JSON.stringify(data)); } catch { /* private window: play on without saving */ } }
// Takes a finished game's summary. Returns true if it is a new best.
export function record(data, s) {
	if (!s.chase) {
		// Endless keeps one best score for each lane, and the best of all.
		const lane = s.setting || "day", old = data.lanes[lane];
		if (s.runs > data.endless.runs) { data.endless = { runs: s.runs, balls: s.balls }; }
		if (s.runs > (old ? old.runs : 0)) { data.lanes[lane] = { runs: s.runs, balls: s.balls }; return true; }
		return false;
	}
	let better = false;
	if (s.stars > (data.stars[s.chase] || 0)) { data.stars[s.chase] = s.stars; better = true; }
	if (s.result === "won" && s.balls < (data.best[s.chase] ?? Infinity)) { data.best[s.chase] = s.balls; better = true; }
	return better;
}
export const unlocked = (data, id) => id === 1 || (data.stars[id - 1] || 0) > 0;
