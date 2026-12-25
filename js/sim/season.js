// The season: one story from a letter to a night final. Matches, small missions, and scenes in which you choose.
// Only facts and rules live here. Nothing is drawn, so the whole story also runs in Node.
// A lost match never ends it: try again, or go on by the side door, and the next side starts with four runs.
import { GUESTS, OURS } from "./bowling.js";
import { MATCHES, Match } from "./match.js";
import { TEAM } from "./team.js";
import { Game } from "./game.js";
import { BowlGame } from "./bowl.js";

// ---- your team ----
// Everybody gets better at one thing. each: what one step does. With the bat: power, calm, legs, reach. With the ball: spray, turn, pace.
export const GROW = {
	Chiku: { word: "hits harder", each: { power: 0.025 } }, Bunty: { word: "bowls faster and straighter", ball: true, each: { pace: 0.025, spray: -0.12 } }, Rani: { word: "keeps the ball down", each: { calm: -0.12 } },
	Golu: { word: "runs faster", each: { legs: 0.05 } }, Appu: { word: "spins it more", ball: true, each: { turn: 0.14, spray: -0.08 } },
	fast: { word: "bowls faster and straighter", ball: true, each: { pace: 0.03, spray: -0.12 } }, Munni: { word: "reaches more balls", each: { reach: 0.06, power: 0.01 } }
};
export const TOP = 3;
const EXTRA = { fast: { power: 1.05, reach: 1, calm: 1.08, legs: 0.96, says: "hits it to the next street" }, Munni: { power: 0.95, reach: 1.03, calm: 0.85, legs: 1.05, says: "fears nobody, runs like the wind" } };
const plus = (o, each, n) => { const q = { ...o }; for (const [ k, v ] of Object.entries(each)) { q[k] = (q[k] ?? 1) + v * n; } return q; };
export const batters = S => Object.fromEntries(S.crew.map(k => {
	let m = { ...(TEAM[k] || EXTRA[k]) }; const G = GROW[k], n = S.grow[k] || 0; if (!G.ball) { m = plus(m, G.each, n); }
	m.power *= S.flags.bat ? 1.02 : S.flags.gift ? 0.95 : 0.97; if (S.flags.angles) { m.calm *= 0.75; } if (S.flags.kulfi) { m.legs = (m.legs || 1) * 1.05; } return [ k, m ];
}));
export const arms = S => Object.fromEntries(S.crew.map(k => { let a = { ...(OURS[k] || GUESTS[k]) }; const G = GROW[k]; if (G.ball) { a = plus(a, G.each, S.grow[k] || 0); } if (S.flags.ball) { a.turn *= 1.15; a.spray *= 0.85; } return [ k, a ]; }));

// ---- what can be chosen ----
const pay = n => S => { S.money -= n; }, flag = (k, v = true) => S => { S.flags[k] = v; }, up = (...who) => S => { for (const k of who) { grow(S, k); } };
export const grow = (S, k) => { if (!S.crew.includes(k) || (S.grow[k] || 0) >= TOP) { return false; } S.grow[k] = (S.grow[k] || 0) + 1; return true; };
const join = k => S => { S.crew = [ ...S.crew.filter(n => n !== "Golu" && n !== k), k ]; S.flags.joined = k; };

