// The screens of a full match, and what you see while you bowl: the four balls, the bar that runs, the note about the batter.
import { nameOf } from "./sim/team.js";
import { armOf } from "./sim/bowling.js";
import { isOpen, placesOf } from "./sim/settings.js";
import { TODAY } from "./sim/rules.js";
import { AIM, BALLS, PRESS, RIVALS } from "./sim/bowl.js";
import { MATCHES, SUPER } from "./sim/match.js";

const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) { e.className = cls; } e.innerHTML = html; return e; };
const stars = n => "\u2605".repeat(n) + "\u2606".repeat(3 - n), count = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const pick = (list, act, on) => `<div class="pick n${list.length}">${list.map(([ v, name, small, open = true ]) => `<button data-act="${act}" data-v="${v}" class="item ${v === on ? "on" : ""}" aria-pressed="${v === on}" ${open ? "" : "disabled"}><b>${name}</b><span>${small}</span></button>`).join("")}</div>`;

// Before the match: how hard, where, and what you do first.
export function matchCard(ui, d, set) {
	const D = MATCHES[set.level];
	ui.show(`<div class="board"><h2>Full match</h2><p class="sub">Your team bats ${D.balls} balls. The other side bats ${D.balls} balls. More runs win.</p>
		<h3>How serious?</h3>${pick(Object.values(MATCHES).map(m => [ m.id, m.title, `${m.intro}${d.matches[m.id] ? ` Won: ${d.matches[m.id].won}.` : ""}` ]), "level", set.level)}
		<h3>Where?</h3>${pick(Object.entries(placesOf(d)).map(([ k, l ]) => { const open = isOpen(d.stars, "lane", k); return [ k, l.name, open ? l.text : "Win stars in the chases to open this.", open ]; }), "where", set.place)}
		<p class="sub" style="margin-top:16px">Your bat, so you choose. What first?</p>
		<div class="row"><button class="btn main" data-first data-act="match" data-v="bat">We bat first</button><button class="btn main" data-act="match" data-v="bowl">We bowl first</button><button class="btn" data-act="title">Back</button></div></div>`);
}
export function halfTime(ui, m) {
	if (m.half > 2) { superOver(ui, m); return; }
	const bowlNext = !m.batting, s = bowlNext ? m.us : m.them, best = Object.entries(s.by).sort((a, b) => b[1] - a[1])[0];
	ui.show(`<div class="board" style="width:min(640px,92vw)"><h2>Half time</h2><p class="need">${bowlNext ? `You made ${s.runs}. They need ${s.runs + 1}.` : `They made ${s.runs}. You need ${s.runs + 1}.`}</p>
		<p class="sub">${best[1] ? `Best with the bat: <b>${nameOf(best[0])}</b>, ${count(best[1], "run")}.` : "Nobody made a single run. A quiet evening."} ${m.def.balls} balls to come.</p>
		${bowlNext ? how() : "<p style='margin-top:12px'>Now you bat. Everybody drinks water first. Everybody.</p>"}
		<div class="row"><button class="btn main" data-first data-act="play">${bowlNext ? "Now we bowl" : "Now we bat"} <kbd>SPACE</kbd></button><button class="btn" data-act="title">Title</button></div></div>`);
}
// Level scores: three balls for each side.
function superOver(ui, m) {
	const start = m.half === 3, S = m.super, n = SUPER.balls, line = start ? `Both sides made ${m.us.runs}. ${n} balls each now. More runs win.` : m.batting ? `They made ${S.them.runs}. You need ${S.them.runs + 1} from ${n} balls.` : `You made ${S.us.runs}. They need ${S.us.runs + 1} from ${n} balls.`;
	ui.show(`<div class="board" style="width:min(640px,92vw)"><h2>${start ? "Super over!" : "Three balls to go"}</h2><p class="need">${line}</p>
		<p class="sub">${start ? `${m.batting ? "You bat first, because you batted last." : "They bat first, because they batted last."} Two wickets and it is over.` : "Nobody sits. Nobody drinks water."}</p>
		<div class="row"><button class="btn main" data-first data-act="play">${m.batting ? "Now we bat" : "Now we bowl"} <kbd>SPACE</kbd></button><button class="btn" data-act="title">Title</button></div></div>`);
}
const how = () => `<div class="keys three"><div><kbd>\u2190 \u2191 \u2193 \u2192</kbd><b>Aim</b>Move the ring on the ground</div><div><kbd>1</kbd> <b>Choose a ball</b>Keys 1 to 4. The bowler starts to run</div><div><kbd>SPACE</kbd><b>Let go</b>When the marker is in the yellow part</div></div>`;
export const bowlHelp = how;
const rest = n => n > 0 ? `with ${count(n, "ball")} left` : "on the last ball";
export function matchResult(ui, m, first) {
	const { us, them } = m, by = us.runs - them.runs, S = m.super, text = m.tie ? `Level again: ${S.us.runs} and ${S.them.runs} in the super over. Your bat, so you win. That is the law.` : S ? `Level after both halves. Super over: you made ${S.us.runs}, they made ${S.them.runs}.` : m.won ? (m.first === "bat" ? `You win by ${count(by, "run")}.` : `You win ${rest(m.def.balls - us.balls)}.`) : m.first === "bat" ? `They win ${rest(m.def.balls - them.balls)}.` : `They win by ${count(-by, "run")}.`;
	const top = s => { const [ k, r ] = Object.entries(s.by).sort((a, b) => b[1] - a[1])[0]; return r ? `${nameOf(k)} ${r}` : "nobody"; };
	ui.show(`<div class="board" style="width:min(660px,92vw)"><h2>${m.tie ? "A tie! We win." : m.won && S ? "We win the super over!" : m.won ? "We win!" : "They win. Today."}</h2>${m.won ? `<p class="stars big">${stars(m.stars)}</p>` : ""}<p class="sub">${text}</p>
		<table class="score"><tr><th></th><th>Runs</th><th>Wickets</th><th>Best batter</th></tr><tr><td>Your team</td><td>${us.runs}</td><td>${us.wickets}</td><td>${top(us)}</td></tr><tr><td>The others</td><td>${them.runs}</td><td>${them.wickets}</td><td>${top(them)}</td></tr></table>
		${first ? "<p class='opened'>Your first full match is won. Tell everybody. They were there, but tell them.</p>" : ""}
		<div class="row"><button class="btn main" data-first data-act="rematch">Play again <kbd>R</kbd></button><button class="btn" data-act="matchCard">Change the match</button><button class="btn" data-act="title">Title</button></div></div>`);
}

