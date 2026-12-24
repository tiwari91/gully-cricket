// Small seeded random generator (mulberry32). The simulation never calls Math.random,
// so the same seed and the same key presses always give the same game.
export function makeRng(seed = 1) {
	let a = seed >>> 0;
	const next = () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return {
		next,
		range: (lo, hi) => lo + (hi - lo) * next(),
		chance: p => next() < p,
		pick: list => list[Math.floor(next() * list.length)],
		// Bell curve, cut off at 2.4 so nothing absurd ever happens.
		gauss: () => {
			const g = Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
			return Math.max(-2.4, Math.min(2.4, g));
		},
		weighted: pairs => {
			let total = 0;
			for (const p of pairs) { total += p[1]; }
			let r = next() * total;
			for (const p of pairs) { r -= p[1]; if (r <= 0) { return p[0]; } }
			return pairs[pairs.length - 1][0];
		}
	};
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// Length of a vector. Much faster than Math.hypot, and there are thousands of them in a second of play.
export const hyp = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
