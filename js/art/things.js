// Cow, dog, scooters, stumps, bat and ball. Every maker returns { root, ... } with its
// origin on the ground and its front pointing to minus z.
import * as THREE from "three";
import { Builder, HAND, canvas, matte, satin } from "./kit.js";
import { model } from "./models.js";

// One sculpted part from models/things.glb, or null. `tint` paints the white parts.
const tints = new Map();
function cut(name, base = matte, tint = null) {
	const p = model("things") && model("things").parts[name]; if (!p) { return null; }
	let mat = base; if (tint) { const k = (base === satin) + tint; mat = tints.get(k); if (!mat) { mat = base.clone(); mat.color.set(tint); tints.set(k, mat); } }
	const m = new THREE.Mesh(p.geo, mat); m.castShadow = m.receiveShadow = true; m.name = name; return m;
}
const joint = (root, mesh, x, y, z, turn = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (turn) { mesh.rotation.y = turn; } g.add(mesh); root.add(g); return g; };

const legs = (root, list, r, h, colour, foot) => list.map(([ x, z ]) => {
	const g = new THREE.Group(); g.position.set(x, h, z);
	g.add(new Builder().tube(r * 0.75, r, h, colour, 0, -h / 2, 0).tube(r * 0.95, r * 0.85, h * 0.12, foot, 0, -h * 0.94, 0).mesh(matte)); root.add(g); return g;
});

