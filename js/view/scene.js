// Renderer, light, sky, and the small effects (dust, glass, water, ball trail).
import * as THREE from "three";

export const SUN = new THREE.Vector3(3.6, 15, 15);
const LIGHT = {
	day: { sky: [ [ 1, .70, .40 ], [ .98, .82, .62 ], [ .42, .63, .80 ] ], fog: "#f3cf9c", hemi: [ "#cfe2ee", "#a77c55", 1.35 ], sun: [ "#ffd29a", 3.3 ], fill: 0.5, exposure: 1.12 },
	terrace: { sky: [ [ .93, .86, .72 ], [ .60, .78, .90 ], [ .20, .47, .80 ] ], fog: "#dcd8c8", hemi: [ "#d6e8f6", "#b98d6c", 1.5 ], sun: [ "#ffe9c8", 3.5 ], fill: 0.55, exposure: 1.02, clouds: 1 },
	beach: { sky: [ [ 1, .76, .50 ], [ .93, .80, .70 ], [ .40, .56, .74 ] ], fog: "#f2cda0", haze: [ 45, 230 ], hemi: [ "#d9dbe8", "#c79a6c", 1.75 ], sun: [ "#ffc58a", 3.4 ], from: [ 15, 9.5, 3 ], disc: [ .62, .125, -.78 ], fill: 0.75, exposure: 1.04, clouds: 0.8 },
	maidan: { sky: [ [ .94, .85, .68 ], [ .80, .82, .78 ], [ .36, .58, .80 ] ], fog: "#e2cda4", haze: [ 30, 165 ], hemi: [ "#dbe6ee", "#c9a06f", 1.55 ], sun: [ "#fff0cc", 3.6 ], from: [ 6, 19, 6 ], fill: 0.5, exposure: 1.0, clouds: 0.55 },
	lamps: { sky: [ [ .16, .13, .24 ], [ .055, .075, .17 ], [ .018, .028, .08 ] ], fog: "#1c1d33", haze: [ 22, 120 ], hemi: [ "#8f9fd8", "#6a5648", .8 ], sun: [ "#ffeccb", 2.9 ], from: [ 9, 15, 11 ], fill: 0.9, exposure: 1.06, cut: 0.7 },
	evening: { sky: [ [ .60, .26, .20 ], [ .22, .15, .30 ], [ .035, .055, .15 ] ], fog: "#3c2c46", hemi: [ "#7f8fd0", "#5a4350", 1.0 ], sun: [ "#a9b6ff", 0.75 ], fill: 0.25, exposure: 1.2 },
	rain: { sky: [ [ .80, .84, .84 ], [ .66, .74, .79 ], [ .42, .53, .62 ] ], fog: "#b9c6ca", hemi: [ "#dbe8ef", "#7d7468", 2.0 ], sun: [ "#fff0d8", 1.35 ], fill: 0.7, exposure: 1.06 }
};
export function makeScene(canvas, high) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.12;
	const scene = new THREE.Scene();
	scene.fog = new THREE.Fog("#f3cf9c", 30, 95);
	const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
		uniforms: { disc: { value: new THREE.Vector3() }, lo: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, clouds: { value: 0 } },
		vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
		fragmentShader: "uniform vec3 lo, mid, hi, disc; uniform float clouds; varying vec3 d; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); } void main(){ float h = clamp(d.y,0.,1.); vec3 k = mix(lo,mid,smoothstep(0.,.16,h)); k = mix(k,hi,smoothstep(.1,.62,h)); if (clouds > 0. && d.y > .0) { vec2 q = d.xz / (d.y + .12) * 1.1; float c = n2(q) * .5 + n2(q * 2.1 + 3.) * .27 + n2(q * 4.3) * .15 + n2(q * 9.) * .08; k = mix(k, vec3(1., .98, .94), smoothstep(.5, .74, c) * clouds * .75 * smoothstep(.0, .12, d.y)); } if (disc.y > 0.) { float g = max(dot(d, normalize(disc)), 0.); k += vec3(1., .62, .30) * (pow(g, 14.) * .22 + pow(g, 90.) * .35); k = mix(k, vec3(1., .96, .82), smoothstep(.99935, .99955, g)); } gl_FragColor = vec4(k,1.); }" }));
	sky.renderOrder = -1; scene.add(sky);
	const hemi = new THREE.HemisphereLight("#cfe2ee", "#a77c55", 1.35);
	const sun = new THREE.DirectionalLight("#ffd29a", 3.3);
	sun.position.copy(SUN).add(new THREE.Vector3(0, 0, -14)); sun.target.position.set(0, 0, -14);
	sun.castShadow = true;
	const c = sun.shadow.camera; c.left = -13; c.right = 13; c.top = 24; c.bottom = -20; c.near = 1; c.far = 60;
	sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
	const fill = new THREE.DirectionalLight("#9fc4e8", 0.5); fill.position.set(-8, 6, -4);
	scene.add(hemi, sun, sun.target, fill);
	const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 300);
	const api = {
		renderer, scene, camera, sun, high,
		// The light of the day. dark: 0 to 1, how far the power cut has gone.
		setPlace(name, dark = 0) {
			const L = LIGHT[name] || LIGHT.day, k = 1 - dark * (L.cut || 0.45), u = sky.material.uniforms;
			u.lo.value.setRGB(...L.sky[0]); u.mid.value.setRGB(...L.sky[1]); u.hi.value.setRGB(...L.sky[2]); u.clouds.value = L.clouds || 0;
			u.disc.value.set(...(L.disc || [ 0, 0, 0 ])); [ scene.fog.near, scene.fog.far ] = L.haze || [ 30, 95 ]; sun.position.set(...(L.from || SUN.toArray())); sun.position.z -= 14; renderer.shadowMap.needsUpdate = true;
			scene.fog.color.set(L.fog); hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2] * k;
			sun.color.set(L.sun[0]); sun.intensity = L.sun[1] * k; fill.intensity = (L.fill + (api.fill || 0)) * k; renderer.toneMappingExposure = L.exposure;
		},
		// Looking the other way, the sun is in front of you: the soft light comes from behind the camera then.
		setSide(bowl) { api.fill = bowl ? 1.15 : 0; fill.position.set(...(bowl ? [ -5, 7, -40 ] : [ -8, 6, -4 ])); fill.color.set(bowl ? "#ffe2bd" : "#9fc4e8"); },
		quality(h) {
			api.high = h;
			renderer.setPixelRatio(h ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1) * 0.7);
			renderer.shadowMap.enabled = true;
			renderer.shadowMap.type = THREE.PCFShadowMap;
			sun.shadow.mapSize.set(h ? 2048 : 1024, h ? 2048 : 1024);
			// Low draws the shadow of the houses once and keeps it. People get a soft dark spot instead (see View.grade).
			renderer.shadowMap.autoUpdate = h; renderer.shadowMap.needsUpdate = true;
			if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
			scene.traverse(o => { if (o.material) { for (const m of [].concat(o.material)) { m.needsUpdate = true; } } });
			api.resize();
		},
		resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
	};
	api.setPlace("day"); api.quality(high);
	return api;
}

