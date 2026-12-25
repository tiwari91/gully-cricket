// Best results and settings, kept in this browser only.
import { STEPS } from "./sim/season.js";
const goodSeason = s => !!s && typeof s === "object" && Number.isInteger(s.at) && s.at >= 0 && s.at < STEPS.length && Array.isArray(s.crew) && s.crew.length === 5 && Array.isArray(s.won) && !!s.results && !!s.flags && !!s.grow;
const KEY = "gully-cricket-v1";
export const fresh = () => ({ stars: {}, best: {}, endless: { runs: 0, balls: 0 }, lanes: {}, matches: {}, daily: {}, cups: 0, bat: "plank", lane: "day", taught: false, replays: true, sound: true, high: true, hints: true, season: null });
export function load(box = globalThis.localStorage) {
	try {
		const d = JSON.parse(box.getItem(KEY) || "null"), f = fresh();
		return d && typeof d === "object" ? { ...f, ...d, season: goodSeason(d.season) ? d.season : null, stars: { ...d.stars }, best: { ...d.best }, matches: { ...d.matches }, daily: { ...d.daily }, endless: { ...f.endless, ...d.endless }, lanes: { ...(d.endless && d.endless.runs ? { day: d.endless } : {}), ...d.lanes } } : f;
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
// A finished full match. Returns true for the very first win.
export function recordMatch(data, id, won, stars) {
	const first = won && !Object.values(data.matches).some(m => m.won), m = data.matches[id] || { won: 0, lost: 0, stars: 0 }; m[won ? "won" : "lost"]++; m.stars = Math.max(m.stars, stars); data.matches[id] = m; return first;
}
export function recordDaily(data, date, s, shareText) {
	const prev = data.daily && data.daily[date];
	const better = !prev || (s.result === "won" && !prev.won) || (s.stars > (prev.stars || 0)) || (s.runs > (prev.runs || 0));
	if (better) {
		data.daily ||= {};
		data.daily[date] = { runs: s.runs, wickets: s.wickets, balls: s.balls, won: s.result === "won", stars: s.stars, shareText };
	}
	return better;
}