// 1.9 m long, 1.35 m high.
export function cow() {
	const root = new THREE.Group(), b = new Builder(), w = "#f3eadb", p = "#8a5a3c";
	const move = (head, tail, L) => ({ root, anchors: { head }, update(t, walking, surprised = 0) {
		tail.rotation.z = Math.sin(t * 2.3) * 0.4; head.rotation.x = Math.sin(t * 0.8) * 0.12 - surprised * 0.5; head.rotation.z = Math.sin(t * 5) * 0.03;
		L.forEach((l, i) => { l.rotation.x = walking ? Math.sin(t * 5 + (i % 3 ? Math.PI : 0)) * 0.3 : l.rotation.x * 0.9; });
	} });
	const trunk = cut("cow");
	if (trunk) { root.add(trunk); return move(joint(root, cut("cowHead"), 0, 1.18, -0.72), joint(root, cut("cowTail"), 0, 1.14, 0.76), [ [ -0.17, -0.42 ], [ 0.17, -0.42 ], [ -0.17, 0.52 ], [ 0.17, 0.52 ] ].map(([ x, z ], i) => joint(root, cut(i < 2 ? "cowFront" : "cowHind"), x, 0.68, z))); }
	b.round(0.62, 0.62, 1.25, 0.27, w, 0, 0.92, 0.05).round(0.5, 0.36, 0.5, 0.17, w, 0, 1.12, -0.42);
	b.ball(0.3, p, 0.2, 1.05, 0.25, [ 0.55, 0.8, 1.1 ]).ball(0.26, p, -0.21, 0.98, -0.12, [ 0.5, 0.9, 1 ]).ball(0.2, p, 0.1, 1.2, 0.5, [ 0.9, 0.35, 0.8 ]);
	b.round(0.16, 0.14, 0.2, 0.06, "#e8b7a4", 0, 0.6, 0.38);
	root.add(b.mesh(matte));
	const h = new Builder();
	h.round(0.26, 0.3, 0.42, 0.11, w, 0, 0, -0.12).round(0.22, 0.18, 0.2, 0.08, "#e8b7a4", 0, -0.08, -0.35).round(0.24, 0.32, 0.34, 0.12, w, 0, -0.06, 0.12, -0.5);
	for (const s of [ -1, 1 ]) { h.ball(0.035, "#1c1411", s * 0.115, 0.05, -0.2, 1, 8).ball(0.09, p, s * 0.2, 0.06, -0.02, [ 1.3, 0.55, 0.6 ], 8).add(new THREE.ConeGeometry(0.035, 0.24, 7), "#5d4a3a", s * 0.12, 0.23, -0.02, 0, 0, -s * 0.55).ball(0.02, "#5b3a30", s * 0.05, -0.05, -0.45, 1, 6); }
	h.ring(0.17, 0.02, "#d8463c", 0, -0.18, 0.12, 1.1).ball(0.05, "#d9b13b", 0, -0.34, 0.02, 1, 8);
	const head = new THREE.Group(); head.add(h.mesh(matte)); head.position.set(0, 1.18, -0.72); root.add(head);
	const tail = new THREE.Group(); tail.position.set(0, 1.1, 0.68); tail.add(new Builder().tube(0.02, 0.028, 0.6, w, 0, -0.28, 0.03).ball(0.06, "#3a2a22", 0, -0.62, 0.03, [ 0.8, 1.6, 0.8 ], 8).mesh(matte)); root.add(tail);
	const L = legs(root, [ [ -0.19, -0.42 ], [ 0.19, -0.42 ], [ -0.19, 0.5 ], [ 0.19, 0.5 ] ], 0.075, 0.68, w, "#3b2d26");
	return move(head, tail, L);
}
// 0.75 m long, 0.55 m high.
export function dog() {
	const root = new THREE.Group(), c = "#c8823f", w = "#f4e6cd", trunk = cut("dog");
	const move = (head, tail, L) => {
		const prize = ball(); prize.position.set(0, -0.06, -0.2); prize.visible = false; head.add(prize);
		return { root, anchors: { mouth: prize }, update(t, moving, has) { L.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 22 + (i < 2 ? 0 : 2.4)) * 0.8 : 0; }); tail.rotation.z = Math.sin(t * 18) * 0.6; root.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.06 : 0; prize.visible = !!has; } };
	};
	if (trunk) { root.add(trunk); return move(joint(root, cut("dogHead"), 0, 0.54, -0.28), joint(root, cut("dogTail"), 0, 0.44, 0.25), [ [ -0.065, -0.14 ], [ 0.065, -0.14 ], [ -0.07, 0.19 ], [ 0.07, 0.19 ] ].map(([ x, z ]) => joint(root, cut("dogLeg"), x, 0.3, z))); }
	root.add(new Builder().round(0.2, 0.22, 0.5, 0.09, c, 0, 0.38, 0.03).round(0.17, 0.16, 0.22, 0.07, w, 0, 0.33, -0.16).mesh(matte));
	const head = new THREE.Group(); head.position.set(0, 0.54, -0.28);
	const h = new Builder().round(0.19, 0.18, 0.2, 0.08, c, 0, 0, 0).round(0.1, 0.09, 0.14, 0.04, w, 0, -0.03, -0.14).ball(0.025, "#1c1411", 0, 0.0, -0.21, 1, 6);
	for (const s of [ -1, 1 ]) { h.ball(0.018, "#1c1411", s * 0.055, 0.035, -0.1, 1, 6).add(new THREE.ConeGeometry(0.045, 0.12, 5), "#8f5526", s * 0.075, 0.12, 0.02, 0.2, 0, -s * 0.25); }
	head.add(h.mesh(matte)); root.add(head);
	const tail = new THREE.Group(); tail.position.set(0, 0.45, 0.27); tail.add(new Builder().tube(0.03, 0.018, 0.26, c, 0, 0.12, 0.03, 0.3).mesh(matte)); root.add(tail);
	const L = legs(root, [ [ -0.07, -0.15 ], [ 0.07, -0.15 ], [ -0.07, 0.2 ], [ 0.07, 0.2 ] ], 0.03, 0.3, c, w);
	return move(head, tail, L);
}
// 1.7 m long, 1.05 m high. No real make: a plain round family scooter.
export function scooter(colour = "#4aa39b") {
	const root = new THREE.Group(), b = new Builder(), d = "#2a2624", m = "#c9ccca", wheels = [];
	const roll = () => ({ root, anchors: { seat: new THREE.Vector3(0, 0.02, 0.3), headlight: new THREE.Vector3(0, 0.98, -0.5) }, update(dist) { wheels.forEach(w => { w.rotation.x = -dist / 0.22; }); } });
	const shell = cut("scooter", satin, colour);
	if (shell) { root.add(shell, cut("scooterBits", satin)); for (const z of [ -0.62, 0.55 ]) { wheels.push(joint(root, cut("wheel", satin), 0, 0.22, z)); } return roll(); }
	b.round(0.36, 0.42, 0.72, 0.16, colour, 0, 0.5, 0.42).ball(0.24, colour, 0.15, 0.45, 0.45, [ 0.55, 0.85, 1.25 ]).ball(0.24, colour, -0.15, 0.45, 0.45, [ 0.55, 0.85, 1.25 ]);
	b.round(0.3, 0.12, 0.72, 0.05, "#5b3420", 0, 0.76, 0.33).round(0.34, 0.06, 0.55, 0.02, colour, 0, 0.27, -0.16);
	b.round(0.42, 0.62, 0.08, 0.03, colour, 0, 0.55, -0.46, 0.22).round(0.18, 0.14, 0.4, 0.06, colour, 0, 0.43, -0.62);
	b.tube(0.03, 0.03, 0.5, m, 0, 0.83, -0.44, 0.22).round(0.22, 0.17, 0.16, 0.06, colour, 0, 0.98, -0.4).tube(0.075, 0.075, 0.03, "#fff3c9", 0, 0.98, -0.49, Math.PI / 2).tube(0.02, 0.02, 0.62, m, 0, 1, -0.36, 0, 0, Math.PI / 2);
	for (const s of [ -1, 1 ]) { b.pill(0.026, 0.08, d, s * 0.29, 1, -0.36, 0, 0, Math.PI / 2).tube(0.008, 0.008, 0.2, m, s * 0.24, 1.1, -0.36, 0, 0, -s * 0.4).ball(0.05, m, s * 0.29, 1.2, -0.36, [ 1, 0.75, 0.3 ], 8); }
	b.box(0.16, 0.1, 0.02, "#f7d04a", 0, 0.42, 0.8).ball(0.04, "#d8312a", 0, 0.58, 0.79, [ 1.4, 1, 0.5 ], 8);
	root.add(b.mesh(satin));
	for (const z of [ -0.62, 0.55 ]) { const w = new THREE.Group(); w.position.set(0, 0.22, z); w.add(new Builder().add(new THREE.TorusGeometry(0.17, 0.055, 8, 18), d, 0, 0, 0, 0, Math.PI / 2).tube(0.11, 0.11, 0.07, m, 0, 0, 0, 0, 0, Math.PI / 2).box(0.075, 0.18, 0.03, "#8a8d8a", 0, 0, 0).mesh(satin)); root.add(w); wheels.push(w); }
	return roll();
}

