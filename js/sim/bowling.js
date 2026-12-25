// The three bowlers, what they bowl, and the clue each ball gives in the run-up.
import { clamp } from "./rng.js";
import { G, SUB } from "./physics.js";
import { BALL_R } from "./layout.js";

export const RELEASE_Z = -13.6;

// speed m/s; line = x where it pitches; len = metres in front of the stumps where it pitches;
// swing = sideways pull in the air (m/s2); turn = sideways kick off the pitch (m/s); e = bounce.
export const BOWLERS = {
	fast: {
		name: "Raju", role: "Fast. Bowls first, thinks later.", runup: 1.75, from: -23.5, height: 2.1, style: "fast", x: -0.3, err: 0.8,
		balls: {
			stock: { w: 5, speed: 16.4, line: 0.18, len: 6, swing: 0.9, turn: 0, e: 0.66 },
			short: { w: 3, speed: 16.8, line: 0.12, len: 7.8, swing: 0, turn: 0, e: 0.68, clue: "long", tip: "Extra long run-up: short ball, up near your chest. Pull or cut." },
			yorker: { w: 2, speed: 17, line: 0.03, len: 2.2, swing: 0.4, turn: 0, e: 0.5, clue: "shoes", tip: "He is staring at your shoes: full and fast. Drive it." },
			slower: { w: 2, speed: 12, line: 0.02, len: 4.6, swing: 0, turn: 0, e: 0.62, clue: "jog", tip: "Lazy run-up: slower ball. Wait for it, then loft." },
			wideOff: { w: 2, speed: 16, line: 0.31, len: 6.6, swing: 0.5, turn: 0.1, e: 0.68 },
			legs: { w: 2, speed: 15.6, line: -0.42, len: 4.4, swing: -0.4, turn: 0, e: 0.56, clue: "pads", tip: "He points at your legs: it comes on the left side. Flick." }
		}
	},
	spin: {
		name: "Uncle ji", role: "Spin. Office shoes, wicked wrists.", runup: 1.3, from: -17.6, height: 2.05, style: "spin", x: 0.25, err: 0.7,
		balls: {
			stock: { w: 5, speed: 10.6, line: -0.38, len: 4.8, swing: 0, turn: 0.9, e: 0.62 },
			other: { w: 3, speed: 10.4, line: 0.42, len: 4.6, swing: 0, turn: -1.3, e: 0.62, clue: "vest", tip: "He tugged his vest: this one turns the other way, into you. Flick." },
			flight: { w: 3, speed: 8.4, line: 0, len: 3.2, swing: 0, turn: 0.35, e: 0.58, clue: "sky", tip: "He looked at the sky: slow and high. Loft it straight." },
			quick: { w: 2, speed: 13.4, line: 0.1, len: 5.8, swing: 0, turn: 0.2, e: 0.7, clue: "sleeve", tip: "He rubbed his hands: a quicker one that skids on." },
			wideOff: { w: 2, speed: 10.6, line: 0.3, len: 6, swing: 0, turn: 1, e: 0.72 }
		}
	},
	mystery: {
		name: "Guddu", role: "Mystery. Even he does not know.", runup: 1.5, from: -19, height: 1.55, style: "chuck", x: 0.05, err: 1.15,
		balls: {
			stock: { w: 3, speed: 12.4, line: 0.12, len: 5.2, swing: 0, turn: 0, e: 0.66 },
			moon: { w: 3, action: "lob", speed: 7, line: 0.04, len: 2.2, swing: 0, turn: 0, e: 0.6, clue: "moon", tip: "Both arms up: a moon ball. Patience, then loft." },
			grubber: { w: 2, speed: 13.4, line: 0.04, len: 9, swing: 0, turn: 0, e: 0.14, clue: "low", tip: "He ducked: it will roll along the ground. Drive, do not be fancy." },
			zigzag: { w: 3, speed: 11.4, line: -0.6, len: 5.6, swing: 2.4, turn: 1.6, e: 0.64, clue: "wiggle", tip: "He wiggled: big swing, then big turn to the off. Cut." },
			bounceBall: { w: 3, speed: 11.2, line: -0.05, len: 6.2, swing: 0, turn: -0.2, e: 0.84, clue: "hop", tip: "He hopped: it will jump at you. Pull." }
		}
	},
	// The best arm among the children: medium pace, very straight.
	Pinky: {
		name: "Pinky", role: "Medium pace. Keeps a list of everyone she got out.", runup: 1.5, from: -19.5, height: 1.66, style: "fast", x: -0.15, err: 0.75,
		balls: {
			stock: { w: 5, speed: 13.4, line: 0.12, len: 5.4, swing: 0.7, turn: 0, e: 0.66 },
			slower: { w: 2, speed: 9.8, line: 0.02, len: 4.2, swing: 0, turn: 0, e: 0.62, clue: "jog", tip: "Pinky jogs in: slower ball. Wait, then loft." },
			short: { w: 2, speed: 13.6, line: 0.05, len: 7.2, swing: 0, turn: 0, e: 0.74, clue: "long", tip: "Longer run-up from Pinky: short ball. Pull." },
			legs: { w: 2, speed: 12.8, line: -0.42, len: 4.2, swing: -0.3, turn: 0, e: 0.58, clue: "pads", tip: "She points at your legs. Flick it." },
			away: { w: 2, speed: 13, line: 0.44, len: 5.8, swing: 0.3, turn: 0.15, e: 0.68, clue: "sleeve", tip: "She rubs the ball on her sleeve: it goes away from you. Cut." }
		}
	},
	// Opened with stars. Joins Endless.
	didi: {
		name: "Meera didi", role: "Left arm. Captain of her college. Be afraid.", runup: 1.6, from: -21, height: 2, style: "left", x: 0.42, err: 0.6,
		balls: {
			stock: { w: 4, speed: 15, line: 0.22, len: 5.4, swing: -1.8, turn: 0, e: 0.64 },
			away: { w: 3, speed: 14.6, line: 0.3, len: 5.8, swing: 2.2, turn: 0.3, e: 0.66, clue: "sleeve", tip: "She polished the ball: it swings away. Cut." },
			yorker: { w: 2, speed: 16, line: 0, len: 2.1, swing: -1.2, turn: 0, e: 0.5, clue: "shoes", tip: "She is looking at your shoes: yorker. Drive." },
			short: { w: 2, speed: 15.8, line: 0, len: 7.6, swing: 0, turn: 0, e: 0.7, clue: "long", tip: "Longer run-up: short ball. Pull." },
			slower: { w: 2, speed: 10.6, line: 0, len: 4, swing: -0.8, turn: 0, e: 0.6, clue: "jog", tip: "Easy run-up: slower ball. Wait, then loft." }
		}
	}
};

