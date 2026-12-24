// A sculpted person on a simple skeleton. It takes the same poses as the simple figure in people.js.
// Every bone is a direct child of `body`, placed by the pose, so the replay can store and repeat them.
import * as THREE from "three";
import { CAST, POSES } from "./people.js";

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const FACES = [ "happy", "shocked", "angry", "sad", "blink" ], MOODS = [ "calm", "happy", "shocked", "angry", "sad" ];
const M = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), FWD = new V3(0, 0, -1);

// In a power cut everybody gets a cool edge of moonlight and a little light of their own, so they stay easy to find.
const night = { value: 0 };
export const setNight = d => { night.value = d; };

// Cloth, skin, hair and shoes share one material; the region number stored in the model tells them apart.
function cloth(trim, stripe, band) {
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
	m.onBeforeCompile = s => {
		s.uniforms.night = night; s.uniforms.trim = { value: new THREE.Color(trim) }; s.uniforms.stripe = { value: stripe }; s.uniforms.band = { value: new THREE.Vector4(...band) };
		s.vertexShader = "attribute float region; varying float vR; varying vec3 vRest;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = region; vRest = position;");
		s.fragmentShader = "uniform float night; uniform vec3 trim; uniform float stripe; uniform vec4 band; varying float vR; varying vec3 vRest;\n" + s.fragmentShader
			.replace("#include <color_fragment>", `#include <color_fragment>
	float isTop = step(.1, vR) * step(vR, .3), isCloth = step(.1, vR) * step(vR, .5), body = 1. - smoothstep(.118, .135, abs(vRest.x));
	float w = fwidth(vRest.y) + .0006, k = 0.;
	if (stripe > 1.5) { k = smoothstep(.026 + w, .026 - w, abs(vRest.y - .605)); }
	else if (stripe > .5) { float y = abs(fract((vRest.y - .55) / .042) - .5) * .042; k = smoothstep(.0075 + w, .0075 - w, y) * step(.51, vRest.y) * step(vRest.y, .70); }
	float along = dot(vec2(abs(vRest.x), vRest.y) - band.zw, vec2(.766, -.643)), edge = max(smoothstep(band.x + .017 + w, band.x + .017 - w, vRest.y), smoothstep(band.y - .014 - w, band.y - .014 + w, along) * step(band.z, abs(vRest.x)) * step(band.w - .643 * band.y - .045, vRest.y));
	diffuseColor.rgb = mix(diffuseColor.rgb, trim * clamp(dot(vColor.rgb, vec3(.4)) + .15, .3, 1.), isTop * max(body * k, edge));
	float weave = sin(vRest.x * 900.) * sin(vRest.y * 900.) * .5 + sin(vRest.z * 900.) * .3;
	diffuseColor.rgb *= 1. + isCloth * weave * .05 * smoothstep(.004, .0008, fwidth(vRest.y));`)
			.replace("#include <roughnessmap_fragment>", "float roughnessFactor = vR < .1 ? .58 : vR < .5 ? .9 : vR < .7 ? .56 : vR < .9 ? .55 : .1;")
			// A soft warm edge: light passing through skin and thin cloth.
			.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat rim = pow(1. - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.); totalEmissiveRadiance += diffuseColor.rgb * rim * (vR < .1 ? vec3(.3, .17, .12) : vec3(.12)); totalEmissiveRadiance += night * (diffuseColor.rgb * .2 + vec3(.42, .58, .85) * rim);");
	};
	m.customProgramCacheKey = () => "person";
	return m;
}

