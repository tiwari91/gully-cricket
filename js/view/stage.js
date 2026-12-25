// A small theatre: friends stand together in one of the places and talk, between two matches.
import { POSES } from "../art/index.js";
import { mover, yawTo } from "./mover.js";
import { idle } from "./life.js";

// The middle of the stage in each place, and how the camera stands to it: across, up, back.
const SPOT = { lane: { x: 0.1, z: -6.2, cam: [ 0.5, 1.5, 4.1 ] }, terrace: { x: 0, z: -7, cam: [ 0.4, 1.5, 4.2 ] }, beach: { x: -1, z: -7, cam: [ 0.4, 1.5, 4.2 ] }, maidan: { x: 0.4, z: -6.4, cam: [ -0.4, 1.5, 4.2 ] } };
const lerp = (a, b, u) => a + (b - a) * u;
export class Stage {
	// cast: [ who, x, z ]. x and z from the middle; everybody looks at the others and a little at you.
	constructor(view, cast) {
		this.v = view; this.at = SPOT[view.site.id] || SPOT.lane; this.t = 0; this.who = null; this.first = true; const mid = cast.reduce((a, c) => a + c[1], 0) / cast.length; this.mid = mid;
		this.list = cast.map(([ k, x, z ]) => ({ k, x: this.at.x + (x - mid) * 1.14, z: this.at.z + z })); for (const p of Object.values(view.people)) { p.root.visible = false; p.act = null; p.sits = false; }
		for (const a of this.list) { const p = view.people[a.k]; p.m = mover(a.x, a.z, yawTo(this.at.x - a.x, 2.6)); p.last = p.from = null; }
		for (const b of Object.values(view.bats)) { b.visible = false; } view.ball.visible = view.blob.visible = false; view.trail.clear(); view.aim.hide(); view.showLanding(0); view.dog.root.visible = false; view.cow.root.visible = false;
	}
	// Somebody says something: he moves, the others look at him.
	speak(k, pose = "chat") { this.who = k; const p = this.v.people[k]; if (!p) { return; } if (POSES[pose] && pose !== "chat" && pose !== "stand") { this.v.act(k, pose, 2.1, 0.05); } else { p.act = null; } this.said = this.v.t; this.chat = pose === "chat"; }
	update(dt, rt) {
		const v = this.v, me = this.list.find(a => a.k === this.who); v.t += dt; const t = v.t;
		v.lane.update(t, v.reduced, null); v.bits.update(dt);
		for (const a of this.list) {
			const p = v.people[a.k], talks = a === me, other = me && !talks ? me : this.list.find(q => q !== a && Math.abs(q.x - a.x) < 1.4) || this.list[0];
			const see = talks || !me ? { x: lerp(other.x, this.at.x, 0.6), z: this.at.z + 3.2 } : { x: lerp(me.x, this.at.x, 0.25), z: me.z + 1.1 };
			v.placePerson(p, { x: a.x, z: a.z, vx: 0, vz: 0 }, dt, see, 3); const act = v.actPose(p), pose = act || (talks && this.chat && t - this.said < 2.6 ? POSES.chat(t + p.off) : idle(p, t, "talk"));
			v.pose(p, { ...pose, look: act ? pose.look : (pose.look || 0) * 0.3 + p.gaze * 0.9 }, act && p.act ? p.act.pose : talks && this.chat && t - this.said < 2.6 ? "chat" : p.idling, dt);
			const f = p.feeling; p.setMood(f && t >= f.from && t < f.to ? f.mood : "calm"); p.live(dt);
		}
		v.grade();
		// The camera leans a little towards the one who speaks.
		const c = v.sc.camera, [ cx, cy, cz ] = this.at.cam, n = this.list.length, to = me ? me.x : this.at.x, far = 1 + Math.max(0, n - 4) * 0.08, wide = Math.max(1, 1.62 / c.aspect), P = [ this.at.x + cx + (to - this.at.x) * 0.35, cy, this.at.z + cz * far * wide ], L = [ lerp(this.at.x, to, 0.4), 0.78, this.at.z ], k = this.first ? 1 : 1 - Math.exp(-rt * 2.4);
		this.p = this.first ? P : this.p.map((q, i) => lerp(q, P[i], k)); this.l = this.first ? L : this.l.map((q, i) => lerp(q, L[i], k)); this.first = false;
		c.position.set(...this.p); c.lookAt(...this.l); if (c.fov !== 36) { c.fov = 36; c.updateProjectionMatrix(); }
	}
}
