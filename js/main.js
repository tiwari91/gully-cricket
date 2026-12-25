// Starts everything: keys, clock, sound, screens.
import { Game, DT } from "./sim/game.js";
import { bestShot } from "./sim/batting.js";
import { BOWLERS } from "./sim/bowling.js";
import { CHASES, LESSON, buildShareCard, dailyChase, endlessAt, todayKey } from "./sim/chases.js";
import { SETTINGS, UNLOCKS, isOpen, starCount } from "./sim/settings.js";
import { PLACE_RULES } from "./sim/rules.js";
import { makeBot } from "./sim/bot.js";
import { makeScene } from "./view/scene.js";
import { View } from "./view/view.js";
import { Sound } from "./audio.js";
import { UI } from "./ui.js";
import { LINES, pickLine } from "./lines.js";
import { loadArt, loadPlace, placeReady } from "./art/index.js";
import { MATCHES, Match } from "./sim/match.js";
import { BALLS } from "./sim/bowl.js";
import { nameOf } from "./sim/team.js";
import { halfTime, matchCard, matchResult } from "./matchui.js";
import { ask, cupTable, missionResult, seasonCard, seasonOver, seasonResult, talk } from "./seasonui.js";
import { STEPS, bringFirst, buyKulfi, endMatch, endMission, endScene, goOn, linesOf, matchOf, missionOf, newSeason, photoOf, stepOf } from "./sim/season.js";
import { Stage } from "./view/stage.js";
import { awardBadge, dailyStreak, load, record, recordDaily, recordMatch, save } from "./store.js";

const params = new URLSearchParams(location.search);
const data = load(), sound = new Sound(data.sound), reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("reduced");
const sc = makeScene(document.getElementById("scene"), params.has("low") ? false : data.high);
const loading = document.getElementById("loading"), LOADING = [ "Marking the crease...", "Finding the ball...", "Calling everybody down...", "Stacking the bricks...", "Moving the scooter..." ];
const failed = await loadArt(k => {
	document.getElementById("loadBar").style.transform = `scaleX(${Math.max(0.03, k)})`;
	document.getElementById("loadText").textContent = LOADING[Math.min(LOADING.length - 1, Math.floor(k * LOADING.length))];
}, !params.has("simple"));
const view = new View(sc, { reduced });
const app = { state: "title", game: null, chase: 1, endless: false, daily: null, p2: null, p2Cfg: { p1: "Player 1", p2: "Player 2", balls: 6, place: "parking" }, beat: Number(params.get("beat")) || 0, beatAnnounced: false, runBadges: [], shareText: "", lesson: false, match: null, season: null, scene: null, set: { level: "friendly", place: "day" }, replaying: false, bot: null, frames: [], speed: 1, failed };
// Whose rules the card shows: the place that you are about to play in.
const placeOf = back => back === "again" ? SETTINGS[app.daily ? app.daily.setting : app.endless ? data.lane : (CHASES[app.chase - 1] || {}).setting || "day"] : {};
const keys = { left: false, right: false, up: false, down: false, hit: false };
let press = null, ball = null, mouseShot = null, acc = 0, last = performance.now(), quiet = 0, seedNext = Number(params.get("seed")) || 0;
const seed = () => seedNext || (Math.random() * 2 ** 31) | 0;

