// All text on screen. Plain DOM, no framework.
import { SHOTS, PERFECT, GOOD, MISS } from "./sim/batting.js";
import { BOWLERS } from "./sim/bowling.js";
import { CHASES, FIELDS, LESSON, todayKey } from "./sim/chases.js";
import { TEAM, nameOf } from "./sim/team.js";
import { BowlHud, bowlHelp, bowlNotes, bowlSlate } from "./matchui.js";
import { BATS, SETTINGS, UNLOCKS, isOpen, placesOf, starCount } from "./sim/settings.js";
import { PLACE_RULES, RULE_CARD, TODAY } from "./sim/rules.js";
import { TITLES, WHY } from "./lines.js";
import { BADGES, dailyStreak, unlocked } from "./store.js";
import { seasonNote } from "./seasonui.js";

const ARROW = { drive: "SPACE", cut: "\u2192 + SPACE", pull: "\u2190 + SPACE", flick: "\u2193 + SPACE", loft: "\u2191 + SPACE" };
const USE = { drive: "Full and straight", cut: "Wide on the right", pull: "Short, high ball", flick: "On your legs, left", loft: "Full, for six" };
const stars = n => "\u2605".repeat(n) + "\u2606".repeat(3 - n);
const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) { e.className = cls; } e.innerHTML = html; return e; };

