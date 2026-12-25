// The places where you can play. The pitch is the same everywhere (batter at 0, bowler's stumps at -15).
// Walls, edges, holes, washing, animals and what stops play belong to the place. The art reads the same numbers.
import { ALLEYS, END_Z, HALF_W, HOUSES, PROPS, WASHING, WINDOWS, WIRES, buildWorld, inDrain, inPuddle } from "./layout.js";

const never = () => false;
// Has the ball left the place at the front or at the back? "line" is an open boundary: 4 along the ground, 6 on the full.
const farOrNear = b => b.z > 1.2 ? "behind" : b.z < END_Z - 0.6 ? "over" : null;
const LANE = {
	id: "lane", half: HALF_W, boxes: buildWorld().boxes, solid: PROPS.filter(o => o.y0 < 1), props: PROPS, wires: WIRES, washing: WASHING, inDrain, inPuddle,
	windowAt: (side, y, z) => WINDOWS.find(w => w.side === side && z < w.z0 && z > w.z1 && y > w.y0 && y < w.y1) || null,
	roofAt: (side, z) => { const h = HOUSES.find(o => o.side === side && z < o.z0 && z > o.z1); return h ? h.h : null; },
	exitOf(b) { if (Math.abs(b.x) <= HALF_W + 0.45) { return farOrNear(b); } const s = Math.sign(b.x); return farOrNear(b) || (ALLEYS.some(a => a.side === s && b.z < a.z0 && b.z > a.z1) ? "alley" : "over"); },
	cow: { left: [ [ -2.9, -8.8 ], [ -2.6, -13.2 ], [ -2.4, -19.6 ] ], right: [ [ 2.7, -8.4 ], [ 2.5, -16.4 ] ] }, dog: true, stops: [ "scooter", "cow" ],
	// Where people come from and go to: near the batter's friends, and at the far end.
	home: [ -5.3, -10.6 ], leave: [ [ -2, -12.2 ], [ -6, -10.6 ] ], far: [ 5.3, -28.4 ], in: [ 3.4, -27.6 ], bench: 0
};

