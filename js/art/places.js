// The other places. Each one gives the same things as the lane (see buildLane): root, setPlace, update, anchors, windows ...
// Sizes come from sim/sites.js. The sculpted parts come from models/<place>.glb; without them, plain boxes stand there.
import * as THREE from "three";
import { SITES, STAIRS } from "../sim/sites.js";
import { model, picture } from "./models.js";
import { Builder, HAND, canvas, matte, noise, satin } from "./kit.js";
import { painted, pitchChalk, sign, swingWashing, washingOf, wicketArt } from "./lane.js";

export const PLACE_FILES = { terrace: [ "terrace", "tex/terrace-ground", "tex/terrace-end", "tex/terrace-edge" ], beach: [ "beach", "tex/beach-ground" ], maidan: [ "maidan", "tex/maidan-ground" ] };
const Z0 = 6.5, Z1 = -32, LONG = Z0 - Z1, V3 = THREE.Vector3;
export const have = id => !!model(id) && PLACE_FILES[id].every(n => !n.startsWith("tex/") || picture(n.slice(4)));
export const leafy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
export function sculpted(root, id, far, own = []) {
	const kinds = { solid: matte, metal: satin, leaves: leafy, trim: matte, town: matte, townmetal: satin, townleaves: leafy, townwall: matte };
	for (const [ n, p ] of Object.entries(model(id).parts)) { const k = n.replace(/\d+$/, ""); if (k === "wash" || own.includes(k)) { continue; } const m = new THREE.Mesh(p.geo, kinds[k]); m.castShadow = m.receiveShadow = !far.includes(k); m.name = id + ":" + n; root.add(m); }
}
// A flat floor made of pieces, so that it can have a hole. The picture runs over the whole of it.
export function floor(root, map, half, pieces, y = 0) {
	const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.96 });
	for (const [ x0, x1, z0, z1 ] of pieces) {
		const g = new THREE.PlaneGeometry(x1 - x0, z0 - z1), uv = g.attributes.uv; for (let i = 0; i < 4; i++) { const z = z0 - uv.getY(i) * (z0 - z1); uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0) + half) / (2 * half), (Z0 - z) / LONG); }
		const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; root.add(m);
	}
}
export function plain(root, S) { const b = new Builder(); for (const o of S.boxes) { b.span(o.x0, o.x1, o.y0, o.y1, o.z0, o.z1, { edge: "#e2c795", end: "#9fd0c8", tank: "#2a2f35", coop: "#3f9a94", bench: "#7f8f4a", pots: "#5b9440", dune: "#dcb988", canoe: "#2f8f7a", crates: "#b08050", castle: "#c9a06c", trunk: "#7a5236", crown: "#5f8a3c", roller: "#a59c8e", bags: "#2f6da0" }[o.tag] || "#b9a78e"); } root.add(b.mesh(matte)); }

