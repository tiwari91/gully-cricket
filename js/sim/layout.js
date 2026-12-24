// The lane, in metres. Both the simulation and the art read this file, so a wall
// that you see is always the wall that the ball hits.
//
//   x: right is plus (the off side of a right-handed batter)
//   y: up
//   z: the batter is at 0, the bowler is at minus 15, the end wall is at minus 32
//
export const HALF_W = 4.5;
export const BACK_Z = 6.5;
export const END_Z = -32;
export const END_H = 5;
export const CREASE_Z = -1;          // batter's crease
export const FAR_STUMPS_Z = -15;     // bowler's stumps
export const FAR_CREASE_Z = -14;
export const RUN_LEN = CREASE_Z - FAR_CREASE_Z;
export const BALL_R = 0.036;

// Houses along each side. z0 is the end nearer to the batter. h is the roof height:
// a ball that goes over it is six and out.
export const HOUSES = [
	{ id: "L1", side: -1, z0: 6.5, z1: -6.5, h: 6.2, colour: "blue" },
	{ id: "L2", side: -1, z0: -12, z1: -22, h: 4.9, colour: "ochre" },
	{ id: "L3", side: -1, z0: -22, z1: -32, h: 6.4, colour: "pink" },
	{ id: "R1", side: 1, z0: 6.5, z1: -5, h: 5.6, colour: "green" },
	{ id: "R2", side: 1, z0: -9.5, z1: -19, h: 5.4, colour: "pink" },
	{ id: "R3", side: 1, z0: -19, z1: -26.5, h: 5, colour: "blue" },
	{ id: "R4", side: 1, z0: -30.5, z1: -32, h: 4.6, colour: "ochre" }
];
// The Verma family's iron gate with a painted 4.
export const GATE = { side: 1, z0: -5, z1: -9.5, h: 2.3 };
// Open side lanes. A ball that runs in is 4.
export const ALLEYS = [
	{ id: "chai", side: -1, z0: -6.5, z1: -12 },
	{ id: "far", side: 1, z0: -26.5, z1: -30.5 }
];
export const WINDOWS = [
	{ id: "w1", side: -1, z0: -2.6, z1: -3.9, y0: 1.35, y1: 2.45 },
	{ id: "w2", side: -1, z0: -12.9, z1: -14.2, y0: 1.3, y1: 2.4 },
	{ id: "w3", side: -1, z0: -24.2, z1: -25.6, y0: 1.4, y1: 2.6 },
	{ id: "w4", side: 1, z0: -2.2, z1: -3.6, y0: 1.4, y1: 2.5 },
	{ id: "w5", side: 1, z0: -10.4, z1: -11.8, y0: 1.35, y1: 2.45 },
	{ id: "w6", side: 1, z0: -17, z1: -18.3, y0: 1.35, y1: 2.45 },
	{ id: "w7", side: 1, z0: -21, z1: -22.4, y0: 3, y1: 4.1 },
	{ id: "w8", side: -1, z0: -28, z1: -29.4, y0: 3.2, y1: 4.4 }
];
// Open drains. The slabs between them are safe.
export const DRAINS = [
	{ x0: -4.42, x1: -3.98, z0: -14.6, z1: -20.4 },
	{ x0: -4.42, x1: -3.98, z0: -22, z1: -31 },
	{ x0: 3.98, x1: 4.42, z0: -14.2, z1: -25.6 }
];
// Things that stand in the lane. e = bounce, k = how much speed is kept along the face.
export const PROPS = [
	{ tag: "scooter", x0: 2.75, x1: 3.45, y0: 0, y1: 1.05, z0: -14, z1: -12.3, e: 0.45, k: 0.8 },
	{ tag: "step", x0: -4.5, x1: -3.75, y0: 0, y1: 0.36, z0: -14.4, z1: -12.4, e: 0.5, k: 0.85 },
	{ tag: "drum", x0: 3.1, x1: 3.75, y0: 0, y1: 0.95, z0: -21.4, z1: -20.75, e: 0.4, k: 0.8 },
	{ tag: "pole", x0: -4.05, x1: -3.83, y0: 0, y1: 7.6, z0: -12.35, z1: -12.13, e: 0.5, k: 0.8 },
	{ tag: "balcony", x0: -4.5, x1: -3.35, y0: 2.95, y1: 3.95, z0: -19.4, z1: -15.6, e: 0.4, k: 0.8 },
	{ tag: "balcony2", x0: 3.55, x1: 4.5, y0: 3.05, y1: 4, z0: -15.6, z1: -12.6, e: 0.4, k: 0.8 },
	{ tag: "pots", x0: -4.5, x1: -4.05, y0: 0, y1: 0.55, z0: -5.9, z1: -4.3, e: 0.3, k: 0.7 },
	{ tag: "bench", x0: 3.75, x1: 4.35, y0: 0, y1: 0.48, z0: -4.4, z1: -2.6, e: 0.45, k: 0.8 }
];
// Overhead wires cross the lane from (-HALF_W, y) to (HALF_W, y) with a sag in the middle.
export const WIRES = [
	{ z: -12.24, y: 7.3, sag: 0.35 },
	{ z: -21, y: 7.1, sag: 0.5 },
	{ z: -27.5, y: 6.1, sag: 0.45 }
];
// Washing on a line: it kills the pace of the ball.
export const WASHING = { z: -22.8, x0: -3.4, x1: 0.9, y0: 3.75, y1: 4.55, rope: 4.65 };

