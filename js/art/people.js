// People as simple jointed figures. A pose only says where the hips, hands and feet are;
// the elbows and knees are worked out here. Local axes: forward is minus z, right is plus x.
// Stage 2 can swap this file for rigged models: keep person(kind) and setPose(pose) the same.
import * as THREE from "three";
import { Builder, matte } from "./kit.js";
import { POSES } from "./poses.js";
export { POSES, clueOver, mirror, stride } from "./poses.js";

export const CAST = {
	batter: { h: 1.42, skin: "#a9714b", hair: "#1d1512", shirt: "#f4efe2", stripe: "#e2572b", shorts: "#2f4f86", shoe: "#f1efe8", style: "messy" },
	partner: { h: 1.3, skin: "#8c5a3a", hair: "#17110f", shirt: "#7fb04e", stripe: "#f4efe2", shorts: "#5a4636", shoe: "#3a6ea5", style: "short" },
	fast: { h: 1.74, skin: "#9a6442", hair: "#1a1310", shirt: "#d5352f", stripe: "#f7d04a", shorts: "#262b38", shoe: "#f7f3ea", style: "band", trousers: true },
	spin: { h: 1.68, skin: "#b17a52", hair: "#8f8b86", shirt: "#f6f3ec", stripe: "#f6f3ec", shorts: "#6c5842", shoe: "#33251c", style: "uncle", vest: true, trousers: true },
	mystery: { h: 1.16, skin: "#b98258", hair: "#221813", shirt: "#8a4fa3", stripe: "#f7d04a", shorts: "#e0a243", shoe: "#d8463c", style: "cap" },
	didi: { h: 1.64, skin: "#a9714b", hair: "#17100e", shirt: "#1f8a86", stripe: "#f7d04a", shorts: "#26324a", shoe: "#f7f3ea", style: "pony", trousers: true },
	keeper: { h: 1.2, skin: "#a56c46", hair: "#1c1411", shirt: "#f2c14b", stripe: "#3f79b5", shorts: "#4c6e52", shoe: "#efe9dc", style: "short" },
	Pinky: { h: 1.32, skin: "#b57d55", hair: "#1c1310", shirt: "#ea5f96", stripe: "#ffffff", shorts: "#3b4a6b", shoe: "#ffffff", style: "pony" },
	Sonu: { h: 1.38, skin: "#8a5836", hair: "#15100e", shirt: "#3aa0b8", stripe: "#f7f3ea", shorts: "#59452f", shoe: "#d8463c", style: "messy" },
	Munni: { h: 1.18, skin: "#a86e48", hair: "#1a120f", shirt: "#f39a2d", stripe: "#7b3f8f", shorts: "#7b3f8f", shoe: "#f7d04a", style: "plaits" },
	Tinku: { h: 1.1, skin: "#c08a60", hair: "#241914", shirt: "#5a8f3d", stripe: "#f7d04a", shorts: "#a2432f", shoe: "#3f79b5", style: "cap" },
	Montu: { h: 1.36, skin: "#7c4d30", hair: "#120e0c", shirt: "#f1ece0", stripe: "#2d6b52", shorts: "#2d6b52", shoe: "#e8e2d4", style: "short" },
	Rani: { h: 1.34, skin: "#b07a53", hair: "#1a120f", shirt: "#4fa3d1", stripe: "#fff1c9", shorts: "#c2415f", shoe: "#f7f3ea", style: "pony" },
	Golu: { h: 1.37, skin: "#a06a45", hair: "#15100e", shirt: "#8c2f45", stripe: "#f2c14b", shorts: "#3d4a3a", shoe: "#efe9dc", style: "messy" },
	Appu: { h: 1.17, skin: "#c08a62", hair: "#211713", shirt: "#f08a24", stripe: "#24506e", shorts: "#24506e", shoe: "#f2c14b", style: "cap" },
	aunty: { h: 1.56, skin: "#ad7650", hair: "#1c1411", shirt: "#c22f62", stripe: "#f3b52b", shorts: "#2f8f86", shoe: "#5a3524", style: "bun", trousers: true },
	rider: { h: 1.66, skin: "#94603f", hair: "#1c1411", shirt: "#e9e2cf", stripe: "#8c8f8a", shorts: "#4b4f5a", shoe: "#2c211a", style: "helmet", trousers: true }
};
const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), K = new THREE.Vector3(), HV = new THREE.Vector3();

