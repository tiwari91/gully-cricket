// The lane: ground, houses, gate, end wall, windows, balconies, wires, washing, plants.
// Every size comes from sim/layout.js, so the walls you see are the walls the ball hits.
import * as THREE from "three";
import { ALLEYS, BACK_Z, CREASE_Z, DRAINS, END_H, END_Z, FAR_CREASE_Z, GATE, HALF_W, HOUSES, PUDDLES, TWO_LINE, WASHING, WIDE, WINDOWS, WIRES, wireY } from "../sim/layout.js";
import { model, picture } from "./models.js";
import { Builder, HAND, canvas, matte, noise, satin } from "./kit.js";

const PAINT = {
	blue: { base: "#4f97c4", dado: "#2f6d99", trim: "#e9e2cf" },
	ochre: { base: "#e0a243", dado: "#a9622b", trim: "#f3e6c8" },
	pink: { base: "#dd8785", dado: "#a94f58", trim: "#f4e3d3" },
	green: { base: "#86b08a", dado: "#4f7f63", trim: "#efe7d0" }
};
// Old lime-washed plaster: patches, damp at the foot, rain streaks, a few bricks showing.
function plaster(house, seed, extra) {
	const len = Math.abs(house.z0 - house.z1), k = 64, w = Math.min(2048, Math.round(len * k)), h = Math.round(house.h * k), p = PAINT[house.colour], r = noise(seed * 7919 + 13);
	return canvas(w, h, c => {
		c.fillStyle = p.base; c.fillRect(0, 0, w, h);
		for (let i = 0; i < 260; i++) {
			c.globalAlpha = 0.025 + r() * 0.03;
			c.fillStyle = r() < 0.5 ? "#fff6dc" : "#3a2a22";
			c.beginPath(); c.ellipse(r() * w, r() * h, 8 + r() * 60, 6 + r() * 34, r() * 3, 0, 7); c.fill();
		}
		c.globalAlpha = 1;
		const dado = h - 1.05 * k;
		c.fillStyle = p.dado; c.fillRect(0, dado, w, h - dado);
		c.fillStyle = p.trim; c.fillRect(0, dado - 5, w, 5);
		for (let i = 0; i < 46; i++) {
			const x = r() * w, l = 30 + r() * 150, g = c.createLinearGradient(0, 0, 0, l);
			g.addColorStop(0, "rgba(45,32,26,.2)"); g.addColorStop(1, "rgba(45,32,26,0)");
			c.save(); c.translate(x, r() < 0.7 ? 0 : 2.9 * k); c.fillStyle = g; c.fillRect(0, 0, 3 + r() * 9, l); c.restore();
		}
		const damp = c.createLinearGradient(0, h - 50, 0, h);
		damp.addColorStop(0, "rgba(40,30,25,0)"); damp.addColorStop(1, "rgba(40,30,25,.45)");
		c.fillStyle = damp; c.fillRect(0, h - 50, w, 50);
		for (let i = 0; i < Math.round(len / 3.5); i++) {
			const x = r() * (w - 90), y = h * 0.35 + r() * h * 0.4, bw = 16, bh = 7;
			c.save(); c.beginPath(); c.ellipse(x + 35, y + 18, 26 + r() * 20, 12 + r() * 14, r(), 0, 7); c.clip();
			c.fillStyle = "#c9b79a"; c.fillRect(x - 40, y - 40, 180, 120);
			for (let row = 0; row < 12; row++) { for (let q = 0; q < 10; q++) { c.fillStyle = [ "#a2543c", "#b0614a", "#94482f" ][(row + q) % 3]; c.fillRect(x - 40 + q * (bw + 2) + (row % 2) * 9, y - 30 + row * (bh + 2), bw, bh); } }
			c.restore();
		}
		if (extra) { extra(c, w, h, k); }
	});
}
export function sign(c, x, y, w, h, bg, fg, lines, tilt = 0) {
	c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(tilt);
	c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
	c.fillStyle = bg; c.fillRect(-w / 2, -h / 2, w, h);
	c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
	c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle";
	const fs = h / (lines.length + 0.9);
	c.font = `bold ${fs}px ${HAND}`;
	lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.1, w - 16));
	c.restore();
}
export function wicketArt(c, x, y, s, colour) {
	c.strokeStyle = colour; c.lineWidth = s * 0.07; c.lineCap = "round";
	for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * s * 0.16, y); c.lineTo(x + i * s * 0.16 + (i ? 2 : -1), y - s); c.stroke(); }
	c.beginPath(); c.moveTo(x - s * 0.24, y - s * 1.03); c.lineTo(x + s * 0.24, y - s * 1.05); c.stroke();
}
const EXTRAS = {
	L1: (c, w, h, k) => sign(c, w * 0.475, h - 2.15 * k, 150, 74, "#f2ead3", "#a3282c", [ "NO CRICKET", "HERE. -- Aunty" ], -0.03),
	L2: (c, w, h, k) => { sign(c, w * 0.345, h - 2.5 * k, 190, 84, "#fbf0cf", "#1f5c86", [ "CHAI  Rs 10", "TALK  FREE" ], 0.015); wicketArt(c, w * 0.88, h - 6, 88, "rgba(250,245,230,.85)"); },
	L3: (c, w, h, k) => { sign(c, w * 0.492, h - 2.4 * k, 148, 64, "#22557c", "#f6e7b8", [ "TUITION: MATHS" ], 0.02); },
	R1: (c, w, h, k) => sign(c, w * 0.575, h - 2.2 * k, 120, 60, "#d9b13b", "#3a2115", [ "NO PARKING" ], 0.02),
	R2: (c, w, h, k) => { sign(c, w * 0.297, h - 2.35 * k, 118, 74, "#fbf0cf", "#7a2348", [ "TAILOR", "Ready yesterday" ], -0.02); },
	R3: (c, w, h, k) => { c.fillStyle = "rgba(252,248,235,.85)"; c.font = `bold 40px ${HAND}`; c.fillText("Raju was OUT", w * 0.41, h - 1.5 * k); }
};

