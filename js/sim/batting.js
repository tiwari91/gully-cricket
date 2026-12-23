// Five shots. What happens depends on two things you control:
// was it the right shot for this ball (fit), and was it on time (timing).
import { clamp } from "./rng.js";
import { BATS } from "./settings.js";
import { flightAt, flightAtZ } from "./bowling.js";

export const SWING = 0.13;       // seconds from the key press to bat meeting ball
export const PERFECT = 0.03, GOOD = 0.065, POOR = 0.105, MISS = 0.14;

// angle: degrees from straight, plus is the off side (right). cz: where the bat meets the ball.
export const SHOTS = {
	drive: { label: "Straight drive", key: "SPACE", angle: 1, cz: -1.55, v: 26.5, el: -1, x: [ -0.32, 0.42, 0.3 ], y: [ 0, 0.68, 0.32 ], line: 9 },
	cut: { label: "Cut", key: "RIGHT", angle: 30, cz: -0.55, v: 20.5, el: -3, x: [ 0.3, 1.2, 0.17 ], y: [ 0.25, 1.35, 0.25 ], line: 5 },
	pull: { label: "Pull", key: "LEFT", angle: -33, cz: -1, v: 21, el: -4, x: [ -0.7, 0.24, 0.19 ], y: [ 0.74, 1.6, 0.17 ], line: 5 },
	flick: { label: "Flick", key: "DOWN", angle: -29, cz: -0.95, v: 17.8, el: -2, x: [ -0.95, -0.02, 0.16 ], y: [ 0.05, 0.95, 0.25 ], line: 5 },
	loft: { label: "Loft", key: "UP", angle: 0, cz: -1.5, v: 21.9, el: 35.5, x: [ -0.32, 0.36, 0.2 ], y: [ 0.12, 0.72, 0.2 ], line: 7 }
};
const band = (v, [ lo, hi, soft ]) => {
	const d = v < lo ? lo - v : v > hi ? v - hi : 0;
	return Math.exp(-(d * d) / (2 * soft * soft));
};
export function fitOf(shot, x, y, reach = 1) {
	const wide = ([ a, b, s ]) => [ a, b, s * reach ];
	return band(x, wide(SHOTS[shot].x)) * band(y, wide(SHOTS[shot].y));
}
export function fitFor(flight, shot, reach = 1) {
	const at = flightAtZ(flight, SHOTS[shot].cz);
	return { at, fit: fitOf(shot, at.x, at.y, reach) };
}
export function bestShot(flight) {
	let best = null;
	for (const s of Object.keys(SHOTS)) {
		const f = fitFor(flight, s);
		if (!best || f.fit > best.fit) { best = { shot: s, ...f }; }
	}
	return best;
}
export function timingQuality(e) {
	const a = Math.abs(e);
	if (a <= PERFECT) { return 1; }
	if (a <= GOOD) { return 1 - 0.25 * (a - PERFECT) / (GOOD - PERFECT); }
	if (a <= POOR) { return 0.75 - 0.4 * (a - GOOD) / (POOR - GOOD); }
	return 0.35 - 0.15 * (a - POOR) / (MISS - POOR);
}

// Bat on ball. `press` is the flight time of the key press.
// Spin gives you a slightly longer look at the ball, so its window is wider.
// `gap` is the open angle straight down the lane: a drive that is on time finds it.
export function resolveShot(rng, flight, shot, press, { bat = BATS.plank, gap = null } = {}) {
	const S = SHOTS[shot], { at, fit } = fitFor(flight, shot, bat.reach);
	const ease = clamp(1.32 - 0.02 * flight.plan.speed, 1, 1.18);
	const e = (press + SWING - at.t) / ease;
	const out = { shot, e, fit, at, reach: flightAt(flight, press + SWING) };
	const label = Math.abs(e) <= PERFECT ? "Perfect" : e < 0 ? "Early" : "Late";
	out.label = Math.abs(e) > PERFECT && Math.abs(e) <= GOOD ? (e < 0 ? "A bit early" : "A bit late") : label;
	out.tq = timingQuality(e);
	if (Math.abs(e) > MISS) { return { ...out, miss: true, why: e < 0 ? "Too early" : "Too late" }; }
	if (at.x < -1 || at.x > 1.35 || at.y > 1.95) { return { ...out, miss: true, why: "Out of reach" }; }
	if (fit < 0.12) { return { ...out, miss: true, why: "Wrong shot for that ball" }; }
	const q = out.tq * (0.42 + 0.58 * fit);
	out.q = q;
	// Very late: it slides off the edge, behind you. No run, but no harm.
	if (e > POOR && shot !== "pull") {
		return { ...out, edge: true, vel: aim(152 + rng.range(-14, 14), rng.range(5, 9), rng.range(2, 14)) };
	}
	// Early drags it to the leg side and up. Late slides it to the off side.
	const mid = (S.x[0] + S.x[1]) / 2;
	const clean = clamp((out.tq - 0.6) / 0.4, 0, 1) * clamp((fit - 0.4) / 0.4, 0, 1);
	const base = shot === "drive" && gap !== null ? S.angle + (gap - S.angle) * clean : S.angle;
	const angle = base + (e / 0.1) * 24 + (at.x - mid) * S.line * (shot === "drive" ? 1 - 0.8 * clean : 1) + rng.gauss() * (1.6 + (1 - q) * 6);
	const bad = 1 - fit;
	let el = S.el + bad * 26;
	if (shot === "loft") {
		el = S.el + (e < 0 ? -e / 0.1 * 17 : -e / 0.1 * 15) + bad * 12 + rng.gauss() * 1.3;
	} else {
		el += e < 0 ? Math.max(0, -e - PERFECT) / 0.1 * 34 : 0;
		el += rng.gauss() * (0.8 + (1 - q) * 5);
	}
	el = S.el + (el - S.el) * (el > S.el ? bat.calm : 1);
	const v = S.v * bat.power * (0.3 + 0.7 * q) * rng.range(0.97, 1.03) + (shot === "loft" ? 0 : (flight.plan.speed - 11) * 0.12);
	return { ...out, vel: aim(angle, v, clamp(el, -6, 74)), angle, v, el };
}
function aim(deg, v, elDeg) {
	const a = deg * Math.PI / 180, l = elDeg * Math.PI / 180;
	return { vx: v * Math.cos(l) * Math.sin(a), vy: v * Math.sin(l), vz: -v * Math.cos(l) * Math.cos(a) };
}
