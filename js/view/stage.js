// A small theatre: friends stand together in one of the places and talk, between two matches.
import * as THREE from "three";
import { POSES } from "../art/index.js";
import { HAND, canvas } from "../art/kit.js";
import { mover, yawTo } from "./mover.js";

// These go on until the next line. Other poses end after two seconds: a joy, a shout.
const STAY = [ "give", "read", "count", "hug", "think", "kick", "folded", "hips", "point", "wave", "stand", "shoulder", "lift" ];
// What people hold: a letter, and ten rupees in small coins.
function letter() {
	const map = canvas(128, 168, (c, w, h) => { c.fillStyle = "#fffaea"; c.fillRect(0, 0, w, h); c.fillStyle = "#c8452e"; c.font = `bold 24px ${HAND}`; c.fillText("The Cup", 14, 38); c.fillStyle = "#2f8f7c"; c.fillRect(w - 34, 12, 22, 27); c.fillStyle = "#6d6256"; for (let i = 0; i < 6; i++) { c.fillRect(14, 58 + i * 16, 96 - (i * 37) % 30, 4); } });
	const m = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.25), new THREE.MeshStandardMaterial({ map, roughness: 0.9 })), back = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ color: "#fff6df", roughness: 0.9 })); back.rotation.y = Math.PI; back.position.z = -0.002; m.add(back); m.castShadow = true; return m;
}
function trophy() {
	const gold = new THREE.MeshStandardMaterial({ color: "#f2c14a", roughness: 0.28, metalness: 0.55, emissive: "#6b4a08", emissiveIntensity: 0.5 }), g = new THREE.Group(), add = (geo, m = gold, x = 0, y = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, 0); q.castShadow = true; g.add(q); return q; };
	add(new THREE.LatheGeometry([ [ 0, 0.07 ], [ 0.055, 0.07 ], [ 0.05, 0.085 ], [ 0.016, 0.105 ], [ 0.014, 0.14 ], [ 0.03, 0.155 ], [ 0.075, 0.2 ], [ 0.092, 0.26 ], [ 0.098, 0.33 ], [ 0.106, 0.34 ], [ 0.092, 0.34 ], [ 0.08, 0.25 ], [ 0, 0.18 ] ].map(p => new THREE.Vector2(...p)), 28)).material.side = THREE.DoubleSide;
	add(new THREE.CylinderGeometry(0.062, 0.07, 0.07, 20), new THREE.MeshStandardMaterial({ color: "#4a2c1c", roughness: 0.6 }), 0, 0.035); for (const s of [ -1, 1 ]) { add(new THREE.TorusGeometry(0.042, 0.009, 8, 18), gold, s * 0.112, 0.265); } return g;
}
function coins() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#f0c04a", roughness: 0.35, metalness: 0.6 }); [ [ 0, 0 ], [ 0.024, 0.012 ], [ -0.012, 0.024 ], [ 0.006, -0.02 ] ].forEach(([ x, z ], i) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 14), m); c.position.set(x, 0.02 + i * 0.004, z); g.add(c); }); return g; }

