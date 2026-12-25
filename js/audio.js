// Every sound is made in code. No recordings.
export class Sound {
	constructor(on) { this.on = on; this.ctx = null; }
	start() {
		if (this.ctx) { if (this.ctx.state === "suspended") { this.ctx.resume(); } return; }
		const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { return; }
		const c = this.ctx = new AC();
		this.out = c.createGain(); this.out.gain.value = this.on ? 0.9 : 0;
		const lim = c.createDynamicsCompressor(); this.out.connect(lim); lim.connect(c.destination);
		const b = this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
		for (let i = 0; i < d.length; i++) { d[i] = Math.random() * 2 - 1; }
		// Small echo from the walls of the lane.
		this.echo = c.createDelay(0.4); this.echo.delayTime.value = 0.085; const g = c.createGain(); g.gain.value = 0.2; const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2400;
		this.echo.connect(f); f.connect(g); g.connect(this.out); g.connect(this.echo);
		// Neighbourhood hum.
		const s = c.createBufferSource(), lp = c.createBiquadFilter(), hg = c.createGain(); s.buffer = b; s.loop = true; lp.type = "lowpass"; lp.frequency.value = 420; hg.gain.value = 0.016; s.connect(lp); lp.connect(hg); hg.connect(this.out); s.start();
		this.nextBird = c.currentTime + 2;
	}
	set(on) { this.on = on; if (this.out) { this.out.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.03); } }
	noise(at, dur, freq, q, gain, type = "bandpass", to = freq) {
		const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
		s.buffer = this.buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
		g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.015, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		s.connect(f); f.connect(g); g.connect(this.out); g.connect(this.echo); s.start(t, Math.random()); s.stop(t + dur + 0.05);
	}
	tone(at, f0, f1, dur, gain, type = "sine", hold = 0) {
		const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
		o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
		g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); if (hold) { g.gain.setValueAtTime(gain, t + hold); } g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		o.connect(g); g.connect(this.out); g.connect(this.echo); o.start(t); o.stop(t + dur + 0.03);
	}
	// One child's voice: a buzzy tone through two vowel filters.
	voice(at, f0, f1, dur, gain, vowel = "ay") {
		const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), v = { ay: [ 560, 2300 ], oh: [ 500, 950 ], aa: [ 900, 1400 ] }[vowel];
		o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur * 0.35); o.frequency.linearRampToValueAtTime(f0 * 0.92, t + dur);
		g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.06); g.gain.setValueAtTime(gain, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		for (const f of v) { const b = c.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f * (0.93 + Math.random() * 0.14); b.Q.value = 5; o.connect(b); b.connect(g); }
		g.connect(this.out); g.connect(this.echo); o.start(t); o.stop(t + dur + 0.05);
	}
	crowd(n, vowel, up, dur, gain) { for (let i = 0; i < n; i++) { const f = 270 + Math.random() * 210; this.voice(Math.random() * 0.16, f, f * up, dur * (0.75 + Math.random() * 0.5), gain, vowel); } }
	play(k, v = 1) {
		if (!this.ctx || !this.on) { return; }
		switch (k) {
			case "bat": this.noise(0, 0.042, 2200, 1.5, 0.65 * v); this.tone(0, 680, 210, 0.095, 0.48 * v, "triangle"); this.tone(0, 1650, 920, 0.032, 0.18 * v, "square"); break;
			case "sweet": this.noise(0, 0.018, 5600, 0.8, 0.78, "highpass"); this.noise(0, 0.055, 2400, 1.3, 0.88); this.tone(0, 820, 230, 0.14, 0.62, "triangle"); this.tone(0, 195, 68, 0.22, 0.62); this.tone(0.004, 1240, 1140, 0.24, 0.09); break;
			case "dull": this.noise(0, 0.05, 620, 1.2, 0.4 * v); this.tone(0, 240, 120, 0.08, 0.34 * v, "triangle"); this.tone(0.01, 95, 60, 0.12, 0.14 * v, "sawtooth"); break;
			case "nick": this.noise(0, 0.02, 4200, 3, 0.4); this.tone(0, 1900, 1500, 0.025, 0.14, "square"); break;
			case "scuff": this.noise(0, 0.28, 900, 0.7, 0.3, "lowpass", 260); this.tone(0.04, 120, 70, 0.1, 0.25); break;
			case "splash": this.noise(0, 0.22, 2600, 0.6, 0.4, "bandpass", 700); this.noise(0.05, 0.3, 5200, 0.7, 0.12, "highpass"); break;
			case "clunk": this.tone(0, 150, 60, 0.12, 0.5, "square"); this.tone(0.05, 420, 40, 1.1, 0.1, "sawtooth"); break;
			case "buzz": for (let i = 0; i < 3; i++) { this.tone(i * 0.12, 100, 100, 0.07, 0.16, "square"); } this.tone(0.4, 100, 100, 0.5, 0.05, "sawtooth"); break;
			case "roll": for (let i = 0; i < 9; i++) { this.noise(i * 0.13 + Math.random() * 0.04, 0.09, 380 + i * 20, 1.6, 0.13); } break;
			case "howzat": for (let i = 0; i < 6; i++) { const f = 300 + Math.random() * 170, d = Math.random() * 0.07; this.voice(d, f, f * 1.15, 0.2, 0.16, "aa"); this.voice(d + 0.2, f * 1.25, f * 1.75, 0.5, 0.17, "aa"); } break;
			case "rewind": this.tone(0, 300, 1500, 0.16, 0.08, "triangle"); this.noise(0, 0.18, 900, 1, 0.12, "bandpass", 3600); break;
			case "swish": this.noise(0, 0.17, 700, 1.1, 0.12, "bandpass", 2600); break;
			case "bounce": this.tone(0, 240 + 80 * v, 110, 0.07, 0.24 * v, "triangle"); this.noise(0, 0.03, 900, 1, 0.13 * v); break;
			case "wall": this.tone(0, 190, 85, 0.09, 0.3 * v, "triangle"); this.noise(0, 0.05, 600, 0.9, 0.24 * v); break;
			case "gate": for (const f of [ 412, 633, 987, 1510 ]) { this.tone(0, f, f * 0.985, 0.7, 0.1, "square"); } this.noise(0, 0.08, 3000, 1, 0.35); this.tone(0.09, 520, 510, 0.35, 0.05, "square"); break;
			case "tin": this.tone(0, 330, 290, 0.25, 0.2, "square"); this.noise(0, 0.12, 1600, 2, 0.25); break;
			case "glass": this.noise(0, 0.14, 5600, 0.7, 0.88, "highpass"); for (let i = 0; i < 16; i++) { const f = 2600 + Math.random() * 4800; this.tone(0.015 + Math.random() * 0.6, f, f * 0.96, 0.12 + Math.random() * 0.22, 0.095); } break;
			case "carAlarm": for (let i = 0; i < 5; i++) { const a = i * 0.38; this.tone(a, 520, 515, 0.18, 0.17, "sawtooth", 0.14); this.tone(a, 655, 650, 0.18, 0.14, "square", 0.14); } break;
			case "cycleBell": for (const a of [ 0, 0.14 ]) { this.tone(a, 2450, 2420, 0.16, 0.11, "sine"); this.tone(a, 4920, 4880, 0.12, 0.06, "sine"); } break;
			case "badge": [ 587, 784, 988, 1175 ].forEach((f, i) => this.tone(i * 0.09, f, f, 0.18, 0.15, "triangle")); break;
			case "wicket": for (let i = 0; i < 4; i++) { this.noise(i * 0.055, 0.07, 900 - i * 110, 2.2, 0.45); this.tone(i * 0.055, 330 - i * 40, 150, 0.08, 0.22, "triangle"); } break;
			case "horn": for (const [ a, d ] of [ [ 0, 0.16 ], [ 0.24, 0.16 ], [ 0.55, 0.55 ] ]) { this.tone(a, 452, 448, d + 0.05, 0.13, "square", d); this.tone(a, 571, 566, d + 0.05, 0.1, "square", d); } break;
			case "engine": for (let i = 0; i < 50; i++) { this.tone(i * 0.078, 92 + 26 * Math.sin(i / 50 * 3.14), 58, 0.065, 0.12 * Math.sin((i + 1) / 51 * 3.14), "sawtooth"); } break;
			case "moo": { this.voice(0, 128, 165, 1.35, 0.3, "oh"); this.voice(0.02, 64, 84, 1.3, 0.24, "oh"); break; }
			case "bark": for (const a of [ 0, 0.23, 0.62 ]) { this.voice(a, 480, 260, 0.13, 0.45, "aa"); this.noise(a, 0.08, 1100, 1.4, 0.2); } break;
			case "plop": this.tone(0, 240, 760, 0.12, 0.3); this.noise(0.05, 0.28, 900, 0.8, 0.25, "lowpass"); this.tone(0.13, 320, 860, 0.1, 0.16); break;
			case "twang": for (let i = 0; i < 3; i++) { this.tone(i * 0.02, 180 + i * 91, 174 + i * 90, 0.8, 0.08, "sawtooth"); } break;
			case "flap": for (let i = 0; i < 4; i++) { this.noise(i * 0.09, 0.09, 520, 0.8, 0.22 / (i + 1)); } break;
			case "wings": for (let i = 0; i < 26; i++) { this.noise(i * 0.045 + Math.random() * 0.03, 0.05, 700 + Math.random() * 900, 1.1, 0.16 * (1 - i / 30)); } for (let i = 0; i < 4; i++) { this.voice(0.1 + i * 0.21, 250 + i * 12, 215, 0.16, 0.12, "oh"); } break;
			case "wave": this.noise(0, 2.6, 260, 0.5, 0.5, "lowpass", 1500); this.noise(1.6, 2.6, 2600, 0.5, 0.2, "bandpass", 700); break;
			case "surf": this.noise(0, 3.4, 300, 0.4, 0.11, "lowpass", 1100); this.noise(1.3, 2.6, 2400, 0.4, 0.045, "bandpass", 900); break;
			case "steps": for (let i = 0; i < 9; i++) { this.tone(i * (0.16 - i * 0.004), 300 - i * 13, 120, 0.06, 0.26 * (1 - i / 11), "triangle"); } break;
			case "fall": this.tone(0, 1250, 260, 1.05, 0.07, "sine"); this.noise(1.1, 0.1, 500, 1, 0.16); break;
			case "catch": this.noise(0, 0.05, 1100, 1.2, 0.5); this.tone(0, 260, 130, 0.06, 0.25, "triangle"); break;
			case "cheer": this.crowd(9, "ay", 1.5, 0.95, 0.12); this.clap(1.1); break;
			case "bigcheer": this.crowd(14, "ay", 1.62, 1.5, 0.12); this.clap(2); for (const [ a, f ] of [ [ 0.1, 1700 ], [ 0.5, 1900 ] ]) { this.tone(a, f, f * 1.5, 0.3, 0.05); } break;
			case "aww": this.crowd(8, "oh", 0.72, 0.9, 0.11); break;
			case "gasp": this.noise(0, 0.4, 1200, 0.7, 0.16, "bandpass", 2400); break;
			case "scold": for (let i = 0; i < 6; i++) { this.voice(i * 0.13 + 0.25, 390 + Math.random() * 130, 500, 0.12, 0.2, i % 2 ? "aa" : "ay"); } break;
			case "row": for (let i = 0; i < 22; i++) { const f = 290 + Math.random() * 230; this.voice(i * 0.15 + Math.random() * 0.1, f, f * (0.9 + Math.random() * 0.5), 0.1 + Math.random() * 0.12, 0.085, [ "ay", "aa", "oh" ][i % 3]); } break;
			case "claps": this.clap(0.7); break;
			case "chat": for (let i = 0; i < 4; i++) { const f = 300 + Math.random() * 180; this.voice(i * 0.1, f, f * (0.9 + Math.random() * 0.3), 0.08, 0.07, [ "ay", "aa", "oh" ][i % 3]); } break;
			case "point": this.tone(0, 660, 660, 0.07, 0.1, "triangle"); break;
			case "win": [ 523, 659, 784, 1047, 784, 1047 ].forEach((f, i) => this.tone(i * 0.11, f, f, 0.2, 0.16, "triangle")); break;
			case "lose": [ 392, 370, 349, 262 ].forEach((f, i) => this.tone(i * 0.18, f, f * 0.98, 0.26, 0.14, "triangle")); break;
			case "click": this.tone(0, 520, 700, 0.04, 0.09, "triangle"); break;
			default: break;
		}
	}
	clap(d) { for (let i = 0; i < d * 34; i++) { this.noise(0.1 + Math.random() * d, 0.025, 1300 + Math.random() * 900, 1.5, 0.05 + Math.random() * 0.06); } }
	// sea: small waves all the time.
	ambient(sea = false) {
		if (sea && this.ctx && this.on && this.ctx.currentTime > (this.nextSurf || 0)) { this.nextSurf = this.ctx.currentTime + 3.2 + Math.random() * 1.6; this.play("surf"); }
		if (!this.ctx || !this.on || this.ctx.currentTime < this.nextBird) { return; }
		this.nextBird = this.ctx.currentTime + 3 + Math.random() * 6;
		const f = 2500 + Math.random() * 1300; for (let i = 0; i < 3 + Math.random() * 3; i++) { this.tone(i * 0.11, f, f * 1.22, 0.07, 0.014); }
	}
	onEvent(e) {
		switch (e.type) {
			case "swing": this.play("swish"); break;
			case "hit": this.play(e.edge ? "nick" : e.label === "Perfect" && e.q > 0.8 ? "sweet" : e.q > 0.55 ? "bat" : "dull", 0.6 + 0.5 * (e.q || 0)); break;
			case "miss": if (Math.random() < 0.35) { this.play("howzat"); } break;
			case "dive": this.play("scuff"); break;
			case "splash": this.play("splash"); break;
			case "powercut": this.play("clunk"); this.play("aww"); break;
			case "lightsBack": this.play("buzz"); this.play("cheer"); break;
			case "roof": this.play("roll"); break;
			case "roofDrop": this.play("bounce", 1); break;
			case "line": this.play("point"); break;
			case "pitch": this.play("bounce", 0.8); break;
			case "bounce": this.play("bounce", Math.min(1, e.v / 6)); break;
			case "knock": this.play(e.tag === "gate" ? "gate" : e.tag === "scooter" || e.tag === "drum" ? "tin" : "wall", Math.min(1, e.v / 9)); if (e.tag === "cow") { this.play("moo"); } break;
			case "window": this.play("glass"); this.play("gasp"); this.play("scold"); break;
			case "carAlarm": this.play("carAlarm"); this.play("scold"); break;
			case "traffic": if (e.kind === "scooter") { this.play("cycleBell"); } break;
			case "drain": this.play("plop"); break;
			case "wire": this.play("twang"); break;
			case "washing": this.play("flap"); break;
			case "stumps": this.play("wicket"); break;
			case "catch": case "stop": this.play("catch"); break;
			case "drop": this.play("aww"); break;
			case "keeper": this.play("catch"); break;
			case "castle": this.play("scuff"); this.play("aww"); break;
			case "tree": this.play("flap"); break;
			case "wrongBall": this.play("catch"); this.play("aww"); break;
			case "sea": this.play("plop"); this.play("splash"); break;
			case "coop": this.play("tin"); this.play("wings"); break;
			case "stairs": this.play("steps"); break;
			case "traffic": if (e.kind === "kite") { this.play("cheer"); break; } if (e.kind === "wave") { this.play("wave"); this.play("cheer"); break; } if (e.kind === "balls") { this.play("gasp"); this.play("row"); break; } if (e.kind === "cow") { this.play("moo"); setTimeout(() => this.play("moo"), 2100); break; } this.play("horn"); this.play("engine"); setTimeout(() => this.play("horn"), 1900); break;
			case "dogComes": this.play("bark"); break;
			case "ran": this.play("point"); break;
			case "result": if (e.out && e.out !== "window") { if (e.out === "lost" && e.why !== "sea") { this.play("fall"); } this.play(e.out === "over" || e.out === "lost" ? "gasp" : "cheer"); } else if (e.boundary) { this.play(e.runs >= 6 ? "bigcheer" : "cheer"); } else if (e.wide || e.runs >= 2) { this.play("claps"); } break;
			case "argue": this.play("row"); break;
			case "settled": this.play("point"); this.play("claps"); break;
			case "end": this.play(e.result === "won" ? "win" : "lose"); break;
			default: break;
		}
	}
}