const ui = new UI(document.getElementById("ui"), (what, v) => {
	sound.start(); sound.play("click");
	if (what === "ball") { ball = v; if (document.activeElement) { document.activeElement.blur(); } }
	else if (what === "season") { season(); }
	else if (what === "cupTable") { cupTable(ui, data.season); }
	else if (what === "newSeason") { data.season = newSeason((data.season ? data.season.n : 0) + 1, data.season); save(data); season(); }
	else if (what === "seasonGo") { seasonGo(v); }
	else if (what === "goOn") { goOn(data.season); save(data); season(); }
	else if (what === "firstBat") { bringFirst(data.season, v); save(data); seasonCard(ui, data.season); focusOn("firstBat", v); }
	else if (what === "kulfi") { buyKulfi(data.season); save(data); seasonCard(ui, data.season); }
	else if (what === "next") { nextLine(); }
	else if (what === "skipScene") { app.scene.i = app.scene.lines.length - 1; nextLine(); }
	else if (what === "answer") { answer(Number(v)); }
	else if (what === "matchCard") { app.state = "card"; app.match = null; matchCard(ui, data, app.set); }
	else if (what === "level" || what === "where") { app.set[what === "level" ? "level" : "place"] = v; matchCard(ui, data, app.set); focusOn(what, v); }
	else if (what === "match") { startMatch(v); }
	else if (what === "rematch") { startMatch(app.match.first); }
	else if (what === "card") { openCard(Number(v)); }
	else if (what === "daily") { openDaily(); }
	else if (what === "share") { shareResult(); }
	else if (what === "challengeLink") { copyChallengeLink(); }
	else if (what === "gullyRule") { data.gullyRules ||= {}; data.gullyRules[v] = !data.gullyRules[v]; save(data); if (app.state === "card" && app.p2 === "setup") { ui.p2Card(data, app.p2Cfg); } else if (app.state === "card") { openCard(app.endless ? 0 : app.chase); } }
	else if (what === "p2Card") { readP2Inputs(); app.state = "card"; app.p2 = "setup"; ui.p2Card(data, app.p2Cfg); }
	else if (what === "p2Balls") { readP2Inputs(); app.p2Cfg.balls = Number(v); ui.p2Card(data, app.p2Cfg); }
	else if (what === "p2Place") { readP2Inputs(); app.p2Cfg.place = v; ui.p2Card(data, app.p2Cfg); }
	else if (what === "p2Start") { readP2Inputs(); startP2(); }
	else if (what === "p2Second") { startP2Second(); }
	else if (what === "pause") { pause(); }
	else if (what === "play") { play(); }
	else if (what === "again") { if (app.daily) { openDaily(); } else { openCard(app.endless ? 0 : app.chase); } }
	else if (what === "lesson") { play(true); }
	else if (what === "skipLesson") { data.taught = true; save(data); openCard(1); }
	else if (what === "kit") { app.state = "menu"; ui.kit(data); }
	else if (what === "bat" || what === "lane") { data[what] = v; save(data); ui.kit(data); focusOn(what, v); }
	else if (what === "ladder") { app.state = "menu"; ui.ladder(data); }
	else if (what === "help") { app.state = "menu"; ui.help(); }
	else if (what === "rules") { app.state = "menu"; ui.rulesCard(v, placeOf(v).site, placeOf(v).night); }
	else if (what === "title") { title(); }
	else if (what === "resume") { resume(); }
	else if (what === "restart") { again(); }
	else if (what === "sound") { toggleSound(); refresh(); }
	else if (what === "quality") { data.high = !data.high; sc.quality(data.high); save(data); refresh(); }
	else if (what === "hints") { data.hints = view.hints = !data.hints; save(data); refresh(); }
	else if (what === "replays") { data.replays = !data.replays; save(data); refresh(); }
});
const focusOn = (act, v) => { const b = document.querySelector(`[data-act="${act}"][data-v="${v}"]`); if (b) { b.focus(); } };
const refresh = () => { if (app.state === "pause") { ui.pause(data); } else if (app.state === "title") { ui.title(data); } };
const toggleSound = () => { data.sound = !data.sound; sound.set(data.sound); save(data); };

