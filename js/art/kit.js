// Small helpers for building placeholder shapes. Many small parts are merged into one
// mesh with colours stored per vertex, so the whole lane costs only a few draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const col = new THREE.Color();
export function paint(geo, colour) {
	const g = geo.index ? geo.toNonIndexed() : geo;
	col.set(colour);
	const n = g.attributes.position.count, a = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
	g.setAttribute("color", new THREE.BufferAttribute(a, 3));
	for (const k of Object.keys(g.attributes)) { if (![ "position", "normal", "color" ].includes(k)) { g.deleteAttribute(k); } }
	return g;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export class Builder {
	constructor() { this.parts = []; }
	add(geo, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
		const g = paint(geo, colour);
		if (Array.isArray(s)) { S.set(...s); } else { S.set(s, s, s); }
		g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S));
		this.parts.push(g);
		return this;
	}
	// Box by its limits: handy for matching the simulation's boxes.
	span(x0, x1, y0, y1, z0, z1, colour, round = 0) {
		const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
		const g = round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d);
		return this.add(g, colour, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
	}
	box(w, h, d, colour, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), colour, x, y, z, rx, ry, rz); }
	round(w, h, d, r, colour, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, 2, r), colour, x, y, z, rx, ry, rz); }
	ball(r, colour, x, y, z, s = 1, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), colour, x, y, z, 0, 0, 0, s); }
	tube(r0, r1, h, colour, x, y, z, rx, ry, rz, seg = 12) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), colour, x, y, z, rx, ry, rz); }
	pill(r, l, colour, x, y, z, rx, ry, rz) { return this.add(new THREE.CapsuleGeometry(r, l, 4, 10), colour, x, y, z, rx, ry, rz); }
	ring(r, t, colour, x, y, z, rx, ry, rz, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, 7, 20, arc), colour, x, y, z, rx, ry, rz); }
	geometry() { return mergeGeometries(this.parts); }
	mesh(material, { cast = true, receive = true } = {}) {
		const m = new THREE.Mesh(this.geometry(), material);
		m.castShadow = cast; m.receiveShadow = receive;
		return m;
	}
}
export const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
export const satin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 });

// Repeatable noise for painted surfaces (the art does not need the game's random generator).
export function noise(seed) {
	let a = seed;
	return () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
}
export function canvas(w, h, draw) {
	const c = document.createElement("canvas");
	c.width = w; c.height = h;
	draw(c.getContext("2d"), w, h);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
}
export const HAND = "\"Marker Felt\", \"Chalkboard SE\", \"Comic Sans MS\", \"Trebuchet MS\", sans-serif";
