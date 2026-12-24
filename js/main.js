// Starts everything: keys, clock, sound, screens.
import { Game, DT } from "./sim/game.js";
import { bestShot } from "./sim/batting.js";
import { BOWLERS } from "./sim/bowling.js";
import { CHASES, LESSON, endlessAt } from "./sim/chases.js";
import { UNLOCKS, isOpen, starCount } from "./sim/settings.js";
import { makeBot } from "./sim/bot.js";
import { makeScene } from "./view/scene.js";
import { View } from "./view/view.js";
import { Sound } from "./audio.js";
import { UI } from "./ui.js";
import { pickLine } from "./lines.js";
import { loadArt } from "./art/index.js";
import { load, record, save } from "./store.js";

const params = new URLSearchParams(location.search);
const data = load(), sound = new Sound(data.sound), reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("reduced");
const sc = makeScene(document.getElementById("scene"), params.has("low") ? false : data.high);
const loading = document.getElementById("loading"), LOADING = [ "Marking the crease...", "Finding the ball...", "Calling everybody down...", "Stacking the bricks...", "Moving the scooter..." ];
const failed = await loadArt(k => {
	document.getElementById("loadBar").style.transform = `scaleX(${Math.max(0.03, k)})`;
	document.getElementById("loadText").textContent = LOADING[Math.min(LOADING.length - 1, Math.floor(k * LOADING.length))];
}, !params.has("simple"));
const view = new View(sc, { reduced });
const app = { state: "title", game: null, chase: 1, endless: false, lesson: false, replaying: false, bot: null, frames: [], speed: 1 };
const keys = { left: false, right: false, up: false, down: false, hit: false };
let press = null, mouseShot = null, acc = 0, last = performance.now(), quiet = 0, seedNext = Number(params.get("seed")) || 0;
const seed = () => seedNext || (Math.random() * 2 ** 31) | 0;

const ui = new UI(document.getElementById("ui"), (what, v) => {
	sound.start(); sound.play("click");
	if (what === "card") { openCard(Number(v)); }
	else if (what === "play") { play(); }
	else if (what === "again") { openCard(app.endless ? 0 : app.chase); }
	else if (what === "lesson") { play(true); }
	else if (what === "skipLesson") { data.taught = true; save(data); openCard(1); }
	else if (what === "kit") { app.state = "menu"; ui.kit(data); }
	else if (what === "bat" || what === "lane") { data[what] = v; save(data); ui.kit(data); const b = document.querySelector(`[data-act="${what}"][data-v="${v}"]`); if (b) { b.focus(); } }
	else if (what === "ladder") { app.state = "menu"; ui.ladder(data); }
	else if (what === "help") { app.state = "menu"; ui.help(); }
	else if (what === "rules") { app.state = "menu"; ui.rulesCard(v); }
	else if (what === "title") { title(); }
	else if (what === "resume") { resume(); }
	else if (what === "restart") { play(app.lesson); }
	else if (what === "sound") { toggleSound(); refresh(); }
	else if (what === "quality") { data.high = !data.high; sc.quality(data.high); save(data); refresh(); }
	else if (what === "hints") { data.hints = view.hints = !data.hints; save(data); refresh(); }
	else if (what === "replays") { data.replays = !data.replays; save(data); refresh(); }
});
const refresh = () => { if (app.state === "pause") { ui.pause(data); } else if (app.state === "title") { ui.title(data); } };
const toggleSound = () => { data.sound = !data.sound; sound.set(data.sound); save(data); };

