// All text on screen. Plain DOM, no framework.
import { SHOTS, PERFECT, GOOD, MISS } from "./sim/batting.js";
import { BOWLERS } from "./sim/bowling.js";
import { CHASES } from "./sim/chases.js";
import { RULE_CARD, TODAY } from "./sim/rules.js";
import { TITLES, WHY } from "./lines.js";
import { unlocked } from "./store.js";

const ARROW = { drive: "SPACE", cut: "\u2192 + SPACE", pull: "\u2190 + SPACE", flick: "\u2193 + SPACE", loft: "\u2191 + SPACE" };
const USE = { drive: "Full and straight", cut: "Wide on the right", pull: "Short, high ball", flick: "On your legs, left", loft: "Full, for six" };
const stars = n => "\u2605".repeat(n) + "\u2606".repeat(3 - n);
const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) { e.className = cls; } e.innerHTML = html; return e; };

export class UI {
	constructor(root, act) {
		this.root = root; this.act = act; this.screen = null;
		this.hud = el("div"); this.hud.hidden = true; root.append(this.hud);
		this.slate = el("div", "slate"); this.right = el("div", "right"); this.shots = el("div", "shots"); this.banner = el("div", "banner"); this.timing = el("div", "timing"); this.runs = el("div", "runs"); this.bubble = el("div", "bubble"); this.tip = el("div", "tip");
		this.hud.append(this.slate, this.right, this.shots, this.timing, this.runs, this.tip, this.bubble, this.banner);
		for (const e of [ this.banner, this.timing, this.runs, this.bubble, this.tip ]) { e.hidden = true; }
		this.shots.innerHTML = Object.entries(SHOTS).map(([ k, s ]) => `<div data-s="${k}"><kbd>${ARROW[k].replace(" + SPACE", "")}</kbd>${s.label.replace("Straight drive", "Drive")}</div>`).join("");
		this.shotEls = Object.fromEntries([ ...this.shots.children ].map(e => [ e.dataset.s, e ]));
		this.runs.innerHTML = "<p><span class='a'></span><span class='b'></span></p><div class='track'><i></i></div>";
		this.rA = this.runs.querySelector(".a"); this.rB = this.runs.querySelector(".b"); this.rI = this.runs.querySelector("i");
		this.until = {};
		root.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (b && !b.disabled) { act(b.dataset.act, b.dataset.v); } });
	}
	show(html, cls = "veil") { this.close(); this.screen = el("div", cls, html); this.root.append(this.screen); const b = this.screen.querySelector("[data-first]"); if (b) { b.focus({ preventScroll: true }); } }
	close() { if (this.screen) { this.screen.remove(); this.screen = null; } }
	toggles(d) { return `<div class="toggles"><button class="chip" data-act="sound">Sound: ${d.sound ? "on" : "off"}</button><button class="chip" data-act="quality">Graphics: ${d.high ? "high" : "low"}</button><button class="chip" data-act="hints">Shot hints: ${d.hints ? "on" : "off"}</button></div>`; }
	title(d) {
		const next = CHASES.find(c => !d.stars[c.id]) || CHASES[7], n = Object.values(d.stars).reduce((a, b) => a + b, 0);
		this.hud.hidden = true;
		this.show(`<h1 class="logo">Gully<span>Cricket</span></h1><p class="tag">My bat, so I bat first.</p>
			<div class="menu"><button class="btn main" data-first data-act="card" data-v="${next.id}">${n ? "Next chase" : "Play"} <small>${next.id}. ${next.title}</small></button>
			<button class="btn" data-act="ladder">All chases <small>${n} / 24 \u2605</small></button>
			<button class="btn" data-act="card" data-v="0">Endless <small>${d.endless.runs ? "best " + d.endless.runs : "3 wickets"}</small></button>
			<button class="btn" data-act="help">How to play</button></div>${this.toggles(d)}`, "title");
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
			<p style="margin-top:10px">Watch the bowler before he bowls. A tug at the vest or a look at the sky means something.</p>
			<p style="margin-top:10px"><kbd>P</kbd> pause &nbsp; <kbd>R</kbd> start again &nbsp; <kbd>M</kbd> sound &nbsp; Mouse: point above, below, left or right of the batter and click.</p>
			<div class="row"><button class="btn main" data-first data-act="title">Got it</button><button class="btn" data-act="rules" data-v="title">House rules</button></div></div>`);
	}
	rulesCard(back) { this.show(`<div class="board"><h2>House rules</h2><p class="sub">Agreed by everyone, after a long fight.</p><dl class="rules">${RULE_CARD.map(([ a, b ]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl><div class="row"><button class="btn main" data-first data-act="${back}">Understood</button></div></div>`); }
	card(c, today, d) {
		this.show(`<div class="board"><h2>${c.id ? c.id + ". " : ""}${c.title}</h2><p class="sub">${c.intro}</p>
			<p class="need">${c.target ? `Need ${c.target} runs in ${c.balls} balls. ${c.wickets} wickets.` : "No target. 3 wickets. Score as many as you can."}</p>
			<p class="today">${TODAY[today].text}</p>
			<div class="who">${(c.target ? c.bowlers : Object.keys(BOWLERS)).map(k => `<p><b>${BOWLERS[k].name}</b> &nbsp;${BOWLERS[k].role}</p>`).join("")}</div>
			<div class="row"><button class="btn main" data-first data-act="play">Play <kbd>SPACE</kbd></button><button class="btn" data-act="rules" data-v="again">House rules</button><button class="btn" data-act="title">Back</button></div></div>`);
	}
	pause(d) { this.show(`<div class="board" style="width:min(520px,92vw)"><h2>Water break</h2><p class="sub">Everybody sit on the scooter. Not that one.</p><div class="row"><button class="btn main" data-first data-act="resume">Carry on <kbd>P</kbd></button><button class="btn" data-act="restart">Start again <kbd>R</kbd></button><button class="btn" data-act="title">Title</button></div>${this.toggles(d)}</div>`); }
	result(s, c, best, d) {
		const won = s.result === "won", end = !c.id, left = c.balls - s.balls, next = won && c.id < 8;
		const h = end ? `${s.runs} runs` : won ? "Chase done!" : "So close, yaar.";
		const sub = end ? `From ${s.balls} balls. Best: ${d.endless.runs}.` : won ? `${s.runs} runs, ${left} ball${left === 1 ? "" : "s"} left, ${c.wickets - s.wickets} wicket${c.wickets - s.wickets === 1 ? "" : "s"} standing.` : `${s.runs} of ${c.target}. ${s.wickets >= c.wickets ? "No wickets left." : "No balls left."}`;
		this.show(`<div class="board" style="width:min(620px,92vw)"><h2>${h}</h2>${won ? `<p class="stars big">${stars(s.stars)}</p>` : ""}<p class="sub">${sub}</p>
			<p style="margin-top:12px">Fours ${s.fours} &nbsp;&nbsp; Sixes ${s.sixes} &nbsp;&nbsp; Perfect hits ${s.perfect}${best ? " &nbsp;&nbsp; <b style='color:var(--gold)'>New best!</b>" : ""}</p>
			${won ? `<p style="margin-top:8px;font-size:15px">Stars: win, win with 2 balls left, win without losing a wicket.</p>` : ""}
			<div class="row">${next ? `<button class="btn main" data-first data-act="card" data-v="${c.id + 1}">Next chase <kbd>SPACE</kbd></button>` : ""}<button class="btn ${next ? "" : "main"}" ${next ? "" : "data-first"} data-act="restart">Play again <kbd>R</kbd></button><button class="btn" data-act="title">Title</button></div></div>`);
	}

	// ---- while playing ----
	beginHud(game) { this.close(); this.hud.hidden = false; for (const e of [ this.banner, this.timing, this.runs, this.bubble, this.tip ]) { e.hidden = true; } this.until = {}; this.score(game); this.rightSide(game); }
	score(g) {
		const c = g.chase, need = g.need;
		const head = g.endless ? `${g.runs} run${g.runs === 1 ? "" : "s"}` : need > 0 ? `Need ${need} in ${g.ballsLeft}` : "Won!";
		const list = g.log.slice(-14).map(l => { const t = l.out ? (l.runs > 0 ? l.runs + "W" : "W") : l.replay ? "\u21BB" : l.wide ? "wd" : l.runs; return `<i class="${l.out ? "w" : l.runs >= 6 ? "r6" : l.runs >= 4 ? "r4" : ""}">${t}</i>`; }).join("") + (g.endless ? "" : "<i class='todo'></i>".repeat(Math.max(0, Math.min(14, g.ballsLeft))));
		this.slate.innerHTML = `<div class="n">${head}</div><div class="s">${g.endless ? `Ball ${g.balls + 1}` : `${g.runs} of ${c.target}`}</div><div class="bricks">${Array.from({ length: c.wickets }, (_, i) => `<span class="brick ${i < c.wickets - g.wickets ? "" : "gone"}"></span>`).join("")}<span style="margin-left:5px">wickets</span></div><div class="balls">${list}</div>`;
	}
	rightSide(g) { const b = BOWLERS[g.bowler.kind]; this.right.innerHTML = `<p><b>${b.name}</b> to bowl. ${g.fieldName}</p>${g.today === "none" ? "" : `<p>${TODAY[g.today].text}</p>`}`; }
	say(text, sub = "", { out = false, small = false, time = 1.9 } = {}) {
		this.banner.className = "banner"; void this.banner.offsetWidth; this.banner.className = `banner pop${out ? " out" : ""}${small ? " small" : ""}`;
		this.banner.innerHTML = `<b>${text}</b>${sub ? `<span>${sub}</span>` : ""}`; this.banner.hidden = false; this.until.banner = time;
	}
	outcome(r) {
		if (r.out) { this.say(TITLES[r.out], WHY[r.out], { out: true, time: 2.6, small: r.out === "oneBounce" }); return; }
		const d = r.doubled ? " Counts double!" : "";
		if (r.replay) { this.say("WIRE!", "Ball does not count. Bowl it again.", { small: true }); return; }
		if (r.wide) { this.say("WIDE", "One run, and the ball does not count.", { small: true, time: 1.4 }); return; }
		if (r.why === "dog") { this.say("THE DOG HAS IT!", "Two extra runs. Nobody argues with Moti.", { small: true, time: 2.4 }); return; }
		if (r.why === "windowFree") { this.say("MINUS FOUR", "Window repair fund.", { out: true, small: true }); return; }
		if (r.why === "cap") { this.say(`${r.runs} RUNS`, "That is the limit in the drain.", { small: true }); return; }
		if (r.why === "drain") { this.say(`DRAIN: ${r.runs}`, `Today's rule.${d}`, { small: true }); return; }
		if (r.why === "aunty") { this.say("AUNTY HAS THE BALL", "The ball is hers for one minute.", { small: true }); return; }
		if (r.boundary) { const w = { gate: "Off the iron gate.", alley: "Into the side lane.", scooter: "Off the scooter! Today's rule.", washing: "Off the washing! Today's rule.", end: r.runs % 6 === 0 ? "On the full to the end wall." : "All the way to the end wall." }[r.why] || ""; this.say(r.runs >= 6 ? (r.runs === 6 ? "SIX!" : r.runs + "!") : r.runs === 4 ? "FOUR!" : r.runs + "!", w + d, { time: 1.9 }); return; }
		if (r.why === "behind") { this.say("No run", "Nothing counts behind the wicket.", { small: true, time: 1.1 }); return; }
		if (r.runs > 0) { this.say(r.runs === 1 ? "1 run" : `${r.runs} runs`, d, { small: true, time: 1.1 }); }
	}
	showTiming(res) {
		const u = Math.max(0, Math.min(1, 0.5 + res.e / (MISS * 2.05)));
		const fit = res.why === "Wrong shot for that ball" || (res.miss && res.why) ? res.why : `${res.label}${res.label === "Perfect" ? "!" : ""} \u00B7 ${res.fit > 0.8 ? "right shot" : res.fit > 0.45 ? "okay shot" : "wrong shot"}`;
		this.timing.innerHTML = `<p>${fit}</p><div class="bar"><i style="left:${(u * 100).toFixed(1)}%"></i></div>`; this.timing.hidden = false; this.until.timing = 1.7;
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
			// During a big moment the line moves to the corner, out of the picture.
			if (g.phase === "dead" && (g.last.out || g.last.boundary) || !this.banner.hidden) { cx = half + 14; cy = H - 34; }
			this.bubble.style.left = cx + "px"; this.bubble.style.top = cy + "px"; this.bubble.classList.toggle("edge", !p || Math.abs(cx - x) > 30 || Math.abs(cy - y) > 40);
		}
		const live = g.phase === "live", run = live && !g.holderDone && g.live && !(g.live.plan && g.live.plan.end && [ "end", "gate", "alley", "over", "window", "behind" ].includes(g.live.plan.end.kind) && g.run.dir === 0 && !g.holder);
		this.shots.hidden = live || g.phase === "dead" || g.phase === "over"; this.runs.hidden = !run;
		if (run) {
			const r = g.runRisk(), R = g.run, c = r.margin > 0.45 ? "safe" : r.margin > 0.05 ? "risky" : "no";
			this.rA.innerHTML = R.dir ? (R.turned ? "Going back!" : "Running") : "Hold <kbd>SPACE</kbd> to run"; this.rB.className = "b " + c; this.rB.textContent = R.dir ? (c === "safe" ? "Easy" : c === "risky" ? "Quick!" : "Danger!") : (c === "safe" ? "Safe run" : c === "risky" ? "Risky" : "No run there");
			this.rI.style.left = (R.p * 100).toFixed(1) + "%"; this.rI.style.background = c === "safe" ? "#9fe8a8" : c === "risky" ? "#ffd071" : "#ff9a85";
		}
		for (const [ k, e ] of Object.entries(this.shotEls)) { e.classList.toggle("on", held === k && g.phase !== "live"); e.classList.toggle("hint", hint === k); }
	}
}
export { PERFECT, GOOD };