// The middle of the stage in each place, and how the camera stands to it: across, up, back.
const SPOT = { lane: { x: 0.1, z: -6.2, cam: [ 0.5, 1.5, 4.1 ] }, terrace: { x: 0, z: -7, cam: [ 0.4, 1.5, 4.2 ] }, beach: { x: -1, z: -7, cam: [ 0.4, 1.5, 4.2 ] }, maidan: { x: 0.4, z: -6.4, cam: [ -0.4, 1.5, 4.2 ] } };
const lerp = (a, b, u) => a + (b - a) * u;
export class Stage {
	// cast: [ who, x, z ]. x and z from the middle; everybody looks at the others and a little at you.
	// photo: who holds the cup while everybody looks into the camera.
	constructor(view, cast, photo = null) {
		this.v = view; this.at = SPOT[view.site.id] || SPOT.lane; this.t = 0; this.who = null; this.first = true; const mid = cast.reduce((a, c) => a + c[1], 0) / cast.length; this.mid = mid;
		this.list = cast.map(([ k, x, z, rest = "stand" ]) => ({ k, rest, x: this.at.x + (x - mid) * 1.14, z: this.at.z + z })); for (const p of Object.values(view.people)) { p.root.visible = false; p.act = null; p.sits = false; }
		for (const a of this.list) { const p = view.people[a.k]; p.m = mover(a.x, a.z, yawTo(this.at.x - a.x, 2.6)); p.last = p.from = null; }
		for (const b of Object.values(view.bats)) { b.visible = false; } view.ball.visible = view.blob.visible = false; view.trail.clear(); view.aim.hide(); view.showLanding(0); view.dog.root.visible = false; view.cow.root.visible = false;
		this.photo = !!photo; this.others = {}; this.holds = photo ? { cup: photo } : {}; if (!view.props) { view.props = { letter: letter(), coins: coins(), cup: trophy() }; view.scene.add(...Object.values(view.props)); } this.props = view.props;
	}
	// Somebody says something: he moves, the others look at him.
	speak(k, pose = "chat", others = {}) {
		this.who = k; this.others = others; const p = this.v.people[k]; for (const h of [ "letter", "bat", "cup" ]) { if (h in others) { this.holds[h] = others[h]; } } if (!p) { return; }
		this.chat = pose === "chat"; this.stays = STAY.includes(pose) ? pose : null; this.said = this.v.t; if (this.chat || this.stays) { p.act = null; } else { this.v.act(k, pose, 2.1, 0.05); }
	}
	// Now it is your turn to answer: everybody waits for you.
	ask() { this.who = null; }
	// The things in their hands.
	hold(a, p, kind) {
		const { letter: L, coins: C, cup: K } = this.props, yaw = p.root.rotation.y; if (this.holds.letter === a.k) {
			p.root.updateMatrixWorld(true); p.handPos(L.position, "R"); const both = kind === "read"; if (both) { L.position.lerp(p.handPos(new THREE.Vector3(), "L"), 0.5); } else { L.position.x -= Math.sin(yaw) * 0.05; L.position.z -= Math.cos(yaw) * 0.05; }
			L.position.y += both ? 0.03 : 0.1; L.rotation.set(both ? 0.5 : -0.12, yaw + (both ? 0 : Math.PI), 0, "YXZ"); L.held = this.v.t;
		}
		if (this.holds.cup === a.k) {
			const up = kind === "lift"; p.root.updateMatrixWorld(true); p.handPos(K.position, "R").lerp(p.handPos(new THREE.Vector3(), "L"), 0.5); if (!up) { K.position.x -= Math.sin(yaw) * 0.07; K.position.z -= Math.cos(yaw) * 0.07; } K.position.y -= up ? 0.05 : 0.12; K.rotation.set(0, yaw, 0); K.held = this.v.t;
		}
		if (kind === "count") { p.root.updateMatrixWorld(true); p.handPos(C.position, "L"); C.held = this.v.t; }
	}
	update(dt, rt) {
		const v = this.v, me = this.list.find(a => a.k === this.who); v.t += dt; const t = v.t;
		v.lane.update(t, v.reduced, null); v.bits.update(dt);
		for (const b of Object.values(v.bats)) { b.visible = false; }
		for (const a of this.list) {
			const p = v.people[a.k], talks = a === me, other = me && !talks ? me : this.list.find(q => q !== a && Math.abs(q.x - a.x) < 1.4) || this.list[0];
			const see = this.photo ? { x: this.at.x + 0.6, z: this.at.z + 9 } : talks || !me ? { x: lerp(other.x, this.at.x, 0.6), z: this.at.z + 3.2 } : { x: lerp(me.x, this.at.x, 0.25), z: me.z + 1.1 };
			v.placePerson(p, { x: a.x, z: a.z, vx: 0, vz: 0 }, dt, see, 3); const act = v.actPose(p), kind = act ? p.act.pose : talks && this.stays ? this.stays : talks && this.chat && t - this.said < 2.6 ? "chat" : !talks && this.others[a.k] || a.rest, pose = act || POSES[kind](t + p.off);
			const q = { ...pose, look: act ? pose.look : (pose.look || 0) * 0.3 + p.gaze * 0.9 }; if (this.holds.bat === a.k && v.bats[a.k]) { v.carry(p, q, kind, dt); } else { v.pose(p, q, kind, dt); }
			this.hold(a, p, kind);
			const f = p.feeling; p.setMood(f && t >= f.from && t < f.to ? f.mood : "calm"); p.live(dt);
		}
		for (const m of Object.values(this.props)) { m.visible = m.held === v.t; } if (this.holds.bat && v.bats[this.holds.bat]) { v.bats[this.holds.bat].visible = true; }
		v.grade();
		// The camera leans a little towards the one who speaks.
		if (this.photo) { const c = v.sc.camera, wide = Math.max(1, 1.62 / c.aspect), { x, z } = this.at; c.position.set(x + 1.42 * wide, 1.35, z + 6.3 * wide); c.lookAt(x + 1.42 * wide, 0.82, z); if (c.fov !== 36) { c.fov = 36; c.updateProjectionMatrix(); } return; }
		const c = v.sc.camera, [ cx, cy, cz ] = this.at.cam, n = this.list.length, to = me ? me.x : this.at.x, far = 1 + Math.max(0, n - 4) * 0.095, wide = Math.max(1, 1.62 / c.aspect), P = [ this.at.x + cx + (to - this.at.x) * 0.35, cy, this.at.z + cz * far * wide ], L = [ lerp(this.at.x, to, 0.4), 0.78, this.at.z ], k = this.first ? 1 : 1 - Math.exp(-rt * 2.4);
		this.p = this.first ? P : this.p.map((q, i) => lerp(q, P[i], k)); this.l = this.first ? L : this.l.map((q, i) => lerp(q, L[i], k)); this.first = false;
		c.position.set(...this.p); c.lookAt(...this.l); if (c.fov !== 36) { c.fov = 36; c.updateProjectionMatrix(); }
	}
}