// ---- the story ----
// A line whose text is null is left out.
// scene: cast [ who, x, z, what he does while others talk ] around the middle of the stage. lines [ who, text, pose, letter, others ]. A text can be a function of the season.
// others: what somebody else does during this line, and who holds the letter or the bat from now on.
// ask: the choice. do: what it changes. note: what the player is told about it.
const M = (id, more) => ({ ...MATCHES[id], today: "none", ...more });
export const STEPS = [
	{ id: "letter", type: "scene", title: "The letter", place: "day", cast: [ [ "aunty", 1.3, 0.1, "hips" ], [ "Chiku", 0.5, 0.3, "stand" ], [ "Bunty", -0.75, 0, "rub" ], [ "Rani", -1.4, 0.35, "think" ], [ "keeper", -0.12, -0.3, "folded" ] ], lines: [
		[ "aunty", S => S.n > 1 ? "The same letter again. The same uncle. The same stamp. Who is the captain?" : "A letter! For the captain of this lane. Who is the captain?", "give", null, { letter: "aunty", Chiku: "rub", Bunty: "hop" } ], [ "Bunty", "Me!", "cheer", null, { aunty: "give" } ], [ "Chiku", "My bat. So me.", "fist", null, { aunty: "give", Bunty: "shrug" } ],
		[ "Chiku", "\u201CYou are invited to the Neighbourhood Cup. Three matches. Then the semi-final. The final is at night, under real lamps.\u201D", "read", { to: "The captain, Our lane", head: "The Neighbourhood Cup", text: "You are invited.<br>Three matches, then the semi-final.<br>The final is at night, under real lamps.", from: "The Cup Committee (my uncle)" }, { letter: "Chiku", Bunty: "hop" } ], [ "Rani", S => S.n > 1 ? "LAMPS! Again! Real ones!" : "LAMPS? Real ones? Not a bulb on a stick?", "appeal", null, { Chiku: "read" } ],
		[ "Chiku", S => S.n > 1 ? "\u201CNew this year: every place has its own rule for the day.\u201D Also, Golu is back. The New Colony has no drain." : null, "read", null, { Bunty: "hop", Rani: "clap" } ],
		[ "keeper", S => S.n > 1 ? "The bat has a new crack. The ball has a new bite. We have ten rupees." : "Our bat has a crack. Our ball has a bite. We have ten rupees.", "shrug", null, { letter: "", Rani: "count" } ], [ "Bunty", "The bite was the dog. Mostly.", "laugh", null, { Rani: "count" } ] ],
		ask: { text: "Ten rupees. What do we do with them?", options: [
			{ label: "Repair the bat", note: "Everybody hits a little harder.", do: [ pay(10), flag("bat") ], then: [ [ "Chiku", "Glue, tape, and one big promise. It is a new bat!", "hug", null, { Bunty: "clap", Rani: "stand" } ] ] },
			{ label: "Buy a new ball", note: "Your bowlers spin it more and miss less.", do: [ pay(10), flag("ball") ], then: [ [ "Rani", "It is so round. I did not know they come so round.", "hug", null, { Bunty: "hop", Chiku: "clap" } ] ] } ] } },
	{ id: "home", type: "match", title: "First match: at home", place: "day", against: "Blue Gate Lane", say: "Raju's team. They have matching caps. Two of them, for five heads.",
		def: M("friendly", { balls: 8, bowlers: [ "fast", "Pinky" ], batters: [ "fast", "Tinku", "Sonu", "Montu", "Pinky" ], skill: 0.8, nous: 0.8 }), dare: "wickets2" },
	{ id: "homework", type: "scene", title: "Homework", place: "day", cast: [ [ "aunty", 1.2, 0.1, "folded" ], [ "Appu", 0.3, 0.4, "hop" ], [ "Chiku", -0.5, 0.1, "stand" ], [ "Golu", -1.25, 0.3, "rub" ] ], lines: [
		[ "Appu", S => S.last === "home" ? "We won! We are number one in the WORLD!" : "We are still in. That is what matters. And lunch.", "cheer" ], [ "Golu", S => S.last === "home" ? "In our group. Since yesterday." : "Lunch matters more.", "laugh" ],
		[ "aunty", "Very nice. And who will do the maths? Page forty. All of you.", "scold", null, { Appu: "kick", Chiku: "ouch", Golu: "kick" } ], [ "Chiku", "Aunty, Uncle ji is giving us bowling practice today. Free!", "appeal", null, { Golu: "clap" } ], [ "aunty", "Free is also a number. Write it down.", "point", null, { Appu: "count", Chiku: "shrug" } ] ],
		ask: { text: "The sun goes down in one hour.", options: [
			{ label: "Homework first", note: "Page 40 is about angles. In the next match, bad hits stay low.", do: [ flag("angles") ], then: [ [ "Appu", "If the bat is at forty degrees, the ball is a catch. So... not forty!", "point", null, { Chiku: "think", Golu: "ouch" } ] ] },
			{ label: "Practice first", note: "A small mission. If you do it, two players get better.", do: [ flag("practice") ], then: [ [ "Chiku", "We will do the maths tomorrow. That is also a kind of promise.", "shrug", null, { aunty: "hips" } ] ] } ] } },
	{ id: "practice", type: "bat", title: "Mission: Uncle ji's practice", place: "day", when: S => S.flags.practice, say: "Uncle ji bowls. If you reach the number, he pays for the samosas. He has never paid.",
		chase: { target: 14, balls: 7, wickets: 2, bowlers: [ "spin" ], fielders: 3, fields: [ "ring", "off" ], skill: 0.84, pace: 1, wild: 0.9, today: "scooter", stumps: "bricks", glow: true }, prize: "Rani and Golu get better.", do: [ up("Rani", "Golu") ] },
	{ id: "terrace", type: "match", title: "Second match: the terrace", place: "terrace", against: "Water Tank Eleven", say: "Meera didi's team. There are five of them. \u201CEleven\u201D is the door number.",
		def: M("friendly", { balls: 8, bowlers: [ "didi", "Pinky" ], batters: [ "didi", "Tinku", "Pinky", "Sonu", "Montu" ], skill: 0.82, nous: 0.8 }), dare: "noLost" },
	{ id: "golu", type: "scene", title: "The truck", place: "evening", cast: [ [ "Golu", 1.25, 0.2, "kick" ], [ "Chiku", 0.5, 0.2, "stand" ], [ "Bunty", -0.8, 0, "think" ], [ "Rani", -0.15, -0.15, "rub" ], [ "Appu", -1.45, 0.4, "stand" ] ], lines: [
		[ "Golu", S => S.n > 1 ? "The truck is at my gate again. My father likes that truck. We are moving. Again." : "There is a truck at my gate. It is our truck. We are moving.", "chat", null, { bat: "Chiku" } ], [ "Bunty", "Moving what?", "shrug" ], [ "Golu", "Everything. The fridge. Me. To the New Colony. On Sunday.", "shrug" ],
		[ "Rani", "But who will stand at the drain? Nobody stands at the drain like you.", "ouch", null, { Appu: "kick" } ], [ "Chiku", "Is it far?", "stand", null, { Appu: "hug" } ], [ "Golu", "Two buses.", "shrug", null, { Appu: "hug" } ], [ "Appu", "Two!", "ouch", null, { Bunty: "count", Rani: "kick" } ] ],
		ask: { text: "What do you give a friend who moves two buses away?", options: [
			{ label: "The bat", note: "Everybody hits a little softer. He leaves you his money box: 20 rupees.", do: [ flag("bat", false), flag("gift"), pay(-20) ], then: [ [ "Golu", "Your BAT? But then you do not bat first.", "hug", null, { bat: "Golu", Appu: "clap" } ], [ "Chiku", "I will bat first with a plank. Take it before I think.", "folded", null, { Golu: "hug", Appu: "wave" } ] ] },
			{ label: "One last match, tonight", note: "Rani and Appu learn something from him.", do: [ up("Rani", "Appu") ], then: [ [ "Golu", "Then I bat first. I am the guest now.", "shoulder", null, { bat: "Golu", Appu: "hop", Bunty: "clap" } ] ] } ] } },
	{ id: "lastball", type: "bat", title: "Mission: Golu's last over", place: "evening", say: "The street against Golu and Chiku. One wicket. The truck is waiting, and the driver is keeping the score.",
		first: [ "Golu", "Chiku" ], chase: { target: 11, balls: 6, wickets: 1, bowlers: [ "mystery" ], fielders: 4, fields: [ "ring", "leg" ], skill: 0.84, pace: 0.96, wild: 1, today: "none", stumps: "bricks" }, prize: "10 rupees from the truck driver.", do: [ S => { S.money += 10; } ] },
	{ id: "rival", type: "scene", title: "One place is free", place: "day", cast: [ [ "fast", 1.25, 0, "folded" ], [ "Munni", 0.55, 0.55, "hop" ], [ "Chiku", -0.1, 0.1, "think" ], [ "Rani", -1.4, 0.3, "stand" ], [ "Bunty", -0.76, -0.2, "hips" ] ], lines: [
		[ "fast", "Blue Gate Lane does not need me any more. They found somebody with a real cap.", "kick", null, { Munni: "stand" } ], [ "Bunty", "You called us \u201Cthe potato team\u201D.", "argue" ], [ "fast", "I like potatoes.", "shrug" ],
		[ "Munni", "I also want to play! I am small, but I am small very FAST.", "cheer", null, { fast: "laugh", Rani: "clap" } ], [ "Rani", "We have one place. And two people. And one of them is Raju.", "count", null, { fast: "wave" } ] ],
		ask: { text: "Who takes Golu's place?", options: [
			{ label: "Raju, the old rival", note: "Hits hard, bowls very fast. Runs slowly, talks a lot.", do: [ join("fast") ], then: [ [ "fast", "You will not be sorry. You will be a little sorry. But you will win.", "fist", null, { Munni: "kick", Rani: "shrug" } ] ] },
			{ label: "Munni, the smallest", note: "Quick legs, big spin. She learns two times as fast.", do: [ join("Munni") ], then: [ [ "Munni", "YES! I brought my own water bottle!", "dance", null, { Rani: "clap", Bunty: "clap" } ], [ "fast", "Fine. I will watch. And shout good ideas.", "folded", null, { Chiku: "laugh" } ] ] } ] } },
	{ id: "beach", type: "match", title: "Third match: the beach", place: "beach", against: "Fish Market Friends", say: "They bat like people who carry fish all morning. Because they do.",
		def: M("serious", { balls: 10, bowlers: [ "mystery", "Pinky" ], batters: [ "Montu", "mystery", "Sonu", "Pinky", "Tinku" ], skill: 0.82, nous: 0.76 }), dare: "runs4" },
	{ id: "corner", type: "scene", title: "The corner", place: "maidan", cast: [ [ "spin", 1.2, 0, "hips" ], [ "Appu", 0.3, 0.45, "stand" ], [ "Chiku", -0.45, 0.1, "stand" ], [ "Rani", -1.2, 0.35, "think" ] ], lines: [
		[ "spin", "This is the corner of the Seven A.M. Club. We are here since before your parents.", "point", null, { Appu: "wave" } ], [ "Appu", "Uncle ji! You play for THEM?", "ouch" ], [ "spin", "I have a morning life. You have a school.", "shrug", null, { Appu: "kick" } ],
		[ "Chiku", "But our match is here. Today. It is on the letter.", "give", null, { letter: "Chiku" } ],
		[ "Rani", S => tableOf(S).findIndex(t => t.us) > 1 ? "The Fish Market Friends caught a very big fish. They cannot come. We play for them!" : null, "clap", null, { letter: "", Appu: "hop" } ], [ "spin", "Six balls, then. If we make twelve, the corner is ours, and you play near the goats.", "point", null, { letter: "", Appu: "ouch" } ], [ "Rani", "And if you do not?", "hips" ], [ "spin", "Then I bring kulfi. For all of you. My poor purse.", "count", null, { Appu: "hop", Chiku: "clap" } ] ] },
	{ id: "hold", type: "bowl", title: "Mission: hold the corner", place: "maidan", say: "You bowl six balls. They need twelve. Uncle ji has cleaned his glasses for this.",
		chase: { target: 12, balls: 6, wickets: 3, batters: [ "spin", "Montu", "Sonu" ], fields: [ "ring" ], nous: 0.88, weak: 0.5, today: "none", stumps: "bricks" }, prize: "Kulfi for everybody: in the next match, your team runs faster.", do: [ flag("kulfi") ] },
	{ id: "semi", type: "match", title: "Semi-final: the maidan", place: "maidan", against: "The Seven A.M. Club", say: "Together they are two hundred years old. They do not run much. They do not need to.",
		def: M("serious", { balls: 10, bowlers: [ "spin", "didi", "Pinky" ], batters: [ "spin", "didi", "Montu", "Sonu", "Tinku" ], skill: 0.84, nous: 0.8, names: [ "mystery" ] }), dare: "safe" },
	{ id: "news", type: "scene", title: "The second letter", place: "evening", cast: [ [ "aunty", 1.3, 0.1, "hips" ], [ "Chiku", 0.5, 0.3, "stand" ], [ "Rani", -0.78, 0, "stand" ], [ "Appu", -1.4, 0.4, "hop" ], [ "keeper", -0.12, -0.3, "folded" ] ], lines: [
		[ "aunty", "Another letter. I am not a postman. Two rupees.", "give", null, { letter: "aunty", Chiku: "count" } ], [ "Chiku", "It is from Golu! \u201CDear team. I have a new team now. We are in the final.\u201D", "read", { to: "My old team, Our lane", head: "Dear team,", text: "I have a new team now.<br>We are in the final.<br>See you under the lamps!", from: "Golu (your number four)" }, { letter: "Chiku", Rani: "clap" } ], [ "Rani", "OUR final?", "ouch", null, { Chiku: "read", Appu: "stand" } ],
		[ "Chiku", "\u201CI bat at number three. Please do not bowl me the one that I cannot play. Your friend, Golu.\u201D", "read", null, { Rani: "think", Appu: "stand" } ], [ "Appu", "He told us which ball he cannot play.", "laugh", null, { Chiku: "read" } ], [ "keeper", "Friends are the best spies. Even against themselves.", "shrug" ],
		[ "aunty", S => S.results.semi === false ? "And the Seven A.M. Club cannot play at night. They sleep at eight. So you play the final." : null, "point" ] ],
		ask: { text: "What do you write back?", options: [
			{ label: "\u201CSee you at the final. We will win.\u201D", note: "Your team is on fire: three players get better. His team reads it too, and tries harder.", do: [ S => { for (const k of S.crew.slice(0, 3)) { grow(S, k); } }, flag("proud") ], then: [ [ "Rani", "Underline \u201Cwin\u201D. Two times.", "point", null, { Appu: "clap", Chiku: "fist" } ] ] },
			{ label: "\u201CWho wins buys the kulfi. Come early.\u201D", note: "Everybody is calm. Golu misses you, and it shows in his batting.", do: [ flag("calm") ], then: [ [ "Appu", "Then we win and we PAY? This is why we never have money.", "shrug", null, { Rani: "count" } ] ] } ] } },
	{ id: "final", type: "match", title: "The final: under the lamps", place: "lamps", against: "New Colony", say: "The whole neighbourhood came. Somebody sells peanuts. And number three is Golu.",
		def: M("serious", { balls: 12, bowlers: [ "mystery", "didi", "Pinky" ], batters: [ "didi", "mystery", "Golu", "Pinky", "Montu" ], skill: 0.87, nous: 0.85, names: [ "Golu" ] }) },
	{ id: "end", type: "scene", title: "Kulfi", place: "lamps", cast: [ [ "Golu", 0.95, 0.2, "stand" ], [ "Chiku", 0.25, 0.3, "stand" ], [ "Rani", -1.05, 0, "clap" ], [ "Appu", -1.6, 0.1, "hop" ], [ "aunty", 1.6, 0, "folded" ], [ "keeper", -0.4, -0.25, "rub" ] ], lines: [
		[ "Appu", S => S.flags.cup ? "It is so shiny! I can see my nose in it!" : "Second is also a number. Aunty said so.", S => S.flags.cup ? "hug" : "shrug", null, S => S.flags.cup ? { cup: "Appu", bat: S.flags.gift ? "Golu" : "Chiku", Golu: "kick", Chiku: "stand" } : { cup: "Golu", Golu: "hug" } ],
		[ "Golu", S => S.flags.cup ? "You bowled me THAT ball. In front of everybody." : "We won, and I looked round for you to shout with. You were on the other side.", S => S.flags.cup ? "argue" : "hug", null, { Appu: "hug", Chiku: "kick" } ],
		[ "Chiku", S => S.flags.cup ? "You wrote it in the letter!" : "I shouted. Very quietly. You hit it well.", "laugh", null, S => S.flags.cup ? { Appu: "hug", Golu: "kick" } : { Golu: "hug" } ],
		[ "Golu", S => S.flags.gift ? "I batted with your bat. It knows only one way: straight." : "Two buses. I counted. It is not far.", S => !S.flags.cup ? "hug" : S.flags.gift ? "shoulder" : "count", null, S => S.flags.cup ? { Appu: "hug" } : {} ],
		[ "keeper", S => S.flags.joined === "fast" ? "Raju is telling the lamps how he won it alone." : "Munni is showing her water bottle to every lamp. One by one.", "laugh", null, S => S.flags.cup ? { Appu: "hug" } : { Golu: "hug" } ],
		[ "aunty", S => S.flags.cup ? "The cup goes on MY shelf. Your mothers will put pencils in it." : "Next year I coach you. Nobody laughs. I was very good.", S => S.flags.cup ? "hug" : "scold", null, S => S.flags.cup ? { cup: "aunty", Appu: "ouch" } : { Golu: "hug", Appu: "laugh" } ],
		[ "Rani", "Stand together! Uncle ji found the button on his camera!", "wave", null, S => S.flags.cup ? { aunty: "hug" } : { Golu: "hug" } ] ] }
];
export const indexOf = id => STEPS.findIndex(s => s.id === id);
export const MATCH_STEPS = STEPS.filter(s => s.type === "match");

