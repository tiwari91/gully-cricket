// What you aim with when you bowl: the ring where the ball will land, the way it goes on from there to the wicket, and a word for the length.
import * as THREE from "three";
import { art } from "../art/index.js";
import { buildFlight } from "../sim/bowling.js";
import { isWide } from "../sim/layout.js";
import { spotName } from "../sim/bowl.js";

const N = 16, COLOUR = { YORKER: "#7fe3ff", FULL: "#7fe3ff", GOOD: "#fff6d8", SHORT: "#ff9d5c", BOUNCER: "#ff9d5c" };
const flat = (geo, colour) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.y = 0.017; m.renderOrder = 3; return m; };
export class Aim {
	constructor(scene) {
		this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.show = 0; this.key = "";
		this.ring = flat(new THREE.RingGeometry(0.7, 1, 36), "#fffbe0"); this.dot = flat(new THREE.CircleGeometry(0.2, 18), "#fffbe0"); this.root.add(this.ring, this.dot);
		this.way = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), N); this.way.frustumCulled = false; this.way.renderOrder = 3; this.root.add(this.way);
		// The words lie on the ground and are read from the bowler's end.
		this.words = Object.fromEntries(Object.entries(COLOUR).map(([ k, c ]) => { const w = art.word(k, c); w.rotation.z = Math.PI; w.position.y = 0.018; w.renderOrder = 4; this.root.add(w); return [ k, w ]; }));
	}
	hide() { this.show = 0; this.root.visible = false; }
	update(game, dt) {
		const on = game.side === "bowl" && [ "ready", "runup", "traffic" ].includes(game.phase), stay = game.side === "bowl" && game.phase === "flight" && game.t < 0.5;
		this.show += ((on || stay ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 12)); this.root.visible = this.show > 0.02 && !!game.side; if (!this.root.visible) { return; }
		if (on) { this.place(game); }
		this.ring.material.opacity = 0.95 * this.show; this.dot.material.opacity = 0.9 * this.show; this.way.material.opacity = 0.75 * this.show;
		const m = game.moment, tight = m && m.kind === "ball" ? 0.4 - 0.16 * Math.min(1, Math.max(0, (game.t - m.from) / (m.at - m.from))) : 0.32; this.ring.scale.setScalar(tight);
		for (const w of Object.values(this.words)) { w.material.opacity = this.show; }
	}
	place(game) {
		const type = game.wants || game.type, key = `${type} ${game.aimAt.x.toFixed(3)} ${game.aimAt.len.toFixed(3)} ${game.bowler.kind}`; if (key === this.key) { return; } this.key = key;
		const F = buildFlight(game.planned(type)), a = F.bounce, i0 = Math.round(a.t * 240), at = F.pts.findIndex(p => p[2] >= 0), end = F.pts[at], wide = isWide({ x: end[0], y: end[1] }), hits = Math.abs(end[0]) < game.stumps.half + 0.03 && end[1] < game.stumps.h + 0.03;
		const c = wide ? "#ff6a4d" : hits ? "#ffd23f" : "#fffbe0"; for (const m of [ this.ring, this.dot, this.way ]) { m.material.color.set(c); }
		this.ring.position.x = this.dot.position.x = a.x; this.ring.position.z = this.dot.position.z = a.z; this.line = { wide, hits, y: end[1] };
		const o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const p = F.pts[Math.round(i0 + (at - i0) * (i + 1) / N)]; o.position.set(p[0], 0.016, p[2]); o.scale.set(0.05, 1, Math.min(0.16, -a.z / N * 0.5)); o.updateMatrix(); this.way.setMatrixAt(i, o.matrix); } this.way.instanceMatrix.needsUpdate = true;
		const name = spotName(game.aimAt.len, type); for (const [ k, w ] of Object.entries(this.words)) { w.visible = k === name; if (k === name) { const far = a.z + 26, wide = far * 0.042 * (name.length > 5 ? 1.35 : 1); w.scale.set(wide, wide * 3.6, 1); w.position.x = a.x - 0.36 - wide * 0.5; w.position.z = a.z; } }
	}
}