export class UI {
	constructor(root, act) {
		this.root = root; this.act = act; this.screen = null;
		this.hud = el("div"); this.hud.hidden = true; root.append(this.hud);
		this.slate = el("div", "slate"); this.right = el("div", "right"); this.shots = el("div", "shots"); this.banner = el("div", "banner"); this.timing = el("div", "timing"); this.runs = el("div", "runs"); this.bubble = el("div", "bubble"); this.tip = el("div", "tip"); this.again = el("div", "again", "<b>Replay</b><span>Tap or <kbd>SPACE</kbd> to skip</span>"); this.again.hidden = true; root.append(this.again);
		this.pauseBtn = el("button", "touch-pause", "\u275A\u275A"); this.pauseBtn.type = "button"; this.pauseBtn.dataset.act = "pause"; this.pauseBtn.setAttribute("aria-label", "Pause");
		this.runBtn = el("button", "touch-run", "HOLD TO RUN"); this.runBtn.type = "button"; this.runBtn.hidden = true;
		this.bowlBtn = el("button", "touch-bowl", "RELEASE!"); this.bowlBtn.type = "button"; this.bowlBtn.hidden = true;
		this.hud.append(this.slate, this.right, this.pauseBtn, this.shots, this.timing, this.runs, this.runBtn, this.bowlBtn, this.tip, this.bubble, this.banner);
		for (const e of [ this.banner, this.timing, this.runs, this.bubble, this.tip ]) { e.hidden = true; }
		this.shots.innerHTML = Object.entries(SHOTS).map(([ k, s ]) => `<div data-s="${k}" role="button" tabindex="-1"><kbd>${ARROW[k].replace(" + SPACE", "")}</kbd>${s.label.replace("Straight drive", "Drive")}</div>`).join("");
		this.shotEls = Object.fromEntries([ ...this.shots.children ].map(e => [ e.dataset.s, e ]));
		this.runs.innerHTML = "<p><span class='a'></span><span class='b'></span></p><div class='track'><i></i></div>";
		this.rA = this.runs.querySelector(".a"); this.rB = this.runs.querySelector(".b"); this.rI = this.runs.querySelector("i");
		this.until = {}; this.bowl = new BowlHud(this);
		root.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b && !b.disabled) { act(b.dataset.act, b.dataset.v); } });
	}
	show(html, cls = "veil") { this.close(); this.screen = el("div", cls, html); this.root.append(this.screen); const b = this.screen.querySelector("[data-first]"); if (b) { b.focus({ preventScroll: true }); } }
	close() { if (this.screen) { this.screen.remove(); this.screen = null; } }
	toggles(d) { return `<div class="toggles"><button class="chip" data-act="sound">Sound: ${d.sound ? "on" : "off"}</button><button class="chip" data-act="quality">Graphics: ${d.high ? "high" : "low"}</button><button class="chip" data-act="hints">Shot hints: ${d.hints ? "on" : "off"}</button><button class="chip" data-act="replays">Replays: ${d.replays ? "on" : "off"}</button></div>`; }
	title(d) {
		const next = CHASES.find(c => !d.stars[c.id]) || CHASES[7], n = starCount(d.stars), first = !d.taught && !n;
		const dk = todayKey(), done = d.daily && d.daily[dk], streak = dailyStreak(d.daily, dk);
		const dailyNote = done ? `${done.won ? "Won" : "Played"} · ${done.runs}/${done.wickets}${streak > 1 ? ` · 🔥${streak}d` : ""}` : `${dk}${streak ? ` · 🔥${streak}d` : " · 12 balls"}`;
		const badgeCount = Object.keys(d.badges || {}).length;
		this.hud.hidden = true;
		this.show(`<h1 class="logo">Gully<span>Cricket</span></h1><p class="tag">My bat, so I bat first.</p>
			<div class="menu">${first ? `<button class="btn main" data-first data-act="lesson">First over <small>learn in 2 minutes</small></button>` : ""}
			<button class="btn ${first ? "" : "main"}" ${first ? "" : "data-first"} data-act="season">The season <small>${seasonNote(d.season)}</small></button>
			<button class="btn daily-btn" data-act="daily">Daily challenge <small>${dailyNote}</small></button>
			<button class="btn" data-act="p2Card">2-Player <small>pass &amp; play</small></button>
			<button class="btn" data-act="card" data-v="${next.id}">${n ? "Next chase" : "First chase"} <small>${next.id}. ${next.title}</small></button>
			<button class="btn" data-act="matchCard">Full match <small>bat and bowl</small></button>
			<button class="btn" data-act="ladder">All chases <small>${n} / 24 \u2605</small></button>
			<button class="btn" data-act="card" data-v="0">Endless <small>${d.endless.runs ? "best " + d.endless.runs : "3 wickets"}</small></button>
			<button class="btn" data-act="kit">Kit bag &amp; Badges <small>${BATS[d.bat].name}${badgeCount ? ` · ${badgeCount}/${Object.keys(BADGES).length} 🏅` : ""}</small></button>
			<button class="btn" data-act="help">How to play</button></div>${this.toggles(d)}`, "title");
	}
	gullyToggles(d) {
		const r = d.gullyRules || {};
		return `<div class="gully-rules"><span class="gr-lbl">Gully rules:</span><button class="chip ${r.trialBall ? "on" : ""}" data-act="gullyRule" data-v="trialBall">Trial ball: ${r.trialBall ? "on" : "off"}</button><button class="chip ${r.oneTipHand ? "on" : ""}" data-act="gullyRule" data-v="oneTipHand">One-tip out: ${r.oneTipHand ? "on" : "off"}</button><button class="chip ${r.windowFine ? "on" : ""}" data-act="gullyRule" data-v="windowFine">Window fine: ${r.windowFine ? "on" : "off"}</button></div>`;
	}
	// Bats, lanes and the bowler that stars open.
	kit(d) {
		const have = starCount(d.stars), at = (type, id) => { const u = UNLOCKS.find(x => x.type === type && x.id === id); return u ? u.at : 0; };
		const next = UNLOCKS.find(u => u.at > have), nm = u => u.type === "bat" ? BATS[u.id].name : u.type === "lane" ? "the lane \u201C" + SETTINGS[u.id].name + "\u201D" : BOWLERS[u.id].name + " in Endless";
		this.show(`<div class="board"><h2>Kit bag</h2><p class="sub">${have} \u2605 in the bag.${next ? ` ${next.at - have} more ${next.at - have === 1 ? "opens" : "open"} ${nm(next)}.` : " Everything is open. Now go and do your homework."}</p>
			<h3>Bat</h3><div class="kit">${Object.entries(BATS).map(([ k, b ]) => { const open = isOpen(d.stars, "bat", k); return `<button data-act="bat" data-v="${k}" class="item ${d.bat === k ? "on" : ""}" aria-pressed="${d.bat === k}" ${open ? "" : "disabled"}><svg viewBox="0 0 24 74" aria-hidden="true"><rect x="10" y="2" width="4" height="26" rx="2" fill="${b.grip}"/><rect x="5" y="24" width="14" height="48" rx="3.5" fill="${b.blade}"/><rect x="5" y="30" width="14" height="6" fill="${b.mark}"/></svg><b>${b.name}</b><span>${open ? b.text : at("bat", k) + " \u2605 to open"}</span></button>`; }).join("")}</div>
			<h3>Place for Endless</h3><div class="kit lanes n${Object.keys(placesOf(d)).length}">${Object.entries(placesOf(d)).map(([ k, l ]) => { const open = isOpen(d.stars, "lane", k); return `<button data-act="lane" data-v="${k}" class="item ${d.lane === k ? "on" : ""}" aria-pressed="${d.lane === k}" ${open ? "" : "disabled"}><i class="${k}"></i><b>${l.name}</b><span>${open ? l.text + (d.lanes[k] ? ` Best: ${d.lanes[k].runs}.` : "") : at("lane", k) + " \u2605 to open"}</span></button>`; }).join("")}</div>
			<h3>Gully Trophy Shelf</h3><div class="badge-grid">${Object.entries(BADGES).map(([ k, b ]) => { const got = !!(d.badges && d.badges[k]); return `<div class="badge-item ${got ? "got" : ""}"><span>${got ? b.icon : "🔒"}</span><b>${b.name}</b><small>${b.text}</small></div>`; }).join("")}</div>
			<p class="note">${isOpen(d.stars, "bowler", "didi") ? "Meera didi now bowls in Endless." : `At ${at("bowler", "didi")} \u2605 Meera didi comes to bowl in Endless.`} A bat never changes your timing.</p>
			<div class="row"><button class="btn main" data-first data-act="title">Done</button><button class="btn" data-act="card" data-v="0">Endless</button></div></div>`);
	}
	p2Card(d, p2) {
		const places = Object.entries(placesOf(d)).filter(([ k ]) => isOpen(d.stars, "lane", k));
		this.show(`<div class="board"><h2>2-Player Pass &amp; Play</h2><p class="sub">Player 1 bats and sets a target. Hand over the phone or laptop for Player 2 to chase it!</p>
			<div class="p2-names"><label>Player 1 <input id="p2n1" value="${p2.p1}" maxlength="16"></label><label>Player 2 <input id="p2n2" value="${p2.p2}" maxlength="16"></label></div>
			<h3>Overs</h3><div class="pick n2"><button data-act="p2Balls" data-v="6" class="item ${p2.balls === 6 ? "on" : ""}"><b>1 Over</b><span>6 balls · fast clash</span></button><button data-act="p2Balls" data-v="12" class="item ${p2.balls === 12 ? "on" : ""}"><b>2 Overs</b><span>12 balls · full drama</span></button></div>
			<h3>Venue</h3><div class="pick n${Math.min(4, places.length)}">${places.map(([ k, l ]) => `<button data-act="p2Place" data-v="${k}" class="item ${p2.place === k ? "on" : ""}"><b>${l.name}</b><span>${l.text}</span></button>`).join("")}</div>
			${this.gullyToggles(d)}
			<div class="row"><button class="btn main" data-first data-act="p2Start">Start Match <kbd>SPACE</kbd></button><button class="btn" data-act="title">Back</button></div></div>`);
	}
	p2Handoff(p2) {
		this.show(`<div class="board" style="width:min(580px,92vw)"><h2>Pass the device!</h2><p class="need">${p2.p1} scored <b>${p2.s1.runs}/${p2.s1.wickets}</b> in ${p2.s1.balls} balls.</p>
			<p class="sub"><b>${p2.p2}</b> needs <b>${p2.s1.runs + 1} runs</b> in ${p2.balls} balls to win!</p>
			<div class="row"><button class="btn main" data-first data-act="p2Second">${p2.p2} is ready <kbd>SPACE</kbd></button><button class="btn" data-act="title">Quit</button></div></div>`);
	}
	p2Result(p2) {
		const r1 = p2.s1.runs, r2 = p2.s2.runs, tie = r1 === r2, winner = r2 > r1 ? p2.p2 : p2.p1;
		const head = tie ? "It's a Tie!" : `${winner} wins!`;
		const detail = tie ? `Both scored ${r1} runs!` : r2 > r1 ? `${p2.p2} chased ${r1 + 1} with ${p2.balls - p2.s2.balls} ball(s) left.` : `${p2.p1} defended ${r1} by ${r1 - r2} run${r1 - r2 === 1 ? "" : "s"}.`;
		this.show(`<div class="board" style="width:min(620px,92vw)"><h2>${head}</h2><p class="sub">${detail}</p>
			<table class="score"><tr><th>Player</th><th>Runs</th><th>Wickets</th><th>Balls</th></tr><tr><td>${p2.p1}</td><td>${r1}</td><td>${p2.s1.wickets}</td><td>${p2.s1.balls}</td></tr><tr><td>${p2.p2}</td><td>${r2}</td><td>${p2.s2.wickets}</td><td>${p2.s2.balls}</td></tr></table>
			<div class="row"><button class="btn main" data-first data-act="p2Start">Rematch <kbd>R</kbd></button><button class="btn" data-act="p2Card">Change setup</button><button class="btn" data-act="title">Title</button></div></div>`);
	}
	ladder(d) {
		this.show(`<div class="board"><h2>The ladder</h2><p class="sub">Win a chase to open the next one.</p><div class="list">${CHASES.map(c => { const open = unlocked(d, c.id); return `<button class="chase" data-act="card" data-v="${c.id}" ${open ? "" : "disabled"}><i>${c.id}</i><b>${c.title}</b><em class="stars" style="font-style:normal">${open ? stars(d.stars[c.id] || 0) : ""}</em><span>${c.target} runs in ${c.balls} balls${open ? "" : ". Win chase " + (c.id - 1) + " first"}</span></button>`; }).join("")}</div>
			<div class="row"><button class="btn" data-act="title">Back</button></div></div>`);
	}
	help() {
		this.show(`<div class="board"><h2>How to play</h2><p class="sub">Hold a direction, then press <kbd>SPACE</kbd> just before the ball reaches you. No direction is a straight drive.</p>
			<div class="keys">${Object.entries(SHOTS).map(([ k, s ]) => `<div><kbd>${ARROW[k].replace(" + SPACE", "")}</kbd><b>${s.label}</b>${USE[k]}</div>`).join("")}</div>
			<p>Early drags the ball left and up in the air. Late sends it right. On time, it goes where you want.</p>
			<p style="margin-top:10px">After the hit, press and <b>hold</b> <kbd>SPACE</kbd> to run. Let go to stop. Let go early and you turn back.</p>
			<p style="margin-top:14px">In a full match you also bowl. Read the note about the batter, then choose a ball that he or she does not like.</p>${bowlHelp()}
			<p style="margin-top:10px">Watch the bowler: a tug at the vest or a look at the sky means something. The ring shows where the ball will land: <b style="color:#ff9d5c">short</b>, <b>good</b> or <b style="color:#7fe3ff">full</b>.</p>
			<p style="margin-top:10px"><kbd>P</kbd> pause &nbsp; <kbd>R</kbd> start again &nbsp; <kbd>M</kbd> sound &nbsp; Mouse: point above, below, left or right of the batter and click.</p>
			<div class="row"><button class="btn main" data-first data-act="title">Got it</button><button class="btn" data-act="lesson">First over</button><button class="btn" data-act="rules" data-v="title">House rules</button></div></div>`);
	}
	// A place away from the lane has its own law. It comes first.
	rulesCard(back, site, night = false) { const own = (PLACE_RULES[site] || {}).card || [], skip = (PLACE_RULES[site] || {}).skip || []; this.show(`<div class="board"><h2>House rules</h2><p class="sub">Agreed by everyone, after a long fight.</p><dl class="rules">${own.filter(r => !night || r[2] !== "day").map(([ a, b ]) => `<dt style="color:var(--gold)">${a}</dt><dd>${b}</dd>`).join("")}${RULE_CARD.filter(([ a ]) => !skip.includes(a)).map(([ a, b ]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl><div class="row"><button class="btn main" data-first data-act="${back}">Understood</button></div></div>`); }
	card(c, today, d) {
		const isDaily = c.id === "daily", prevDaily = isDaily && d.daily && d.daily[c.date];
		const heading = isDaily ? c.title : (c.id ? c.id + ". " : "") + c.title;
		this.show(`<div class="board"><h2>${heading}</h2><p class="sub">${c.intro}</p>
			<p class="sub"><b style="color:var(--gold)">${SETTINGS[c.target ? c.setting : d.lane].name}.</b> ${SETTINGS[c.target ? c.setting : d.lane].text}</p>
			<p class="need">${c.target ? `Need ${c.target} runs in ${c.balls} balls. ${c.wickets} wickets.` : "No target. 3 wickets. Score as many as you can."}</p>
			<p class="sub">Everybody bats: ${Object.keys(TEAM).join(", ")}. ${c.target ? Math.max(2, Math.ceil(c.balls / 5)) : 6} balls each, then the next one.</p>
			<p class="today">${TODAY[today].text}</p>
			${prevDaily ? `<p class="opened">Today's best: <b>${prevDaily.runs}/${prevDaily.wickets}</b> in ${prevDaily.balls} balls ${prevDaily.won ? "\u2605".repeat(prevDaily.stars || 1) : "(short)"}</p>` : ""}
			${!isDaily ? this.gullyToggles(d) : ""}
			<div class="who">${(c.target ? c.bowlers : Object.keys(BOWLERS).filter(k => isOpen(d.stars, "bowler", k))).map(k => `<p><b>${BOWLERS[k].name}</b> &nbsp;${BOWLERS[k].role}</p>`).join("")}</div>
			<div class="row"><button class="btn main" data-first data-act="play">Play <kbd>SPACE</kbd></button>${prevDaily && prevDaily.shareText ? `<button class="btn" data-act="share">Share result</button>` : ""}<button class="btn" data-act="rules" data-v="again">House rules</button><button class="btn" data-act="kit">Kit bag</button><button class="btn" data-act="title">Back</button></div></div>`);
	}
	pause(d) { this.show(`<div class="board" style="width:min(520px,92vw)"><h2>Water break</h2><p class="sub">Everybody drinks. Nobody sits on the wicket.</p><div class="row"><button class="btn main" data-first data-act="resume">Carry on <kbd>P</kbd></button><button class="btn" data-act="restart">Start again <kbd>R</kbd></button><button class="btn" data-act="title">Title</button></div>${this.toggles(d)}</div>`); }
	// A place that is seen for the first time has to be fetched.
	waiting(text) { this.hud.hidden = true; this.show(`<div class="board" style="width:min(520px,92vw)" role="status"><h2>${text}</h2><div class="fetch"><i></i></div></div>`); return k => { const i = this.screen && this.screen.querySelector(".fetch i"); if (i) { i.style.transform = `scaleX(${Math.max(0.03, k)})`; } }; }
	taught() {
		this.show(`<div class="board" style="width:min(620px,92vw)"><h2>Lesson over</h2><p class="sub">Five shots, one run, one samosa owed to Uncle ji.</p>
			<p style="margin-top:14px">Now for a real chase. The shot keys stay at the bottom of the screen, and the first two chases light up the best one.</p>
			<div class="row"><button class="btn main" data-first data-act="card" data-v="1">First chase <kbd>SPACE</kbd></button><button class="btn" data-act="lesson">Again</button><button class="btn" data-act="title">Title</button></div></div>`);
	}
	result(s, c, best, d, opened = [], shareText = "", newBadges = [], beatTarget = 0) {
		const won = s.result === "won", end = !c.id, isDaily = c.id === "daily", left = c.balls - s.balls, next = won && typeof c.id === "number" && c.id > 0 && c.id < 8;
		const beatWon = end && beatTarget > 0 && s.runs > beatTarget;
		const h = end ? (beatWon ? `Challenge beaten! ${s.runs} runs` : `${s.runs} runs`) : isDaily ? (won ? "Daily chase done!" : "Daily chase: so close!") : won ? "Chase done!" : "So close, yaar.";
		const sub = end ? `From ${s.balls} balls. ${SETTINGS[s.setting].name}, best: ${(d.lanes[s.setting] || s).runs}.${beatTarget ? (beatWon ? ` Beat the ${beatTarget}-run target!` : ` Target to beat was ${beatTarget}.`) : ""}` : won ? `${s.runs} runs, ${left} ball${left === 1 ? "" : "s"} left, ${c.wickets - s.wickets} wicket${c.wickets - s.wickets === 1 ? "" : "s"} standing.` : `${s.runs} of ${c.target}. ${s.wickets >= c.wickets ? "No wickets left." : "No balls left."}`;
		const shareBox = shareText ? `<pre class="share-card">${shareText}</pre>` : "";
		const badgeLines = newBadges.map(id => `<p class="opened">🏅 New badge: <b>${BADGES[id].icon} ${BADGES[id].name}</b> — ${BADGES[id].text}</p>`).join("");
		this.show(`<div class="board" style="width:min(620px,92vw)"><h2>${h}</h2>${won ? `<p class="stars big">${stars(s.stars)}</p>` : ""}<p class="sub">${sub}</p>
			<p style="margin-top:12px">Fours ${s.fours} &nbsp;&nbsp; Sixes ${s.sixes} &nbsp;&nbsp; Perfect hits ${s.perfect}${best ? " &nbsp;&nbsp; <b style='color:var(--gold)'>New best!</b>" : ""}</p>
			${won && !isDaily ? `<p style="margin-top:8px;font-size:15px">Stars: win, win with 2 balls left, win without losing a wicket.</p>` : ""}
			${badgeLines}
			${shareBox}
			${opened.map(u => `<p class="opened">New: ${u.type === "bat" ? BATS[u.id].name + ". " + BATS[u.id].text : u.type === "lane" ? SETTINGS[u.id].name + ", for Endless." : BOWLERS[u.id].name + " will bowl in Endless."}</p>`).join("")}
			<div class="row">${shareText ? `<button class="btn main" data-first data-act="share" id="shareBtn">Share result</button>` : ""}${end ? `<button class="btn" data-act="challengeLink" id="challengeBtn">Challenge a friend</button>` : ""}${next ? `<button class="btn ${shareText ? "" : "main"}" ${shareText ? "" : "data-first"} data-act="card" data-v="${c.id + 1}">Next chase <kbd>SPACE</kbd></button>` : ""}<button class="btn ${next || shareText ? "" : "main"}" ${next || shareText ? "" : "data-first"} data-act="restart">Play again <kbd>R</kbd></button>${opened.length ? `<button class="btn" data-act="kit">Kit bag</button>` : ""}<button class="btn" data-act="title">Title</button></div></div>`);
	}

	// ---- while playing ----
	beginHud(game) { this.close(); this.hud.hidden = false; for (const e of [ this.banner, this.timing, this.runs, this.bubble, this.tip ]) { e.hidden = true; } this.until = {}; this.bowl.hide(); this.score(game); this.rightSide(game); }
	replay(on) { this.again.hidden = !on; this.hud.classList.toggle("away", on); }
	score(g) {
		if (g.lesson) { const st = LESSON.steps[g.lesson.step]; this.slate.innerHTML = `<div class="n">First over</div><div class="s">Step ${g.lesson.step + 1} of ${LESSON.steps.length}: ${st.shot === "run" ? "running" : SHOTS[st.shot].label.toLowerCase()}</div><div class="balls">${LESSON.steps.map((_, i) => `<i class="${i < g.lesson.step ? "r4" : "todo"}">${i < g.lesson.step ? "\u2713" : ""}</i>`).join("")}</div>`; return; }
		const c = g.chase, need = g.need, open = g.chase.target === null && !g.endless;
		const head = g.endless || open ? `${g.runs} run${g.runs === 1 ? "" : "s"}` : need > 0 ? `Need ${need} in ${g.ballsLeft}` : "Won!";
		const list = g.log.slice(-14).map(l => { const t = l.out ? (l.runs > 0 ? l.runs + "W" : "W") : l.replay ? "\u21BB" : l.wide ? "wd" : l.runs; return `<i class="${l.out ? "w" : l.runs >= 6 ? "r6" : l.runs >= 4 ? "r4" : ""}">${t}</i>`; }).join("") + (g.endless ? "" : "<i class='todo'></i>".repeat(Math.max(0, Math.min(14, g.ballsLeft))));
		const bricks = `<div class="bricks">${Array.from({ length: c.wickets }, (_, i) => `<span class="brick ${i < c.wickets - g.wickets ? "" : "gone"}"></span>`).join("")}<span style="margin-left:5px">wickets</span></div>`;
		if (g.side) { this.slate.innerHTML = bowlSlate(g, bricks, list); return; }
		this.slate.innerHTML = `<div class="n">${head}</div><div class="s">${g.endless ? `Ball ${g.balls + 1}` : open ? `${Math.max(0, g.ballsLeft)} ball${g.ballsLeft === 1 ? "" : "s"} left. Make many.` : `${g.runs} of ${c.target}`}</div>${bricks}<div class="balls">${list}</div>${this.turn(g)}`;
	}
	// Who bats, how long still, and who comes after.
	turn(g) {
		const T = g.team, left = Math.max(0, T.left);
		return `<div class="turn"><p><b>${T.striker}</b> bats${T.wait.length && left ? `, ${left === 1 ? "last ball of the turn" : left + " balls left"}` : ""}</p><p>With ${T.on[1]}.${T.next ? ` Next: <b>${T.next}</b>` : ""}</p></div>`;
	}
	argue(g) { const r = g.last; this.showTip(`The call is <b>${r.wide ? "WIDE" : "OUT"}</b>. Not everybody agrees. <kbd>SPACE</kbd> to settle it`, 4.4); }
	settled(e) {
		this.tip.hidden = true; delete this.until.tip;
		const how = { oath: "Settled by an oath.", toss: "Settled by a slipper toss.", elder: "Aunty has decided.", again: "Nobody could agree." }[e.how];
		if (e.stands) { this.say(e.kind === "wide" ? "STILL WIDE" : "STILL OUT", how, { small: true, out: e.kind !== "wide", time: 1.5 }); } else { this.say("NOT OUT. BOWL IT AGAIN", how + " The ball does not count.", { small: true, time: 1.8 }); }
	}
	rightSide(g) { const b = BOWLERS[g.bowler.kind];
		if (g.lesson) { this.right.innerHTML = `<button class="chip" data-act="skipLesson">Skip the lesson</button>`; return; }
		if (g.side) { this.right.innerHTML = bowlNotes(g); return; }
		const F = Object.values(FIELDS).find(f => f.name === g.fieldName); this.right.innerHTML = `<p><b>${b.name}</b> to bowl.</p><p>${g.fieldName}. <b>${F.hint}.</b></p>${g.today === "none" || g.bowled > 1 ? "" : `<p>${TODAY[g.today].text}</p>`}`; }
	say(text, sub = "", { out = false, small = false, time = 1.9 } = {}) {
		this.banner.className = "banner"; void this.banner.offsetWidth; this.banner.className = `banner pop${out ? " out" : ""}${small ? " small" : ""}`;
		this.banner.innerHTML = `<b>${text}</b>${sub ? `<span>${sub}</span>` : ""}`; this.banner.hidden = false; this.until.banner = time;
	}
	// site: some places say it in their own words.
	outcome(r, site) {
		const said = (PLACE_RULES[site] || {}).said || {};
		if (r.lesson) { this.say(r.good ? "Shabash!" : r.wrongShot ? "Other shot, beta" : r.shot ? (r.swing.res.miss ? "Missed it" : r.swing.res.e < 0 ? "Too early" : "Too late") : "Swing the bat!", r.good ? "" : r.wrongShot ? "Look at the green key." : r.shot ? "Press when the ball is almost on you." : "Press SPACE as the ball reaches you.", { small: true, time: 1.6 }); return; }
		if (r.out) { this.say(TITLES[r.out], WHY[r.why === "sea" ? "sea" : r.out], { out: true, time: 2.6, small: r.out === "oneBounce" }); return; }
		const d = r.doubled ? " Counts double!" : "";
		if (r.replay) { this.say(r.why === "trialBall" ? "TRIAL BALL!" : "WIRE!", r.why === "trialBall" ? "First ball doesn't count — safe!" : "Ball does not count. Bowl it again.", { small: true }); return; }
		if (r.wide) { this.say("WIDE, +1", "Ball does not count.", { small: true, time: 1.6 }); return; }
		if (r.why === "dog") { this.say("THE DOG HAS IT!", "Two extra runs. Nobody argues with Moti.", { small: true, time: 2.4 }); return; }
		if (r.why === "windowFree") { this.say("MINUS FOUR", "Window repair fund.", { out: true, small: true }); return; }
		if (r.why === "cap") { this.say(`${r.runs} RUNS`, said.cap || "That is the limit in the drain.", { small: true }); return; }
		if (r.why === "drain") { this.say(`DRAIN: ${r.runs}`, `Today's rule.${d}`, { small: true }); return; }
		if (r.why === "aunty") { this.say("AUNTY HAS THE BALL", "The ball is hers for one minute.", { small: true }); return; }
		if (r.boundary) { const w = said[r.why === "end" && r.runs % 6 === 0 ? "six" : r.why] || { stairs: "Down the stairs. Listen to it go.", coop: "Into the pigeon house!", gate: "Off the iron gate.", alley: "Into the side lane.", scooter: "Off the scooter! Today's rule.", car: "CAR ALARM! Watchman is coming!", washing: "Off the washing! Today's rule.", end: r.runs % 6 === 0 ? "On the full to the end wall." : "All the way to the end wall." }[r.why] || ""; this.say(r.why === "car" ? "CAR ALARM! +4" : r.runs >= 6 ? (r.runs === 6 ? "SIX!" : r.runs + "!") : r.runs === 4 ? "FOUR!" : r.runs + "!", w + d, { time: 2.0 }); return; }
		if (r.why === "behind") { this.say("No run", "Nothing counts behind the wicket.", { small: true, time: 1.1 }); return; }
		if (r.line) { this.say("2 RUNS", "Past the chalk line." + d, { small: true, time: 1.3 }); return; }
		if (r.runs > 0) { this.say(r.runs === 1 ? "1 run" : `${r.runs} runs`, d, { small: true, time: 1.1 }); }
	}
	showTiming(res, kph = 0) {
		const u = Math.max(0, Math.min(1, 0.5 + res.e / (MISS * 2.05)));
		const fit = res.why === "Wrong shot for that ball" || (res.miss && res.why) ? res.why : `${res.label}${res.label === "Perfect" ? "!" : ""} \u00B7 ${res.fit > 0.8 ? "right shot" : res.fit > 0.45 ? "okay shot" : "wrong shot"}`;
		this.timing.className = `timing ${res.miss ? "" : res.label === "Perfect" ? "perfect" : ""}`;
		this.timing.innerHTML = `<p>${fit}${kph && !res.edge ? ` <em>${kph} km/h</em>` : ""}</p><div class="bar"><i style="left:${(u * 100).toFixed(1)}%"></i></div>`; this.timing.hidden = false; this.until.timing = 1.7;
	}
	// The other side bats: say in words what the batter did wrong.
	showRival(res, name) {
		const t = res.miss ? { "Too early": "swings too early!", "Too late": "swings too late!" }[res.why] || "plays the wrong shot!" : res.edge ? "only touches it." : res.label === "Perfect" ? "hits it perfectly." : res.tq > 0.7 ? "hits it well." : res.e < 0 ? "is too early." : "is too late.";
		this.timing.className = "timing"; this.timing.innerHTML = `<p><b>${name}</b> ${t}</p>`; this.timing.hidden = false; this.until.timing = 1.5;
	}
	speak(line, kind, name) { this.line = { ...line, kind }; this.bubble.innerHTML = `${name ? `<small>${name}</small>` : ""}${line.text}`; this.until.bubble = Math.max(1.7, 0.9 + line.text.length * 0.045); this.bubble.hidden = false; }
	hush() { this.bubble.hidden = true; delete this.until.bubble; }
	showTip(text, time = 3) { this.tip.innerHTML = text; this.tip.hidden = false; this.until.tip = time; }
	tick(g, view, dt, held, hint) {
		for (const k of Object.keys(this.until)) { this.until[k] -= dt; if (this.until[k] <= 0) { this[k].hidden = true; delete this.until[k]; } }
		if (!this.bubble.hidden && this.line) {
			const p = view.headOf(this.line.kind), W = innerWidth, H = innerHeight, half = this.bubble.offsetWidth / 2 + 12, h = this.bubble.offsetHeight + 14;
			const x = p ? p.x * W : W * 0.5, y = p ? p.y * H : H * 0.36;
			// Keep clear of the score, the keys, and the middle where the ball is.
			let cx = Math.max(half, Math.min(W - half, x)), cy = Math.max(h + (cx < 300 + half || cx > W - 360 - half ? 170 : 10), Math.min(H - 90, y - 8));
			// While you aim, nothing covers the pitch.
			if (g.side && (g.phase === "ready" || g.phase === "runup")) { cx = cx > W * 0.5 ? Math.max(cx, W * 0.86) : Math.min(cx, W * 0.14); cx = Math.max(half, Math.min(W - half, cx)); cy = Math.max(cy, h + 230); }
			// During a big moment the line moves to the corner, out of the picture.
			if (g.phase === "dead" && (g.last.out || g.last.boundary) || !this.banner.hidden) { cx = half + 14; cy = H - 34; }
			if (g.side && g.phase !== "ready" && g.phase !== "runup" && g.phase !== "argue") { cx = W - half - 14; cy = H - 34; }
			this.bubble.style.left = cx + "px"; this.bubble.style.top = cy + "px"; this.bubble.classList.toggle("edge", !p || Math.abs(cx - x) > 30 || Math.abs(cy - y) > 40);
		}
		const live = g.phase === "live", run = live && g.live && !(g.live.plan && g.live.plan.end && [ "end", "gate", "alley", "over", "window", "behind" ].includes(g.live.plan.end.kind) && g.run.dir === 0 && !g.holder);
		this.bowl.tick(g, dt); this.shots.hidden = !!g.side || live || g.phase === "traffic" || g.phase === "argue" || (g.phase === "flight" && !hint) || g.phase === "dead" || g.phase === "over"; this.runs.hidden = !run || !!g.side;
		this.runBtn.hidden = !run || !!g.side;
		const bm = g.side === "bowl" && g.moment && !g.press && g.t >= g.moment.from;
		this.bowlBtn.hidden = !bm;
		if (bm) { this.bowlBtn.textContent = { ball: "TAP TO RELEASE!", catch: "TAP TO CATCH!", throw: "TAP TO THROW!" }[g.moment.kind] || "TAP!"; }
		if (run) {
			const r = g.runRisk(), R = g.run, c = r.margin > 0.45 ? "safe" : r.margin > 0.05 ? "risky" : "no";
			this.rA.innerHTML = R.dir ? (R.turned ? "Going back!" : "Running") : "Hold <kbd>SPACE</kbd> to run"; this.rB.className = "b " + c; this.rB.textContent = R.dir ? (c === "safe" ? "Easy" : c === "risky" ? "Quick!" : "Danger!") : (c === "safe" ? "Safe run" : c === "risky" ? "Risky" : "No run there");
			this.rI.style.left = (R.p * 100).toFixed(1) + "%"; this.rI.style.background = c === "safe" ? "#9fe8a8" : c === "risky" ? "#ffd071" : "#ff9a85";
		}
		for (const [ k, e ] of Object.entries(this.shotEls)) { e.classList.toggle("on", held === k && g.phase !== "live"); e.classList.toggle("hint", hint === k); }
	}
}
export { PERFECT, GOOD };