function head(c, r) {
	const b = new Builder(), kid = c.h < 1.45;
	b.ball(r, c.skin, 0, 0, 0, [ 0.94, 1.06, 0.97 ], 20);
	b.ball(r * 0.62, c.skin, 0, -r * 0.5, -r * 0.24, [ 1.05, 0.75, 0.95 ]);
	for (const s of [ -1, 1 ]) {
		b.ball(r * 0.2, c.skin, s * r * 0.94, -r * 0.05, r * 0.06, [ 0.5, 1, 0.8 ], 8);
	}
	b.ball(r * 0.13, c.skin, 0, -r * 0.13, -r * 1.0, [ 0.9, 0.95, 0.8 ], 8);
	if (!kid && c.style === "uncle") { b.pill(r * 0.09, r * 0.42, "#6f6b67", 0, -r * 0.24, -r * 1.0, 0, 0, Math.PI / 2); for (const s of [ -1, 1 ]) { b.ring(r * 0.27, r * 0.03, "#2b2320", s * r * 0.36, r * 0.05, -r * 1.0); } }
	const cap = (k, sweep, back, colour = c.hair) => b.add(new THREE.SphereGeometry(r * k, 18, 10, 0, Math.PI * 2, 0, Math.PI * sweep), colour, 0, r * 0.05, r * 0.05, back, 0, 0, [ 0.97, 1.05, 1 ]);
	if (c.style === "helmet") { cap(1.2, 0.55, 0.12, "#d8463c"); b.box(r * 1.5, r * 0.5, 0.012, "#33454f", 0, r * 0.12, -r * 1.12, -0.1, 0, 0); return b; }
	cap(1.07, c.style === "uncle" ? 0.42 : 0.5, c.style === "uncle" ? 0.75 : 0.42);
	if (c.style === "messy") { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; b.add(new THREE.ConeGeometry(r * 0.24, r * 0.5, 5), c.hair, Math.sin(a) * r * 0.55, r * 0.92, Math.cos(a) * r * 0.55, Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9); } }
	if (c.style === "short") { b.ball(r * 0.5, c.hair, 0, r * 0.8, -r * 0.35, [ 1.35, 0.55, 0.9 ]); }
	if (c.style === "band") { b.ring(r * 1.03, r * 0.085, "#f7d04a", 0, r * 0.42, 0, Math.PI / 2 - 0.12); for (let i = 0; i < 6; i++) { b.add(new THREE.ConeGeometry(r * 0.2, r * 0.62, 5), c.hair, (i - 2.5) * r * 0.26, r * 1.12, -r * 0.25, -0.5, 0, (2.5 - i) * 0.16); } }
	if (c.style === "cap") { cap(1.13, 0.46, 0.1, c.stripe); b.add(new THREE.CylinderGeometry(r * 0.78, r * 0.78, r * 0.07, 16, 1, false, Math.PI / 2, Math.PI), c.stripe, 0, r * 0.4, -r * 0.62, 0.1, 0, 0); b.ball(r * 0.1, c.shirt, 0, r * 1.2, 0, 1, 6); }
	if (c.style === "pony") { b.ball(r * 0.26, c.shirt, 0, r * 0.62, r * 0.98, 1, 8); b.pill(r * 0.26, r * 0.95, c.hair, 0, r * 0.05, r * 1.36, 0.45); }
	if (c.style === "plaits") { for (const s of [ -1, 1 ]) { b.pill(r * 0.17, r * 0.75, c.hair, s * r * 0.95, -r * 0.62, r * 0.25, 0, 0, s * 0.2); b.ball(r * 0.2, "#e8402f", s * r * 1.05, -r * 1.1, r * 0.25, 1, 8); } }
	if (c.style === "bun") { b.ball(r * 0.5, c.hair, 0, r * 0.35, r * 1.12); b.ball(r * 0.05, "#c22f2f", 0, r * 0.33, -r * 1.02, 1, 6); }
	return b;
}