// Wickets of the lane: three bricks, or a plastic chair. smash() knocks them over.
export function stumps(kind) {
	const root = new THREE.Group(), parts = [];
	const part = (g, x, y, z) => { g.position.set(x, y, z); g.userData.home = g.position.clone(); root.add(g); parts.push(g); return g; };
	const chair = kind === "chair" && cut("chair", satin);
	if (chair) { part(chair, 0, 0.4, 0); }
	else if (kind === "chair") {
		const b = new Builder(), c = "#c8372d", y0 = -0.4;
		for (const [ x, z ] of [ [ -0.19, -0.16 ], [ 0.19, -0.16 ], [ -0.19, 0.18 ], [ 0.19, 0.18 ] ]) { b.box(0.045, 0.42, 0.045, c, x, y0 + 0.21, z); }
		b.round(0.46, 0.045, 0.42, 0.02, c, 0, y0 + 0.43, 0); b.round(0.46, 0.07, 0.04, 0.02, c, 0, y0 + 0.77, 0.19).box(0.045, 0.36, 0.04, c, -0.205, y0 + 0.6, 0.19).box(0.045, 0.36, 0.04, c, 0.205, y0 + 0.6, 0.19);
		for (let i = -1; i <= 1; i++) { b.box(0.06, 0.32, 0.025, "#dd4c40", i * 0.11, y0 + 0.6, 0.19); }
		b.box(0.05, 0.2, 0.03, c, -0.21, y0 + 0.55, 0.05).box(0.05, 0.2, 0.03, c, 0.21, y0 + 0.55, 0.05).box(0.05, 0.03, 0.34, c, -0.21, y0 + 0.65, 0.05).box(0.05, 0.03, 0.34, c, 0.21, y0 + 0.65, 0.05);
		part(b.mesh(satin), 0, 0.4, 0);
	} else {
		const cs = [ "#b5563a", "#a84b33", "#bf6244" ];
		for (let i = 0; i < 3; i++) { for (let q = 0; q < 2; q++) { const real = cut("brick" + (i + q) % 3); if (real) { part(real, (q - 0.5) * 0.19, 0.11 + i * 0.207, 0); continue; } part(new Builder().round(0.18, 0.2, 0.1, 0.012, cs[(i + q) % 3], 0, 0, 0).box(0.1, 0.06, 0.004, "#8e3f2a", 0, 0, -0.05).mesh(matte), (q - 0.5) * 0.19, 0.11 + i * 0.21, 0); } }
	}
	let t = -1, dir = 1;
	return { root, half: kind === "chair" ? 0.23 : 0.19, smash(d = 1) { t = 0; dir = d; }, reset() { t = -1; parts.forEach(p => { p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); }); }, update(dt) {
		if (t < 0 || t > 1.2) { return; }
		t += dt;
		parts.forEach((p, i) => {
			const h = p.userData.home;
			if (kind === "chair") { const k = Math.min(1, t * 2.6); p.rotation.set(dir * k * 1.45, k * 0.3, k * 0.12); p.position.set(0, 0.4 - k * 0.14 + Math.sin(k * 3.14) * 0.12, dir * k * 0.5); }
			else { const v = 1.2 + (i % 3) * 0.5, y = h.y + (2 + i * 0.35) * t - 6.5 * t * t; if (y > 0.055) { p.position.set(h.x * (1 + t * 3) + (i % 2 ? 0.3 : -0.3) * t, y, dir * v * t); p.rotation.set(t * (4 + i), t * 3, t * (i % 2 ? 4 : -4)); } else { p.position.y = 0.055; p.rotation.x = Math.PI / 2; } }
		});
	} };
}
// 0.8 m long. Origin is where the hands meet; the blade points down (minus y). Sweet spot is 0.47 m below.
// One word painted flat on the ground.
export function word(text, colour) {
	const t = canvas(256, 96, c => { c.font = `bold 78px ${HAND}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 13; c.lineJoin = "round"; c.strokeStyle = "rgba(38,24,15,.85)"; c.strokeText(text, 128, 52, 236); c.fillStyle = colour; c.fillText(text, 128, 52, 236); });
	const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.375), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.name = "word:" + text; return m;
}
export const SWEET = 0.47;
export function bat({ blade = "#e6c48f", grip = "#2d6fb0", mark = "#d8463c" } = {}) {
	const real = cut("batBlade", satin, blade);
	if (real) { const g = new THREE.Group(); g.name = "bat"; g.add(real, cut("batGrip", matte, grip), cut("batMark", satin, mark), cut("batInk")); return g; }
	const shade = "#" + new THREE.Color(blade).multiplyScalar(0.82).getHexString();
	const b = new Builder();
	b.tube(0.017, 0.017, 0.3, grip, 0, -0.03, 0).ball(0.022, grip, 0, 0.12, 0, 1, 8);
	b.round(0.105, 0.46, 0.04, 0.014, blade, 0, -0.42, 0).round(0.06, 0.4, 0.03, 0.012, shade, 0, -0.42, 0.02).round(0.107, 0.05, 0.042, 0.01, mark, 0, -0.31, 0).box(0.02, 0.18, 0.002, "#8a5a33", 0.025, -0.46, -0.021);
	const m = b.mesh(satin); m.name = "bat"; return m;
}
export function ball(r = 0.036) {
	const b = new Builder().ball(r, "#eaff3d", 0, 0, 0, 1, 16).ring(r * 0.97, r * 0.17, "#ff4a2b", 0, 0, 0).ring(r * 0.97, r * 0.12, "#ff4a2b", 0, 0, 0, Math.PI / 2);
	const m = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: "#9db324", emissiveIntensity: 0.35 })); m.name = "ball";
	// A thin dark rim, so the ball stands out against pale ground and bright walls.
	const rim = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 16, 12), new THREE.MeshBasicMaterial({ color: "#26180f", side: THREE.BackSide })); rim.name = "rim"; m.add(rim);
	return m;
}