// ---- the table of the cup ----
// Four teams, everybody against everybody, two points for a win. The others play on the same days as you: [ winner, loser ].
export const GROUP = [ "home", "terrace", "beach" ], US = "Our lane";
const RIVAL = Object.fromEntries(MATCH_STEPS.map(s => [ s.id, s.against ])), MEANWHILE = { home: [ "terrace", "beach" ], terrace: [ "beach", "home" ], beach: [ "terrace", "home" ] };
export function tableOf(S) {
	const row = name => ({ name, played: 0, won: 0, points: 0 }), us = { ...row(US), us: true }, by = Object.fromEntries(GROUP.map(id => [ id, row(RIVAL[id]) ])), win = (a, b) => { a.played++; b.played++; a.won++; a.points += 2; };
	for (const id of GROUP) { if (S.results[id] === undefined) { continue; } if (S.results[id]) { win(us, by[id]); } else { win(by[id], us); } win(...MEANWHILE[id].map(k => by[k])); }
	return [ us, ...Object.values(by) ].map((t, i) => ({ ...t, i })).sort((a, b) => b.points - a.points || a.i - b.i);
}

// ---- one more thing to try in a match ----
export const DARES = {
	wickets2: { text: "Take two wickets.", ok: m => m.them.wickets >= 2 },
	noLost: { text: "Lose no ball over the edge.", ok: m => !m.us.log.some(l => l.out === "lost") },
	runs4: { text: "Hit two fours, or more.", ok: m => m.us.fours >= 2 },
	safe: { text: "Lose no wicket.", ok: m => m.us.wickets === 0 }
};
export const DARE_PAY = 10;