view.hints = data.hints;
function setGame(g) { endReplay(false); app.game = g; view.reset(g); acc = 0; }
function title() {
	app.state = "title"; app.lesson = false; view.director.title = true;
	setGame(new Game({ seed: 11 + (Math.random() * 500 | 0), chase: 4, setting: data.taught && Math.random() < 0.4 ? "evening" : "day" })); app.bot = makeBot({ seed: 3, sigma: 0.03 });
	ui.title(data);
}
function openCard(id) { app.lesson = false; app.endless = id === 0; app.chase = id || 1; app.state = "card"; const c = id ? CHASES[id - 1] : endlessAt(0); ui.card(c, c.today, data); }
function play(lesson = false) {
	app.lesson = lesson;
	view.director.title = false;
	setGame(new Game({ seed: seed(), chase: app.chase, endless: app.endless && !lesson, lesson, today: params.get("today"), bat: isOpen(data.stars, "bat", data.bat) || params.has("bat") ? params.get("bat") || data.bat : "plank", setting: params.get("place") || (app.endless && !lesson && isOpen(data.stars, "lane", data.lane) ? data.lane : null),
		bowlers: params.has("bowler") ? [ params.get("bowler") ] : isOpen(data.stars, "bowler", "didi") ? [ "spin", "fast", "Pinky", "mystery", "didi" ] : undefined }));
	app.bot = params.has("auto") ? makeBot({ seed: Number(params.get("auto")) || 5, sigma: 0.035, wrong: 0.05 }) : null;
	app.state = "play"; press = null; app.hint = app.row = null;
	ui.beginHud(app.game); speak(lesson ? "teach" : "start");
}
function pause() { if (app.state === "play") { app.state = "pause"; ui.pause(data); } }
function resume() { if (app.state === "pause") { app.state = "play"; ui.close(); last = performance.now(); } }

function speak(key, force = true, by = null) {
	if (!force && quiet > 0) { return; }
	const l = pickLine(key); if (!l) { return; }
	const g = app.game, f = by && g.fielders.find(x => x.name === by) || g.live && g.live.chaser && g.live.chaser.role === "fielder" ? g.live.chaser : g.fielders[0];
	const T = g.team, kind = { bowler: g.bowler.kind, fielder: f.name, batter: T.on[0], partner: T.on[1], bench: T.wait[0] || T.out[0] || T.on[1] }[l.who] || l.who;
	const name = { bowler: BOWLERS[g.bowler.kind].name, fielder: BOWLERS[f.name] ? BOWLERS[f.name].name : f.name, aunty: "Aunty", keeper: "Chhotu" }[l.who] || kind;
	ui.speak(l, kind, name); quiet = 3.2;
}
// ---- replay: the game waits, the camera shows it again, then back to the batting view ----
function startReplay() { app.replaying = true; press = null; keys.hit = false; view.replay.start(); ui.replay(true); ui.hush(); sound.play("rewind"); }
function endReplay(cut = true) {
	if (!app.replaying) { return; }
	app.replaying = false; view.replay.stop(); ui.replay(false); press = null; keys.hit = false; acc = 0;
	if (cut) { view.director.reset(); }
}
// What the argument is about, and the lines for it.
const ROWS = { runout: "argueRunout", oneBounce: "argueOne", wide: "argueWide", wall: "argueWall", ground: "argueGround" };
function handle(e) {
	const g = app.game;
	view.onEvent(e, g);
	if (app.state === "title") { return; }
	sound.onEvent(e);
	switch (e.type) {
		case "runup": app.hint = null; ui.hush(); ui.score(g); ui.rightSide(g); if (g.lesson) { ui.showTip(LESSON.steps[g.lesson.step].text, 9); } else if (e.seen) { speak("habit"); } else if (e.tip && data.hints && (g.endless ? g.balls < 12 : g.chase.id <= 4)) { ui.showTip(e.tip, 2.6); } else if (g.bowled % 3 === 1) { speak("ready", false); } break;
		case "newBowler": speak(e.kind); break;
		case "newBatter": ui.score(g); ui.showTip(e.why === "turn" ? `${e.went} had a full turn. <b>${e.came}</b> bats now.` : `<b>${e.came}</b> comes in to bat.`, 2.8); speak(e.why === "turn" ? "turnOver" : "newBatter", false); break;
		case "argue": app.row = { key: ROWS[e.kind], next: 0.15 }; ui.argue(g); break;
		case "settled": app.row = null; ui.score(g); ui.settled(e); speak("settle" + e.how[0].toUpperCase() + e.how.slice(1)); break;
		case "release": app.hint = g.lesson ? (LESSON.steps[g.lesson.step].shot === "run" ? "drive" : LESSON.steps[g.lesson.step].shot) : data.hints && !g.endless && g.chase.glow ? bestShot(g.flight).shot : null; break;
		case "hit": app.hint = null; ui.showTiming(e.res, e.kph); if (g.lesson && LESSON.steps[g.lesson.step].shot === "run") { ui.showTip("Now HOLD SPACE and run!", 3); } break;
		case "miss": app.hint = null; ui.showTiming(e.res); if (!g.lesson && Math.random() < 0.4) { speak("appeal", false); } break;
		case "traffic": if (e.kind === "cow") { ui.say("COW CROSSING", "Play stops. She is in no hurry.", { small: true, time: 3.6 }); speak("cowWalk"); break; } ui.say("GAADI! GAADI!", "Play stops for the scooter.", { small: true, time: 3.6 }); speak("traffic"); break;
		case "trafficEnd": speak("trafficEnd"); break;
		case "drain": speak("drain"); if (!g.rules.drainRuns) { ui.showTip("Ball in the drain! Keep running. Three is the limit.", 3.4); } break;
		case "found": speak("found"); break;
		case "drop": speak("drop", true, e.by); break;
		case "dive": app.dived = g.time; break;
		case "stop": if (e.dive) { speak("dive", true, e.by); } else if (app.dived && g.time - app.dived < 1.5) { speak("diveMiss", false); } app.dived = 0; break;
		case "roof": speak("roof"); ui.showTip("On the roof! Wait for it...", 2); break;
		case "roofDrop": speak("roofDrop"); break;
		case "splash": speak("splash", false); break;
		case "powercut": ui.say("POWER CUT!", "One ball in the dark. The fielders cannot see either.", { small: true, time: 2.4 }); speak("powercut"); break;
		case "lightsBack": speak("lightsBack", false); break;
		case "washing": speak("washing"); break;
		case "knock": if (e.tag === "cow") { speak("cow"); } else if (e.tag === "scooter") { speak("scooterHit"); } else if (e.tag.startsWith("balcony")) { speak("balcony"); } break;
		case "overthrow": ui.showTip("Wild throw! Is there one more run?", 2); break;
		case "result": result(e, g); break;
		case "end": finish(g); break;
		default: break;
	}
}
function result(e, g) {
	app.hint = null; ui.outcome(e); ui.score(g);
	if (g.lesson) { ui.tip.hidden = true; speak(e.good ? "teachGood" : "teachMiss"); return; }
	if (g.result) { return; }
	const w = e.out ? e.out : e.line ? "line" : e.replay ? "wire" : e.wide ? "wide" : e.why === "dog" ? "dog" : e.why === "aunty" ? "aunty" : e.why === "oldWindow" ? "oldWindow" : e.why === "windowFree" ? "window" : e.why === "gate" ? "gate" : e.boundary ? (e.runs >= 6 ? "six" : "four") : e.why === "behind" ? "behind" : e.why === "miss" || e.why === "leave" ? e.why : e.runs > 0 ? "single" : null;
	if (w) { speak(w, ![ "miss", "leave", "single", "behind" ].includes(w), e.by); }
}
function finish(g) {
	app.state = "result";
	if (g.lesson) { data.taught = true; save(data); ui.taught(); return; }
	const before = starCount(data.stars), s = g.summary(), best = record(data, s), after = starCount(data.stars); save(data);
	speak(g.endless ? "lost" : g.result);
	ui.result(s, g.chase, best, data, UNLOCKS.filter(u => u.at > before && u.at <= after));
}