// Eyes, brows and mouth, one small mesh for each mood. Only one is shown at a time.
export const MOODS = [ "calm", "happy", "shocked", "angry", "sad" ];
function face(c, r, mood) {
	const b = new Builder(), brow = c.style === "uncle" ? "#7d7a76" : c.hair, dark = "#4a1712", teeth = "#fffaf0";
	const M = { calm: { eye: 1.12, pupil: 1, y: 0.38, tilt: -0.12 }, happy: { eye: 0.62, pupil: 1.05, y: 0.46, tilt: -0.22 }, shocked: { eye: 1.5, pupil: 0.72, y: 0.6, tilt: -0.1 }, angry: { eye: 0.85, pupil: 0.9, y: 0.27, tilt: 0.5 }, sad: { eye: 0.95, pupil: 1, y: 0.4, tilt: -0.55 } }[mood];
	for (const s of [ -1, 1 ]) {
		b.ball(r * 0.215, "#fbf8f2", s * r * 0.36, r * 0.06, -r * 0.84, [ 0.98, M.eye, 0.5 ], 10);
		b.ball(r * 0.118 * M.pupil, "#1a1210", s * r * 0.34, r * (mood === "sad" ? 0 : 0.05), -r * 0.945, [ 1, Math.min(1.15, M.eye + 0.1), 0.5 ], 8);
		b.ball(r * 0.035, "#ffffff", s * r * 0.34 + r * 0.04, r * 0.11, -r * 1.0, 1, 5);
		b.box(r * 0.36, r * 0.085, r * 0.07, brow, s * r * 0.37, r * M.y, -r * 0.9, 0, s * -0.3, s * M.tilt);
	}
	if (mood === "calm") { b.ring(r * 0.27, r * 0.035, "#6b2a22", 0, -r * 0.33, -r * 0.88, 0.25, 0, Math.PI, Math.PI); }
	if (mood === "happy") { b.ball(r * 0.33, dark, 0, -r * 0.4, -r * 0.79, [ 1, 0.72, 0.5 ], 12).box(r * 0.46, r * 0.1, r * 0.06, teeth, 0, -r * 0.27, -r * 0.94, 0.2).ball(r * 0.15, "#d9655c", 0, -r * 0.55, -r * 0.88, [ 1.1, 0.5, 0.5 ], 8); for (const s of [ -1, 1 ]) { b.ball(r * 0.13, "#d98468", s * r * 0.58, -r * 0.2, -r * 0.74, [ 1.1, 0.7, 0.5 ], 8); } }
	if (mood === "shocked") { b.ball(r * 0.22, dark, 0, -r * 0.45, -r * 0.83, [ 0.85, 1.25, 0.5 ], 12).ball(r * 0.12, "#d9655c", 0, -r * 0.62, -r * 0.89, [ 1, 0.55, 0.5 ], 8); }
	if (mood === "angry") { b.round(r * 0.52, r * 0.2, r * 0.08, r * 0.04, dark, 0, -r * 0.42, -r * 0.93, 0.25).box(r * 0.44, r * 0.09, r * 0.05, teeth, 0, -r * 0.4, -r * 0.97, 0.25); }
	if (mood === "sad") { b.ring(r * 0.2, r * 0.035, "#6b2a22", 0, -r * 0.52, -r * 0.87, -0.1, 0, 0, Math.PI); }
	return b.mesh(matte, { cast: false });
}