export const PICTURES = [ ...HOUSES.map(h => h.id), ...Object.keys(PAINT).map(c => "side-" + c), "end", "back", "ground" ];
// Takes every call and builds nothing: the sculpted lane already has those parts.
const nobody = new Proxy({}, { get: () => () => nobody });
// A painted wall with today's signs and scribbles on top. `k` is the scale the signs were drawn in.
export function painted(name, metres, tall, k, draw) {
	const img = picture(name), w = img.naturalWidth, h = img.naturalHeight, q = w / metres / k;
	return canvas(w, h, c => { c.drawImage(img, 0, 0); if (draw) { c.scale(q, q); draw(c, Math.round(metres * k), Math.round(tall * k), k); } });
}
function sculptedLane(root) {
	const kinds = { solid: matte, metal: satin, leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }) };
	for (const [ n, p ] of Object.entries(model("lane").parts)) { if (n.startsWith("wash")) { continue; } const m = new THREE.Mesh(p.geo, kinds[n.replace(/\d+$/, "")]); m.castShadow = m.receiveShadow = true; m.name = "lane:" + n; root.add(m); }
	const sides = {};
	for (const o of HOUSES) {
		const len = o.z0 - o.z1, g = new THREE.BoxGeometry(4, o.h, len), uv = g.attributes.uv, front = o.side < 0 ? 0 : 1;
		for (let i = 0; i < 24; i++) { const f = i >> 2; if (f > 3) { uv.setY(i, uv.getY(i) * o.h / 6.4); } else if (f > 1) { uv.setXY(i, 0.5, 0.5); } }
		// Two parts only: the wall you play against, and everything else.
		g.clearGroups(); g.addGroup(front * 6, 6, 0); g.addGroup(12, 24, 1);
		const flat = new THREE.MeshStandardMaterial({ map: sides[o.colour] ??= painted("side-" + o.colour, 4, 6.4, 64), roughness: 0.93 });
		const m = new THREE.Mesh(g, [ new THREE.MeshStandardMaterial({ map: painted(o.id, len, o.h, 64, EXTRAS[o.id]), roughness: 0.93 }), flat ]); m.position.set(o.side * (HALF_W + 2), o.h / 2, (o.z0 + o.z1) / 2); m.castShadow = m.receiveShadow = true; root.add(m);
	}
	sideLanes(root, c => sides[c] ??= painted("side-" + c, 4, 6.4, 64));
}
// The two side lanes: the same painted plaster, with small doors and windows, so a replay can look down them.
function sideLanes(root, paint) {
	const b = new Builder(), floor = painted("ground", 9, 40, 64); floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
	// A wall w metres wide whose left end is at x, z when you look at it; `turn` is the way it faces.
	const wall = (x, z, turn, w, h, colour, bits, shutter) => {
		const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, s = Math.sin(turn), c = Math.cos(turn); for (let i = 0; i < 4; i++) { uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * h / 6.4); }
		const map = paint(colour); map.wrapS = THREE.RepeatWrapping;
		const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.93 })); m.position.set(x + c * w / 2, h / 2, z - s * w / 2); m.rotation.y = turn; m.receiveShadow = true; root.add(m);
		const box = (u, y, wide, tall, out, col) => b.box(wide, tall, out, col, x + c * u + s * out / 2, y, z - s * u + c * out / 2, 0, turn, 0);
		box(w / 2, h + 0.06, w + 0.1, 0.14, 0.14, "#efe3c8");
		for (const [ kind, u, y ] of bits) {
			if (kind === "door") { box(u, 1.08, 1.2, 2.16, 0.05, "#5b3420"); box(u - 0.26, 1.02, 0.48, 1.98, 0.09, shutter); box(u + 0.26, 1.02, 0.48, 1.98, 0.09, shutter); box(u, 0.08, 1.5, 0.16, 0.4, "#b7a58f"); }
			else { box(u, y, 1.06, 1.26, 0.06, "#efe3c8"); for (const q of [ -0.24, 0.24 ]) { box(u + q, y, 0.44, 1.12, 0.09, shutter); for (let i = 0; i < 6; i++) { box(u + q, y - 0.45 + i * 0.18, 0.34, 0.03, 0.12, "#2a1d18"); } } box(u, y - 0.68, 1.24, 0.07, 0.2, "#d8c9ac"); box(u, y + 0.76, 1.3, 0.06, 0.34, "#a94f3e"); }
		}
	};
	const pave = (x, z0, z1, w) => { const g = new THREE.PlaneGeometry(w, z0 - z1), uv = g.attributes.uv; for (let i = 0; i < 4; i++) { uv.setXY(i, uv.getX(i) * w / 9, uv.getY(i) * (z0 - z1) / 40 + 0.55); } const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: floor, roughness: 0.97 })); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.006, (z0 + z1) / 2); m.receiveShadow = true; root.add(m); };
	const [ A, B ] = ALLEYS, L = -HALF_W, R = HALF_W, q = Math.PI / 2;
	pave(L - 6.5, A.z0 + 0.1, A.z1 - 0.1, 13); pave(R + 6, B.z0 + 0.1, B.z1 - 0.1, 12);
	wall(L - 9, A.z1 + 0.01, 0, 5, 4.6, "pink", [ [ "door", 1.2 ], [ "window", 3.4, 1.75 ], [ "window", 3.4, 3.6 ] ], "#2f6f86");
	wall(L - 4, A.z0 - 0.01, 2 * q, 5, 5.4, "green", [ [ "window", 1.3, 1.75 ], [ "door", 3.6 ], [ "window", 1.3, 4 ], [ "window", 3.6, 4 ] ], "#b4502f");
	wall(L - 12.98, A.z0 + 5, q, 14.5, 6, "ochre", [ [ "window", 3.4, 1.8 ], [ "door", 6.2 ], [ "window", 8.3, 1.8 ], [ "window", 10.8, 1.8 ], [ "window", 3.4, 4.5 ], [ "window", 6.2, 4.5 ], [ "window", 8.8, 4.5 ] ], "#3e7a5a");
	wall(R + 4, B.z1 + 0.01, 0, 5, 5, "blue", [ [ "window", 1.2, 1.75 ], [ "door", 3.4 ], [ "window", 2.4, 3.9 ] ], "#c2452f");
	wall(R + 9, B.z0 - 0.01, 2 * q, 5, 4.6, "ochre", [ [ "door", 1.4 ], [ "window", 3.6, 1.75 ] ], "#2f6f86");
	wall(R + 11.98, B.z1 - 3.5, -q, 12, 5.5, "pink", [ [ "window", 2.6, 1.8 ], [ "door", 5.4 ], [ "window", 8, 1.8 ], [ "window", 5.4, 4.3 ] ], "#3e7a5a");
	root.add(b.mesh(matte));
}
export const swingWashing = (list, t, wind = 1) => list.forEach((w, i) => { w.rotation.x = Math.sin(t * 1.3 + i * 0.9) * 0.09 * wind + Math.max(0, 1 - (t - (w.userData.hitAt ?? -9)) * 0.8) * Math.sin(t * 14) * 0.7; });
export function buildLane() {
	const root = new THREE.Group(), done = !!model("lane") && PICTURES.every(picture), solid = done ? nobody : new Builder(), shiny = done ? nobody : new Builder();
	root.name = "lane";
	groundOf(root, done);
	if (done) { sculptedLane(root); }
	else {

	HOUSES.forEach((o, i) => {
		const len = o.z0 - o.z1, depth = 4, x = o.side * (HALF_W + depth / 2), p = PAINT[o.colour];
		const side = new THREE.MeshStandardMaterial({ color: p.base, roughness: 0.95 });
		const face = new THREE.MeshStandardMaterial({ map: plaster(o, i + 1, EXTRAS[o.id]), roughness: 0.95 });
		const m = new THREE.Mesh(new THREE.BoxGeometry(depth, o.h, len), o.side < 0 ? [ face, side, side, side, side, side ] : [ side, face, side, side, side, side ]);
		m.position.set(x, o.h / 2, (o.z0 + o.z1) / 2);
		m.castShadow = m.receiveShadow = true;
		root.add(m);
		// Parapet, floor band, and pipes.
		const f = o.side * HALF_W, out = o.side * (HALF_W - 0.09);
		solid.span(f + o.side * 0.3, out, o.h - 0.02, o.h + 0.12, o.z1, o.z0, p.trim);
		if (o.h > 5.2) { solid.span(f, o.side * (HALF_W - 0.06), 2.82, 2.94, o.z1, o.z0, p.trim); }
		solid.tube(0.045, 0.045, o.h, "#6f6a62", o.side * (HALF_W - 0.06), o.h / 2, o.z1 + 0.35);
		// Things on the roofs, so the skyline is not a ruler.
		if (o.h > 4.7) {
			solid.tube(0.62, 0.62, 1.1, i % 2 ? "#23282d" : "#e8e6df", o.side * (HALF_W + 2), o.h + 0.75, o.z0 - len * 0.35, 0, 0, 0, 18);
			solid.tube(0.2, 0.2, 0.16, "#23282d", o.side * (HALF_W + 2), o.h + 1.36, o.z0 - len * 0.35);
			solid.tube(0.02, 0.02, 1.8, "#8a8578", o.side * (HALF_W + 0.7), o.h + 0.9, o.z0 - len * 0.75);
			for (let q = 0; q < 4; q++) { solid.box(0.9 - q * 0.16, 0.02, 0.02, "#8a8578", o.side * (HALF_W + 0.7), o.h + 1.2 + q * 0.15, o.z0 - len * 0.75); }
		}
	});
	doors(solid);
	}
	const windows = windowsOf(root, solid);
	gateOf(root, shiny, solid);
	endWall(root, solid, done);
	backWall(solid, root, done);
	balconies(solid, shiny);
	drainsOf(solid);
	overhead(root, solid);
	plants(solid);
	chaiCorner(solid);

	if (!done) { root.add(solid.mesh(matte), shiny.mesh(satin)); }
	const washing = washingOf(root), lamps = lampsOf(root), pools = puddlesOf(root);
	return {
		// day, evening or rain; dark goes from 0 to 1 when the power fails.
		setPlace(place, dark = 0) {
			const on = place === "evening" ? 1 - dark : 0;
			lamps.set(on); pools.visible = place === "rain";
			windows.w.glassMat.emissiveIntensity = place === "evening" ? 0.03 + 1.25 * on : 0.12;
		},
		root,
		anchors: { aunty: new THREE.Vector3(-4, 2.98, -17.4), washing: new THREE.Vector3(-1.2, 4.2, WASHING.z), gate: new THREE.Vector3(HALF_W, 1.4, (GATE.z0 + GATE.z1) / 2), endWall: new THREE.Vector3(0, 2.6, END_Z) },
		windows,
		breakWindow: id => windows[id] && windows[id].smash(),
		mendWindows: () => Object.values(windows).forEach(w => w.mend()),
		update(t, still) { if (!still) { swingWashing(washing, t); } },
		hitWashing(t) { washing.forEach(w => { w.userData.hitAt = t; }); }
	};
}

