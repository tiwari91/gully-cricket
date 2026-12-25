// A person faces where they run. Plays many balls with every bowler and compares, for everybody and on every
// picture, the way the body looks with the way it really moves. Runs in Chrome, because it measures the real bodies.
import { withPage } from "./browser.mjs";

const res = await withPage((page, errors) => page.evaluate(async () => {
	const G = window.__gully, { makeBot } = await import("./js/sim/bot.js"), { Game } = await import("./js/sim/game.js"), { makeBowler } = await import("./js/sim/bowl.js"), { MATCHES, Match } = await import("./js/sim/match.js"), { makeRng } = await import("./js/sim/rng.js");
	G.app.manual = true; document.getElementById("loading")?.remove(); G.sc.renderer.render = () => {}; G.openCard(5); G.play();
	for (const place of [ "terrace", "beach", "maidan" ]) { G.app.set.place = place; G.startMatch("bat"); while (G.app.state !== "play") { await new Promise(r => setTimeout(r, 50)); } }
	const dt = 1 / 60, people = G.view.people, out = {}, worst = [], seen = { styles: {}, phases: {}, balls: 0, newBowlers: 0, replays: 0 }, wrap = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
	// Where the body really looks, from its matrix: rotation.y alone can lie.
	const looks = r => { r.updateMatrixWorld(true); const e = r.matrixWorld.elements; return Math.atan2(e[8], e[10]); };
	const crease = { frames: 0, turned: 0, apart: 0, afterReplay: 0, first: "" }; let settled = 0;
	const onEvent = G.view.onEvent.bind(G.view); G.view.onEvent = (e, g) => { if (e.type === "newBowler") { seen.newBowlers++; } if (e.type === "release") { seen.balls++; seen.styles[g.plan.style] = (seen.styles[g.plan.style] || 0) + 1; } onEvent(e, g); };
	for (const [ seed, bowlers, setting ] of [ [ 3, [ "fast" ] ], [ 4, [ "spin" ] ], [ 5, [ "mystery" ] ], [ 6, [ "didi" ] ], [ 7, [ "spin", "fast", "mystery", "didi" ] ], [ 8, [ "didi", "mystery", "fast", "spin" ] ], [ 9, [ "fast", "didi" ] ], [ 10, [ "mystery", "spin", "didi", "fast" ] ], [ 11, [ "fast", "mystery" ] ], [ 12, [ "didi", "spin" ] ], [ 13, null ], [ 21, "grudge" ], [ 22, "friendly" ], [ 31, "grudge", "terrace" ], [ 32, null, "terrace" ], [ 33, null, "beach" ], [ 34, null, "maidan" ], [ 35, null, "lamps" ] ]) {
		const ours = typeof bowlers === "string", g = ours ? new Match({ ...MATCHES[bowlers], balls: 20, wickets: 20 }, { first: "bowl", setting }).start(seed) : new Game({ seed, chase: seed > 12 ? 7 : 5, endless: seed < 13 || !!setting, bowlers: bowlers || undefined, setting }); if (G.app.replaying) { G.endReplay(); } G.app.game = g; G.app.state = "play"; G.view.reset(g); G.app.bot = ours ? makeBowler({ rng: makeRng(seed) }) : makeBot({ seed, sigma: 0.04, nerve: 0.8 }); if (ours) { seen.ours = (seen.ours || 0) + 1; }
		const last = {};
		for (let i = 0; i < 60 * 75 && G.app.state === "play"; i++) {
			const again = G.app.replaying; G.advance(dt); if (G.app.replaying && !again) { seen.replays++; } if (G.app.replaying !== again) { for (const k of Object.keys(last)) { delete last[k]; } continue; }
			const phase = G.app.replaying ? "replay" : g.phase; seen.phases[phase] = (seen.phases[phase] || 0) + 1;
			if (G.app.replaying) { continue; }       // the replay shows recorded pictures, which are measured when they are made
			for (const k of g.team.on) { if (phase !== "over" && !people[k].root.visible && (g.side || G.view.director.cam.position.z > 3)) { throw new Error(`${k} is batting and cannot be seen (${phase})`); } }
			// In the stance: chest line down the lane, and the bat in the hands.
			const bk = g.team.on[0], bp = people[bk]; settled = G.view.atCrease === bk && [ "ready", "runup", "flight" ].includes(phase) && !g.swing && !bp.act ? settled + dt : 0;
			if (settled > 0.6) {
				const off = wrap(looks(bp.root)), h = bp.root.position.clone(); bp.handPos(h, "R"); const gap = h.distanceTo(G.view.bats[bk].position);
				crease.frames++; if (seen.replays) { crease.afterReplay++; } if (off > 0.35) { crease.turned++; } if (gap > 0.3) { crease.apart++; } crease.gap = Math.max(crease.gap || 0, gap);
				if ((off > 0.35 || gap > 0.3) && !crease.first) { crease.first = `${bk} ${phase} seed ${seed}: ${Math.round(off * 57.3)} degrees off, bat ${gap.toFixed(2)} m from the hand`; }
			}
			for (const [ k, q ] of Object.entries(people)) {
				const o = q.root.position, yaw = looks(q.root), w = last[k], on = q.root.visible && k !== "rider" && k !== "aunty";
				const one = g.everyone.find(f => (f.role === "bowler" ? g.bowler.kind : f.role === "keeper" ? "keeper" : f.name) === k);
				if (!on) { delete last[k]; continue; }
				if (q.last && !Object.values(q.last).flat().every(v => typeof v !== "number" || Number.isFinite(v))) { throw new Error(`${k} has a broken pose: ${JSON.stringify(q.last)}`); }
				const hist = w ? w.hist : []; hist.push([ o.x, o.z, yaw ]); if (hist.length > 5) { hist.shift(); } last[k] = { hist, bad: w ? w.bad : 0 };
				// At the crease the batter stands side-on and shuffles, and a dive goes sideways.
				if (hist.length < 5 || (one && one.dive) || (k === g.team.on[0] && !g.run.dir && G.view.atCrease === k)) { last[k].bad = 0; continue; }
				const [ x, z ] = hist[0], vx = (o.x - x) / (4 * dt), vz = (o.z - z) / (4 * dt), sp = Math.hypot(vx, vz), role = one ? one.role : Object.keys(g.team.runs).includes(k) ? "batting side" : k, t = out[role] ||= { frames: 0, over60: 0, back: 0, longest: 0, jumps: 0, turn: 0 };
				if (sp > 9) { t.jumps++; worst.push(`${k} jump ${g.phase} t=${g.t.toFixed(2)} ${sp.toFixed(1)} m/s 0 degrees z ${z.toFixed(1)} to ${o.z.toFixed(1)}, x ${x.toFixed(1)} to ${o.x.toFixed(1)}`); last[k].hist = []; continue; }
				if (sp < 1) { last[k].bad = 0; continue; }
				const a = wrap(Math.atan2(-vx, -vz) - hist[2][2]); t.frames++; t.turn = Math.max(t.turn, wrap(yaw - hist[3][2]) / dt);
				if (a > Math.PI / 3) { t.over60++; }
				if (a > Math.PI * 0.55) { t.back++; const b = ++last[k].bad; if (b * dt > t.longest) { t.longest = b * dt; } if (b === 5) { worst.push(`${k} ${g.phase} t=${g.t.toFixed(2)} ${sp.toFixed(1)} m/s ${Math.round(a * 57.3)} degrees ${q.act ? q.act.pose : q.src}`); } } else { last[k].bad = 0; }
			}
		}
	}
	for (const t of Object.values(out)) { t.over60 = +(100 * t.over60 / t.frames).toFixed(2); t.back = +(100 * t.back / t.frames).toFixed(2); t.longest = +t.longest.toFixed(2); t.turn = +t.turn.toFixed(1); }
	const tally = {}; for (const w of worst) { const k = w.replace(/t=\S+ \S+ m\/s \S+ degrees /, ""); tally[k] = (tally[k] || 0) + 1; }
	return { out, seen, crease, worst: worst.slice(0, 8), tally };
}).then(r => ({ ...r, errors })), { limit: 170000 });
console.log("Moving faster than 1 m/s: share of pictures more than 60 degrees off, share going backwards, longest time backwards (s), jumps, fastest turn (rad/s)");
console.table(res.out); console.log("In the stance:", JSON.stringify(res.crease)); console.log(JSON.stringify(res.seen), "\nBackwards for 0.2 s or more:", JSON.stringify(res.tally, null, 1), "\n" + res.worst.join("\n"), res.errors.slice(0, 3));
const s = res.seen, ok = !res.errors.length && res.crease.afterReplay > 500 && !res.crease.turned && !res.crease.apart && s.balls > 60 && s.newBowlers > 2 && s.replays > 1 && [ "fast", "left", "spin", "chuck", "lob" ].every(k => s.styles[k]) && [ "ready", "runup", "flight", "live", "dead" ].every(k => s.phases[k]) &&
	Object.values(res.out).every(t => t.longest <= 0.1 && t.over60 < 3 && t.jumps === 0);
console.log(ok ? "Facing test passed" : "Facing test FAILED"); process.exit(ok ? 0 : 1);