view.hints = data.hints;
function setGame(g) { endReplay(false); app.game = g; view.reset(g); acc = 0; }
function title() {
	app.state = "title"; app.lesson = false; app.daily = null; app.p2 = null; app.match = app.season = app.scene = null; view.stage = null; view.director.title = true;
	setGame(new Game({ seed: 11 + (Math.random() * 500 | 0), chase: 4, setting: data.taught && Math.random() < 0.4 ? "evening" : "day" })); app.bot = makeBot({ seed: 3, sigma: 0.03 });
	ui.title(data);
}
const readP2Inputs = () => {
	const a = document.getElementById("p2n1"), b = document.getElementById("p2n2");
	if (a && a.value.trim()) { app.p2Cfg.p1 = a.value.trim(); }
	if (b && b.value.trim()) { app.p2Cfg.p2 = b.value.trim(); }
};
function startP2() {
	app.lesson = app.endless = false; app.daily = app.match = app.season = null;
	app.p2 = { ...app.p2Cfg, half: 1, s1: null, s2: null, seed: seed() };
	const c = { id: "p2", setting: app.p2.place, title: `${app.p2.p1} bats`, intro: "Set a target!", target: null, balls: app.p2.balls, wickets: 3, bowlers: [ "spin", "fast" ], fielders: 4, fields: [ "ring", "off", "leg" ], skill: 0.9, pace: 1.0, wild: 0.9, today: "none", stumps: "bricks", glow: false };
	const g = new Game({ seed: app.p2.seed, chase: c, bat: batNow(), setting: app.p2.place, gullyRules: data.gullyRules });
	fetchPlace(g, () => begin(g, false));
}
function startP2Second() {
	app.p2.half = 2;
	const target = app.p2.s1.runs + 1;
	const c = { id: "p2", setting: app.p2.place, title: `${app.p2.p2} chases`, intro: `Need ${target}`, target, balls: app.p2.balls, wickets: 3, bowlers: [ "spin", "fast" ], fielders: 4, fields: [ "ring", "off", "leg" ], skill: 0.9, pace: 1.0, wild: 0.9, today: "none", stumps: "bricks", glow: false };
	const g = new Game({ seed: app.p2.seed + 7, chase: c, bat: batNow(), setting: app.p2.place, gullyRules: data.gullyRules });
	fetchPlace(g, () => begin(g, false));
}
async function copyChallengeLink() {
	if (!app.game) { return; }
	const u = `https://tiwari91.github.io/gully-cricket/?endless&go&seed=${app.game.seed}&place=${app.game.setting}&beat=${app.game.runs}`;
	const msg = `🏏 Can you beat my ${app.game.runs} runs in Gully Cricket on the exact same balls?\n${u}`;
	const btn = document.getElementById("challengeBtn");
	try { if (navigator.share) { await navigator.share({ title: "Gully Cricket Challenge", text: msg }); return; } } catch {}
	try { await navigator.clipboard.writeText(msg); if (btn) { btn.textContent = "Link copied!"; setTimeout(() => { btn.textContent = "Challenge a friend"; }, 2200); } } catch {}
}
const batNow = () => isOpen(data.stars, "bat", data.bat) || params.has("bat") ? params.get("bat") || data.bat : "plank";
function startMatch(first) { if (app.season) { seasonGo(first); return; } app.daily = null; app.p2 = null; app.match = new Match(MATCHES[app.set.level], { first, bat: batNow(), setting: app.set.place, today: params.get("today") }); app.lesson = app.endless = false; play(); }
function openCard(id) { app.lesson = false; app.daily = null; app.p2 = null; app.match = app.season = null; app.endless = id === 0; app.chase = id || 1; app.state = "card"; const c = id ? CHASES[id - 1] : endlessAt(0); ui.card(c, c.today, data); }
function openDaily(dateStr = params.get("date") || todayKey()) {
	app.lesson = false; app.endless = false; app.match = app.season = null;
	app.daily = dailyChase(dateStr);
	const prev = data.daily && data.daily[app.daily.date];
	app.shareText = prev && prev.shareText ? prev.shareText : "";
	app.state = "card"; ui.card(app.daily, app.daily.today, data);
}
async function shareResult() {
	const txt = app.shareText; if (!txt) { return; }
	const btn = document.getElementById("shareBtn") || document.querySelector('[data-act="share"]');
	try {
		if (navigator.share) { await navigator.share({ title: "Gully Cricket", text: txt }); return; }
	} catch { /* user cancelled share sheet, fall back to clipboard */ }
	try {
		await navigator.clipboard.writeText(txt);
		if (btn) { btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = "Share result"; }, 2200); }
	} catch {
		if (btn) { btn.textContent = "Select & copy above"; }
	}
}
function play(lesson = false) {
	app.lesson = lesson;
	const g = app.match && !lesson ? app.match.start(seed())
		: app.season && !lesson ? missionOf(app.season, { seed: seed(), bat: batNow() })
		: app.daily && !lesson ? new Game({ seed: app.daily.seed, chase: app.daily, bat: batNow(), setting: app.daily.setting, today: app.daily.today })
		: new Game({ seed: seed(), chase: app.chase, endless: app.endless && !lesson, lesson, today: params.get("today"), bat: batNow(), gullyRules: lesson ? null : data.gullyRules, setting: params.get("place") || (app.endless && !lesson && isOpen(data.stars, "lane", data.lane) ? data.lane : null),
			bowlers: params.has("bowler") ? [ params.get("bowler") ] : isOpen(data.stars, "bowler", "didi") ? [ "spin", "fast", "Pinky", "mystery", "didi" ] : undefined });
	// The first visit to a place: fetch it, draw it once behind the note, then play.
	fetchPlace(g, () => begin(g, lesson));
}
function fetchPlace(g, then) {
	if (placeReady(g.site.id)) { then(); return; }
	app.state = "wait"; const step = ui.waiting(g.place.going);
	loadPlace(g.site.id, step).then(failed => { app.failed.push(...failed); if (app.state === "wait") { then(); } });
}
// A new game in a place. The first time, everything in it is drawn once, so nothing stops later.
function goTo(g) { const fresh = !view.places[g.site.id]; setGame(g); if (fresh) { view.warm(() => render(performance.now())); last = performance.now(); } }
function begin(g, lesson) {
	view.director.title = false; goTo(g);
	ball = null;
	app.bot = params.has("auto") && !app.game.side ? makeBot({ seed: Number(params.get("auto")) || 5, sigma: 0.035, wrong: 0.05 }) : null;
	app.state = "play"; press = null; app.hint = app.row = null; app.runBadges = []; app.beatAnnounced = false;
	if (app.game.side) { tell(app.game); } ui.beginHud(app.game); speak(lesson ? "teach" : app.game.side ? "bowlStart" : "start"); if (app.game.side) { bowlTips(); }
	if (app.endless && app.beat > 0) { ui.showTip(`Friend's challenge: <b>beat ${app.beat} runs</b> on these exact balls!`, 4.5); }
}
// Start again. A match starts from the first ball of the first half: nobody repeats only a bad half.
const again = () => { if (app.p2 && typeof app.p2 === "object") { startP2(); } else if (app.match && !app.lesson) { startMatch(app.match.first); } else { play(app.lesson); } };
function pause() { if (app.state === "play") { app.state = "pause"; ui.pause(data); } }
function resume() { if (app.state === "pause") { app.state = "play"; ui.close(); last = performance.now(); } }