// ---- keys and mouse ----
const MAP = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down", Space: "hit" };
const heldShot = () => keys.right ? "cut" : keys.left ? "pull" : keys.up ? "loft" : keys.down ? "flick" : "drive";
addEventListener("keydown", e => {
	const k = MAP[e.code];
	if (app.state === "play" && app.replaying && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); if (!e.repeat) { endReplay(); } return; }
	if (app.state === "play") {
		if (k) { e.preventDefault(); if (!e.repeat) { keys[k] = true; if (k === "hit") { press = heldShot(); sound.start(); } } }
		else if (e.code === "KeyP" || e.code === "Escape") { pause(); }
		else if (e.code === "KeyR") { play(app.lesson); }
		else if (e.code === "KeyM") { toggleSound(); }
		return;
	}
	if (e.code === "KeyM") { toggleSound(); refresh(); }
	if (app.state === "pause" && (e.code === "KeyP" || e.code === "Escape")) { resume(); }
	else if ((app.state === "pause" || app.state === "result") && e.code === "KeyR") { play(app.lesson); }
	else if (e.code === "Escape" && app.state !== "title") { title(); }
	else if (e.code === "Space" && !e.repeat && document.activeElement === document.body) { const b = ui.screen && ui.screen.querySelector("[data-first]"); if (b) { e.preventDefault(); b.click(); } }
	if (ui.screen && k && k !== "hit" && !e.repeat) {
		const list = [ ...ui.screen.querySelectorAll("button:not(:disabled)") ], i = list.indexOf(document.activeElement);
		if (list.length) { e.preventDefault(); list[(i + (k === "down" || k === "right" ? 1 : -1) + list.length) % list.length].focus(); }
	}
});
addEventListener("keyup", e => { const k = MAP[e.code]; if (k) { keys[k] = false; } });
addEventListener("blur", () => { for (const k of Object.keys(keys)) { keys[k] = false; } pause(); });
sc.renderer.domElement.addEventListener("pointerdown", e => {
	if (app.state !== "play" || e.button) { return; }
	if (app.replaying) { endReplay(); return; }
	const p = view.headOf("batter") || { x: 0.45, y: 0.55 }, x = e.clientX / innerWidth - p.x, y = e.clientY / innerHeight - p.y - 0.1, a = Math.abs(x) * 1.6, b = Math.abs(y);
	press = a < 0.1 && b < 0.1 ? "drive" : a > b ? (x > 0 ? "cut" : "pull") : y < 0 ? "loft" : "flick"; mouseShot = press; keys.hit = true; sound.start();
});
addEventListener("pointerup", () => { if (mouseShot) { mouseShot = null; keys.hit = false; } });
addEventListener("resize", () => sc.resize());