export function person(kind) {
	const c = CAST[kind] || CAST.Sonu, H = c.h, kid = H < 1.45;
	const headR = H * (kid ? 0.105 : 0.082), legU = H * 0.235, legL = H * 0.235, armU = H * 0.165, armL = H * 0.16;
	const hipY = legU + legL + H * 0.012, torso = H * (kid ? 0.27 : 0.295), shW = H * 0.105, hipW = H * 0.062;
	const root = new THREE.Group(), body = new THREE.Group();
	root.name = "person:" + kind;
	const mk = b => { const m = b.mesh(matte); return m; };
	const t = new Builder(), wide = H * 0.115;
	t.add(new THREE.CapsuleGeometry(wide, torso * 0.62, 6, 14), c.shirt, 0, torso * 0.52, 0, 0, 0, 0, [ 1.12, 1, 0.76 ]);
	t.add(new THREE.CylinderGeometry(wide * 1.02, wide * 1.1, torso * 0.3, 14), c.shirt, 0, torso * 0.12, 0, 0, 0, 0, [ 1.1, 1, 0.8 ]);
	t.add(new THREE.CylinderGeometry(wide * 1.13, wide * 1.13, H * 0.03, 14), c.stripe, 0, torso * 0.56, 0, 0, 0, 0, [ 1.01, 1, 0.78 ]);
	t.tube(H * 0.032, H * 0.036, H * 0.06, c.skin, 0, torso + H * 0.03, 0);
	if (c.vest) { t.ball(wide * 0.62, c.skin, 0, torso * 0.98, -wide * 0.2, [ 1.05, 0.5, 0.75 ]); }
	const chest = mk(t);
	const p = new Builder(); p.add(new THREE.CapsuleGeometry(H * 0.082, H * 0.05, 4, 12), c.shorts, 0, 0, 0, 0, 0, Math.PI / 2, [ 0.95, 1, 0.9 ]);
	const pelvis = mk(p), hd = new THREE.Group(), hm = mk(head(c, headR));
	const faces = c.style === "helmet" ? [] : MOODS.map(m => { const f = face(c, headR, m); f.visible = m === "calm"; hd.add(f); return f; });
	let mood = 0;
	const setMood = m => { const i = typeof m === "number" ? m : Math.max(0, MOODS.indexOf(m)); if (i === mood || !faces.length) { return; } faces[mood].visible = false; faces[i].visible = true; mood = i; };
	hd.add(hm); body.add(chest, pelvis, hd); root.add(body);

	const seg = (r0, r1, l, colour, tail) => {
		const b = new Builder();
		b.add(new THREE.CylinderGeometry(r1, r0, l, 10), colour, 0, 0, 0); b.ball(r0, colour, 0, -l / 2, 0, 1, 10); b.ball(r1, colour, 0, l / 2, 0, 1, 10);
		if (tail) { tail(b, l); }
		const m = mk(b); body.add(m); return m;
	};
	const limb = {};
	for (const s of [ "R", "L" ]) {
		limb["uarm" + s] = seg(H * 0.031, H * 0.026, armU, c.vest ? c.skin : c.skin, c.vest ? null : (b, l) => b.tube(H * 0.044, H * 0.04, l * 0.62, c.shirt, 0, -l * 0.22, 0).ball(H * 0.045, c.shirt, 0, -l * 0.5, 0, 1, 10));
		limb["farm" + s] = seg(H * 0.026, H * 0.02, armL, c.skin, (b, l) => b.ball(H * 0.031, c.skin, 0, l / 2 + H * 0.014, 0, [ 0.85, 1.2, 0.7 ], 8));
		limb["thigh" + s] = seg(H * 0.05, H * 0.041, legU, c.shorts);
		limb["shin" + s] = seg(H * (c.trousers ? 0.042 : 0.034), H * (c.trousers ? 0.036 : 0.025), legL, c.trousers ? c.shorts : c.skin);
		const f = new Builder(); f.round(H * 0.058, H * 0.042, H * 0.135, H * 0.018, c.shoe, 0, H * 0.021, -H * 0.03).round(H * 0.062, H * 0.012, H * 0.14, H * 0.005, "#f3efe6", 0, H * 0.006, -H * 0.03);
		limb["foot" + s] = mk(f); body.add(limb["foot" + s]);
	}
	const place = (m, a, b) => { m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, D.subVectors(b, a).normalize()); };
	// Two bones from `from` to `to`, bending towards `pole`.
	const two = (m1, m2, from, to, l1, l2, pole) => {
		D.subVectors(to, from);
		let d = D.length(); const max = (l1 + l2) * 0.998;
		if (d > max) { to.copy(from).addScaledVector(D.normalize(), max); d = max; D.multiplyScalar(d); }
		d = Math.max(d, 0.02);
		const u = D.clone().normalize(), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
		N.copy(pole).addScaledVector(u, -pole.dot(u)); if (N.lengthSq() < 1e-6) { N.set(0, 0, -1); } N.normalize();
		K.copy(from).addScaledVector(u, x).addScaledVector(N, h);
		const k = K.clone(); place(m1, from, k); place(m2, k, to);
	};
	const V = (a, o) => o.set(a[0] * H, a[1] * H, a[2] * H);
	const anchors = { head: hd, chest, handR: limb.farmR, handL: limb.farmL };
	// All pose numbers are fractions of body height.
	function setPose(q) {
		const hy = Math.min(hipY, (q.hip ? q.hip[1] : 0.48) * H), hx = q.hip ? q.hip[0] * H : 0, hz = q.hip ? q.hip[2] * H : 0;
		pelvis.position.set(hx, hy, hz); pelvis.rotation.set(0, q.twist ? q.twist * 0.4 : 0, 0);
		chest.position.set(hx, hy, hz); chest.rotation.set(-(q.lean || 0), q.twist || 0, q.side || 0, "YXZ");
		chest.updateMatrix(); pelvis.updateMatrix();
		HV.set(0, torso + H * 0.05 + headR * 0.92, 0).applyMatrix4(chest.matrix); hd.position.copy(HV);
		hd.rotation.set(q.nod || 0, q.look || 0, q.tilt || 0, "YXZ");
		for (const s of [ "R", "L" ]) {
			const k = s === "R" ? 1 : -1;
			A.set(k * shW * 1.12, torso * 0.9, 0).applyMatrix4(chest.matrix); const sh = A.clone();
			const h = q["hand" + s]; V(h, B); const hand = B.clone();
			K.set(k * 0.75, -0.7, 0.55); if (q.elbow) { K.set(k * q.elbow[0], q.elbow[1], q.elbow[2]); }
			two(limb["uarm" + s], limb["farm" + s], sh, hand, armU, armL, K.clone());
			A.set(k * hipW, -H * 0.012, 0).applyMatrix4(pelvis.matrix); const hp = A.clone();
			const f = q["foot" + s]; V(f, B); B.y += H * 0.04; const ft = B.clone();
			two(limb["thigh" + s], limb["shin" + s], hp, ft, legU, legL, K.set(k * (q.knees || 0.15), 0.2, -1).clone());
			const fm = limb["foot" + s]; fm.position.set(ft.x, ft.y - H * 0.04, ft.z); fm.rotation.set(f[3] || 0, q["toe" + s] !== undefined ? q["toe" + s] : -k * 0.12, 0, "YXZ");
		}
		// roll: lie down sideways, turning round the hips. pitch: the same, forwards.
		const a = q.roll || 0, f = q.pitch || 0, m = 0.45 * H;
		body.rotation.set(-f, 0, -a); body.position.set(-Math.sin(a) * m, (q.jump || 0) * H + (1 - Math.cos(a) * Math.cos(f)) * (q.floor ?? 0.1) * H, Math.sin(f) * m);
	}
	setPose(POSES.stand(0));
	// World position of the right palm (for a held ball, a phone, a cup of chai).
	const handPos = (out, side = "R") => limb["farm" + side].localToWorld(out.set(0, armL / 2 + H * 0.05, 0));
	return { root, body, anchors, height: H, setPose, handPos, setMood, live() {}, get mood() { return mood; }, kind };
}