function speak(key, force = true, by = null) {
	if (!force && quiet > 0) { return; }
	const l = pickLine([ `${key}_${app.game.setting}`, `${key}_${app.game.site.id}`, key ].find(k => LINES[k])); if (!l) { return; }
	const g = app.game, f = by && g.fielders.find(x => x.name === by) || g.live && g.live.chaser && g.live.chaser.role === "fielder" ? g.live.chaser : g.fielders[0];
	const T = g.team, kind = { bowler: g.bowler.kind, fielder: f.name, batter: T.on[0], partner: T.on[1], bench: T.wait[0] || T.out[0] || T.on[1] }[l.who] || l.who;
	const name = { bowler: nameOf(g.bowler.kind) }[l.who] || nameOf(kind);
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
		case "pressed": ui.bowl.pressed(e); sound.play(e.q > 0.6 ? "point" : "click"); break;
		case "runup": app.hint = null; ui.hush(); ui.score(g); ui.rightSide(g); if (g.side) { if (g.bowled < 2 && !data.bowled) { ui.showTip("Now press <kbd>SPACE</kbd> when the marker is in the yellow part.", 1.6); } } else if (g.lesson) { ui.showTip(LESSON.steps[g.lesson.step].text, 9); } else if (e.seen) { speak("habit"); } else if (e.tip && data.hints && (g.endless ? g.balls < 12 : g.chase.id <= 4)) { ui.showTip(e.tip, 2.6); } else if (g.bowled % 3 === 1) { speak("ready", false); } break;
		case "newBowler": speak(e.kind); if (g.side) { ui.rightSide(g); } break;
		case "newBatter": if (g.side) { tell(g); } ui.score(g); ui.showTip(e.why === "turn" ? `${nameOf(e.went)} had a full turn. <b>${nameOf(e.came)}</b> bats now.` : `<b>${nameOf(e.came)}</b> comes in to bat.`, 2.8); if (g.side) { ui.rightSide(g); } speak(e.why === "turn" ? "turnOver" : "newBatter", false); break;
		case "argue": app.row = { key: ROWS[e.kind], next: 0.15 }; ui.argue(g); break;
		case "settled": app.row = null; ui.score(g); ui.settled(e); speak("settle" + e.how[0].toUpperCase() + e.how.slice(1)); break;
		case "release": app.hint = g.lesson ? (LESSON.steps[g.lesson.step].shot === "run" ? "drive" : LESSON.steps[g.lesson.step].shot) : data.hints && !g.endless && g.chase.glow ? bestShot(g.flight).shot : null; break;
		case "hit": app.hint = null; if (g.side) { ui.showRival(e.res, nameOf(g.team.striker)); break; } ui.showTiming(e.res, e.kph); if (g.lesson && LESSON.steps[g.lesson.step].shot === "run") { ui.showTip("Now HOLD SPACE and run!", 3); } break;
		case "miss": app.hint = null; if (g.side) { ui.showRival(e.res, nameOf(g.team.striker)); } else { ui.showTiming(e.res); } if (!g.lesson && Math.random() < 0.4) { speak("appeal", false); } break;
		case "stairs": speak("stairs"); break;
		case "coop": speak("coop"); break;
		case "castle": speak("castle"); break;
		case "tree": if (e.y > 3) { speak("tree"); } break;
		case "wrongBall": if (!g.side) { ui.say("WRONG BALL!", "That one is from the next match. Run!", { small: true, time: 1.5 }); } speak("wrongBall", true, e.by); break;
		case "traffic": if (e.kind === "kite") { ui.say("KITE! KITE!", "Play stops. Everybody runs.", { small: true, time: 3 }); speak("kite"); break; } if (e.kind === "wave") { ui.say("BIG WAVE!", "Play stops. Lift your shoes.", { small: true, time: 3 }); speak("wave"); break; } if (e.kind === "balls") { ui.say("THREE BALLS!", "Three other matches want them back. Play stops.", { small: true, time: 3.4 }); speak("balls"); break; } if (e.kind === "cow") { ui.say("COW CROSSING", "Play stops. She is in no hurry.", { small: true, time: 3.6 }); speak("cowWalk"); break; } ui.say("GAADI! GAADI!", "Play stops for the scooter.", { small: true, time: 3.6 }); speak("traffic"); break;
		case "trafficEnd": speak(e.kind === "kite" ? "kiteEnd" : e.kind === "wave" ? "waveEnd" : e.kind === "balls" ? "ballsEnd" : "trafficEnd"); break;
		case "drain": speak("drain"); if (!g.rules.drainRuns) { ui.showTip(((PLACE_RULES[g.site.id] || {}).said || {}).tip || "Ball in the drain! Keep running. Three is the limit.", 3.4); } break;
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
		case "carAlarm": if (view.place && view.place.triggerAlarm) { view.place.triggerAlarm(); } ui.showTip("<b>BEEP-BEEP!</b> Watchman: Oye! Who hit Sharma ji's car?!", 3.2); if (awardBadge(data, "car_alarm")) { app.runBadges.push("car_alarm"); sound.play("badge"); } break;
		case "window": if (awardBadge(data, "window_breaker")) { app.runBadges.push("window_breaker"); } break;
		case "overthrow": ui.showTip("Wild throw! Is there one more run?", 2); break;
		case "result": result(e, g); break;
		case "end": finish(g); break;
		default: break;
	}
}
function result(e, g) {
	app.hint = null; ui.outcome(e, g.site.id); ui.score(g);
	if (g.dark && e.runs > 0 && awardBadge(data, "power_cut")) { app.runBadges.push("power_cut"); sound.play("badge"); }
	if (app.endless && app.beat > 0 && !app.beatAnnounced && g.runs > app.beat) { app.beatAnnounced = true; ui.say("CHALLENGE BEATEN!", `You passed ${app.beat} runs!`, { time: 2.2 }); sound.play("bigcheer"); }
	if (g.lesson) { ui.tip.hidden = true; speak(e.good ? "teachGood" : "teachMiss"); return; }
	if (g.result) { return; }
	if (g.side) { bowlTips(e); }
	const w = e.out ? e.out : e.line ? "line" : e.replay ? "wire" : e.wide ? "wide" : e.why === "dog" ? "dog" : e.why === "aunty" ? "aunty" : e.why === "oldWindow" ? "oldWindow" : e.why === "windowFree" ? "window" : e.why === "stairs" || e.why === "coop" || e.why === "castle" ? null : e.why === "gate" ? "gate" : e.boundary ? (e.runs >= 6 ? "six" : "four") : e.why === "behind" ? "behind" : e.why === "miss" || e.why === "leave" ? e.why : e.runs > 0 ? "single" : null;
	if (w) { speak(w, ![ "miss", "leave", "single", "behind" ].includes(w), e.by); }
}
function finish(g) {
	app.state = "result";
	if (g.lesson) { data.taught = true; save(data); ui.taught(); return; }
	if (app.season && !app.match) { const S = app.season, T = stepOf(S), e = endMission(S, g.result === "won"); if (g.side) { data.bowled = true; } save(data); speak(e.won ? "matchWon" : "matchLost"); missionResult(ui, S, g, e, T); return; }
	if (app.match) { matchOver(g); return; }
	if (app.p2 && typeof app.p2 === "object") {
		if (app.p2.half === 1) { app.p2.s1 = g.summary(); app.state = "card"; ui.p2Handoff(app.p2); return; }
		app.p2.s2 = g.summary(); ui.p2Result(app.p2); sound.play(app.p2.s2.runs >= app.p2.s1.runs ? "win" : "cheer"); return;
	}
	if (g.stats.sixes >= 3 && awardBadge(data, "six_machine")) { app.runBadges.push("six_machine"); }
	if (g.result === "won" && g.ballsLeft === 0 && awardBadge(data, "last_ball_hero")) { app.runBadges.push("last_ball_hero"); }
	if (app.daily) {
		const s = g.summary();
		if (s.result === "won" && awardBadge(data, "daily_winner")) { app.runBadges.push("daily_winner"); }
		const best = recordDaily(data, app.daily.date, s, "");
		const streak = dailyStreak(data.daily, app.daily.date);
		const shareText = buildShareCard(s, app.daily, g.log, SETTINGS[s.setting].name, streak);
		if (data.daily[app.daily.date]) { data.daily[app.daily.date].shareText = shareText; }
		app.shareText = shareText;
		save(data);
		speak(g.result);
		ui.result(s, app.daily, best, data, [], shareText, app.runBadges);
		return;
	}
	const before = starCount(data.stars), s = g.summary(), best = record(data, s), after = starCount(data.stars); save(data);
	app.shareText = buildShareCard(s, g.chase, g.log, SETTINGS[s.setting].name);
	speak(g.endless ? "lost" : g.result);
	ui.result(s, g.chase, best, data, UNLOCKS.filter(u => u.at > before && u.at <= after), app.shareText, app.runBadges, app.beat);
}

