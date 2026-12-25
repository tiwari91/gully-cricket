// The screens of the season: what people say, the choice, the board before a match, and what came out of it.
import { nameOf } from "./sim/team.js";
import { SETTINGS } from "./sim/settings.js";
import { TODAY } from "./sim/rules.js";
import { DARES, DARE_PAY, GROW, KULFI, SIDE_DOOR, STEPS, TOP, indexOf, bestOf, ruleOf, stepOf, tableOf } from "./sim/season.js";

const stars = n => "\u2605".repeat(n) + "\u2606".repeat(Math.max(0, 3 - n));
// Every match and mission of the story as one small mark.
const path = S => `<div class="path" aria-label="The way to the final">${STEPS.map((s, i) => s.type === "scene" ? "" : `<i class="${s.type === "match" ? "big" : ""} ${S.won.includes(s.id) ? "won" : i < S.at || S.done ? "past" : i === S.at ? "now" : ""}" title="${s.title}"></i>`).join("")}</div>`;
const table = S => `<table class="score cup"><tr><th></th><th>Played</th><th>Won</th><th>Points</th></tr>${tableOf(S).map((t, i) => `<tr class="${t.us ? "us" : ""}"><td>${i + 1}. ${t.name}</td><td>${t.played}</td><td>${t.won}</td><td>${t.points}</td></tr>`).join("")}</table>`;
export const seasonNote = S => !S ? "a letter came" : S.done ? `season ${S.n + 1}` : stepOf(S).title;

// Somebody speaks. n of all: how far the talk is.
export function talk(ui, line, more = true) {
	const p = ui.screen && ui.screen.querySelector(".says"); const html = `<b>${nameOf(line.who)}</b><p>${line.text}</p>`;
	const old = ui.screen && ui.screen.querySelector(".paper"); if (old) { old.remove(); }
	const L = line.paper, sheet = L ? `<div class="paper"><i></i><em>To: ${L.to}</em><h3>${L.head}</h3><p>${L.text}</p><b>${L.from}</b></div>` : "";
	if (p) { p.innerHTML = html; if (sheet) { ui.screen.insertAdjacentHTML("afterbegin", sheet); } return; }
	ui.hud.hidden = true; ui.show(`${sheet}<div class="talk"><div class="says">${html}</div><div class="row"><button class="btn main" data-first data-act="next">${more ? "Next" : "Go on"} <kbd>SPACE</kbd></button><button class="btn quiet" data-act="skipScene">Skip</button></div></div>`, "low");
}
export function ask(ui, q) { ui.show(`<div class="talk"><p class="q">${q.text}</p><div class="answers">${q.options.map((o, i) => `<button class="item" ${i ? "" : "data-first"} data-act="answer" data-v="${i}"><b>${o.label}</b><span>${o.note}</span></button>`).join("")}</div></div>`, "low"); }