// The chalk that every place has: creases, wide lines, and the two-run line right across. Gives back the piece of chalk.
export function pitchChalk(c, px, pz, k, r, half) {
	const chalk = (x0, z0, x1, z1) => {
		for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(255,252,242,${0.5 + r() * 0.3})`; c.lineWidth = 2.4 * k / 52; c.beginPath(); c.moveTo(px(x0) + (r() - 0.5) * 3, pz(z0) + (r() - 0.5) * 3); c.lineTo(px(x1) + (r() - 0.5) * 3, pz(z1) + (r() - 0.5) * 3); c.stroke(); }
	};
	chalk(-1.35, CREASE_Z, 1.35, CREASE_Z); chalk(-1.35, FAR_CREASE_Z, 1.35, FAR_CREASE_Z);
	// The wide lines, exactly where the rule is.
	for (let q = 0; q < 2; q++) { for (const x of [ WIDE.leg, WIDE.off ]) { chalk(x, 0.35, x, CREASE_Z); } }
	for (let q = 0; q < 4; q++) { chalk(-half, TWO_LINE, half, TWO_LINE); }
	c.fillStyle = "#fffaf0"; c.textAlign = "center"; c.textBaseline = "middle"; c.globalAlpha = 0.9; c.font = `bold ${k * 1.5}px ${HAND}`;
	for (const x of [ -2.1, 2.1 ]) { c.save(); c.translate(px(x), pz(TWO_LINE - 1.1)); c.scale(1, 1.9); c.fillText("2", 0, 0); c.restore(); }
	c.globalAlpha = 1; return chalk;
}
function groundOf(root, done) {
	const w = 9, len = BACK_Z - END_Z + 1, k = 52;
	const tex = (done ? d => painted("ground", w, len, k, d) : d => canvas(w * k, Math.round(len * k), d))((c, W, H) => {
		const r = noise(4242), px = x => (x + w / 2) * k, pz = z => (z - (END_Z - 0.5)) * k;
		if (!done) {
		c.fillStyle = "#a89680"; c.fillRect(0, 0, W, H);
		for (let i = 0; i < 700; i++) { c.globalAlpha = 0.03 + r() * 0.05; c.fillStyle = r() < 0.55 ? "#5d4c3f" : "#f0dfc0"; c.beginPath(); c.ellipse(r() * W, r() * H, 8 + r() * 70, 6 + r() * 34, r() * 3, 0, 7); c.fill(); }
		c.globalAlpha = 1;
		// Concrete slabs, cracks, a repaired trench.
		c.strokeStyle = "rgba(70,52,42,.33)"; c.lineWidth = 2;
		for (let z = END_Z; z < BACK_Z; z += 3.2) { c.beginPath(); c.moveTo(0, pz(z)); c.lineTo(W, pz(z) + (r() - 0.5) * 6); c.stroke(); }
		c.lineWidth = 1.3;
		for (let i = 0; i < 16; i++) { let x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 7; q++) { x += (r() - 0.5) * 46; y += (r() - 0.3) * 40; c.lineTo(x, y); } c.stroke(); }
		c.fillStyle = "rgba(86,74,66,.35)"; c.fillRect(px(2.1), pz(-31), 22, H);
		// The pitch: worn paler by many years of cricket.
		const g = c.createLinearGradient(px(-1.25), 0, px(1.25), 0);
		g.addColorStop(0, "rgba(232,214,182,0)"); g.addColorStop(0.18, "rgba(214,194,160,.5)"); g.addColorStop(0.82, "rgba(214,194,160,.5)"); g.addColorStop(1, "rgba(232,214,182,0)");
		c.fillStyle = g; c.fillRect(px(-1.25), pz(-15.8), 2.5 * k, 16.6 * k);
		}
		const chalk = pitchChalk(c, px, pz, k, r, 3.5);
		// Hopscotch that the cricketers ignored.
		for (let i = 0; i < 6; i++) { c.strokeStyle = "rgba(255,240,200,.45)"; c.lineWidth = 2; const y = pz(-26 + i * 0.52); if (i % 3 === 2) { c.strokeRect(px(-1), y, 26, 26); c.strokeRect(px(-0.5), y, 26, 26); } else { c.strokeRect(px(-0.75), y, 26, 26); } }
		// Side lane boundaries, with the number everyone agreed on.
		c.fillStyle = "#fffaf0"; c.textAlign = "center"; c.textBaseline = "middle";
		for (const a of ALLEYS) {
			const x = a.side * (HALF_W - 0.12);
			for (let q = 0; q < 3; q++) { chalk(x, a.z0, x, a.z1); }
			c.save(); c.translate(px(a.side * (HALF_W - 0.75)), pz((a.z0 + a.z1) / 2)); c.font = `bold ${k * 1.15}px ${HAND}`; c.globalAlpha = 0.88; c.fillText("4", 0, 0); c.restore();
		}
	});
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.97 }));
	m.rotation.x = -Math.PI / 2; m.position.set(0, 0, (BACK_Z + END_Z - 1) / 2); m.receiveShadow = true;
	root.add(m);
	const outside = new THREE.Mesh(new THREE.PlaneGeometry(90, 100), new THREE.MeshStandardMaterial({ color: "#a89680", roughness: 1 }));
	outside.rotation.x = -Math.PI / 2; outside.position.set(0, -0.012, -20); outside.receiveShadow = true;
	root.add(outside);
}

function doors(b) {
	const door = (side, z, w, h, colour, frame) => {
		const f = side * HALF_W, i = side * (HALF_W - 0.05);
		b.span(f, i, 0, h + 0.1, z - w / 2 - 0.1, z + w / 2 + 0.1, frame);
		b.span(f, side * (HALF_W - 0.08), 0, h, z - w / 2, z - 0.02, colour); b.span(f, side * (HALF_W - 0.08), 0, h, z + 0.02, z + w / 2, colour);
		for (const q of [ -1, 1 ]) { for (const y of [ 0.55, 1.4 ]) { b.span(f, side * (HALF_W - 0.1), y - 0.3, y + 0.3, z + q * w / 4 - w / 7, z + q * w / 4 + w / 7, frame); } }
	};
	door(-1, -13.4, 1.2, 0.01, "#7a4a2e", "#5b3420");
	door(1, -13.5, 1.15, 2.1, "#3e7a74", "#285752");
	door(-1, -23, 1.1, 2.1, "#7c4a2c", "#553019");
	door(1, -24.2, 1.2, 2.15, "#b5552f", "#7a3216");
	door(-1, 1.2, 1.2, 2.2, "#96452f", "#63291a");
	// The step the simulation knows about.
	b.span(-HALF_W, -3.75, 0, 0.18, -14.4, -12.4, "#b7a58f"); b.span(-HALF_W, -4.1, 0.18, 0.36, -14.4, -12.4, "#c4b29b");
}

function windowsOf(root, b) {
	const pane = canvas(256, 256, c => {      // the sky and a curtain in the glass
		const g = c.createLinearGradient(0, 0, 60, 256); g.addColorStop(0, "#d3ecf3"); g.addColorStop(0.45, "#8fbccb"); g.addColorStop(1, "#3f6672"); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
		for (const [ a, q ] of [ [ 0, 70 ], [ 186, 256 ] ]) { for (let x = a; x < q; x += 14) { c.fillStyle = `rgba(${x % 28 ? "214,120,96" : "240,160,128"},.42)`; c.fillRect(x, 0, 14, 256); } }
		c.fillStyle = "rgba(255,255,255,.34)"; for (const [ x, w ] of [ [ 70, 34 ], [ 122, 14 ] ]) { c.beginPath(); c.moveTo(x + 60, 0); c.lineTo(x + 60 + w, 0); c.lineTo(x - 40 + w, 256); c.lineTo(x - 40, 256); c.fill(); }
	});
	const glassMat = new THREE.MeshStandardMaterial({ map: pane, emissiveMap: pane, roughness: 0.12, metalness: 0.1, emissive: "#ffd48a", emissiveIntensity: 0.12 });
	const dark = new THREE.MeshStandardMaterial({ color: "#1d1613", roughness: 1 });
	const out = {};
	Object.defineProperty(out, "w", { value: { glassMat } });
	for (const w of WINDOWS) {
		const s = w.side, f = s * HALF_W, i = s * (HALF_W - 0.07), zc = (w.z0 + w.z1) / 2, yc = (w.y0 + w.y1) / 2, wd = w.z0 - w.z1, hg = w.y1 - w.y0;
		const fr = "#f1e8d2", sh = [ "#2f7f78", "#b4502f", "#7b4b8e", "#2f6da0" ][Number(w.id[1]) % 4];
		b.span(f, i, w.y1, w.y1 + 0.09, w.z1 - 0.09, w.z0 + 0.09, fr); b.span(f, s * (HALF_W - 0.16), w.y0 - 0.1, w.y0, w.z1 - 0.12, w.z0 + 0.12, fr);
		b.span(f, i, w.y0, w.y1, w.z0, w.z0 + 0.09, fr); b.span(f, i, w.y0, w.y1, w.z1 - 0.09, w.z1, fr);
		b.span(f, s * (HALF_W - 0.045), w.y0, w.y1, zc - 0.03, zc + 0.03, fr); b.span(f, s * (HALF_W - 0.045), yc - 0.025, yc + 0.025, w.z1, w.z0, fr);
		for (const q of [ -1, 1 ]) {
			const z = q > 0 ? w.z0 + 0.12 : w.z1 - 0.12;
			b.box(0.05, hg + 0.04, wd * 0.46, sh, s * (HALF_W - 0.1 - 0.08), yc, z + q * wd * 0.2, 0, -s * q * 0.42, 0);
		}
		b.span(f, s * (HALF_W - 0.42), w.y1 + 0.16, w.y1 + 0.22, w.z1 - 0.2, w.z0 + 0.2, "#c65a3a");
		const back = new THREE.Mesh(new THREE.PlaneGeometry(wd, hg), dark), glass = new THREE.Mesh(new THREE.PlaneGeometry(wd, hg), glassMat);
		back.position.set(s * (HALF_W - 0.006), yc, zc); glass.position.set(s * (HALF_W - 0.03), yc, zc);
		back.rotation.y = glass.rotation.y = -s * Math.PI / 2;
		const shape = [], r = noise(w.id.charCodeAt(1) * 991);
		// Jagged leftovers round the frame.
		for (let q = 0; q < 14; q++) {
			const a = q / 14 * Math.PI * 2, a2 = (q + 1) / 14 * Math.PI * 2, e = (t, k) => { const c = Math.cos(t), n = Math.sin(t), m = Math.max(Math.abs(c), Math.abs(n)); return [ c / m * wd / 2 * k, n / m * hg / 2 * k, 0 ]; };
			shape.push(...e(a, 1), ...e(a2, 1), ...e((a + a2) / 2, 0.35 + r() * 0.45));
		}
		const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(shape, 3)); g.computeVertexNormals();
		const jag = new THREE.Mesh(g, glassMat.clone()); jag.material.side = THREE.DoubleSide; jag.position.copy(glass.position); jag.rotation.copy(glass.rotation); jag.visible = false;
		root.add(back, glass, jag);
		out[w.id] = { glass, centre: glass.position, side: s, smash() { glass.visible = false; jag.visible = true; }, mend() { glass.visible = true; jag.visible = false; } };
	}
	return out;
}

function gateOf(root, sh, b) {
	const x = HALF_W, { z0, z1, h } = GATE, len = z0 - z1, g = "#2d6b52";
	b.span(x, x + 0.35, 0, h + 0.25, z0 - 0.35, z0, "#e6d6b4"); b.span(x, x + 0.35, 0, h + 0.25, z1, z1 + 0.35, "#e6d6b4");
	b.ball(0.2, "#e6d6b4", x + 0.17, h + 0.4, z0 - 0.17); b.ball(0.2, "#e6d6b4", x + 0.17, h + 0.4, z1 + 0.17);
	sh.span(x + 0.08, x + 0.14, 0.1, h * 0.52, z1 + 0.35, z0 - 0.35, g);
	for (let i = 0; i <= 22; i++) { const z = z1 + 0.42 + (len - 0.84) * i / 22; sh.tube(0.022, 0.022, h - 0.1, g, x + 0.11, h / 2 + 0.05, z); sh.add(new THREE.ConeGeometry(0.045, 0.13, 6), "#d9b13b", x + 0.11, h + 0.05, z); }
	sh.span(x + 0.06, x + 0.16, h - 0.35, h - 0.28, z1 + 0.35, z0 - 0.35, g); sh.span(x + 0.05, x + 0.17, 0.08, 0.16, z1 + 0.35, z0 - 0.35, g);
	const t = canvas(256, 256, c => { c.clearRect(0, 0, 256, 256); c.fillStyle = "#fffaf0"; c.font = `bold 230px ${HAND}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("4", 128, 138); });
	const four = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }));
	four.position.set(x + 0.06, 0.68, (z0 + z1) / 2); four.rotation.y = -Math.PI / 2; root.add(four);
	// Garden behind the gate.
	b.span(x + 4, x + 4.3, 0, 2.6, z1, z0, "#cdb58e");
	b.tube(0.16, 0.1, 2.6, "#6e4d33", x + 2.3, 1.3, -7.3);
	for (const [ dx, y, dz, r ] of [ [ 0, 3.2, 0, 1.05 ], [ -0.8, 2.8, 0.6, 0.75 ], [ 0.7, 2.9, -0.7, 0.8 ], [ -0.2, 3.8, -0.5, 0.75 ] ]) { b.add(new THREE.IcosahedronGeometry(r, 1), dx > 0 ? "#4d7a38" : "#5f8f42", x + 2.3 + dx, y, -7.3 + dz); }
}

