// The beach: sand, a sea that breathes, an old boat at the end. Gives the same things as buildLane.
// The edge of the water is worked out in sim/sites.js, so the line that you see is the line that counts.
import * as THREE from "three";
import { SITES } from "../sim/sites.js";
import { model } from "./models.js";
import { Builder, HAND, canvas, matte, noise } from "./kit.js";
import { painted, pitchChalk } from "./lane.js";
import { flock, floor, have, leafy, plain, sculpted } from "./places.js";

const V3 = THREE.Vector3, Z0 = 6.5, Z1 = -32, LONG = Z0 - Z1;

// ---- the water ----
// The same line as seaEdge() in sim/sites.js.
const EDGE = "float edge(float z){ return 5.35 + .5 * sin(t * .62) + .22 * sin(z * .42 + t * .35) + .1 * sin(z * 1.15 - t * .5) - reach * (7.6 + .5 * sin(z * .5)); } float bed(float x, float z){ float d = x - edge(z); return min(d, max(0., d - reach * 7.6) + 1.5); }";
function sea(root) {
	const xs = [], zs = []; for (let x = -9; x < 13; x += 0.3) { xs.push(x); } for (const x of [ 13, 15, 18, 22, 28, 36, 50, 75, 110, 170, 260 ]) { xs.push(x); } for (let z = 90; z > 15; z -= 7) { zs.push(z); } for (let z = 15; z > -46; z -= 0.6) { zs.push(z); } for (const z of [ -46, -52, -60, -72, -90, -115, -150, -200, -260 ]) { zs.push(z); }
	const pos = [], idx = [], n = zs.length; for (const x of xs) { for (const z of zs) { pos.push(x, 0, z); } } for (let i = 0; i < xs.length - 1; i++) { for (let j = 0; j < n - 1; j++) { const a = i * n + j; idx.push(a, a + n, a + 1, a + n, a + n + 1, a + 1); } }
	const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
	const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, reach: { value: 0 }, sun: { value: new V3(...GLOW).normalize() } },
		vertexShader: `uniform float t, reach; varying vec3 w; varying float d; ${EDGE}
			void main(){ vec3 p = position; d = p.x - edge(p.z); p.y = .014 + clamp(bed(p.x, p.z) * .055, 0., .22) + smoothstep(1., 6., d) * .045 * sin(d * 1.05 + t * 1.5 + p.z * .16) + smoothstep(8., 26., d) * .1 * sin(p.x * .4 + t * .9 + p.z * .13); w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
		fragmentShader: `uniform float t, reach; uniform vec3 sun; varying vec3 w; varying float d; ${EDGE}
			float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
			void main(){
				float d = w.x - edge(w.z), lace = n2(w.xz * vec2(5., 4.) + vec2(t * .25, 0.)) * .6 + n2(w.xz * 11.) * .4;
				float e = d + (lace - .5) * .34;
				// Wet sand that the last wave left behind shines a little.
				if (e < 0.) { float f = smoothstep(-1.5, 0., e) * .30; if (f < .01) { discard; } gl_FragColor = vec4(.42, .33, .27, f); return; }
				vec3 view = normalize(cameraPosition - w); float far = length(cameraPosition - w);
				vec2 q = w.xz; float s = 1. / (1. + far * .035);
				vec3 nn = normalize(vec3((n2(q * 1.3 + t * vec2(-.5, .22)) - .5) * .9 + (n2(q * 3.7 + t * vec2(-.8, -.4)) - .5) * .55, 2.1 / s, (n2(q * 1.1 + t * vec2(.3, -.35) + 9.) - .5) * .9 + (n2(q * 4.1 + t * vec2(-.5, .6) + 5.) - .5) * .55));
				e = min(e, bed(w.x, w.z)); float deep = smoothstep(0., 11., e), fres = pow(1. - max(dot(view, nn), 0.), 3.2);
				vec3 c = mix(vec3(.70, .66, .50), vec3(.26, .60, .60), smoothstep(0., 3.2, e)); c = mix(c, vec3(.08, .34, .46), deep);
				vec3 r = reflect(-view, nn); float up = clamp(r.y, 0., 1.); vec3 sky = mix(vec3(1., .74, .48), vec3(.62, .66, .74), smoothstep(0., .5, up)); c = mix(c, sky, clamp(fres * .72 + .05, 0., .8) * smoothstep(0., 2., e));
				float gl = max(dot(r, sun), 0.); c += vec3(1., .74, .42) * (pow(gl, 26.) * .30 + pow(gl, 260.) * 1.4) * smoothstep(.3, 2.5, e);
				// The thin white edge, and rows of small waves that roll in behind it.
				float foam = smoothstep(.34, .0, e) * (.55 + lace * .5) + smoothstep(.10, .0, abs(e - .62 - lace * .4)) * .35;
				float row = sin(d * 1.05 + t * 1.5 + w.z * .16 + n2(q * vec2(.3, .22)) * 3.5), crest = smoothstep(.80 - reach * .25, .99, row) * smoothstep(1.4 - reach, 3. - reach * 2., d) * smoothstep(17., 7., d); foam += crest * smoothstep(.36, .74, n2(q * vec2(1.6, 1.1) + vec2(t * .5, 0.)) * .65 + lace * .42);
				c = mix(c, vec3(1., .97, .91), clamp(foam, 0., 1.) * .92); c = mix(c, vec3(.96, .79, .60), smoothstep(45., 190., far) * .8);
				gl_FragColor = vec4(c, clamp(smoothstep(0., 2.6, e) * .62 + .30 + foam + deep, 0., 1.));
			}` });
	const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; root.add(m); return mat.uniforms;
}
export const GLOW = [ 0.62, 0.125, -0.78 ];      // where the sun stands, for the picture (see scene.js)

// ---- the fishing net between two poles ----
function net(root, W) {
	const w = W.x1 - W.x0, h = W.rope - W.y0 + 0.1, nx = 26, ny = 12, g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, base = p.array.slice();
	const map = canvas(Math.round(w * 110), Math.round(h * 110), (c, a, b) => { c.clearRect(0, 0, a, b); c.strokeStyle = "#dfe9dc"; c.lineWidth = 2.6; const s = 13; for (let i = -b; i < a + b; i += s) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + b, b); c.moveTo(i, 0); c.lineTo(i - b, b); c.stroke(); } c.lineWidth = 7; c.strokeStyle = "#d9c39a"; c.strokeRect(2, 2, a - 4, b - 4); });
	const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 })); m.position.set((W.x0 + W.x1) / 2, W.y0 - 0.05 + h / 2, W.z); m.castShadow = true; root.add(m);
	const b = new Builder(); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9; b.ball(0.055, [ "#e8402f", "#f3ead2", "#f2bd3f" ][i % 3], W.x0 + u * w, W.rope - Math.sin(u * Math.PI) * 0.16, W.z, [ 1.3, 0.8, 0.8 ], 8); } root.add(b.mesh(matte));
	let hit = -9;
	return { hit(t) { hit = t; }, update(t) { const k = Math.max(0, 1 - (t - hit) * 0.7); for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = x / w + 0.5, v = 0.5 - y / h, free = Math.sin(u * Math.PI); p.array[i * 3 + 1] = y - Math.sin(u * Math.PI) * 0.16 * (1 - v * 0.4); p.array[i * 3 + 2] = free * v * (0.16 * Math.sin(t * 1.4 + x * 1.1 + y * 2) + 0.1 * Math.sin(t * 2.3 + x * 2.4)) - free * k * 0.9 * Math.cos((t - hit) * 6) * Math.sin(Math.min(1, v * 1.3) * Math.PI * 0.8); } p.needsUpdate = true; g.computeVertexNormals(); } };
}
// Three small crabs. They only know one direction: sideways.
function crabs(root) {
	const b = new Builder().ball(0.07, "#d8553a", 0, 0.06, 0, [ 1.25, 0.6, 0.9 ], 10); for (const s of [ -1, 1 ]) { b.ball(0.014, "#2a1c18", s * 0.03, 0.12, -0.05, 1, 6).tube(0.005, 0.005, 0.04, "#d8553a", s * 0.03, 0.1, -0.05); b.ball(0.034, "#e8704a", s * 0.12, 0.05, -0.08, [ 1, 0.7, 1.3 ], 7); for (let i = 0; i < 3; i++) { b.tube(0.008, 0.006, 0.12, "#c2472f", s * 0.12, 0.035, -0.02 + i * 0.045, 0, 0, s * 1.05); } }
	const g = b.geometry(), all = [ [ 4.2, -7.2, 0 ], [ 3.9, -13.5, 2 ], [ -4.4, -23, 4 ] ].map(([ x, z, a ]) => { const m = new THREE.Mesh(g, matte); m.castShadow = true; root.add(m); return { m, x, z, a }; });
	return (t, ball) => { for (const c of all) { const w = t * 0.5 + c.a, go = Math.sin(w) + 0.35 * Math.sin(w * 2.7), z = c.z + go * 1.5; c.m.position.set(c.x + Math.sin(w * 0.6) * 0.3, Math.abs(Math.sin(t * 16)) * 0.008, z); c.m.rotation.y = Math.PI / 2 + Math.sin(w * 0.7) * 0.4; c.m.visible = !ball || Math.hypot(ball.x - c.m.position.x, ball.z - z) > 0.5; } };
}

export function buildBeach() {
	const S = SITES.beach, H = S.half, root = new THREE.Group(), done = have("beach"), k = 100, box = tag => S.boxes.find(b => b.tag === tag), old = box("end"); root.name = "beach"; root.userData.done = done;
	const lines = (c, k2) => { const r = noise(4242), px = x => (x + H) * k2, pz = z => (z - Z1) * k2, chalk = pitchChalk(c, px, pz, k2, r, 4.5); for (let q = 0; q < 3; q++) { chalk(-H + 0.3, Z1 + 0.1, 5, Z1 + 0.1); } c.globalAlpha = 0.85; c.font = `bold ${k2 * 0.95}px ${HAND}`; c.fillStyle = "#fffaf0"; for (const z of [ -8, -23 ]) { c.save(); c.translate(px(-H + 0.75), pz(z)); c.scale(1, 1.4); c.fillText("4", 0, 0); c.restore(); } c.globalAlpha = 1; };
	const ground = done ? painted("beach-ground", 2 * H, LONG, k, c => lines(c, k)) : canvas(2 * H * 52, LONG * 52, (c, w, h) => { c.fillStyle = "#dcb988"; c.fillRect(0, 0, w, h); lines(c, 52); });
	floor(root, ground, H, [ [ -H, H, Z0, Z1 ] ]);
	let castle = null, sails = [];
	if (done) {
		sculpted(root, "beach", [ "town", "townleaves" ], [ "castle", "sail" ]);
		const parts = model("beach").parts, b = box("castle"), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, m = new THREE.Mesh(parts.castle0.geo, matte); m.position.set(-cx, 0, -cz); m.castShadow = m.receiveShadow = true; castle = new THREE.Group(); castle.position.set(cx, 0, cz); castle.add(m); root.add(castle);
		sails = [ [ 30, -62, 0.7, 1 ], [ 52, -96, 2.6, 1.15 ], [ 24, -108, -0.4, 1.1 ], [ 40, 34, 1.4, 1 ] ].map(([ x, z, yaw, s ], i) => { const q = new THREE.Mesh(parts.sail0.geo, leafy); q.position.set(x, 0.2, z); q.rotation.y = yaw; q.scale.setScalar(s); root.add(q); return { q, i }; });
		// What somebody painted on the old boat: it follows the bend of the planks.
		const tall = old.y1, L = old.x1 - old.x0 + 1.2, w = 7, h = 1.02, y0 = 0.72, g = new THREE.PlaneGeometry(w, h, 36, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2 + y0, u0 = Math.min(0.98, Math.abs(p.getX(i)) / (L / 2)), tt = y / (tall * (1 + 0.42 * u0 ** 3)), u = u0 / (1 + 0.06 * tt * tt); p.setXYZ(i, p.getX(i), y, Z1 - 1.55 + 1.55 * (1 - u ** 2.6) ** 0.75 * tt ** 0.35 + 0.02); } g.computeVertexNormals();
		const art = canvas(1400, 204, (c, a, b2) => { c.clearRect(0, 0, a, b2); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff6df"; c.font = `bold 176px ${HAND}`; c.fillText("6", 190, 104); c.fillText("6", 1210, 104); c.font = `bold 92px ${HAND}`; c.fillText("4", 372, 142); c.fillText("4", 1030, 142); c.font = `bold 74px ${HAND}`; c.fillText("SLOW BUT SURE", 700, 66, 520); c.font = `bold 38px ${HAND}`; c.fillStyle = "#f2d07a"; c.fillText("(only slow)", 700, 138); });
		const name = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })); name.receiveShadow = true; root.add(name);
	} else { plain(root, S); const b = new Builder(); b.span(-60, -H - 3, -0.1, 1.4, -120, 40, "#dcb988").span(-60, 20, -0.4, -0.02, -200, -32, "#dcb988").span(-60, 20, -0.4, -0.02, 6.5, 90, "#dcb988"); root.add(b.mesh(matte, { cast: false })); }
	const water = sea(root), nets = net(root, S.washing), crab = crabs(root), gulls = flock(root, 9, null, { body: "#f4f2ea", head: "#fbfaf4", tail: "#c9d0d4", wing: "#e4e8ea", size: 2.1, flap: 0.35, at: [ 14, 8, -46 ], wide: 1.7, pace: 0.3 });
	let now = 0, broke = -99;
	return {
		root, windows: {}, setPlace() {}, breakWindow() {}, mendWindows() { broke = -99; },
		anchors: { aunty: new V3(-7.55, 0.93, -13.7), washing: new V3(-4, 1.4, S.washing.z), endWall: new V3(0, 1.6, Z1) },
		update(t, still, game) {
			now = t; const T = game && game.phase === "traffic" && game.traffic && game.traffic.kind === "wave" ? game.traffic : null; water.t.value = game ? game.time : t; water.reach.value = T ? T.reach : 0;
			nets.update(still ? 0 : t); gulls.update(still ? 0 : t); crab(still ? 0 : t, game && game.ball.shown ? game.ball : null);
			for (const { q, i } of sails) { const w = still ? 0 : t * 0.7 + i * 2; q.position.y = 0.2 + Math.sin(w) * 0.12; q.rotation.z = Math.sin(w * 0.8) * 0.05; q.rotation.x = Math.sin(w * 0.6 + 1) * 0.04; }
			// The castle falls in a moment. Munni needs a little longer to build it again.
			if (castle) { const u = t - broke, down = u < 0.25 ? u / 0.25 : u < 11 ? 1 : Math.max(0, 1 - (u - 11) / 5); castle.scale.set(1 + down * 0.3, 1 - down * 0.78, 1 + down * 0.3); }
		},
		hitWashing(t) { nets.hit(t); },
		onEvent(e) { if (e.type === "castle") { broke = now; } }
	};
}