const team = (S, pick) => `<div class="team">${S.crew.map((k, i) => { const G = GROW[k], n = S.grow[k] || 0; return `<button class="item ${pick && i === 0 ? "on" : ""}" ${pick ? `data-act="firstBat" data-v="${k}" aria-pressed="${i === 0}"` : "disabled"}><b>${nameOf(k)}</b><em>${stars(n)}</em><span>${n >= TOP ? "The best: " : n ? "" : "Can learn: "}${G.word}</span></button>`; }).join("")}</div>`;
export function seasonCard(ui, S) {
	const T = stepOf(S), match = T.type === "match", c = match ? T.def : T.chase, bowl = T.type === "bowl", own = SETTINGS[T.place];
	const has = [ S.flags.bat && "a mended bat", S.flags.ball && "a new ball", S.flags.angles && "page 40 (bad hits stay low)", S.flags.kulfi && "kulfi (everybody runs faster)" ].filter(Boolean);
	ui.show(`<div class="board season"><h2>${T.title}${S.n > 1 ? `<small>Season ${S.n}</small>` : ""}</h2><p class="sub">${match ? `Against <b style="color:var(--gold)">${T.against}</b>. ` : ""}${S.n > 1 && match && S.at < STEPS.length - 2 ? "" : T.say}</p>${path(S)}
		<p class="need">${match ? `${own.name}. ${c.balls} balls for each side, ${c.wickets} wickets.` : bowl ? `They need ${c.target} from ${c.balls} balls. Stop them.` : `Make ${c.target} from ${c.balls} balls. ${c.wickets === 1 ? "One wicket" : c.wickets + " wickets"}.`}</p>
		${T.dare ? `<p class="today">Extra: ${DARES[T.dare].text} If you also win, you get ${DARE_PAY} rupees.</p>` : ""}${T.prize ? `<p class="today">If you do it: ${T.prize}</p>` : ""}
		${match && ruleOf(S) !== "none" ? `<p class="today">${TODAY[ruleOf(S)].text}</p>` : ""}
		${S.head && match ? `<p class="opened">You came by the side door. They start with ${S.head} runs.</p>` : ""}
		${T.first ? "" : `<h3>Your team${bowl ? "" : `<small>Click a name to send that one in first.</small>`}</h3>${team(S, !bowl)}`}
		<p class="purse">${S.money} rupees in the tin.${has.length ? ` You have ${has.join(", ")}.` : ""}${match && S.money >= KULFI && !S.flags.kulfi ? ` <button class="chip" data-act="kulfi">Kulfi for all: ${KULFI} rupees. You run faster.</button>` : ""}</p>
		<div class="row">${match ? `<button class="btn main" data-first data-act="seasonGo" data-v="bat">We bat first</button><button class="btn main" data-act="seasonGo" data-v="bowl">We bowl first</button>` : `<button class="btn main" data-first data-act="seasonGo" data-v="bat">Play <kbd>SPACE</kbd></button>`}<button class="btn" data-act="cupTable">Table</button><button class="btn" data-act="title">Title</button></div></div>`);
}
export function cupTable(ui, S) {
	ui.show(`<div class="board season" style="width:min(640px,92vw)"><h2>The Neighbourhood Cup</h2><p class="sub">Everybody plays everybody. A win is two points. The first two go to the semi-final.</p>${table(S)}
		${S.at > indexOf("beach") && tableOf(S).findIndex(t => t.us) > 1 ? `<p class="opened">The Fish Market Friends gave you their place in the semi-final.</p>` : ""}<p class="sub" style="margin-top:12px"><b style="color:var(--gold)">Then:</b> the semi-final on the maidan, and the final at night, under the lamps.</p><div class="row"><button class="btn main" data-first data-act="season">Back</button></div></div>`);
}
const better = list => list.map(k => `<p class="opened">${nameOf(k)} got better: ${GROW[k].word}.</p>`).join("");
// After a match of the season. m: the match. e: what the season made of it.
export function seasonResult(ui, S, m, e, T) {
	const X = m.super, line = X ? `Level! Super over: you ${X.us.runs}, they ${X.them.runs}.` : `You ${m.us.runs}, they ${m.them.runs}.`, final = T.id === "final";
	ui.show(`<div class="board season" style="width:min(640px,92vw)"><h2>${e.won ? final ? "The cup is yours!" : "We win!" : final ? "So close to the cup." : "They win. Today."}</h2><p class="need">${line}</p>
		${e.won ? `${better(e.grew)}${e.dare === null ? "" : `<p class="sub" style="margin-top:12px">Extra: ${DARES[T.dare].text} ${e.dare ? `Done. ${DARE_PAY} rupees for the tin.` : "Not this time."}</p>`}${T.id === "semi" || final ? path(S) : table(S)}` : `<p class="sub">${final ? "Try again, or take the second place and the peanuts." : `Try again. Or go on by the side door: you stay in the cup, but the next side starts with ${SIDE_DOOR} runs.`}</p>`}
		<div class="row">${e.won ? `<button class="btn main" data-first data-act="season">Go on <kbd>SPACE</kbd></button>` : `<button class="btn main" data-first data-act="season">Try again <kbd>SPACE</kbd></button><button class="btn" data-act="goOn">${final ? "Second place" : "By the side door"}</button>`}<button class="btn" data-act="title">Title</button></div></div>`);
}
export function missionResult(ui, S, g, e, T) {
	const c = T.chase, text = T.type === "bowl" ? `They made ${g.runs} of ${c.target}.` : `You made ${g.runs} of ${c.target}.`;
	ui.show(`<div class="board season" style="width:min(600px,92vw)"><h2>${e.won ? "Done!" : "Not this time."}</h2><p class="need">${text}</p>${e.won ? `<p class="opened">${e.prize}</p>${path(S)}` : `<p class="sub">Try again, or go on without it. It costs nothing.</p>`}
		<div class="row"><button class="btn main" data-first data-act="season">${e.won ? "Go on" : "Try again"} <kbd>SPACE</kbd></button>${e.won ? "" : `<button class="btn" data-act="goOn">Go on without it</button>`}<button class="btn" data-act="title">Title</button></div></div>`);
}
// The photo at the end, the best players, and why to play again. cups: how many you have won.
export function seasonOver(ui, S, cups) {
	const cup = S.flags.cup, B = bestOf(S), row = (a, b, c) => b ? `<tr><td>${a}</td><td><b>${nameOf(b[0])}</b></td><td>${c}</td></tr>` : "", n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"}`;
	ui.hud.hidden = true; ui.show(`<div class="flash"></div><div class="photo"><p>${cup ? "Our lane. Champions!" : "Our lane. Second!"} Season ${S.n}.</p></div><div class="board season end"><h2>${cup ? "Champions of the neighbourhood" : "Second of the whole neighbourhood"}</h2>
		<p class="sub">${cup ? "The cup stands on Aunty's shelf, next to the pickles." : "The cup went two buses away. Golu sends a picture of it every Sunday."}</p>
		<table class="score">${row("Most runs", B.runs, B.runs && n(B.runs[1], "run"))}${row("Most wickets", B.wickets, B.wickets && n(B.wickets[1], "wicket"))}${row("Learned most", B.learned, B.learned && stars(B.learned[1]))}${cups ? `<tr><td>Cups on the shelf</td><td><b>${cups}</b></td><td></td></tr>` : ""}</table>
		${cup && cups === 1 ? `<p class="opened">New place: Under the lamps.</p>` : ""}
		<h3>Season ${S.n + 1}</h3><p class="sub">${S.n === 1 ? "Golu comes back. Every match has its own rule for the day." : "Again a new rule for each day."} The others are a little better. Your players keep one star.${cup ? "" : " The cup is still two buses away."}</p>
		<div class="row"><button class="btn main" data-first data-act="newSeason">Start season ${S.n + 1}</button><button class="btn" data-act="title">Title</button></div></div>`, "end");
}
