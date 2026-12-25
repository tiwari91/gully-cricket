// Loads the sculpted models (models/*.glb, made by tools/blender). If one is missing or broken,
// the game goes on with the simple shapes for that thing.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const ready = new Map();
export const model = name => ready.get(name) || null;
const srgb = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

// The files are packed small. This turns one mesh into plain three.js data: real sizes, linear colours, a region number.
function unpack(m) {
	const from = m.geometry, g = new THREE.BufferGeometry(), at = from.attributes, n = at.position.count, s = m.scale.x, o = m.position;
	const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) { P[i * 3] = at.position.getX(i) * s + o.x; P[i * 3 + 1] = at.position.getY(i) * s + o.y; P[i * 3 + 2] = at.position.getZ(i) * s + o.z; N[i * 3] = at.normal.getX(i); N[i * 3 + 1] = at.normal.getY(i); N[i * 3 + 2] = at.normal.getZ(i); }
	g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(from.index);
	if (at.color) {
		const C = new Float32Array(n * 3), R = new Float32Array(n), c = at.color;
		for (let i = 0; i < n; i++) { C[i * 3] = srgb[Math.round(c.getX(i) * 255)]; C[i * 3 + 1] = srgb[Math.round(c.getY(i) * 255)]; C[i * 3 + 2] = srgb[Math.round(c.getZ(i) * 255)]; R[i] = c.getW(i); }
		g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setAttribute("region", new THREE.BufferAttribute(R, 1));
	}
	if (at.uv) { g.setAttribute("uv", at.uv); }
	if (at.skinIndex) { g.setAttribute("skinIndex", at.skinIndex); g.setAttribute("skinWeight", at.skinWeight); }
	const mo = from.morphAttributes.position;
	if (mo) {
		g.morphTargetsRelative = true;
		g.morphAttributes.position = mo.map(a => { const M = new Float32Array(n * 3); for (let i = 0; i < n; i++) { M[i * 3] = a.getX(i) * s; M[i * 3 + 1] = a.getY(i) * s; M[i * 3 + 2] = a.getZ(i) * s; } return new THREE.BufferAttribute(M, 3); });
	}
	return g;
}
async function one(name, base) {
	const res = await fetch(new URL(name + ".glb", base), { signal: AbortSignal.timeout(60000) }); if (!res.ok) { throw new Error(res.status); }
	const gltf = await new GLTFLoader().parseAsync(await res.arrayBuffer(), ""), parts = {};
	for (const m of gltf.scene.children) { if (m.isMesh) { parts[m.name] = { geo: unpack(m), extras: m.userData }; } }
	ready.set(name, { parts, ...gltf.scene.userData });
}
// Pictures for the walls and the ground.
const pictures = new Map();
export const picture = name => pictures.get(name) || null;
async function look(name, base) { const i = new Image(); i.src = new URL("tex/" + name.slice(4) + ".webp", base).href; await i.decode(); pictures.set(name.slice(4), i); }
export async function loadModels(names, step = () => {}) {
	const base = new URL("../../models/", import.meta.url), failed = [], heavy = n => n === "lane" || n === "terrace" ? 7 : n === "beach" || n === "maidan" ? 4 : n.startsWith("tex/") ? 0.4 : 1, all = names.reduce((s, n) => s + heavy(n), 0); let done = 0;
	await Promise.all(names.map(n => (n.startsWith("tex/") ? look(n, base) : one(n, base)).catch(() => { failed.push(n); }).finally(() => step((done += heavy(n)) / all))));
	return failed;
}