// ---- kites: many small ones far away in the sky, and one that is cut and sails over the game ----
function kiteShape(a, b) {
	const g = (pts, c) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); q.computeVertexNormals(); return [ q, c ]; };
	const B = new Builder(); for (const [ q, c ] of [ g([ 0, 0.5, 0, -0.5, 0, 0, 0, 0, 0.04 ], a), g([ 0, 0.5, 0, 0, 0, 0.04, 0.5, 0, 0 ], a), g([ -0.5, 0, 0, 0, -0.5, 0, 0, 0, 0.04 ], b), g([ 0, 0, 0.04, 0, -0.5, 0, 0.5, 0, 0 ], b), g([ 0, -0.45, 0, -0.12, -0.68, 0, 0.12, -0.68, 0 ], a) ]) { B.add(q, c); }
	return B.geometry();
}
const paper = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: "#ffffff", emissiveIntensity: 0.08, fog: false });
function kites(root, n) {
	const pairs = [ [ "#e23d7c", "#f7d04a" ], [ "#2f7fc4", "#f6ecd2" ], [ "#5aa845", "#e8402f" ], [ "#f39a1d", "#7b4b8e" ] ], r = noise(71), o = new THREE.Object3D(), all = pairs.map(p => { const m = new THREE.InstancedMesh(kiteShape(...p), paper, Math.ceil(n / 4)); m.frustumCulled = false; root.add(m); return m; });
	const at = Array.from({ length: n }, (_, i) => ({ x: (r() - 0.5) * 74, y: 7 + r() * 17, z: -44 - r() * 50, s: 1.5 + r() * 1.3, a: r() * 6, v: 0.4 + r() * 0.7, i }));
	return t => { for (const k of at) { const w = t * k.v + k.a; o.position.set(k.x + Math.sin(w) * 1.6 + Math.sin(w * 0.37) * 2.4, k.y + Math.sin(w * 1.9) * 0.7, k.z); o.rotation.set(-0.35, 0, Math.sin(w * 1.3) * 0.5 + Math.sin(w * 0.37) * 0.5); o.scale.setScalar(k.s); o.updateMatrix(); all[k.i % 4].setMatrixAt(k.i >> 2, o.matrix); } for (const m of all) { m.instanceMatrix.needsUpdate = true; } };
}
function cutKite(root) {
	const g = new THREE.Group(), m = new THREE.Mesh(kiteShape("#e8402f", "#fff6d8"), paper), n = 16, pos = new Float32Array(n * 3), line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: "#fff6e0" }));
	m.scale.setScalar(0.95); m.castShadow = true; line.frustumCulled = false; g.add(m, line); g.visible = false; root.add(g);
	return (T, t) => {
		g.visible = !!T; if (!T) { return; }
		m.position.set(T.x, T.y, T.zz ?? T.z); m.rotation.set(-0.5 + Math.sin(t * 3.1) * 0.3, Math.sin(t * 1.7) * 0.5, T.s * -0.6 + Math.sin(t * 4.3) * 0.45);
		for (let i = 0; i < n; i++) { const u = i / (n - 1); pos[i * 3] = T.x - T.s * u * 3.4; pos[i * 3 + 1] = Math.max(0.03, T.y - 0.4 * u - u * u * (T.y - 0.2) + Math.sin(t * 5 + u * 9) * 0.07); pos[i * 3 + 2] = m.position.z + Math.sin(u * 5 + t * 2) * 0.24 * u; }
		line.geometry.attributes.position.needsUpdate = true;
	};
}
// ---- birds: one flock that turns in the sky. A ball on the pigeon house sends more of them up. ----
const PIGEON = { body: "#8d97a3", head: "#4d6a6a", tail: "#5a626e", wing: "#aab3bd", size: 1.25, flap: 1, at: [ -3, 7.4, -42 ], wide: 1.5, pace: 0.55 };
export function flock(root, n, home, look = PIGEON) {
	const body = new Builder().ball(0.066, look.body, 0, 0, 0, [ 0.8, 0.75, 2.1 ], 8).ball(0.05, look.head, 0, 0.03, -0.17, 1, 6).box(0.09, 0.012, 0.14, look.tail, 0, 0, 0.2).geometry();
	const wing = s => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([ 0, 0, -0.12, s * 0.34, 0, -0.04, 0, 0, 0.13, s * 0.34, 0, -0.04, s * 0.25, 0, 0.12, 0, 0, 0.13 ], 3)); g.computeVertexNormals(); return new Builder().add(g, look.wing).geometry(); };
	const mats = [ matte, leafy, leafy ], all = [ body, wing(-1), wing(1) ].map((g, i) => { const m = new THREE.InstancedMesh(g, mats[i], n); m.frustumCulled = false; root.add(m); return m; });
	const o = new THREE.Object3D(), w = new THREE.Object3D(), M = new THREE.Matrix4(), r = noise(17), me = Array.from({ length: n }, () => ({ a: r() * 0.9, rad: 9 + r() * 3.4, h: r() * 1.8, f: 9 + r() * 4, d: r() * 0.7, sx: r() - 0.5, sz: r() - 0.5 })), p = new V3(), q = new V3(), up = new V3(...(home || [ 0, 0, 0 ]));
	const path = (k, t, out) => { const a = t * look.pace + k.a, c = look.at; return out.set(c[0] + Math.cos(a) * k.rad * look.wide, c[1] + k.h + Math.sin(a * 2) * 1.3, c[2] + Math.sin(a) * k.rad); };
	let burst = -99;
	return {
		scare(t) { burst = t; },
		update(t) {
			const T = t - burst;
			me.forEach((k, i) => {
				path(k, t, p); path(k, t + 0.05, q);
				if (T < 4.5) { const u = Math.max(0, Math.min(1, (T - k.d * 0.5) / 3.6)), e = u * u * (3 - 2 * u), from = u2 => new V3(up.x + k.sx * 2 - 5 * u2 + k.sx * 6 * u2, up.y + 6 * u2 + k.h * u2 * 2, up.z + k.sz * 3.4 - 9 * u2); q.copy(p); p.lerpVectors(from(u), p, e * e); const e2 = Math.min(1, u + 0.02); q.lerpVectors(from(e2), q, e2 ** 2 * (3 - 2 * e2) ** 2); o.visible = u > 0; }
				o.position.copy(p); o.lookAt(p.x * 2 - q.x, p.y * 2 - q.y, p.z * 2 - q.z); o.scale.setScalar(look.size); o.updateMatrix(); all[0].setMatrixAt(i, o.matrix);
				const fl = Math.sin(t * k.f * (T < 3 ? 2.2 : 1) * 1.6 * (0.4 + 0.6 * look.flap) + i) * 0.85 * look.flap + 0.15; for (const s of [ -1, 1 ]) { w.position.set(s * 0.05, 0.03, -0.02); w.rotation.set(0, 0, s * fl); w.updateMatrix(); all[s < 0 ? 1 : 2].setMatrixAt(i, M.multiplyMatrices(o.matrix, w.matrix)); }
			});
			for (const m of all) { m.instanceMatrix.needsUpdate = true; }
		}
	};
}

