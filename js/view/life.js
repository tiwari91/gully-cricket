// What people do while nothing happens: every child has his own habits and his own clock.
import { POSES } from "../art/index.js";
import { mover } from "./mover.js";

const pick = (list, n) => list[((Math.imul(n ^ 0x5bd1, 0x9e3779b1) >>> 9) % list.length + list.length) % list.length];
const FIELD = [ "stand", "knees", "hips", "rub", "folded", "stretch", "hips", "clap", "knees", "stand" ], KEEP = [ "clap", "knees", "hips", "stand", "rub", "clap" ], TALK = [ "stand", "hips", "folded", "stand", "hips", "rub" ], WAIT = [ "stand", "padUp", "chat", "stand", "knees", "hips" ];
// Something to do for a few seconds, then something else. No two people change at the same moment.
export function idle(p, t, role) {
	const long = 2.6 + (p.off % 1) * 2.4, n = Math.floor((t + p.off * 7) / long) + Math.floor(p.off * 100) * 17, k = pick(role === "keeper" ? KEEP : role === "wait" ? WAIT : role === "talk" ? TALK : FIELD, n);
	p.idling = "idle " + k; return POSES[k](t + p.off, k === "clap" ? 0.8 : undefined);
}

// The bench by the right wall: two sit there, the next one stands ready with his bat.
const SEAT_X = 4.02, SEATS = [ { x: SEAT_X, z: -2.95 }, { x: SEAT_X, z: -3.95 } ], STAND = { x: 3.75, z: -5.05 }, CLAPS = [ "clap", "overhead", "cheer", "fist", "clap" ];
export class Bench {
	constructor(view) { this.v = view; }
	names(game) { const T = game.team; return [ ...T.wait, ...T.out ]; }
	// How the friends on the side take it. Everyone in his own way and his own time.
	cheer(game, dur, list = CLAPS) { for (const k of this.names(game)) { if (Math.random() < 0.85) { this.v.act(k, list[Math.floor(Math.random() * list.length)], dur * (0.7 + Math.random() * 0.5), Math.random() * 0.7); } } }
	update(game, dt) {
		const v = this.v, t = v.t, names = this.names(game), first = names[0], b = game.ball;
		const taken = new Set(names.slice(1).map(k => v.people[k].seat).filter(s => s !== undefined));
		for (const k of names) {
			const p = v.people[k], H = p.height;
			if (k === first) { p.seat = undefined; p.sits = false; } else if (p.seat === undefined) { p.seat = taken.has(0) ? 1 : 0; taken.add(p.seat); if (!p.m) { p.sits = true; } }
			const dx = v.site.bench, S0 = k === first ? STAND : SEATS[p.seat], S = { x: S0.x + dx, z: S0.z }, front = k === first ? S : { x: 3.52 + dx, z: S.z };
			if (!p.m) { p.m = mover(S.x, S.z, Math.PI / 2); }
			if (k !== first && !p.sits && Math.hypot(p.m.x - front.x, p.m.z - front.z) < 0.12 && Math.abs(p.m.yaw % (2 * Math.PI)) > 0.9) { p.sits = true; }
			const at = p.sits ? S : front, talk = names[1] !== k && Math.sin(t * 0.21 + p.off) > 0.55, look = p.sits ? { x: at.x - 5, z: at.z } : game.phase === "live" ? b : talk && k === first ? SEATS[0] : { x: 0, z: -4 };
			const sp = v.placePerson(p, { x: at.x, z: at.z, vx: 0, vz: 0 }, dt, look, p.sits ? 0.8 : 3.6);
			// A ball that comes this way: heads down.
			if (game.phase === "live" && b.shown && !p.act && Math.hypot(b.x - p.m.x, b.z - p.m.z) < 1.9 && b.y < 1.9) { v.act(k, "ouch", 0.7); }
			let act = v.actPose(p), src = act && p.act ? p.act.pose : null;
			if (sp > 0.6) { v.carry(p, v.running(p, act), "run", dt); continue; }
			if (p.sits) {
				const h = 0.5 / H, s = POSES.sit(t + p.off, h), low = 0.476 - s.hip[1];
				if (act) { const down = a => [ a[0], a[1] - low, a[2] - 0.03 ]; act = { ...act, hip: s.hip, jump: 0, footR: s.footR, footL: s.footL, handR: down(act.handR), handL: down(act.handL), knees: s.knees }; }
				else if (talk) { const c = POSES.chat(t + p.off); act = { ...s, look: S.z < -3.4 ? -0.9 : 0.9, handR: [ c.handR[0], c.handR[1] - low, c.handR[2] ], elbow: c.elbow, nod: c.nod, tilt: c.tilt }; src = "sit chat"; }
				v.pose(p, act || s, src || "sit", dt);
				// His bat leans on the wall beside him.
				v.setBat(v.V(4.33 + dx, 0.62, S.z + 0.33), v.V(-0.22, -1, 0), v.V(-1, 0, 0), k); continue;
			}
			if (act) { v.carry(p, act, src, dt); } else { const q = idle(p, t, "wait"); v.carry(p, q, p.idling, dt); }
		}
	}
}