// A pool of little flying bits, drawn in one call.
export class Bits {
	constructor(scene, n = 170) {
		this.n = n; this.next = 0;
		this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true }), n);
		this.mesh.frustumCulled = false; this.mesh.castShadow = false;
		this.p = Array.from({ length: n }, () => ({ life: 0 }));
		this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
		this.o = new THREE.Object3D(); this.c = new THREE.Color();
		scene.add(this.mesh);
		this.update(0);
	}
	clear() { this.p.forEach(p => { p.life = 0; }); this.update(0); }
	burst(x, y, z, count, { colour = "#e7d6b4", size = 0.03, speed = 1.4, up = 1.5, life = 0.7, dir = null, g = 6, float = false } = {}) {
		for (let i = 0; i < count; i++) {
			const k = this.next = (this.next + 1) % this.n, a = Math.random() * 6.283, v = speed * (0.3 + Math.random());
			this.p[k] = { x, y, z, vx: Math.cos(a) * v + (dir ? dir[0] : 0), vy: up * (0.4 + Math.random() * 0.9), vz: Math.sin(a) * v + (dir ? dir[1] : 0), life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.5 + Math.random()), g, float, r: Math.random() * 6 };
			this.mesh.setColorAt(k, this.c.set(Array.isArray(colour) ? colour[i % colour.length] : colour));
		}
		this.mesh.instanceColor.needsUpdate = true;
	}
	update(dt) {
		this.p.forEach((p, i) => {
			if (p.life > 0) {
				p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 7;
				if (p.y < 0.015) { p.y = 0.015; p.vy *= -0.2; p.vx *= 0.7; p.vz *= 0.7; }
				if (p.float) { p.vx *= 1 - 3 * dt; p.vz *= 1 - 3 * dt; }
			}
			const s = p.life > 0 ? p.size * Math.min(1, p.life / (p.max * 0.4)) * (p.float ? 1 + (p.max - p.life) * 2 : 1) : 0;
			this.o.position.set(p.x || 0, p.y || -5, p.z || 0); this.o.rotation.set(p.r || 0, (p.r || 0) * 1.3, 0); this.o.scale.setScalar(s);
			this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
		});
		this.mesh.instanceMatrix.needsUpdate = true;
	}
}

// Bright ribbon behind the ball.
export class Trail {
	constructor(scene, n = 22) {
		this.n = n; this.pts = [];
		this.pos = new Float32Array(n * 6); this.alpha = new Float32Array(n * 2);
		const g = this.g = new THREE.BufferGeometry(), idx = [];
		for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
		g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("a", new THREE.BufferAttribute(this.alpha, 1)); g.setIndex(idx);
		this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color("#f4ff8a") } },
			vertexShader: "attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
			fragmentShader: "uniform vec3 c; varying float v; void main(){ gl_FragColor = vec4(c, v * .6); }" });
		this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
	}
	clear() { this.pts.length = 0; this.mesh.visible = false; }
	push(p, cam, r) {
		this.pts.unshift(p.clone()); if (this.pts.length > this.n) { this.pts.pop(); }
		const a = new THREE.Vector3(), b = new THREE.Vector3(), k = this.pts.length;
		for (let i = 0; i < this.n; i++) {
			const q = this.pts[Math.min(i, k - 1)], o = this.pts[Math.min(i + 1, k - 1)], u = 1 - i / this.n;
			a.subVectors(q, o); b.subVectors(cam, q); a.cross(b); if (a.lengthSq() < 1e-9) { a.set(0, 1, 0); } a.normalize().multiplyScalar(r * u * 0.85);
			this.pos.set([ q.x + a.x, q.y + a.y, q.z + a.z, q.x - a.x, q.y - a.y, q.z - a.z ], i * 6);
			this.alpha[i * 2] = this.alpha[i * 2 + 1] = i < k ? u * u : 0;
		}
		this.g.attributes.position.needsUpdate = true; this.g.attributes.a.needsUpdate = true; this.mesh.visible = k > 2;
	}
}