// ---- the rule of the day: from the second season on ----
const DAYS = { home: [ "scooter", "gateSix", "drainTwo", "wallCatch" ], terrace: [ "lastDouble", "oneBounceOff" ], beach: [ "oneBounceOff", "lastDouble" ], semi: [ "lastDouble", "oneBounceOff" ] };
export const ruleOf = (S, id = stepOf(S).id) => { const d = S.n > 1 && DAYS[id]; return d ? d[(S.n - 2) % d.length] : "none"; };

// ---- the state of a season: plain data, so it can be saved ----
// old: the season before. Who learned something then keeps one star.
export const newSeason = (n = 1, old = null) => ({ n, at: 0, money: 10, crew: Object.keys(TEAM), grow: Object.fromEntries(Object.keys(old ? old.grow : {}).filter(k => TEAM[k] && old.grow[k] > 0).map(k => [ k, 1 ])), best: { runs: {}, wickets: {} }, flags: {}, head: 0, last: null, tries: 0, done: false, won: [], results: {} });
export const stepOf = S => STEPS[Math.min(S.at, STEPS.length - 1)];
const say = (S, v) => typeof v === "function" ? v(S) : v;
export const linesOf = (S, list = stepOf(S).lines) => list.map(([ who, text, pose, paper, others ]) => ({ who, others: say(S, others) || {}, paper: say(S, paper) || null, text: say(S, text), pose: say(S, pose) || "chat" })).filter(l => l.text);
function on(S) { do { S.at++; } while (S.at < STEPS.length && STEPS[S.at].when && !STEPS[S.at].when(S)); S.tries = 0; if (S.at >= STEPS.length) { S.at = STEPS.length - 1; S.done = true; } return S; }
// A scene is over. i: which answer.
export function endScene(S, i = 0) { const q = stepOf(S).ask; if (q) { for (const f of q.options[i].do) { f(S); } } return on(S); }
export const bringFirst = (S, k) => { S.crew = [ k, ...S.crew.filter(n => n !== k) ]; };
export const KULFI = 10;
export const buyKulfi = S => { if (S.money < KULFI || S.flags.kulfi) { return false; } S.money -= KULFI; S.flags.kulfi = true; return true; };