function buildTerrace() {
	const S = SITES.terrace, H = S.half, root = new THREE.Group(), done = have("terrace"), k = 100, end = S.boxes.find(b => b.tag === "end").y1, edge = S.boxes[0].y1; root.name = "terrace"; root.userData.done = done;
	// floor
	const chalks = (c, k2) => { const r = noise(4242), px = x => (x + H) * k2, pz = z => (z - Z1) * k2; const chalk = pitchChalk(c, px, pz, k2, r, H - 0.3);
		// Arrows at the stairs, with the number that everybody agreed on, and the word for the edge.
		c.fillStyle = "#fffaf0"; c.globalAlpha = 0.9; c.font = `bold ${k2 * 0.95}px ${HAND}`; c.save(); c.translate(px(STAIRS.x1 + 0.55), pz((STAIRS.z0 + STAIRS.z1) / 2)); c.scale(1, 1.5); c.fillText("4", 0, 0); c.restore();
		c.font = `bold ${k2 * 0.42}px ${HAND}`; for (const [ z, s ] of [ [ -19.2, 1 ], [ -26, 1 ], [ -19.2, -1 ] ]) { c.save(); c.translate(px(s * (H - 0.5)), pz(z)); c.rotate(-s * Math.PI / 2); c.fillText("OUT", 0, 0); c.restore(); } c.globalAlpha = 1;
		for (let i = 0; i < 6; i++) { chalk(-1.2, -27 - i * 0.5, -0.7, -27 - i * 0.5); } };
	const map = done ? painted("terrace-ground", 2 * H, LONG, k, c => chalks(c, k)) : canvas(2 * H * 52, LONG * 52, (c, w, h) => { c.fillStyle = "#b88a6e"; c.fillRect(0, 0, w, h); chalks(c, 52); });
	floor(root, map, H, [ [ -H, H, Z0, STAIRS.z0 ], [ STAIRS.x1, H, STAIRS.z0, STAIRS.z1 ], [ -H, H, STAIRS.z1, Z1 ] ]);
	// the wall at the far end
	const face = (c, w, h) => {
		if (!done) { c.fillStyle = "#9fd0c8"; c.fillRect(0, 0, w, h); }
		wicketArt(c, w * 0.46, h - 6, 170, "rgba(255,250,235,.95)"); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#b03a2e"; c.font = `bold 175px ${HAND}`; c.fillText("6", w * 0.13, h * 0.3); c.fillText("6", w * 0.7, h * 0.3);
		c.fillStyle = "#1f4f63"; c.font = `bold 46px ${HAND}`; c.fillText("TERRACE STADIUM", w * 0.415, h * 0.2); c.font = `bold 26px ${HAND}`; c.fillStyle = "#3b2a22"; c.fillText("lost balls stay lost", w * 0.415, h * 0.29);
		c.fillStyle = "#fff7e4"; c.font = `bold 78px ${HAND}`; c.fillText("4", w * 0.16, h - 52); c.fillText("4", w * 0.66, h - 52); sign(c, w * 0.035, h * 0.5, 100, 56, "#fbf0cf", "#7a2348", [ "NO SPITTING", "NO SIXES" ], -0.03);
	};
	const wall = new THREE.Mesh(new THREE.PlaneGeometry(2 * H, end), new THREE.MeshStandardMaterial({ map: done ? painted("terrace-end", 2 * H, end, k, face) : canvas(2 * H * k, end * k, face), roughness: 0.94 })); wall.position.set(0, end / 2, Z1 + 0.004); wall.receiveShadow = true; root.add(wall);
	if (done) {
		sculpted(root, "terrace", [ "town", "townmetal" ]);
		// The low wall: painted plaster, with the holes of the lattice cut out.
		const step = LONG / 14, holes = (c, w, h) => { for (let i = 0; i < 4; i++) { c.clearRect(((i + 0.5) * step - 0.78) * w / (4 * step), (edge - 0.9) * h / edge, 1.56 * w / (4 * step), 0.54 * h / edge); } };
		const tex = painted("terrace-edge", 4 * step, edge, k, holes); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 14 / 4;
		const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, alphaTest: 0.5, side: THREE.DoubleSide });
		for (const s of [ -1, 1 ]) { for (const x of [ H, H + 0.24 ]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(LONG, edge), mat); m.position.set(s * x, edge / 2, (Z0 + Z1) / 2); m.rotation.y = Math.PI / 2; m.castShadow = x > H; m.receiveShadow = true; root.add(m); } }
	} else { plain(root, S); const b = new Builder(), r = noise(5); for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 120, z = -40 - r() * 60, h = 8 + r() * 5; b.span(x - 4, x + 4, -11, h - 10, z - 4, z + 4, [ "#c98f6a", "#d8b98a", "#8fb0b5", "#c98482" ][i % 4]); } root.add(b.mesh(matte, { cast: false })); }
	const rear = new THREE.Mesh(new THREE.PlaneGeometry(2 * H, edge - 0.07), new THREE.MeshStandardMaterial({ map: (done ? d => painted("terrace-edge", 11, edge, k, d) : d => canvas(1100, 115, d))((c, w, h) => { c.font = `bold 44px ${HAND}`; c.fillStyle = "#1f4f63"; c.textBaseline = "middle"; c.fillText("no runs behind", 90, h * 0.42); c.fillStyle = "#a3282c"; c.fillText("Chhotu + Pinky 31 not out", 520, h * 0.36); c.font = `bold 26px ${HAND}`; c.fillText("(very true)", 640, h * 0.72); }), roughness: 0.94, emissive: "#6a5038", emissiveIntensity: 0.35 })); rear.position.set(0, (edge - 0.07) / 2, Z0 - 0.004); rear.rotation.y = Math.PI; rear.receiveShadow = true; root.add(rear);
	// The board on the pigeon house.
	const b = S.boxes.find(o => o.tag === "coop"), board = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), new THREE.MeshStandardMaterial({ map: canvas(330, 126, (c, w, h) => sign(c, 0, 0, w, h, "#fbf0cf", "#1f5c86", [ "40 PIGEONS", "asleep. mostly." ])), roughness: 0.9 })); board.position.set(b.x0 - 0.03, 1.2, (b.z0 + b.z1) / 2); board.rotation.y = -Math.PI / 2; root.add(board);
	const street = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshStandardMaterial({ color: "#b9a184", roughness: 1 })); street.rotation.x = -Math.PI / 2; street.position.set(0, -11, -30); root.add(street);
	const washing = washingOf(root, S.washing, H, "terrace"), sky = kites(root, 16), cut = cutKite(root), birds = flock(root, 18, [ 4.3, 1.7, -9.2 ]); let now = 0;
	return {
		root, windows: {}, setPlace() {}, breakWindow() {}, mendWindows() {},
		anchors: { aunty: new V3(-6.25, 0.17, -15.8), washing: new V3(-1, 2.3, S.washing.z), endWall: new V3(0, 2.6, Z1) },
		update(t, still, game) { now = t; if (!still) { swingWashing(washing, t, 2.4); } sky(still ? 0 : t); birds.update(still ? 0 : t); cut(game && game.phase === "traffic" && game.traffic && game.traffic.kind === "kite" ? game.traffic : null, t); },
		hitWashing(t) { washing.forEach(w => { w.userData.hitAt = t; }); },
		onEvent(e) { if (e.type === "coop") { birds.scare(now); } }
	};
}
export { buildTerrace };