// ---- the clock ----
function frame(now) {
	requestAnimationFrame(frame);
	const rt = Math.min(0.05, (now - last) / 1000); last = now;
	if (!app.manual) { tick(rt, now); }
}
function tick(rt, now) {
	const g = app.game, moving = app.state === "play" || app.state === "title" || app.state === "result" || app.state === "menu" || app.state === "card";
	let dt = 0;
	if (app.replaying) {
		if (app.state === "play" && !view.replay.step(rt, sc.camera)) { endReplay(); }
		render(now); return;
	}
	if (moving && app.state !== "pause") {
		dt = rt * view.director.timeScale(g) * app.speed;
		acc += dt;
		while (acc >= DT) {
			acc -= DT;
			// The ball is over: show it again before the next one, if it was worth it.
			if (app.state === "play" && data.replays && !g.lesson && g.phase === "dead" && g.t + DT > g.deadFor && view.replay.ready) { startReplay(); break; }
			const input = app.bot ? app.bot(g) : { shot: press, run: keys.hit };
			press = null;
			g.step(app.state === "play" || app.bot ? input : {});
			for (const e of g.drain()) { handle(e); }
			if (app.game !== g) { break; }
			if (app.state === "title" && g.phase === "over") { title(); break; }
		}
	}
	if (app.replaying) { render(now); return; }
	if (app.game === g) { view.update(g, acc / DT, dt, app.state === "pause" ? 0 : rt); }
	if (app.state === "play" || app.state === "result") { if (app.row && g.phase === "argue" && g.t > app.row.next) { app.row.next = g.t + 1.3; speak(app.row.key); } quiet -= rt; ui.tick(app.game, view, app.state === "pause" ? 0 : rt, heldShot(), app.hint); }
	render(now);
}
function render(now) {
	sound.ambient();
	const t0 = performance.now();
	sc.renderer.render(sc.scene, sc.camera);
	if (app.frames.length < 3000) { app.frames.push([ now, performance.now() - t0 ]); }
}
// For tests: `app.manual = true`, then advance(seconds) moves the game by exact steps.
const advance = secs => { for (let i = 0; i < Math.round(secs * 60); i++) { tick(1 / 60, performance.now()); } };
window.__gully = { advance, keys, hit: s => { press = s; }, app, view, ui, sc, data, sound, play, openCard, title, startReplay, endReplay };
title();
if (params.has("lesson")) { play(true); }
else if (params.has("chase") || params.has("endless")) { openCard(params.has("endless") ? 0 : Number(params.get("chase"))); if (params.has("go")) { play(); } }
requestAnimationFrame(frame);
// The first picture is drawn behind the loading screen, so nothing pops in.
view.warm(() => render(performance.now()));
loading.classList.add("done"); setTimeout(() => loading.remove(), 400);
app.failed = failed; app.loaded = Math.round(performance.now());
