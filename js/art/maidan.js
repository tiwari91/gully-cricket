// The maidan: a big dusty field where ten matches are played at the same time. Gives the same things as buildLane.
// The people of the other matches are very simple and drawn together, a few calls for all of them.
import * as THREE from "three";
import { SITES } from "../sim/sites.js";
import { model } from "./models.js";
import { Builder, HAND, canvas, matte, noise } from "./kit.js";
import { painted, pitchChalk, sign } from "./lane.js";
import { flock, floor, have, plain, sculpted } from "./places.js";

const V3 = THREE.Vector3, Z0 = 6.5, Z1 = -32, LONG = Z0 - Z1, TAU = Math.PI * 2;
// Where the other matches are: x, z, turn. The same list as in tools/blender/maidan.py.
const MATCHES = [ [ -25, -27, 0.5 ], [ 25, -31, -0.35 ], [ -9, -55, 1.3 ], [ 17, -61, 0.2 ], [ -40, -58, -0.4 ], [ 45, -55, 0.9 ], [ -27, 21, -0.6 ], [ 25, 25, 0.5 ], [ 0, 39, 1.4 ] ];
const FIELD = [ [ 5, -3 ], [ -6, -5 ], [ 8, 4 ], [ -8, 6 ], [ 3, 14 ], [ -4, 12 ] ], SHIRTS = [ "#e8402f", "#2f7fc4", "#f2bd3f", "#f4efe2", "#3f9a5a", "#e86aa0", "#7b4b8e", "#f08a2e", "#8fc8d8" ];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = u => { u = cl(u); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u;

// ---- the other matches: bowl, hit, run, throw it back, and again ----
function others(root) {
	const N = FIELD.length + 4, n = N * MATCHES.length, r = noise(83), o = new THREE.Object3D(), hand = new THREE.Object3D(), M = new THREE.Matrix4(), c = new THREE.Color();
	const make = (b, count, mat = matte) => { const m = new THREE.InstancedMesh(b.geometry(), mat, count); m.frustumCulled = false; root.add(m); return m; };
	const shirt = make(new Builder().round(0.32, 0.44, 0.19, 0.07, "#ffffff", 0, 0.86, 0).tube(0.06, 0.055, 0.18, "#ffffff", -0.18, 0.95, 0, 0, 0, -0.35, 7).tube(0.06, 0.055, 0.18, "#ffffff", 0.18, 0.95, 0, 0, 0, 0.35, 7), n);
	const head = make(new Builder().ball(0.115, "#9c6844", 0, 1.23, 0, [ 0.92, 1.1, 0.98 ], 10).ball(0.122, "#241a16", 0, 1.27, 0.025, [ 0.95, 0.9, 1 ], 10).tube(0.045, 0.045, 0.1, "#9c6844", 0, 1.1, 0).round(0.3, 0.2, 0.19, 0.06, "#4a4f66", 0, 0.6, 0), n);
	const legs = make(new Builder().tube(0.075, 0.06, 0.26, "#4a4f66", 0, -0.1, 0, 0, 0, 0, 7).tube(0.05, 0.038, 0.36, "#9c6844", 0, -0.36, 0, 0, 0, 0, 7).round(0.09, 0.06, 0.2, 0.025, "#efe9dc", 0, -0.55, -0.04), n * 2), arms = make(new Builder().tube(0.04, 0.03, 0.42, "#9c6844", 0, -0.24, 0, 0, 0, 0, 6).ball(0.04, "#9c6844", 0, -0.46, 0, 1, 6), n * 2);
	const bats = make(new Builder().tube(0.016, 0.016, 0.24, "#3a2a20", 0, -0.5, 0, 0, 0, 0, 6).round(0.11, 0.5, 0.045, 0.015, "#dcb57c", 0, -0.85, 0), MATCHES.length * 2), balls = make(new Builder().ball(0.075, "#f7f3da", 0, 0, 0, 1, 7), MATCHES.length);
	const spot = make(new Builder().add(new THREE.CircleGeometry(0.3, 14).rotateX(-Math.PI / 2), "#6e5236", 0, 0, 0, 0, 0, 0, [ 1, 1, 1.5 ]), n, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }));
	for (let i = 0; i < n; i++) { const team = Math.floor(i / N); shirt.setColorAt(i, c.set(SHIRTS[Math.floor(r() * SHIRTS.length)]).multiplyScalar(0.85 + r() * 0.2)); head.setColorAt(i, c.setScalar(0.8 + ((i * 7 + team) % 5) * 0.09)); }
	const all = MATCHES.map(([ x, z, w ], m) => ({ x, z, c: Math.cos(w), s: Math.sin(w), w, long: 8.6 + r() * 2, at: r() * 9, who: Array.from({ length: N }, () => ({ size: 0.94 + r() * 0.2, a: r() * 6 })), m })), rand = (a, b) => { const q = Math.sin(a * 91.7 + b * 47.3) * 43758.5; return q - Math.floor(q); };
	// One match at the moment t, in its own directions: a to the side, e along the pitch. The batter stands at e = -10.
	const P = Array.from({ length: N }, () => ({ a: 0, e: 0, fa: 0, fe: 0, run: 0, arm: 0, hit: 0 })), ball = { a: 0, e: 0, y: 0 };
	const at = (G, t) => {
		const turn = Math.floor((t + G.at) / G.long), u = t + G.at - turn * G.long, k = rand(turn, G.m), side = k * TAU, far = 7 + rand(turn + 5, G.m) * 9, hits = rand(turn, G.m + 9) > 0.22, B = { a: 0.4, e: -10 }, end = { a: cl(Math.cos(side) * far, -13, 13), e: -10 + Math.abs(Math.sin(side)) * far * 1.5 + 2 };
		const set = (p, a, e, fa, fe, run = 0, arm = 0) => { p.a = a; p.e = e; p.fa = fa; p.fe = fe; p.run = run; p.arm = arm; p.hit = 0; };
		if (u < 2.4) { ball.a = -0.5; ball.e = mix(17, 10.4, cl((u - 0.7) / 1.7)); ball.y = 1; } else if (u < 3.1) { const q = (u - 2.4) / 0.7; ball.a = mix(-0.5, 0.35, q); ball.e = mix(10, -9.4, q); ball.y = q < 0.72 ? mix(1.6, 0.06, (q / 0.72) ** 1.6) : (q - 0.72) * 1.9; } else if (hits) { const q = ease((u - 3.1) / 1.9) ** 0.6, back = ease((u - 5.8) / 0.9); ball.a = mix(mix(0.35, end.a, q), 0, back); ball.e = mix(mix(-9.4, end.e, q), 9, back); ball.y = back > 0 && back < 1 ? 1 + Math.sin(back * Math.PI) * 2 : Math.abs(Math.sin(q * 7)) * 1.6 * (1 - q) + 0.06; } else { ball.a = 0.3; ball.e = -12.4; ball.y = 0.7; }
		// bowler, batter, the other batter, keeper, then the field
		const walk = cl((u - 6.8) / 1.4), up = cl((u - 0.7) / 1.7); set(P[0], -0.6, u < 2.4 ? mix(17, 10.6, up) : mix(9.4, 17, walk), ball.a, u < 2.4 || walk <= 0 ? -20 : 40, u > 0.7 && u < 2.5 ? 1 : walk > 0 && walk < 1 ? 0.6 : 0, u > 2.05 && u < 2.75 ? (u - 2.05) / 0.7 * TAU : 0);
		const runs = hits && far > 9 ? ease((u - 3.6) / 2.4) : 0, on = runs > 0 && runs < 1 ? 1 : 0; set(P[1], B.a, mix(-10, 9, runs), on ? B.a : 0, on || runs < 1 ? 30 : -30, on); P[1].hit = 1 + (u > 2.9 && u < 3.6 ? (u - 2.9) / 0.7 : 0); set(P[2], 1.5, mix(9, -10, runs), 1.5, on || runs < 1 ? -30 : 30, on); P[2].hit = 1; set(P[3], 0.2, -13, ball.a, ball.e, 0, u > 2.4 && u < 3.5 ? 0.5 : 0);
		let near = 0, best = 99; FIELD.forEach(([ a, e ], i) => { const d = Math.hypot(a - end.a, e - end.e); if (d < best) { best = d; near = i; } });
		FIELD.forEach(([ a, e ], i) => { const go = hits && i === near ? ease((u - 3.4) / 1.9) * (1 - ease((u - 6.6) / 1.6)) : 0, sway = Math.sin(t * 0.5 + G.who[i + 4].a) * 0.7; set(P[i + 4], mix(a + sway * 0.4, end.a, go), mix(e + sway, end.e, go), u > 6.6 && go > 0 ? a : ball.a, u > 6.6 && go > 0 ? e : ball.e, go > 0.02 && go < 0.98 ? 1 : 0.12, i === near && u > 5.6 && u < 6.2 ? 3 : 0); });
	};
	const push = (x, z, out) => { out[0] = Math.abs(x) < 10.6 && z < 8 && z > -34 ? Math.sign(x || 1) * 10.6 : x; out[1] = z; return out; }, q = [ 0, 0 ];
	// The night of the final: nobody plays, everybody stands round our line and looks at the ball.
	const seats = Array.from({ length: n }, (_, i) => { const u = i / n, row = i % 3, off = 1.3 + row * 0.85 + r() * 0.3; if (u < 0.36) { return [ -9 - off, 4.5 - (u / 0.36) * 35 + r() * 0.5 ]; } if (u < 0.72) { return [ 9 + off, 4.5 - ((u - 0.36) / 0.36) * 35 + r() * 0.5 ]; } if (u < 0.88) { return [ -8.6 + ((u - 0.72) / 0.16) * 17.2, -32 - off ]; } return [ -8 + ((u - 0.88) / 0.12) * 16, 6.6 + off ]; }).map(([ x, z ]) => x < 0 && z < -13.2 && z > -17.6 ? [ x - 3.4, z ] : x < -9 && z < -19.8 && z > -22.6 || x > 9 && x < 11 && z < -11.4 && z > -14.6 ? [ x + Math.sign(x) * 2.2, z ] : [ x, z ]);
	let glad = -99; const watch = (t, look) => {
		for (let i = 0; i < n; i++) {
			const [ x, z ] = seats[i], w = all[Math.floor(i / N)].who[i % N], k = cl(1 - (t - glad) / 3), up = k > 0 ? Math.abs(Math.sin(t * (6 + w.a * 0.3) + w.a)) * k : 0, sit = i % 3 === 0 && !k ? 0.3 : 0, yaw = Math.atan2(x - look.x, z - look.z);
			o.position.set(x, up * 0.22 - sit, z); o.rotation.set(0, yaw + Math.sin(t * 0.6 + w.a) * 0.08, 0, "YXZ"); o.scale.setScalar(w.size); o.updateMatrix(); shirt.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix); spot.setMatrixAt(i, M.makeTranslation(x, 0.035, z));
			for (const s of [ 0, 1 ]) { const q = s ? 1 : -1; hand.position.set(q * 0.085, 0.6, 0); hand.rotation.set(sit ? 1.45 : 0, 0, q * 0.08); hand.updateMatrix(); legs.setMatrixAt(i * 2 + s, M.multiplyMatrices(o.matrix, hand.matrix)); hand.position.set(q * 0.2, 1.03, 0); hand.rotation.set(k > 0 ? 2.7 + Math.sin(t * 9 + w.a) * 0.3 : sit ? 0.9 : 0.15 + (i % 5 === 1 ? 1.1 : 0), 0, q * (k > 0 ? -0.25 : 0.14)); hand.updateMatrix(); arms.setMatrixAt(i * 2 + s, M.multiplyMatrices(o.matrix, hand.matrix)); }
		}
		for (const m of [ shirt, head, legs, arms, spot ]) { m.instanceMatrix.needsUpdate = true; }
	};
	const draw = t => {
		let i = 0; for (const G of all) {
			at(G, t); const W = (a, e) => push(G.x + G.c * a + G.s * e, G.z - G.s * a + G.c * e, q);
			P.forEach((p, j) => {
				const w = G.who[j], S = w.size, st = Math.sin(t * 11 + w.a) * p.run, bob = Math.abs(Math.cos(t * 11 + w.a)) * p.run * 0.05 + Math.sin(t * 2 + w.a) * 0.006; W(p.fa, p.fe); const fx = q[0], fz = q[1]; W(p.a, p.e); const x = q[0], z = q[1], yaw = Math.atan2(x - fx, z - fz);
				o.position.set(x, bob, z); o.rotation.set(-p.run * 0.16 - (p.hit ? 0.2 : 0), yaw, 0, "YXZ"); o.scale.setScalar(S); o.updateMatrix(); shirt.setMatrixAt(i, o.matrix); head.setMatrixAt(i, o.matrix);
				M.makeTranslation(x + 0.1, 0.035, z - 0.1); spot.setMatrixAt(i, M);
				for (const s of [ 0, 1 ]) {
					const k = s ? 1 : -1; hand.position.set(k * 0.085, 0.6, 0); hand.rotation.set(k * st * 0.95, 0, k * (p.run < 0.3 ? 0.09 : 0.02)); hand.updateMatrix(); legs.setMatrixAt(i * 2 + s, M.multiplyMatrices(o.matrix, hand.matrix));
					hand.position.set(k * 0.2, 1.03, 0); if (p.hit) { const sw = p.hit - 1; hand.rotation.set(sw > 0 ? 0.7 + Math.sin(sw * Math.PI) * 1.2 : 0.6 + (p.run ? k * st * 0.4 : 0), 0, -k * 0.32 + (sw > 0 ? Math.sin(sw * TAU) * 0.9 : 0)); } else { hand.rotation.set(p.arm && s ? -p.arm : -k * st * 0.9 + (p.run < 0.3 ? 0.12 : 0.3), 0, k * 0.16); } hand.updateMatrix(); arms.setMatrixAt(i * 2 + s, M.multiplyMatrices(o.matrix, hand.matrix)); if (p.hit && s) { bats.setMatrixAt(G.m * 2 + (j === 1 ? 0 : 1), M); }
				} i++;
			});
			W(ball.a, ball.e); M.makeTranslation(q[0], ball.y + 0.02, q[1]); balls.setMatrixAt(G.m, M);
		}
		for (const m of [ shirt, head, legs, arms, bats, balls, spot ]) { m.instanceMatrix.needsUpdate = true; }
	};
	draw(3); return { draw, watch, cheer(t) { glad = t; }, night(on) { bats.visible = balls.visible = !on; } };
}
// ---- the lamps of the final: four tall poles, and strings of bulbs along the line ----
function lamps(root) {
	const g = new THREE.Group(), b = new Builder(), lit = new Builder(), glow = canvas(128, 128, (c, w, h) => { const q = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); q.addColorStop(0, "rgba(255,240,205,.95)"); q.addColorStop(0.16, "rgba(255,226,170,.42)"); q.addColorStop(1, "rgba(255,210,140,0)"); c.fillStyle = q; c.fillRect(0, 0, w, h); });
	const halo = (x, y, z, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); };
	for (const [ x, z ] of [ [ -12.6, -34.5 ], [ 12.6, -34.5 ], [ -13.4, 7.5 ], [ 13.4, 7.5 ] ]) { b.tube(0.13, 0.08, 8.4, "#8d9698", x, 4.2, z).box(2.3, 1.15, 0.1, "#5c6568", x, 8.6, z); const s = z < 0 ? 1 : -1; for (let i = 0; i < 6; i++) { lit.tube(0.27, 0.27, 0.08, "#fff6dc", x - 0.72 + (i % 3) * 0.72, 8.32 + Math.floor(i / 3) * 0.55, z + s * 0.1, Math.PI / 2); } halo(x, 8.6, z + s * 0.3, 6.5); }
	const posts = [ -31.6, -21.4, -11.2, -1, 6.4 ], cols = [ "#ffd98a", "#ffd98a", "#ff9d7a", "#ffd98a", "#9fe0d0" ]; let n = 0; const rope = []; const string = (a, c) => { for (let i = 0; i <= 14; i++) { const u = i / 14, x = mix(a[0], c[0], u), z = mix(a[1], c[1], u), y = 3.05 - Math.sin(u * Math.PI) * 0.55; rope.push(x, y + 0.05, z); if (i) { rope.push(x, y + 0.05, z); } if (i % 2) { lit.ball(0.06, cols[n++ % 5], x, y - 0.02, z, 1, 6); } } rope.pop(); rope.pop(); rope.pop(); };
	for (const s of [ -1, 1 ]) { posts.forEach((z, i) => { b.tube(0.035, 0.03, 3.1, "#9a7650", s * 9.35, 1.55, z); if (i) { string([ s * 9.35, posts[i - 1] ], [ s * 9.35, z ]); } }); } string([ -9.35, -31.6 ], [ 0, -32.4 ]); string([ 0, -32.4 ], [ 9.35, -31.6 ]); b.tube(0.035, 0.03, 3.1, "#9a7650", 0, 1.55, -32.4);
	g.add(b.mesh(matte, { cast: false })); const m = lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }), { cast: false, receive: false }); g.add(m); const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(rope, 3)), new THREE.LineBasicMaterial({ color: "#2a2622" })); g.add(l); g.visible = false; g.lights = g.children.filter(o => o.isSprite || o === m); root.add(g); return g;
}
// ---- a train behind the trees, about once a minute ----
function train(root) {
	const parts = model("maidan").parts, front = new THREE.Mesh(parts.engine0.geo, matte), cars = new THREE.InstancedMesh(parts.coach0.geo, matte, 7), M = new THREE.Matrix4(), g = new THREE.Group(); for (let i = 0; i < 7; i++) { cars.setMatrixAt(i, M.makeTranslation(-12.6 - i * 13.5, 0, 0)); } cars.frustumCulled = false; g.add(front, cars); g.position.set(0, 2.55, -92.7); root.add(g);
	return t => { const u = (t + 47) % 62; g.visible = u < 34; g.position.x = -140 + u * 11.5; };
}
// The ground outside the line: small stones and dry grass, worked out where you look, so it needs no picture.
const earth = matte.clone(); earth.onBeforeCompile = s => {
	s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 gp;").replace("#include <begin_vertex>", "#include <begin_vertex>\ngp = position;");
	s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 gp; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }")
		.replace("#include <color_fragment>", "#include <color_fragment>\nfloat far = smoothstep(60., 8., length(vViewPosition)), a = n2(gp.xz * .8), b = n2(gp.xz * 3.1), c = n2(gp.xz * 17.) * .6 + n2(gp.xz * 41.) * .4; diffuseColor.rgb *= 1. + (a - .5) * .22 + (b - .5) * .16 + (c - .5) * .34 * far; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .34, .11) * (.7 + c * .7), smoothstep(.56, .72, a * .6 + b * .25 + c * .25 * far) * .42);");
};
// ---- dust that the wind lifts from the ground ----
function dust(root, n) {
	const map = canvas(128, 128, (c, w, h) => { const r = noise(9); for (let i = 0; i < 46; i++) { const a = r() * TAU, d = r() * 34, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.7, s = 9 + r() * 20, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, "rgba(240,216,176,.13)"); g.addColorStop(1, "rgba(240,216,176,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); } }), r = noise(31);
	const all = Array.from({ length: n }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); root.add(m); return { m, z: -36 - r() * 34, a: r(), v: 0.05 + r() * 0.04, x: (r() - 0.5) * 60, s: 5 + r() * 6, i }; });
	return t => { for (const q of all) { const u = (t * q.v + q.a) % 1; q.m.position.set(q.x + u * 22, q.s * 0.22 + u * 0.8, q.z); q.m.scale.set(q.s * (0.8 + u * 1.3), q.s * (0.45 + u * 0.35), 1); q.m.material.opacity = Math.sin(u * Math.PI) * 0.8; } };
}

export function buildMaidan() {
	const S = SITES.maidan, H = S.half, root = new THREE.Group(), done = have("maidan"), k = 80, box = tag => S.boxes.find(b => b.tag === tag); root.name = "maidan"; root.userData.done = done;
	const lines = (c, k2) => {
		const r = noise(4242), px = x => (x + H) * k2, pz = z => (z - Z1) * k2, chalk = pitchChalk(c, px, pz, k2, r, 5.5); for (let q = 0; q < 3; q++) { chalk(-H + 0.1, Z1 + 0.1, H - 0.1, Z1 + 0.1); for (const s of [ -1, 1 ]) { for (let z = Z1; z < Z0; z += LONG / 4) { chalk(s * (H - 0.1), z, s * (H - 0.1), z + LONG / 4); } } }
		c.fillStyle = "#fffaf0"; c.globalAlpha = 0.9; const put = (text, x, z, size, turn = 0) => { c.save(); c.translate(px(x), pz(z)); c.rotate(turn); c.scale(1, 1.6); c.font = `bold ${k2 * size}px ${HAND}`; c.textAlign = "center"; c.fillText(text, 0, 0); c.restore(); };
		for (const [ x, z ] of [ [ -8, -13.2 ], [ 7.9, -13.8 ], [ -8, -25.8 ], [ 7.9, -26.6 ], [ 0, -30.2 ] ]) { put("4", x, z, 1.15); } c.globalAlpha = 1;
	};
	floor(root, done ? painted("maidan-ground", 2 * H, LONG, k, c => lines(c, k)) : canvas(2 * H * 40, LONG * 40, (c, w, h) => { c.fillStyle = "#cfa877"; c.fillRect(0, 0, w, h); lines(c, 40); }), H, [ [ -H, H, Z0, Z1 ] ]);
	let folk = null, night = false, poles = null, rail = () => {}, wind = () => {};
	if (done) {
		sculpted(root, "maidan", [ "town", "townflat", "townwall" ], [ "coach", "engine", "townflat" ]); { const m = new THREE.Mesh(model("maidan").parts.townflat0.geo, earth); m.receiveShadow = true; root.add(m); } folk = others(root); poles = lamps(root); rail = train(root); wind = dust(root, 7);
		// The board that somebody nailed to the tree, and the name on the cart.
		const t = box("trunk"), face = (w, h, k2, draw, x, y, z, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvas(w * k2, h * k2, draw), roughness: 0.9 })); m.position.set(x, y, z); m.rotation.y = yaw; root.add(m); };
		face(0.8, 0.5, 400, (c, w, h) => sign(c, 0, 0, w, h, "#fbf0cf", "#1f5c86", [ "OUR CORNER", "since 7 a.m." ]), (t.x0 + t.x1) / 2, 1.62, t.z1 > t.z0 ? t.z1 + 0.17 : t.z0 + 0.17, 0);
		face(1.4, 0.32, 300, (c, w, h) => { c.fillStyle = "#fff1d6"; c.fillRect(0, 0, w, h); c.fillStyle = "#b03a5e"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `bold ${h * 0.6}px ${HAND}`; c.fillText("COLD KULFI", w / 2, h * 0.52, w * 0.92); }, -10.08, 0.83, -15.4, Math.PI / 2);
	} else { plain(root, S); root.add(new Builder().span(-170, 170, -0.4, -0.02, -200, 110, "#cfa877").mesh(matte, { cast: false })); }
	const birds = flock(root, 6, null, { body: "#6a4a34", head: "#8a6a4c", tail: "#5a3e2c", wing: "#7a563c", size: 2.9, flap: 0.1, at: [ 6, 17, -62 ], wide: 1.6, pace: 0.16 });
	// The balls of other people: easy to tell from ours, if somebody only looked.
	const ball = c => { const m = new Builder().ball(0.085, c, 0, 0, 0, 1, 14).ring(0.0855, 0.004, "#fff6df", 0, 0, 0).mesh(matte); m.visible = false; root.add(m); return m; }, three = [ "#ff3d2e", "#2f8fe0", "#fff6df" ].map(ball), stray = ball("#ff2f6a");
	stray.scale.setScalar(1.8); const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvas(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.16, "rgba(255,40,100,.95)"); g.addColorStop(0.45, "rgba(255,50,110,.42)"); g.addColorStop(1, "rgba(255,60,110,0)"); c.fillStyle = g; c.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false, depthTest: false })); shine.visible = false; root.add(shine);
	let now = 0; const MIDDLE = { x: 0, z: -9 }, roll = (m, x, z) => { m.visible = true; m.position.set(x, 0.085, z); m.rotation.set(z / 0.085, 0, -x / 0.085); };
	return {
		root, stray, shine, windows: {},
		setPlace(place, dark = 0) { night = place === "lamps"; if (folk) { folk.night(night); poles.visible = night; for (const m of poles.lights) { m.visible = dark < 0.5; } } },
		 breakWindow() {}, mendWindows() {},
		anchors: { aunty: new V3(-9.75, 0, -14.1), washing: new V3(-4, 1.4, -27), endWall: new V3(0, 1.6, Z1) },
		update(t, still, game) {
			const T = game && game.phase === "traffic" && game.traffic && game.traffic.kind === "balls" ? game.traffic : null, L = game && game.live && [ "live", "dead" ].includes(game.phase) ? game.live.stray : null;
			three.forEach((m, i) => { const q = T && T.balls[i]; m.visible = !!q && T.t >= q.late && Math.abs(q.x) < 16; if (m.visible) { roll(m, q.x, q.z); } });
			stray.visible = !!L && L.on; if (stray.visible) { roll(stray, L.x, L.z); stray.position.y = 0.153; }
			// In the wrong hand it shines for a moment.
			const held = stray.visible && L.by ? cl(L.by.wrong / 1.5) : 0; shine.visible = held > 0; shine.scale.setScalar(2.1 + 0.7 * Math.sin(held * 16)); shine.material.opacity = Math.min(1, held * 2.5);
			if (folk) { if (night) { now = t; folk.watch(still ? 3 : t, game && game.ball.shown ? game.ball : MIDDLE); } else { folk.draw(still ? 3 : t); } } rail(still ? 60 : t); if (!night) { wind(still ? 4 : t); } birds.update(still ? 0 : t);
		},
		hitWashing() {}, onEvent(e) { if (night && folk && (e.type === "end" || e.type === "result" && (e.boundary || e.out))) { folk.cheer(now); } }
	};
}