// ---- full match ----
function matchOver(g) {
	const m = app.match; m.take(g); if (g.side) { data.bowled = true; }
	if (!m.done) { app.state = "card"; save(data); speak(m.half === 3 ? "superOver" : g.side ? "halfBowled" : "halfBatted"); halfTime(ui, m); return; }
	if (app.season) { const S = app.season, T = stepOf(S), e = endMatch(S, m); e.first = e.won && T.id === "final" && !data.cups; if (e.won && T.id === "final") { data.cups = (data.cups || 0) + 1; } save(data); speak(m.won ? "matchWon" : "matchLost"); seasonResult(ui, S, m, e, T); return; }
	const first = recordMatch(data, m.def.id, m.won, m.stars); save(data); speak(m.won ? "matchWon" : "matchLost"); matchResult(ui, m, first);
}
// ---- the season ----
// Opens the season where you left it: a scene, or the board before a match.
function season() {
	const S = app.season = data.season ||= newSeason(); app.match = app.scene = null; app.lesson = app.endless = false; save(data);
	if (S.done) { photo(S); return; }
	const T = stepOf(S), g = new Game({ seed: 7, chase: 4, setting: T.place });
	fetchPlace(g, () => {
		view.director.title = T.type !== "scene"; goTo(g); app.bot = makeBot({ seed: 3, sigma: 0.03 });
		if (T.type !== "scene") { app.state = "card"; seasonCard(ui, S); return; }
		app.state = "scene"; ui.hush(); view.stage = new Stage(view, T.cast); app.scene = { lines: linesOf(S), i: -1, asked: null }; nextLine();
	});
}
// The end of a season: everybody in one picture, and who was best.
function photo(S) {
	const g = new Game({ seed: 7, chase: 4, setting: STEPS.at(-1).place }); fetchPlace(g, () => { view.director.title = false; goTo(g); app.state = "scene"; ui.hush(); view.stage = new Stage(view, photoOf(S), S.flags.cup ? "Chiku" : "Golu"); seasonOver(ui, S, data.cups); sound.play("click"); sound.play("cheer"); });
}
function nextLine() {
	const C = app.scene, S = app.season; if (!C) { return; } C.i++;
	if (C.i < C.lines.length) { const l = C.lines[C.i]; talk(ui, l); view.stage.speak(l.who, l.pose, l.others); sound.play("chat"); return; }
	const q = stepOf(S).ask; if (q && C.asked === null) { view.stage.ask(); ask(ui, q); return; }
	endScene(S, C.asked || 0); app.scene = null; save(data); season();
}
function answer(i) { const C = app.scene; C.asked = i; C.lines = linesOf(app.season, stepOf(app.season).ask.options[i].then); C.i = -1; nextLine(); }
function seasonGo(first) { const S = app.season; app.match = stepOf(S).type === "match" ? matchOf(S, { first, bat: batNow() }) : null; play(); }
// Which ball suits which batter: told for the first two that you ever meet. After that you see the habit, and think.
function tell(g) { g.told ||= []; const k = g.team.striker; if (!data.bowled && g.told.length < 2 && !g.told.includes(k)) { g.told.push(k); } }
// The first balls you ever bowl come with a word of help each.
function bowlTips() {
	const g = app.game; if (data.bowled || g.bowled > 1) { return; }
	ui.showTip(g.bowled ? "Other ball, other place? Read the note about the batter on the right." : "Move the ring with the arrow keys. Then press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or <kbd>4</kbd> to bowl.", 12);
}