function endWall(root, b, done) {
	const w = 9.6, h = END_H, k = 100;
	const tex = (done ? d => painted("end", w, h, k, d) : d => canvas(w * k, h * k, d))((c, W, H) => {
		const r = noise(77);
		if (!done) {
		c.fillStyle = "#e8d9b9"; c.fillRect(0, 0, W, H);
		for (let i = 0; i < 80; i++) { c.globalAlpha = 0.05 + r() * 0.05; c.fillStyle = r() < 0.5 ? "#fff" : "#6b4a34"; c.beginPath(); c.ellipse(r() * W, r() * H, 20 + r() * 90, 14 + r() * 40, r(), 0, 7); c.fill(); }
		c.globalAlpha = 1;
		c.fillStyle = "#a94f3e"; c.fillRect(0, H - 105, W, 105); c.fillStyle = "#fff7e4"; c.fillRect(0, H - 112, W, 7);
		}
		wicketArt(c, W / 2, H - 6, 175, "rgba(255,250,235,.95)");
		c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#b03a2e"; c.font = `bold 190px ${HAND}`;
		c.fillText("6", W * 0.27, H * 0.34); c.fillText("6", W * 0.73, H * 0.34);
		c.fillStyle = "#1f5c86"; c.font = `bold 50px ${HAND}`; c.fillText("GULLY STADIUM", W / 2, H * 0.47);
		c.font = `bold 30px ${HAND}`; c.fillStyle = "#5b3a28"; c.fillText("on the full only", W / 2, H * 0.58);
		c.fillStyle = "#fff7e4"; c.font = `bold 78px ${HAND}`; c.fillText("4", W * 0.27, H - 50); c.fillText("4", W * 0.73, H - 50);
	});
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
	m.position.set(0, h / 2, END_Z + 0.004); m.receiveShadow = true; root.add(m);
	b.span(-9, 9, 0, h, END_Z - 0.4, END_Z, "#d8c6a2"); b.span(-9, 9, h, h + 0.1, END_Z - 0.45, END_Z + 0.05, "#a94f3e");
	// The rest of the neighbourhood.
	const r = noise(31), cs = [ "#c98f6a", "#d8b98a", "#8fb0b5", "#c98482", "#b7a27f", "#7f9f8a" ];
	for (let i = 0; i < 9; i++) { const x = -18 + i * 4.4, hh = 5.5 + r() * 5; b.span(x, x + 4.1, 0, hh, -46 - r() * 4, -38, cs[i % 6]); for (let q = 0; q < 3; q++) { b.span(x + 0.6 + q * 1.1, x + 1.2 + q * 1.1, hh - 2.2, hh - 1.1, -38, -37.95, "#5a4a44"); } }
	b.tube(0.25, 0.16, 6, "#6e4d33", 5.6, 3, -35);
	for (const [ dx, y, dz, q ] of [ [ 0, 6.8, 0, 2 ], [ -1.4, 6.1, 0.4, 1.4 ], [ 1.5, 6.3, -0.4, 1.5 ], [ 0.2, 8.1, 0, 1.3 ] ]) { b.add(new THREE.IcosahedronGeometry(q, 1), dx < 0 ? "#6b9447" : "#55803b", 5.6 + dx, y, -35 + dz); }
}
function backWall(b, root, done) {
	b.span(-HALF_W, HALF_W, 0, 2.6, BACK_Z, BACK_Z + 0.3, "#c9a67a"); b.span(-HALF_W, HALF_W, 2.6, 2.7, BACK_Z - 0.05, BACK_Z + 0.35, "#a94f3e");
	const tex = (done ? d => painted("back", 9, 2.6, 100, d) : d => canvas(900, 260, d))((c, W, H) => {
		if (!done) { const r = noise(55); c.fillStyle = "#7fb0b8"; c.fillRect(0, 0, W, H);
		for (let i = 0; i < 60; i++) { c.globalAlpha = 0.06; c.fillStyle = r() < 0.5 ? "#fff" : "#3a2a22"; c.beginPath(); c.ellipse(r() * W, r() * H, 20 + r() * 70, 12 + r() * 30, r(), 0, 7); c.fill(); }
		c.globalAlpha = 1; c.fillStyle = "#2f6d99"; c.fillRect(0, H - 70, W, 70); }
		sign(c, 60, 40, 250, 100, "#fbf0cf", "#a3282c", [ "HOMEWORK", "FIRST" ], -0.02); sign(c, 620, 50, 210, 90, "#d9b13b", "#3a2115", [ "LOST BALLS", "SOLD HERE" ], 0.02);
		c.fillStyle = "rgba(255,250,235,.9)"; c.font = `bold 44px ${HAND}`; c.fillText("Raju 12*", 370, 80); c.font = `bold 32px ${HAND}`; c.fillText("Me 100 (true)", 360, 128);
	});
	const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); m.position.set(0, 1.3, BACK_Z - 0.01); m.rotation.y = Math.PI; m.receiveShadow = true; root.add(m);
	const r = noise(8), cs = [ "#d8b98a", "#c98482", "#8fb0b5", "#c98f6a" ];
	for (let i = 0; i < 5; i++) { const x = -11 + i * 4.6, h = 4.4 + r() * 3.4; b.span(x, x + 4.3, 0, h, BACK_Z + 4, BACK_Z + 9, cs[i % 4]); b.span(x - 0.05, x + 4.35, h, h + 0.14, BACK_Z + 3.9, BACK_Z + 9, "#efe3c8"); for (let q = 0; q < 2; q++) { b.span(x + 0.7 + q * 1.8, x + 1.6 + q * 1.8, h - 1.9, h - 0.8, BACK_Z + 3.95, BACK_Z + 4, "#5a4a44"); } }
}

