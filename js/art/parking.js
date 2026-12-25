// Society Parking Compound: pastel apartment walls, yellow parking bays, 4 parked cars with flashing alarm headlights, watchman cabin.
import * as THREE from "three";

const mat = (color, roughness = 0.85, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const box = (w, h, d, m, x, y, z) => {
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
	mesh.position.set(x, y, z);
	mesh.castShadow = mesh.receiveShadow = true;
	return mesh;
};

function makeCar(color, x, z, rotY = 0) {
	const g = new THREE.Group();
	g.position.set(x, 0, z);
	g.rotation.y = rotY;
	const bodyMat = mat(color, 0.35, 0.35);
	const glassMat = mat(0x243447, 0.15, 0.5);
	const wheelMat = mat(0x1e2024, 0.9, 0.05);
	const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0x000000, roughness: 0.2 });

	// Lower body + upper cabin
	g.add(box(1.65, 0.62, 3.6, bodyMat, 0, 0.52, 0));
	g.add(box(1.42, 0.56, 1.9, bodyMat, 0, 1.06, -0.15));
	g.add(box(1.46, 0.42, 1.65, glassMat, 0, 1.06, -0.15));
	// 4 wheels
	for (const [ wx, wz ] of [ [ -0.82, 1.15 ], [ 0.82, 1.15 ], [ -0.82, -1.15 ], [ 0.82, -1.15 ] ]) {
		const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), wheelMat);
		w.rotation.z = Math.PI / 2;
		w.position.set(wx, 0.32, wz);
		w.castShadow = true;
		g.add(w);
	}
	// Headlights (flash when hit!)
	const l1 = box(0.28, 0.16, 0.08, lampMat, -0.56, 0.58, 1.81);
	const l2 = box(0.28, 0.16, 0.08, lampMat, 0.56, 0.58, 1.81);
	const t1 = box(0.28, 0.16, 0.08, lampMat, -0.56, 0.58, -1.81);
	const t2 = box(0.28, 0.16, 0.08, lampMat, 0.56, 0.58, -1.81);
	g.add(l1, l2, t1, t2);
	return { group: g, lampMat };
}

export function buildParking() {
	const root = new THREE.Group();
	const P = 6.2;

	// Concrete society compound ground
	const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 48), mat(0x9a9992, 0.94));
	ground.rotation.x = -Math.PI / 2;
	ground.position.set(0, 0, -13);
	ground.receiveShadow = true;
	root.add(ground);

	// Darker asphalt pitch strip down the middle
	const strip = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 34), mat(0x7c7e80, 0.96));
	strip.rotation.x = -Math.PI / 2;
	strip.position.set(0, 0.006, -15);
	strip.receiveShadow = true;
	root.add(strip);

	// Painted yellow parking bay lines & chalk 2-line
	const yellow = mat(0xf4c430, 0.8);
	for (const side of [ -1, 1 ]) {
		for (const z of [ -5.5, -10.2, -15.0, -19.8, -24.5 ]) {
			root.add(box(2.2, 0.015, 0.1, yellow, side * (P - 1.15), 0.01, z));
		}
		root.add(box(0.1, 0.015, 22, yellow, side * (P - 2.25), 0.01, -15));
	}
	// Chalk crease & two-run line
	const chalk = mat(0xf7f5eb, 0.9);
	root.add(box(2.6, 0.015, 0.08, chalk, 0, 0.012, 0));
	root.add(box(2.6, 0.015, 0.08, chalk, 0, 0.012, -15));
	root.add(box(6.4, 0.015, 0.1, chalk, 0, 0.012, -19.5));

	// Pastel apartment building walls on both sides + balconies
	const wallL = mat(0xe6d3b3, 0.92), wallR = mat(0xdce6e0, 0.92), trim = mat(0xc46b4b, 0.85), balc = mat(0x52616b, 0.7);
	root.add(box(1.2, 7.6, 42, wallL, -P - 0.65, 3.8, -13));
	root.add(box(1.2, 7.6, 42, wallR, P + 0.65, 3.8, -13));
	for (const z of [ -5, -12, -19, -26 ]) {
		root.add(box(0.6, 0.9, 3.2, balc, -P + 0.15, 3.9, z));
		root.add(box(0.6, 0.9, 3.2, balc, P - 0.15, 3.9, z));
		root.add(box(0.18, 0.25, 42, trim, -P - 0.04, 3.3, -13));
		root.add(box(0.18, 0.25, 42, trim, P + 0.04, 3.3, -13));
	}

	// Far society compound wall + iron entrance gate + security watchman cabin
	root.add(box(15, 3.2, 0.6, mat(0xd9c7a3, 0.9), 0, 1.6, -32.3));
	root.add(box(4.8, 2.3, 0.18, mat(0x2c4a3e, 0.6, 0.4), 0, 1.15, -31.9));
	// Watchman cabin on far-left corner
	root.add(box(2.0, 2.3, 2.0, mat(0x3f6a7d, 0.85), -4.9, 1.15, -29.2));
	root.add(box(2.2, 0.18, 2.2, mat(0xc46b4b, 0.8), -4.9, 2.38, -29.2));

	// 4 Parked Cars (matching SITES.parking boxes!)
	const cars = [
		makeCar(0xd94e41, -5.05, -8.0, 0),    // Red sedan (left near)
		makeCar(0xf1f3f5, 5.05, -12.6, Math.PI), // White hatchback (right mid)
		makeCar(0x4b7bec, -5.05, -17.6, 0),   // Blue compact (left mid)
		makeCar(0xa5b1c2, 5.05, -22.4, Math.PI)  // Silver SUV (right far)
	];
	for (const c of cars) { root.add(c.group); }

	// Bench for waiting friends
	root.add(box(0.55, 0.46, 1.8, mat(0x7c5436, 0.85), 4.05, 0.23, -3.5));

	let alarmFor = 0;
	return {
		root,
		anchors: { aunty: new THREE.Vector3(-P, 3.8, -12), gate: new THREE.Vector3(0, 1.2, -31.9), endWall: new THREE.Vector3(0, 1.5, -32) },
		breakWindow() {},
		mendWindows() {},
		hitWashing() {},
		setPlace() {},
		triggerAlarm() { alarmFor = 2.8; },
		update(t) {
			if (alarmFor > 0) {
				alarmFor = Math.max(0, alarmFor - 0.016);
				const on = Math.floor(t * 10) % 2 === 0;
				for (const c of cars) { c.lampMat.emissive.setHex(on ? 0xff4500 : 0x000000); }
			} else {
				for (const c of cars) { c.lampMat.emissive.setHex(0x000000); }
			}
		}
	};
}