// ---- keys and mouse ----
const MAP = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down", Space: "hit" };
const heldShot = () => keys.right ? "cut" : keys.left ? "pull" : keys.up ? "loft" : keys.down ? "flick" : "drive";
addEventListener("keydown", e => {
	const k = MAP[e.code];
	if (app.state === "play" && app.replaying && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); if (!e.repeat) { endReplay(); } return; }
	if (app.state === "play") {
		if (k) { e.preventDefault(); if (!e.repeat) { keys[k] = true; if (k === "hit") { press = heldShot(); sound.start(); } } }
		else if (/^(Digit|Numpad)[1-4]$/.test(e.code)) { ball = Object.keys(BALLS)[Number(e.code.slice(-1)) - 1]; sound.start(); }
		else if (e.code === "KeyP" || e.code === "Escape") { pause(); }
		else if (e.code === "KeyR") { again(); }
		else if (e.code === "KeyM") { toggleSound(); }
		return;
	}
	if (e.code === "KeyM") { toggleSound(); refresh(); }
	if (app.state === "pause" && (e.code === "KeyP" || e.code === "Escape")) { resume(); }
	else if ((app.state === "pause" || app.state === "result") && e.code === "KeyR") { again(); }
	else if (e.code === "Escape" && app.state !== "title") { title(); }
	else if (e.code === "Space" && !e.repeat && document.activeElement === document.body) { const b = ui.screen && ui.screen.querySelector("[data-first]"); if (b) { e.preventDefault(); b.click(); } }
	if (ui.screen && k && k !== "hit" && !e.repeat) {
		const list = [ ...ui.screen.querySelectorAll("button:not(:disabled)") ], i = list.indexOf(document.activeElement);
		if (list.length) { e.preventDefault(); list[(i + (k === "down" || k === "right" ? 1 : -1) + list.length) % list.length].focus(); }
	}
});
addEventListener("keyup", e => { const k = MAP[e.code]; if (k) { keys[k] = false; } });
addEventListener("blur", () => { for (const k of Object.keys(keys)) { keys[k] = false; } pause(); });
// ---- mobile touch controls (tappable shot pills, hold-to-run, bowling drag-aim & release) ----
let aimDrag = null;
ui.shots.addEventListener("pointerdown", e => {
	const el = e.target.closest("[data-s]"); if (!el || app.state !== "play" || app.game.side) { return; }
	e.preventDefault(); e.stopPropagation(); sound.start();
	press = el.dataset.s; mouseShot = press; keys.hit = true;
});
ui.runBtn.addEventListener("pointerdown", e => {
	if (app.state !== "play") { return; }
	e.preventDefault(); e.stopPropagation(); sound.start();
	mouseShot = "run"; keys.hit = true;
});
ui.bowlBtn.addEventListener("pointerdown", e => {
	if (app.state !== "play") { return; }
	e.preventDefault(); e.stopPropagation(); sound.start();
	press = "drive";
});
ui.again.addEventListener("pointerdown", e => { if (app.replaying) { e.preventDefault(); endReplay(); } });
ui.tip.addEventListener("pointerdown", e => { if (app.state === "play" && app.game && app.game.phase === "argue") { e.preventDefault(); press = "drive"; } });

