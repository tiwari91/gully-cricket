// The batting side: five friends. Two are in, the rest wait their turn on the bench.
// Nobody bats all evening: after `turn` balls you sit down and the next one comes in (you may come back later).
// Small differences only: power = how hard, reach = how far, calm = how low a bad hit stays (smaller is better).
export const TEAM = {
	Chiku: { power: 1, reach: 1, calm: 1, says: "his bat, so he goes first" },
	Bunty: { power: 0.98, reach: 1.05, calm: 1, says: "long arms, longer stories" },
	Rani: { power: 0.99, reach: 1, calm: 0.85, says: "hits it along the ground" },
	Golu: { power: 1.04, reach: 0.96, calm: 1.05, says: "hits it hard, runs if he must" },
	Appu: { power: 0.95, reach: 1.02, calm: 0.85, says: "small and very serious" }
};
export class Batting {
	constructor(turn, roster = TEAM) {
		const all = this.all = Object.keys(roster);
		this.on = all.slice(0, 2); this.wait = all.slice(2); this.out = []; this.turn = turn;
		this.faced = Object.fromEntries(all.map(n => [ n, 0 ])); this.runs = { ...this.faced }; this.batted = new Set(this.on);
	}
	get striker() { return this.on[0]; }
	get left() { return this.turn - this.faced[this.on[0]]; }
	get next() { return this.wait[0] || this.out[0] || null; }
	count(runs, ball) { const n = this.on[0]; this.runs[n] += runs; if (ball) { this.faced[n]++; } }
	// After each ball. crossed: the two ended up at the other ends. Gives what changed.
	after({ out, crossed }) {
		const was = this.on[0], tired = !out && this.faced[was] >= this.turn && this.wait.length > 0; let came = null;
		if ((out || tired) && this.wait.length) { came = this.wait.shift(); this.on[0] = came; this.faced[came] = 0; this.batted.add(came); (out ? this.out : this.wait).push(was); }
		else if (out && this.out.length) { came = this.out.shift(); this.on[0] = came; this.faced[came] = 0; this.out.push(was); }      // endless: start again from the top
		if (crossed) { this.on.reverse(); }
		return came ? { came, went: was, why: out ? "out" : "turn" } : null;
	}
}
// What everybody is called.
const NAMES = { fast: "Raju", spin: "Uncle ji", mystery: "Guddu", didi: "Meera didi", keeper: "Chhotu", aunty: "Aunty" };
export const nameOf = k => NAMES[k] || k;