// Your five friends with the ball. pace, turn, spray: what each of them is good at (a smaller spray is straighter).
const ours = (name, role, style, pace, turn, spray, height) => ({ name, role, style, pace, turn, spray, height, runup: 1.6, from: -18.4, x: -0.3 });
export const OURS = {
	Chiku: ours("Chiku", "A bit of everything.", "fast", 1, 1, 1, 1.7),
	Bunty: ours("Bunty", "Long arms. The fast one.", "fast", 1.07, 0.9, 1.1, 1.66),
	Rani: ours("Rani", "Spins it round corners.", "spin", 0.98, 1.35, 1, 1.66),
	Golu: ours("Golu", "Heavy ball. Sometimes it even goes straight.", "fast", 1.05, 1, 1.3, 1.68),
	Appu: ours("Appu", "Slow, small, never misses the spot.", "chuck", 0.94, 1.1, 0.6, 1.5)
};
// Two who may join the team later.
export const GUESTS = { fast: { ...ours("Raju", "Very fast. He tells you so.", "fast", 1.1, 0.8, 1.15, 1.74), runup: BOWLERS.fast.runup, from: BOWLERS.fast.from, x: BOWLERS.fast.x, height: BOWLERS.fast.height }, Munni: ours("Munni", "Small arm, big spin.", "chuck", 0.93, 1.3, 0.8, 1.45) };
export const armOf = k => BOWLERS[k] || OURS[k] || GUESTS[k];

export function chooseBall(rng, kind, chase) {
	const B = BOWLERS[kind];
	const list = Object.entries(B.balls).filter(([ k ]) => !(chase.noBalls || []).includes(k));
	const type = rng.weighted(list.map(([ k, v ]) => [ k, v.w ]));
	const d = B.balls[type], m = B.err * (chase.wild ?? 1);
	return {
		kind, type, clue: d.clue || null, tip: d.tip || null,
		speed: d.speed * (chase.pace ?? 1) * rng.range(0.97, 1.03),
		line: d.line + rng.gauss() * 0.13 * m,
		len: clamp(d.len + rng.gauss() * 0.42 * m, 1.7, 10.5),
		swing: d.swing * rng.range(0.6, 1.2), turn: d.turn * rng.range(0.65, 1.25), e: d.e,
		x: B.x, height: B.height, style: d.action || B.style, runup: B.runup * (d.clue === "long" ? 1.3 : d.clue === "jog" ? 1.18 : 1), from: B.from - (d.clue === "long" ? 3 : 0)
	};
}

// Short, good or full: shown on the pitch as the arm comes over.
export const lengthName = len => len >= 6.7 ? "SHORT" : len <= 3.9 ? "FULL" : "GOOD";

// The whole flight, worked out once at release. pts[i] = [ x, y, z ] every SUB seconds.
export function buildFlight(plan) {
	const dz = -plan.len - RELEASE_Z, t1 = dz / plan.speed;
	let x = plan.x, y = plan.height, z = RELEASE_Z, vz = plan.speed;
	let vx = (plan.line - plan.x - 0.5 * plan.swing * t1 * t1) / t1;
	let vy = (BALL_R - plan.height + 0.5 * G * t1 * t1) / t1;
	const pts = [ [ x, y, z ] ];
	let bounces = 0, bounce = null;
	for (let i = 0; i < 1200 && z < 5; i++) {
		if (!bounces) { vx += plan.swing * SUB; }
		vy -= G * SUB;
		x += vx * SUB; y += vy * SUB; z += vz * SUB;
		if (y <= BALL_R && vy < 0) {
			y = BALL_R;
			vy = vy < -0.5 ? -vy * (bounces ? 0.5 : plan.e) : 0;
			if (!bounces) { vz *= 0.92; vx = vx * 0.9 + plan.turn; bounce = { x, z, t: (i + 1) * SUB }; }
			bounces++;
		}
		pts.push([ x, y, z ]);
	}
	return { plan, pts, bounce: bounce || { x, z, t: pts.length * SUB } };
}
export function flightAt(f, t) {
	const k = clamp(t / SUB, 0, f.pts.length - 1), i = Math.floor(k), a = f.pts[i], b = f.pts[Math.min(i + 1, f.pts.length - 1)], u = k - i;
	return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u };
}
export function flightAtZ(f, z) {
	for (let i = 1; i < f.pts.length; i++) {
		if (f.pts[i][2] >= z) {
			const a = f.pts[i - 1], b = f.pts[i], u = (z - a[2]) / ((b[2] - a[2]) || 1);
			return { t: (i - 1 + u) * SUB, x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z };
		}
	}
	const p = f.pts[f.pts.length - 1];
	return { t: f.pts.length * SUB, x: p[0], y: p[1], z: p[2] };
}