// The wide lines beside the wicket. A ball that nobody touches is wide when its middle goes past the stumps
// outside one of them, or higher than `high`. The same numbers draw the chalk.
export const WIDE = { leg: -0.85, off: 1, high: 2 };
export const isWide = p => p.x > WIDE.off || p.x < WIDE.leg || p.y > WIDE.high;

// The chalk line across the lane. A ball that crosses it along the ground is worth two, run or not.
export const TWO_LINE = -19;

// Puddles after rain: [ x, z, radius along x, radius along z ]. The pitch itself has dried.
export const PUDDLES = [ [ -2.5, -8.4, 0.75, 1.1 ], [ 2.7, -11, 0.7, 1 ], [ 1.9, -19.4, 1, 1.3 ], [ -2, -22.6, 1.1, 0.9 ], [ 0.5, -28, 1.3, 0.8 ], [ 3.1, -4.4, 0.5, 0.8 ] ];
export const inPuddle = (x, z) => PUDDLES.some(p => ((x - p[0]) / p[2]) ** 2 + ((z - p[1]) / p[3]) ** 2 < 1);

const T = 4;   // house depth away from the lane
export function buildWorld() {
	const boxes = [];
	for (const h of HOUSES) {
		boxes.push({ tag: "wall", id: h.id, x0: h.side < 0 ? -HALF_W - T : HALF_W, x1: h.side < 0 ? -HALF_W : HALF_W + T,
			y0: 0, y1: h.h, z0: h.z1, z1: h.z0, e: 0.55, k: 0.86, side: h.side });
	}
	boxes.push({ tag: "gate", x0: HALF_W, x1: HALF_W + 0.25, y0: 0, y1: GATE.h, z0: GATE.z1, z1: GATE.z0, e: 0.4, k: 0.8, side: 1 });
	boxes.push({ tag: "end", x0: -9, x1: 9, y0: 0, y1: END_H, z0: END_Z - 0.4, z1: END_Z, e: 0.5, k: 0.85 });
	for (const p of PROPS) { boxes.push(p); }
	return { boxes };
}
export const inDrain = (x, z) => DRAINS.some(d => x > d.x0 && x < d.x1 && z < d.z0 && z > d.z1);
export function wireY(w, x) {
	const u = x / HALF_W;
	return w.y - w.sag * (1 - u * u);
}