// What people walk round. A thing at the wall has no way behind it.
const solidOf = (half, list) => list.map(o => ({ ...o, x0: o.x0 <= -half + 0.02 ? -20 : o.x0, x1: o.x1 >= half - 0.02 ? 20 : o.x1 }));
// ---- a flat roof, three floors up ----
const T = 4.8, box = (tag, x0, x1, y0, y1, z0, z1, e = 0.45, k = 0.82) => ({ tag, x0, x1, y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), e, k });
// The stairs go down through the floor here. Everybody knows how many steps there are.
export const STAIRS = { x0: -4.8, x1: -3.55, z0: -8.3, z1: -12.1 };
const roofThings = [ box("tank", 3.4, 4.8, 0, 1.75, -14.4, -15.8), box("coop", 3.95, 4.8, 0, 1.6, -7.2, -11.3), box("bench", 4.05, 4.8, 0, 0.48, -2.6, -4.4), box("pots", -4.8, -4.2, 0, 0.55, -4.3, -6.1, 0.3, 0.7), box("hood", -4.8, -3.55, 0, 1.0, -12.1, -12.4), box("antenna", -4.8, -4.45, 0, 1, -21.2, -21.5) ];
const TERRACE = {
	id: "terrace", half: T, wires: [], washing: { z: -29.3, x0: -2.9, x1: 1.5, y0: 1.5, y1: 2.32, rope: 2.36 }, inPuddle: never, windowAt: () => null, roofAt: () => null,
	boxes: [ box("edge", -T - 0.24, -T, 0, 1.15, 6.5, -32), box("edge", T, T + 0.24, 0, 1.15, 6.5, -32), box("end", -9, 9, 0, 4.7, -32, -32.5, 0.5, 0.85), ...roofThings ],
	inDrain: (x, z) => x < STAIRS.x1 && x > STAIRS.x0 && z < STAIRS.z0 && z > STAIRS.z1,
	exitOf: b => Math.abs(b.x) > T + 0.4 ? "over" : farOrNear(b),
	cow: null, dog: false, stops: [ "kite" ], home: [ -4.17, -11.4 ], leave: [ [ -3, -7.6 ], [ -4.17, -7.9 ], [ -4.17, -12 ] ], far: [ 3.6, -32.5 ], in: [ 3.4, -30.4 ], bench: 0.3,
	// The steps go down: how high the floor is here.
	floorAt: (x, z) => TERRACE.inDrain(x, z) ? Math.max(-2.5, (z - STAIRS.z0) * 0.66) : 0
};
TERRACE.props = roofThings; TERRACE.solid = solidOf(T, [ ...roofThings, box("stairs", STAIRS.x0, STAIRS.x1, 0, 1, STAIRS.z0, STAIRS.z1) ]);
// ---- a beach at low tide ----
const B = 6.5;
// How far up the sand the water comes: x of its edge at this z and this moment. The picture draws the same line.
// A big wave (reach 0 to 1) runs right over the pitch.
export const seaEdge = (z, t, reach = 0) => 5.35 + 0.5 * Math.sin(t * 0.62) + 0.22 * Math.sin(z * 0.42 + t * 0.35) + 0.1 * Math.sin(z * 1.15 - t * 0.5) - reach * (7.6 + 0.5 * Math.sin(z * 0.5));
const beachThings = [ box("bench", 3.75, 4.35, 0, 0.48, -2.6, -4.4), box("castle", 2.75, 3.65, 0, 0.6, -20.2, -21.1, 0.1, 0.4), box("canoe", -6.5, -5.1, 0, 0.85, -15.2, -19.4, 0.4, 0.75), box("crates", -5.7, -4.7, 0, 0.75, -4.6, -5.8, 0.3, 0.7) ];
const BEACH = {
	id: "beach", half: B, spread: 1.22, wires: [], washing: { z: -26.4, x0: -5.6, x1: -2.5, y0: 0.35, y1: 2.05, rope: 2.1 }, inPuddle: never, windowAt: () => null, roofAt: () => null,
	boxes: [ box("dune", -B - 3, -B, 0, 0.9, 6.5, -32, 0.12, 0.35), box("end", -4.4, 4.4, 0, 2.2, -32, -33.4, 0.4, 0.8), ...beachThings ],
	inDrain: (x, z, t = 0) => x > seaEdge(z, t),
	exitOf: b => b.x < -B - 0.5 ? "alley" : b.z > 1.2 ? "behind" : b.z < END_Z && b.x < 5.4 ? "line" : null,
	cow: { left: [ [ -5.3, -9.2 ], [ -5.4, -12.6 ], [ -5.2, -22.4 ] ], right: [ [ 4.7, -10.4 ], [ 4.8, -17.6 ] ] }, dog: true, stops: [ "cow", "wave" ],
	home: [ -6.1, -10.4 ], leave: [ [ -3, -11.6 ], [ -6.2, -10.6 ] ], far: [ -5.8, -31.4 ], in: [ -4.6, -29 ], bench: 0
};
BEACH.props = beachThings; BEACH.solid = solidOf(B, beachThings);
// ---- the big open field: no walls at all, a chalk line and small flags ----
const M = 9;
const fieldThings = [ box("bench", 3.75, 4.35, 0, 0.48, -2.6, -4.4), box("trunk", 6.75, 7.35, 0, 3.4, -21.1, -21.7, 0.35, 0.6), box("roller", -7.6, -6.3, 0, 0.95, -17.6, -18.9, 0.4, 0.75), box("bags", 6.6, 7.8, 0, 0.6, -10.8, -11.9, 0.15, 0.4) ];
const MAIDAN = {
	id: "maidan", half: M, spread: 1.5, wires: [], washing: null, inPuddle: never, inDrain: never, windowAt: () => null, roofAt: () => null,
	boxes: [ box("crown", 5.4, 8.8, 3.3, 6.3, -19.8, -23.1, 0.08, 0.14), ...fieldThings ],
	exitOf: b => b.z > 1.2 ? (Math.abs(b.x) > M ? "line" : "behind") : b.z < END_Z || Math.abs(b.x) > M ? "line" : null,
	cow: { left: [ [ -7.6, -8.6 ], [ -7.4, -13.2 ], [ -7.8, -25.5 ] ], right: [ [ 7.4, -7.2 ], [ 7.7, -16.6 ] ] }, dog: true, stops: [ "balls", "cow" ], stray: 0.24,
	home: [ -8.6, -10.6 ], leave: [ [ -4, -11.6 ], [ -8.7, -10.8 ] ], far: [ 8.4, -30.8 ], in: [ 6, -28.6 ], bench: 0
};
MAIDAN.props = fieldThings; MAIDAN.solid = solidOf(M, fieldThings);
// ---- society parking compound: pastel apartment walls, 4 parked cars, angry watchman ----
const P = 6.2;
const parkingThings = [
	box("bench", 3.75, 4.35, 0, 0.48, -2.6, -4.4),
	box("car", -5.9, -4.2, 0, 1.35, -6.2, -9.8, 0.42, 0.76),
	box("car", 4.2, 5.9, 0, 1.35, -10.8, -14.4, 0.42, 0.76),
	box("car", -5.9, -4.2, 0, 1.35, -15.8, -19.4, 0.42, 0.76),
	box("car", 4.2, 5.9, 0, 1.35, -20.6, -24.2, 0.42, 0.76),
	box("cabin", -5.9, -3.9, 0, 2.35, -28.2, -30.2, 0.35, 0.75)
];
const PARKING = {
	id: "parking", half: P, spread: 1.15, wires: [], washing: null, inPuddle: never, windowAt: () => null, roofAt: () => null,
	boxes: [ box("wall", -P - 0.6, -P, 0, 7.6, 6.5, -32, 0.48, 0.85), box("wall", P, P + 0.6, 0, 7.6, 6.5, -32, 0.48, 0.85), box("end", -9, 9, 0, 3.2, -32, -32.6, 0.5, 0.85), ...parkingThings ],
	inDrain: (x, z) => (x < -4.05 && ((z < -6.4 && z > -9.6) || (z < -16.0 && z > -19.2))) || (x > 4.05 && ((z < -11.0 && z > -14.2) || (z < -20.8 && z > -24.0))),
	exitOf: b => Math.abs(b.x) > P + 0.45 ? "over" : farOrNear(b),
	cow: null, dog: true, stops: [ "scooter" ],
	home: [ -5.8, -10.6 ], leave: [ [ -2.5, -11.6 ], [ -5.8, -10.6 ] ], far: [ 5.4, -30.8 ], in: [ 3.6, -29.2 ], bench: 0
};
PARKING.props = parkingThings; PARKING.solid = solidOf(P, parkingThings);
export const SITES = { lane: LANE, terrace: TERRACE, beach: BEACH, maidan: MAIDAN, parking: PARKING };