export function figure(kind, data) {
	const c = CAST[kind], H = c.h, rig = data.rig, J = rig.joints, HAND = rig.hand;
	const root = new THREE.Group(), body = new THREE.Group(); root.name = "person:" + kind; root.add(body);
	const bone = {}, rest = {}, list = data.bones.map(n => { const b = new THREE.Bone(); b.name = n; b.scale.setScalar(H); rest[n] = new V3(...J[n]); bone[n] = b; body.add(b); return b; });
	const mat = cloth(data.trim || c.stripe, data.stripe || 0, data.band || [ -9, 9, 0, 0 ]);
	const skin = new THREE.SkinnedMesh(data.parts.body.geo, mat); skin.castShadow = skin.receiveShadow = true; skin.frustumCulled = false; body.add(skin);
	skin.bind(new THREE.Skeleton(list, data.bones.map(n => new THREE.Matrix4().makeTranslation(rest[n].clone().negate()))), new THREE.Matrix4());
	const face = new THREE.Mesh(data.parts.face.geo, mat); face.castShadow = true; face.frustumCulled = false; face.scale.setScalar(rig.headR); bone.head.add(face); face.updateMorphTargets();
	const inf = face.morphTargetInfluences, slot = Object.fromEntries(FACES.map((n, i) => [ n, i ]));

	// ---- mood and blinking ----
	let mood = 0, wait = 1 + Math.random() * 3, shut = 0; const now = [ 0, 0, 0, 0 ];
	const setMood = m => { mood = typeof m === "number" ? m : Math.max(0, MOODS.indexOf(m)); };
	const live = dt => {
		const k = 1 - Math.exp(-dt * 16);
		for (let i = 0; i < 4; i++) { now[i] += ((mood === i + 1 ? 1 : 0) - now[i]) * k; if (now[i] < 0.002) { now[i] = 0; } inf[i] = now[i]; }
		wait -= dt; if (wait < 0) { wait = 1.6 + Math.random() * 3.4; shut = 0.16; } shut = Math.max(0, shut - dt);
		inf[slot.blink] = Math.sin(cl(shut / 0.16) * Math.PI) * (1 - now[1]);
	};

	// ---- the skeleton ----
	const S = [ "R", "L" ].map((s, i) => { const k = i ? -1 : 1, dir = new V3(0.766 * k, -0.643, 0), back = new V3(0.643 * k, 0.766, 0); return { s, k, dir, back, curlAxis: new V3(0, 0, -k), thumbAxis: dir.clone().multiplyScalar(-k), td: rest["shin" + s].clone().sub(rest["thigh" + s]).normalize(), sd: rest["foot" + s].clone().sub(rest["shin" + s]).normalize(), q: new Q4(), sh: new V3(), fore: new V3(), grip: new V3(), miss: new V3() }; });
	const a = new V3(), b = new V3(), d = new V3(), u = new V3(), n = new V3(), kn = new V3(), wr = new V3(), pole = new V3(), t1 = new V3(), t2 = new V3(), q1 = new Q4(), q2 = new Q4();
	// Turns `from` by the shortest way so that the direction `was` points along `to`.
	const swing = (out, from, was, to) => { t1.copy(was).applyQuaternion(from); return out.setFromUnitVectors(t1, t2.copy(to).normalize()).multiply(from); };
	// Two bones from a to b; gives the joint between them in kn. Moves b if it is out of reach.
	const joint = (l1, l2) => {
		d.subVectors(b, a); let r = d.length(); const max = (l1 + l2) * 0.998; if (r > max) { d.multiplyScalar(max / r); b.copy(a).add(d); r = max; } r = Math.max(r, Math.abs(l1 - l2) + 0.01 * H);
		u.copy(d).normalize(); const x = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
		n.copy(pole).addScaledVector(u, -pole.dot(u)); if (n.lengthSq() < 1e-6) { n.set(0, 0, -1); } n.normalize(); kn.copy(a).addScaledVector(u, x).addScaledVector(n, h);
	};
	const legQ = (out, dir, front, restDir) => { Y.copy(dir).normalize().negate(); Z.copy(front).negate().addScaledVector(Y, front.dot(Y)).normalize(); X.crossVectors(Y, Z); out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); q2.setFromUnitVectors(restDir, t1.set(0, -1, 0)); return out.multiply(q2); };
	// How a hand sits on a round handle: thumb towards the blade, palm behind it for the right hand and in front for the left.
	const PALM = 0.0085 * HAND + 0.0125, REACH = 0.035 * HAND, hx = new V3(), hy = new V3(), hb = new V3(), bx = new V3(), by = new V3(), bb = new V3();
	const seat = (o, dir, front, grip) => {
		d.copy(dir).normalize(); n.copy(front).addScaledVector(d, -front.dot(d)).normalize().multiplyScalar(-o.k); u.subVectors(grip, o.sh).normalize(); let best = 9;
		for (let i = -8; i <= 8; i++) {
			const turn = i * 0.11; hb.copy(n).applyAxisAngle(d, turn); hy.crossVectors(d, hb).multiplyScalar(o.k);
			for (const slant of [ 0, 0.3, 0.6 ]) { t1.copy(hy).multiplyScalar(Math.cos(slant)).addScaledVector(d, Math.sin(slant)); const cost = 1 - t1.dot(u) + turn * turn * 0.16 + slant * 0.12; if (cost < best) { best = cost; by.copy(t1); bb.copy(hb); } }
		}
		// Eased, so that the wrist never jumps.
		bx.crossVectors(bb, by).multiplyScalar(o.k); 
		return b.copy(grip).addScaledVector(by, -REACH * H).addScaledVector(bb, PALM * H);
	};
	const handFrame = (o, out) => { // from the hand's own axes (thumb side, fingers, back) to a turn from the rest pose
		X.set(0, 0, -1); M.makeBasis(X, o.dir, o.back); const inv = M.clone().invert(); return out.setFromRotationMatrix(M.makeBasis(bx, by, bb).multiply(inv));
	};
	const setB = (name, pos, quat) => { bone[name].position.copy(pos); bone[name].quaternion.copy(quat); };
	const off = (name, from, q, base) => t2.subVectors(rest[name], rest[from]).multiplyScalar(H).applyQuaternion(q).add(base);
	const E = new THREE.Euler();

	function setPose(q) {
		const hy0 = Math.min(rig.hipY, q.hip ? q.hip[1] : 0.48) * H, hip = wr.set(q.hip ? q.hip[0] * H : 0, hy0, q.hip ? q.hip[2] * H : 0).clone(), lean = q.lean || 0, tw = q.twist || 0;
		const pq = bone.pelvis.quaternion.setFromEuler(E.set(-lean * 0.3, tw * 0.4, (q.side || 0) * 0.4, "YXZ")), cq = bone.chest.quaternion.setFromEuler(E.set(-lean, tw, q.side || 0, "YXZ"));
		bone.pelvis.position.copy(hip); bone.chest.position.copy(hip);
		bone.head.position.copy(rest.head).sub(rest.chest).multiplyScalar(H).applyQuaternion(cq).add(hip); bone.head.quaternion.setFromEuler(E.set(q.nod || 0, q.look || 0, q.tilt || 0, "YXZ"));
		for (const o of S) {
			const s = o.s, k = o.k, hold = q.hold && q.hold[s];
			// Arm
			a.set(k * rig.shoulder[0], rig.shoulder[1], 0).multiplyScalar(H).applyQuaternion(cq).add(hip); o.sh.copy(a);
			const h = q["hand" + s]; b.set(h[0] * H, h[1] * H, h[2] * H);
			if (hold) { o.grip.copy(b); seat(o, t1.set(...hold.dir).clone(), t2.set(...hold.face).clone(), o.grip); }
			const el = q["elbow" + s] || q.elbow; if (el) { pole.set(k * el[0], el[1], el[2]); } else { pole.set(k * 0.75, -0.7, 0.55); }
			o.miss.copy(b); joint(rig.armU * H, rig.armL * H); o.miss.sub(b);      // what the arm could not reach
			const ua = "uarm" + s, fa = "farm" + s, ha = "hand" + s;
			swing(bone[ua].quaternion, cq, o.dir, d.subVectors(kn, a)); bone[ua].position.copy(a);
			swing(bone[fa].quaternion, bone[ua].quaternion, o.dir, d.subVectors(b, kn)); bone[fa].position.copy(kn);
			let turn = 0;
			if (q.palm && !hold) { // turn the forearm and hand until the palm looks the way it should
				u.copy(o.dir).applyQuaternion(bone[fa].quaternion); t1.copy(o.back).negate().applyQuaternion(bone[fa].quaternion); t2.set(q.palm[0] * k, q.palm[1], q.palm[2]); t2.addScaledVector(u, -t2.dot(u));
				if (t2.lengthSq() > 0.02) { t2.normalize(); turn = cl(Math.atan2(n.crossVectors(t1, t2).dot(u), t1.dot(t2)), -2, 2); bone[fa].quaternion.multiply(q1.setFromAxisAngle(o.dir, turn * 0.5)); }
			}
			const hq = bone[ha].quaternion; bone[ha].position.copy(b);
			if (hold) { handFrame(o, hq); } else { hq.copy(bone[fa].quaternion); if (turn) { hq.multiply(q1.setFromAxisAngle(o.dir, turn * 0.5)); } }
			const curl = hold ? 1 : q["curl" + s] ?? q.curl ?? 0.32, grip = hold ? 1.3 : 1.45;
			q1.copy(hq).multiply(q2.setFromAxisAngle(o.curlAxis, curl * grip)); setB("fing" + s, off("fing" + s, ha, hq, b), q1);
			const tipAt = off("tip" + s, "fing" + s, q1, bone["fing" + s].position).clone(); q1.multiply(q2.setFromAxisAngle(o.curlAxis, curl * (hold ? 1.45 : 1.7))); setB("tip" + s, tipAt, q1);
			q1.copy(hq).multiply(q2.setFromAxisAngle(o.thumbAxis, curl * 1.15)).multiply(q2.setFromAxisAngle(o.curlAxis, curl * 0.35)); setB("thumb" + s, off("thumb" + s, ha, hq, b), q1);
			// Leg
			a.copy(rest["thigh" + s]).sub(rest.pelvis).multiplyScalar(H).applyQuaternion(pq).add(hip);
			const f = q["foot" + s], toe = q["toe" + s] !== undefined ? q["toe" + s] : -k * 0.12; b.set(f[0] * H, (f[1] + 0.04) * H, f[2] * H);
			pole.set(k * (q.knees || 0.15), 0.2, -1); if (Math.abs(toe) > 0.6) { pole.lerp(t1.set(-Math.sin(toe), 0.2, -Math.cos(toe)), 0.65); }
			joint(rig.legU * H, rig.legL * H);
			legQ(bone["thigh" + s].quaternion, d.subVectors(kn, a), n, o.td); bone["thigh" + s].position.copy(a);
			legQ(bone["shin" + s].quaternion, d.subVectors(b, kn), n, o.sd); bone["shin" + s].position.copy(kn);
			bone["foot" + s].position.copy(b); bone["foot" + s].quaternion.setFromEuler(E.set(f[3] || 0, toe, 0, "YXZ"));
		}
		const r = q.roll || 0, f = q.pitch || 0, m = 0.45 * H;
		body.rotation.set(-f, 0, -r); body.position.set(-Math.sin(r) * m, (q.jump || 0) * H + (1 - Math.cos(r) * Math.cos(f)) * (q.floor ?? 0.1) * H, Math.sin(f) * m);
	}
	setPose(POSES.stand(0)); live(0);
	// Where a ball sits in the hand.
	const inHand = S.map(o => rest["hand" + o.s].clone().addScaledVector(o.dir, 0.05 * HAND).addScaledVector(o.back, -0.032).sub(rest["hand" + o.s]));
	const handPos = (out, side = "R") => { const i = side === "R" ? 0 : 1; return body.localToWorld(out.copy(inHand[i]).multiplyScalar(H).applyQuaternion(bone["hand" + side].quaternion).add(bone["hand" + side].position)); };
	// The middle of a handle held in the right hand.
	const gripPos = out => body.localToWorld(out.copy(S[0].grip));
	const short = () => S[0].miss.lengthSq() > S[1].miss.lengthSq() ? S[0].miss : S[1].miss;
	return { root, body, gripPos, short, anchors: { head: bone.head, chest: bone.chest, handR: bone.handR, handL: bone.handL }, height: H, setPose, handPos, setMood, live, get mood() { return mood; }, kind, sculpted: true, bone, face, skin };
}