// ---- to the field ----
// Two times lost in the same place: from now on the other side is a little tired. Nobody says so.
export const tired = S => S.tries >= 3 ? 0.84 : S.tries === 2 ? 0.9 : 1;
const harder = S => 1 + 0.05 * (S.n - 1);
export function matchOf(S, { first = "bat", bat = "plank" } = {}) {
	const T = stepOf(S), D = { ...T.def, title: T.title, crew: batters(S), arms: arms(S), head: S.head, nous: T.def.nous * harder(S) * tired(S) * (T.id === "final" ? S.flags.proud ? 1.04 : S.flags.calm ? 0.95 : 1 : 1), skill: T.def.skill * harder(S) * tired(S) };
	return new Match(D, { first, bat, setting: T.place, today: ruleOf(S) });
}
export function missionOf(S, { seed, bat = "plank" } = {}) {
	const T = { ...stepOf(S) }, crew = batters(S), A = arms(S), kind = (S.tries >= 2) + (S.tries >= 3); T.chase = { ...T.chase, target: T.chase.target + (T.type === "bowl" ? kind : -kind) }; if (T.type === "bowl") { return new BowlGame({ seed, setting: T.place, chase: { title: T.title, skill: 0.92, pace: 1, wild: 1, ...T.chase, arms: A, bowlers: Object.keys(A), fielders: 4 } }); }
	const order = T.first ? [ ...T.first, ...S.crew.filter(k => !T.first.includes(k)) ] : S.crew; return new Game({ seed, bat, setting: T.place, chase: { title: T.title, ...T.chase }, crew: Object.fromEntries(order.map(k => [ k, crew[k] ])) });
}
// After a match. The best batter gets better (from four runs up). One who bowls gets better if the team took two wickets. On the side door the next side gets four runs.
export function endMatch(S, m) {
	const T = stepOf(S), out = { won: m.won, grew: [], dare: null }; S.tries++; const B = S.best ||= { runs: {}, wickets: {} }, add = (o, k, n) => { if (n) { o[k] = (o[k] || 0) + n; } };
	for (const [ k, n ] of Object.entries(m.us.by)) { add(B.runs, k, n); } for (const l of m.them.log) { if (l.out && l.out !== "runout" && l.bowler) { add(B.wickets, l.bowler, 1); } }
	if (!m.won) { return out; }
	const can = ball => S.crew.filter(k => !!GROW[k].ball === ball && (S.grow[k] || 0) < TOP), bat = can(false).filter(k => (m.us.by[k] || 0) >= 4).sort((a, b) => m.us.by[b] - m.us.by[a])[0], arm = m.them.wickets >= 2 && can(true).sort((a, b) => (S.grow[a] || 0) - (S.grow[b] || 0))[0];
	for (const k of [ bat, arm ]) { if (k) { grow(S, k); if (k === "Munni") { grow(S, k); } out.grew.push(k); } }
	if (T.dare && DARES[T.dare].ok(m)) { S.money += DARE_PAY; out.dare = true; } else if (T.dare) { out.dare = false; }
	S.head = 0; S.last = T.id; S.results[T.id] = true; S.won.push(T.id); if (T.id === "final") { S.flags.cup = true; } S.flags.angles = S.flags.kulfi = false; on(S); return out;
}
export function endMission(S, won) { const T = stepOf(S); S.tries++; if (won) { for (const f of T.do) { f(S); } S.won.push(T.id); on(S); } return { won, prize: T.prize }; }
// Lost, and no wish to try again. A mission costs nothing; after a match the next side starts with four runs. After a lost final, second place is also a place.
export const SIDE_DOOR = 4;
export function goOn(S) { const T = stepOf(S); if (T.type === "match") { S.results[T.id] = false; S.head = T.id === "final" ? 0 : SIDE_DOOR; S.last = null; S.flags.angles = S.flags.kulfi = false; } return on(S); }
// ---- the photo at the end ----
// Everybody, in two rows. Who won holds the cup up.
export function photoOf(S) {
	const cup = S.flags.cup, late = S.flags.joined; return [ [ "Golu", -1.31, -0.3, cup ? "wave" : "lift" ], [ "Bunty", -0.72, -0.45, "clap" ], [ "Chiku", -0.11, 0, cup ? "lift" : "clap" ], [ "Rani", 0.57, -0.1, cup ? "rub" : "hips" ], [ "aunty", 1.25, -0.3, cup ? "clap" : "hips" ],
		...(late === "fast" ? [ [ "fast", 0.24, -0.8, "folded" ] ] : late ? [ [ "Munni", 0.24, 0.8, "squat" ] ] : []), [ "Appu", -0.94, 0.75, "squat" ], [ "keeper", 0.90, 0.7, "squat" ] ];
}
const top = (o, tie = () => 0) => Object.entries(o || {}).filter(e => e[1]).sort((a, b) => b[1] - a[1] || tie(a, b))[0] || null;
// The best players of the season: [ who, how many ], or null.
export const bestOf = S => ({ runs: top((S.best || {}).runs), wickets: top((S.best || {}).wickets), learned: top(S.grow) });