function balconies(b, s) {
	const one = (side, z0, z1, y, out, slab, rail) => {
		const f = side * HALF_W, e = side * out;
		b.span(f, e, y - 0.16, y, z1, z0, slab);
		for (const z of [ z0 - 0.3, (z0 + z1) / 2, z1 + 0.3 ]) { b.box(0.7, 0.09, 0.09, slab, side * (HALF_W - 0.35), y - 0.32, z, 0, 0, side * 0.6); }
		s.span(e - side * 0.05, e, y + 0.9, y + 0.97, z1, z0, rail); s.span(f, e, y + 0.9, y + 0.97, z0 - 0.06, z0, rail); s.span(f, e, y + 0.9, y + 0.97, z1, z1 + 0.06, rail);
		const n = Math.round((z0 - z1) / 0.17);
		for (let i = 0; i <= n; i++) { s.tube(0.016, 0.016, 0.92, rail, e - side * 0.025, y + 0.46, z1 + (z0 - z1) * i / n); }
		b.span(f, side * (HALF_W - 0.06), y, y + 2, (z0 + z1) / 2 - 0.95, (z0 + z1) / 2 + 0.95, "#5a3524");
	};
	one(-1, -15.6, -19.4, 3, 3.35, "#e9dcc0", "#b4402e"); one(1, -12.6, -15.6, 3.1, 3.55, "#e9dcc0", "#2d6f84");
	const cloth = (x, y, z, w, h, c) => b.box(0.03, h, w, c, x, y - h / 2, z);
	cloth(3.5, 4.12, -13.2, 0.7, 0.85, "#d8463c"); cloth(3.5, 4.12, -14.1, 0.8, 0.6, "#f2c14b"); cloth(3.5, 4.12, -15, 0.6, 0.95, "#3f79b5");
}