// While you bowl.
const W = 400, SPAN = 1.05 + PRESS.lead, at = s => `${(100 * (1.05 + s) / SPAN).toFixed(1)}%`;
export class BowlHud {
	constructor(ui) {
		this.ui = ui; this.cards = el("div", "shots bowls", Object.entries(BALLS).map(([ k, b ]) => `<button data-act="ball" data-v="${k}" tabindex="-1"><kbd>${b.key}</kbd>${b.label}</button>`).join("") + "<div class='aimkeys'><kbd>\u2190 \u2191 \u2193 \u2192</kbd>Aim</div>"); this.cardEls = Object.fromEntries([ ...this.cards.children ].filter(e => e.dataset.v).map(e => [ e.dataset.v, e ]));
		const P = PRESS, zone = (a, b, c) => `<s style="left:${at(a)};right:${(100 - parseFloat(at(b))).toFixed(1)}%;background:${c}"></s>`;
		this.press = el("div", "press", `<p></p><div class="bar" style="width:${W}px">${zone(-P.poor, P.poor, "#d9973a")}${zone(-P.good, P.good, "#5ea06a")}${zone(-P.perfect, P.perfect, "#eaff3d")}<i></i></div>`);
		this.label = this.press.querySelector("p"); this.mark = this.press.querySelector("i"); this.cards.hidden = this.press.hidden = true; ui.hud.append(this.cards, this.press); this.keep = 0;
	}
	hide() { this.cards.hidden = this.press.hidden = true; this.keep = 0; }
	pressed(e) { this.label.innerHTML = e.kind === "ball" ? `${e.label}${e.label === "Perfect" ? "!" : ""}` : e.q > 0.6 ? `${e.label}!` : e.label; this.press.classList.toggle("perfect", e.label === "Perfect"); this.mark.style.left = at(Math.max(-1.05, Math.min(PRESS.lead, e.e))); this.keep = 0.8; }
	tick(g, dt) {
		if (g.side !== "bowl") { if (!this.cards.hidden || !this.press.hidden) { this.hide(); } return; }
		const choose = g.phase === "ready" || g.phase === "runup"; this.cards.hidden = !choose; for (const [ k, e ] of Object.entries(this.cardEls)) { e.classList.toggle("on", (g.wants || g.type) === k); e.classList.toggle("dim", !!g.wants && g.wants !== k); }
		const m = g.moment; if (!this.press.hidden) { this.ui.timing.hidden = true; } this.keep = Math.max(0, this.keep - dt); this.press.hidden = !(m && g.t >= m.from) && !this.keep;
		if (m && !g.press && g.t >= m.from) { this.keep = 0; this.press.classList.remove("perfect"); this.mark.style.left = at(Math.max(-1.05, Math.min(PRESS.lead, g.t - m.at))); this.label.innerHTML = { ball: "<kbd>SPACE</kbd> in the yellow part", catch: `Catch! <kbd>SPACE</kbd>`, throw: `Throw! <kbd>SPACE</kbd>` }[m.kind]; }
	}
}
// The two boards at the top.
export function bowlSlate(g, bricks, list) {
	const need = g.need, T = g.team, left = Math.max(0, T.left);
	return `<div class="n">${need === null ? `They have ${g.runs}` : need > 0 ? `They need ${need}` : "They have it"}</div><div class="s">${count(Math.max(0, g.ballsLeft), "ball")} left${need === null ? "" : `. ${g.runs} of ${g.chase.target}`}</div>${bricks}<div class="balls">${list}</div><div class="turn"><p><b>${nameOf(T.striker)}</b> bats${T.wait.length && left ? `, ${left === 1 ? "last ball of the turn" : left + " balls left"}` : ""}</p><p>With ${nameOf(T.on[1])}.${T.next ? ` Next: <b>${nameOf(T.next)}</b>` : ""}</p></div>`;
}
export const bowlNotes = g => `<p><b>${armOf(g.bowler.kind).name}</b> bowls. ${armOf(g.bowler.kind).role}</p><p class="note2"><b>${nameOf(g.team.striker)}</b> bats. ${RIVALS[g.team.striker].note}${g.told && g.told.includes(g.team.striker) ? " " + RIVALS[g.team.striker].tip : ""}</p>${g.today === "none" || g.bowled > 1 ? "" : `<p>${TODAY[g.today].text}</p>`}`;
export { AIM };