sc.renderer.domElement.addEventListener("pointerdown", e => {
	if (app.state !== "play" || e.button) { return; }
	if (app.replaying) { endReplay(); return; }
	if (app.game.side) {
		sound.start();
		if (app.game.phase === "ready") { aimDrag = { x: e.clientX, y: e.clientY }; return; }
		press = "drive"; return;
	}
	const p = view.headOf("batter") || { x: 0.45, y: 0.55 }, x = e.clientX / innerWidth - p.x, y = e.clientY / innerHeight - p.y - 0.1, a = Math.abs(x) * 1.6, b = Math.abs(y);
	press = a < 0.1 && b < 0.1 ? "drive" : a > b ? (x > 0 ? "cut" : "pull") : y < 0 ? "loft" : "flick"; mouseShot = press; keys.hit = true; sound.start();
});
addEventListener("pointermove", e => {
	if (!aimDrag || app.state !== "play" || !app.game || !app.game.side || app.game.phase !== "ready") { return; }
	const dx = e.clientX - aimDrag.x, dy = e.clientY - aimDrag.y;
	keys.left = dx < -12; keys.right = dx > 12; keys.up = dy < -12; keys.down = dy > 12;
});
const clearTouch = () => {
	if (mouseShot) { mouseShot = null; keys.hit = false; }
	if (aimDrag) { aimDrag = null; keys.left = keys.right = keys.up = keys.down = false; }
};
addEventListener("pointerup", clearTouch);
addEventListener("pointercancel", clearTouch);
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
	if (app.state === "scene" && view.stage) { view.stage.update(rt, rt); render(now); return; }
	if (moving && app.state !== "pause") {
		dt = rt * view.director.timeScale(g) * app.speed;
		acc += dt;
		while (acc >= DT) {
			acc -= DT;
			// The ball is over: show it again before the next one, if it was worth it.
			if (app.state === "play" && data.replays && !g.lesson && g.phase === "dead" && g.t + DT > g.deadFor && view.replay.ready) { startReplay(); break; }
			// Seen from the bowler, right is the other way round.
			const input = app.bot ? app.bot(g) : g.side ? { aim: { x: keys.left - keys.right, y: keys.up - keys.down }, press: !!press, ball } : { shot: press, run: keys.hit };
			press = ball = null;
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
	sound.ambient(!!app.game && app.game.site.id === "beach");
	const t0 = performance.now();
	sc.renderer.render(sc.scene, sc.camera);
	if (app.frames.length < 3000) { app.frames.push([ now, performance.now() - t0 ]); }
}
// For tests: `app.manual = true`, then advance(seconds) moves the game by exact steps.
const advance = secs => { for (let i = 0; i < Math.round(secs * 60); i++) { tick(1 / 60, performance.now()); } };
window.__gully = { startMatch, matchCard: () => matchCard(ui, data, app.set), advance, keys, hit: s => { press = s; }, app, view, ui, sc, data, sound, play, openCard, openDaily, title, startReplay, endReplay, season, setGame };
title();
if (params.has("lesson")) { play(true); }
else if (params.has("daily")) { openDaily(); if (params.has("go")) { play(); } }
else if (params.has("chase") || params.has("endless")) { openCard(params.has("endless") ? 0 : Number(params.get("chase"))); if (params.has("go")) { play(); } }
requestAnimationFrame(frame);
// The first picture is drawn behind the loading screen, so nothing pops in.
view.warm(() => render(performance.now()));
loading.classList.add("done"); setTimeout(() => loading.remove(), 400);
app.loaded = Math.round(performance.now());