function drainsOf(b) {
	for (const d of DRAINS) {
		b.span(d.x0 - 0.05, d.x0, -0.02, 0.05, d.z1, d.z0, "#8d8172"); b.span(d.x1, d.x1 + 0.06, -0.02, 0.05, d.z1, d.z0, "#8d8172");
		b.span(d.x0, d.x1, -0.01, 0.012, d.z1, d.z0, "#2b2a26");
		b.span(d.x0 + 0.13, d.x1 - 0.13, 0, 0.018, d.z1, d.z0, "#3f5348");
	}
	b.span(-4.48, -3.92, 0, 0.05, -22, -20.4, "#b9ab97");
}

function overhead(root, b) {
	b.tube(0.12, 0.08, 7.8, "#77706a", -3.94, 3.9, -12.24); b.box(1.2, 0.09, 0.09, "#5d4633", -3.94, 7.3, -12.24); b.box(0.36, 0.5, 0.24, "#8c8f8a", -3.72, 5.2, -12.24);
	const mat = new THREE.LineBasicMaterial({ color: "#2a2523" }), pts = [];
	const seg = f => { let p = f(0); for (let i = 1; i <= 18; i++) { const q = f(i / 18); pts.push(...p, ...q); p = q; } };
	for (const w of WIRES) { seg(u => { const x = -HALF_W + 9 * u; return [ x, wireY(w, x), w.z ]; }); }
	// Decorative wires hug the walls, out of the ball's way.
	for (const [ y, x ] of [ [ 7.3, -3.5 ], [ 7.3, -4.3 ], [ 6.9, -4 ] ]) { seg(u => [ x - 0.3 * u, y - 1.1 * Math.sin(Math.PI * u) * 0.6 - u * 0.4, -12.24 + 14 * u ]); seg(u => [ x - 0.2 * u, y - Math.sin(Math.PI * u) * 0.7, -12.24 - 18 * u ]); }
	const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
	root.add(new THREE.LineSegments(g, mat));
	// Kite stuck on the wire. There is always one.
	const kite = new Builder().add(new THREE.CircleGeometry(0.42, 4), "#e23d7c", 0, 0, 0).add(new THREE.CircleGeometry(0.2, 4), "#f7d04a", 0, 0, 0.01).mesh(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
	kite.position.set(2.7, wireY(WIRES[1], 2.7) - 0.2, WIRES[1].z + 0.02); kite.rotation.z = 0.3; root.add(kite);
}

export function washingOf(root, W = WASHING, half = HALF_W, from = "lane") {
	const n = 5, list = [], cs = [ "#f3efe6", "#d8463c", "#3f79b5", "#f2c14b", "#7fae78" ];
	const rope = new THREE.BufferGeometry().setFromPoints([ new THREE.Vector3(-half, W.rope + 0.12, W.z), new THREE.Vector3(-1.2, W.rope - 0.04, W.z), new THREE.Vector3(half, W.rope + 0.2, W.z) ]);
	root.add(new THREE.Line(rope, new THREE.LineBasicMaterial({ color: "#efe6d2" })));
	const step = (W.x1 - W.x0) / n;
	for (let i = 0; i < n; i++) {
		const ready = model(from) && model(from).parts["wash" + i];
		if (ready) { const m = new THREE.Mesh(ready.geo, matte); m.castShadow = m.receiveShadow = true; m.position.set(W.x0 + step * (i + 0.5), W.rope - 0.01, W.z); root.add(m); list.push(m); continue; }
		const b = new Builder(), w = step * 0.86, h = (W.rope - W.y0) * (i % 2 ? 0.82 : 1), c = cs[i];
		if (i % 2 === 0) { b.box(w * 0.62, h, 0.02, c, 0, -h / 2, 0).box(w, h * 0.32, 0.02, c, 0, -h * 0.18, 0); }
		else { b.box(w * 0.8, h * 0.3, 0.02, c, 0, -h * 0.15, 0).box(w * 0.34, h * 0.75, 0.02, c, -w * 0.21, -h * 0.6, 0).box(w * 0.34, h * 0.75, 0.02, c, w * 0.21, -h * 0.6, 0); }
		b.box(0.03, 0.09, 0.04, "#8a5a33", -w * 0.25, 0, 0).box(0.03, 0.09, 0.04, "#8a5a33", w * 0.25, 0, 0);
		const m = b.mesh(matte); m.position.set(W.x0 + step * (i + 0.5), W.rope - 0.01, W.z); root.add(m); list.push(m);
	}
	return list;
}

function plants(b) {
	const r = noise(555);
	const pot = (x, z, s = 1, leaf = "#4f8a3f", bloom = null, y = 0) => {
		b.tube(0.1 * s, 0.15 * s, 0.24 * s, "#b5603c", x, y + 0.12 * s, z); b.tube(0.16 * s, 0.16 * s, 0.04 * s, "#c26d47", x, y + 0.24 * s, z);
		for (let i = 0; i < 9; i++) { const a = r() * 6.3, t = 0.3 + r() * 0.5; b.add(new THREE.ConeGeometry(0.05 * s, 0.34 * s, 4), leaf, x + Math.cos(a) * 0.08 * s, y + 0.38 * s, z + Math.sin(a) * 0.08 * s, Math.sin(a) * t, 0, -Math.cos(a) * t); }
		if (bloom) { for (let i = 0; i < 5; i++) { b.ball(0.035 * s, bloom, x + (r() - 0.5) * 0.24 * s, y + (0.45 + r() * 0.12) * s, z + (r() - 0.5) * 0.24 * s, 1, 6); } }
	};
	for (let i = 0; i < 4; i++) { pot(-4.27, -4.45 - i * 0.42, 1.05, i % 2 ? "#5f9a45" : "#3f7a3a", [ "#e8402f", null, "#f3b52b", "#e86aa0" ][i]); }
	for (let i = 0; i < 4; i++) { pot(-3.5, -16 - i * 0.95, 0.85, "#4f8a3f", [ "#e8402f", "#f3b52b" ][i % 2], 3); }
	pot(4.25, -20.1, 1.1, "#3f7a3a", "#f4e9e0"); pot(-4.2, -21.2, 1.2, "#5f9a45"); pot(4.2, -31.2, 1.4, "#3f7a3a", "#e8402f"); pot(-4.1, -31.6, 1.2, "#4f8a3f");
	// Creeper over the balcony on the right.
	for (let i = 0; i < 26; i++) { b.add(new THREE.IcosahedronGeometry(0.12 + r() * 0.1, 0), r() < 0.5 ? "#4d7a38" : "#6b9a45", 4.42, 5.3 - r() * 1.6, -9.9 - r() * 1.9); }
	// Bench by the off side wall.
	b.span(3.75, 4.35, 0.42, 0.48, -4.4, -2.6, "#8a5a33"); b.span(3.8, 4.3, 0, 0.42, -4.3, -4.2, "#5d3a20"); b.span(3.8, 4.3, 0, 0.42, -2.8, -2.7, "#5d3a20");
	b.round(0.34, 0.1, 0.3, 0.04, "#d8463c", 4.05, 0.53, -3); b.tube(0.05, 0.05, 0.2, "#4aa3c7", 4.1, 0.58, -3.5);
	// Water drum.
	b.tube(0.31, 0.31, 0.92, "#2f6da0", 3.42, 0.46, -21.08, 0, 0, 0, 18); for (const y of [ 0.25, 0.62, 0.9 ]) { b.ring(0.315, 0.018, "#255a86", 3.42, y, -21.08, Math.PI / 2); }
}

function chaiCorner(b) {
	const x = -HALF_W, { z0, z1 } = ALLEYS[0];
	// Side walls of the lane that runs off to the left, and the tea stall in it.
	b.span(x - 9, x - 4, 0, 4.6, z1 - 4, z1 - 0.02, "#c98f6a"); b.span(x - 9, x - 4, 0, 5.4, z0 + 0.02, z0 + 5, "#8fb0b5"); b.span(x - 16, x - 13, 0, 6, z1 - 4, z0 + 5, "#d8b98a");
	b.span(x - 3.4, x - 1.5, 0, 0.95, z1 + 0.05, z1 + 0.95, "#2f7f78"); b.span(x - 3.5, x - 1.4, 0.95, 1.02, z1 + 0.02, z1 + 1.02, "#e6d6b4");
	b.span(x - 3.6, x - 1.2, 2.25, 2.32, z1, z1 + 1.5, "#d8463c"); b.tube(0.03, 0.03, 2.3, "#6f6a62", x - 1.4, 1.15, z1 + 1.3); b.tube(0.03, 0.03, 2.3, "#6f6a62", x - 3.4, 1.15, z1 + 1.3);
	for (let i = 0; i < 6; i++) { b.span(x - 3.6 + i * 0.4, x - 3.4 + i * 0.4, 2.02, 2.25, z1 + 1.49, z1 + 1.52, i % 2 ? "#f3e6c8" : "#d8463c"); }
	b.ball(0.17, "#b9bcbf", x - 2.1, 1.15, z1 + 0.5); for (let i = 0; i < 4; i++) { b.tube(0.03, 0.035, 0.09, "#c9803f", x - 2.6 - i * 0.12, 1.07, z1 + 0.6); }
	b.span(HALF_W + 4, HALF_W + 9, 0, 5, -35, -30.52, "#c98482"); b.span(HALF_W + 4, HALF_W + 9, 0, 4.6, -26.48, -22, "#7f9f8a"); b.span(HALF_W + 12, HALF_W + 14, 0, 5.5, -34, -22, "#d8b98a");
}

// Street bulbs, a string of festival lights, and the light they throw. Off in the daytime.
function lampsOf(root) {
	const group = new THREE.Group(), b = new Builder(), glow = new THREE.MeshBasicMaterial({ color: "#5b564c" }), bulbs = new Builder(), lights = [], halos = [];
	const halo = canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,214,140,1)"); g.addColorStop(0.3, "rgba(255,190,100,.35)"); g.addColorStop(1, "rgba(255,170,80,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
	for (const [ x, y, z, power, wall ] of [ [ -3.05, 5.5, -12.24, 84, -3.9 ], [ 3.75, 4.5, -24.6, 20, HALF_W ], [ 3.7, 4.6, 0.8, 26, HALF_W ] ]) {
		b.tube(0.025, 0.025, Math.abs(wall - x) + 0.1, "#4a4540", (x + wall) / 2, y + 0.24, z, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.24, 0.16, 14, 1, true), "#3e6f63", x, y + 0.17, z);
		bulbs.ball(0.085, "#ffffff", x, y + 0.04, z);
		const l = new THREE.PointLight("#ffbe73", 0, 24, 1.7); l.position.set(x - Math.sign(wall) * 1.9, y - 0.6, z);       // well away from its own wall, or that wall burns white
		 l.userData.power = power; group.add(l); lights.push(l);
		const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.set(x, y, z); h.scale.setScalar(2.1); group.add(h); halos.push(h);
	}
	const small = new Builder(), cs = [ "#ffd46a", "#ff7a5c", "#7fe0c0", "#ff9ed0" ], mat = new THREE.MeshBasicMaterial({ vertexColors: true });
	for (let i = 0; i < 34; i++) { const u = i / 33, x = -4.4 + 8.8 * u; small.ball(0.045, cs[i % 4], x, END_H + 0.02 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.32, END_Z + 0.09, 1, 6); }
	for (let i = 0; i < 26; i++) { const u = i / 25; small.ball(0.045, cs[i % 4], 3.5, 3.95 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.22, -12.6 - 3 * u, 1, 6); }
	const string = small.mesh(mat, { cast: false, receive: false }), bulb = bulbs.mesh(glow, { cast: false, receive: false }); bulb.geometry.deleteAttribute("color");
	group.add(b.mesh(matte), bulb, string); root.add(group);
	return { set(on) { glow.color.set(on > 0.02 ? "#fff1cf" : "#8d877a"); string.visible = on > 0.02; for (const l of lights) { l.visible = on > 0; l.intensity = l.userData.power * on; } for (const h of halos) { h.visible = on > 0.02; h.material.opacity = on; } } };
}
function puddlesOf(root) {
	const g = new THREE.Group(), r = noise(99);
	const sky = canvas(128, 128, c => { const q = c.createLinearGradient(0, 0, 40, 128); q.addColorStop(0, "#dfeaf0"); q.addColorStop(0.55, "#a9c3d0"); q.addColorStop(1, "#6f8d9c"); c.fillStyle = q; c.fillRect(0, 0, 128, 128); });
	for (const [ x, z, a, b ] of PUDDLES) {
		const blob = k => { const s = new THREE.Shape(), n = 14; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, w = k * (0.9 + 0.14 * Math.sin(t * 3 + x) + 0.06 * Math.sin(t * 5 + z)); s[i ? "lineTo" : "moveTo"](Math.cos(t) * a * w, Math.sin(t) * b * w); } const geo = new THREE.ShapeGeometry(s), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / a / 2.4 + 0.5, p.getY(i) / b / 2.4 + 0.5); } return geo; };
		const wet = new THREE.Mesh(blob(1.16), new THREE.MeshBasicMaterial({ color: "#3b332d", transparent: true, opacity: 0.42, depthWrite: false })), water = new THREE.Mesh(blob(1), new THREE.MeshBasicMaterial({ map: sky, transparent: true, opacity: 0.88, depthWrite: false }));
		wet.position.set(x, 0.006, z); water.position.set(x, 0.009, z); wet.rotation.x = water.rotation.x = -Math.PI / 2; wet.renderOrder = 1; water.renderOrder = 2; g.add(wet, water); r();
	}
	g.visible = false; root.add(g); return g;
}
