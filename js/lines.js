// What people shout. Simple English with a little Hindi; the joke is always on the situation, never on a person.
// who: batter, partner, bowler, fielder, aunty, keeper
export const LINES = {
	start: [ [ "batter", "My bat, so I bat first." ], [ "partner", "His bat. He bats first. That is the law." ], [ "bowler", "One day I will also buy a bat." ] ],
	ready: [ [ "keeper", "Come on, come on! Shabash!" ], [ "bowler", "Everybody ready? Nobody ready? Good." ], [ "partner", "Straight bat, yaar. Straight!" ], [ "aunty", "Play softly! I am watching my serial!" ], [ "keeper", "I am the keeper AND the umpire." ], [ "partner", "Hit it to Pinky. No wait, not Pinky." ], [ "aunty", "Whose slippers are these on my step?" ] ],
	four: [ [ "partner", "Chauka! Write it down, write it down!" ], [ "bowler", "That was a practice ball." ], [ "keeper", "Four? Who is counting?" ], [ "partner", "Ekdum first class!" ] ],
	gate: [ [ "partner", "Four! The gate has spoken." ], [ "bowler", "That gate is on his team." ] ],
	six: [ [ "partner", "Chhakka! Call the newspaper!" ], [ "bowler", "The wind did that." ], [ "aunty", "Wah! ...I mean, stop it!" ], [ "partner", "Did you SEE that? Did anybody film it?" ] ],
	over: [ [ "fielder", "Six and out! You go and ask for the ball." ], [ "partner", "Beautiful shot. Goodbye." ], [ "keeper", "Ring the bell and look innocent." ] ],
	window: [ [ "aunty", "WHO WAS THAT?" ], [ "partner", "It was already broken, Aunty!" ], [ "fielder", "Bhaago! Run!" ], [ "keeper", "We were playing chess, Aunty." ] ],
	bowled: [ [ "bowler", "Clean bowled! Even the wicket is surprised." ], [ "keeper", "No appeal needed. Bye-bye." ], [ "batter", "I was not ready." ], [ "partner", "Trial ball? No? Okay." ] ],
	caught: [ [ "fielder", "Mine! Mine! It is actually mine!" ], [ "keeper", "Out hai! Give the bat." ], [ "batter", "Sun was in my eyes." ] ],
	oneBounce: [ [ "fielder", "One hand, one bounce! OUT!" ], [ "batter", "Who made this rule?" ], [ "keeper", "One tip, one hand. Ancient law." ] ],
	runout: [ [ "partner", "I said NO! ...Did I say yes?" ], [ "keeper", "Run out! By this much. This much!" ] ],
	drop: [ [ "fielder", "The ball is too round." ], [ "bowler", "Butter on your hands or what?" ], [ "keeper", "Leave it. We are all friends. Mostly." ] ],
	drain: [ [ "fielder", "In the drain! Not my turn." ], [ "keeper", "Last one to say 'not me' takes it out." ], [ "partner", "Run! Run! They are looking for a stick!" ] ],
	found: [ [ "fielder", "Got it! Nobody shake my hand." ] ],
	dog: [ [ "bowler", "Arre! Moti, give it back!" ], [ "partner", "Two runs to Moti. I mean, to us." ] ],
	cow: [ [ "fielder", "The cow stopped it. Best fielder today." ], [ "keeper", "Sorry, madam cow." ], [ "bowler", "Finally, someone who can field." ] ],
	wire: [ [ "keeper", "Wire! Ball does not count." ], [ "bowler", "Dead ball! My best ball also. Sad." ] ],
	washing: [ [ "aunty", "I washed that TODAY!" ], [ "partner", "Bowled by a bedsheet." ] ],
	aunty: [ [ "aunty", "This ball is mine now." ], [ "aunty", "Ball? What ball?" ] ],
	balcony: [ [ "aunty", "Careful! My plants!" ], [ "aunty", "I know your mother, you know." ] ],
	traffic: [ [ "keeper", "Gaadi! Gaadi!" ], [ "bowler", "Gaadi! Stop the match!" ] ],
	trafficEnd: [ [ "bowler", "From the start! That run-up was a waste." ], [ "keeper", "Chalo, chalo. Resume!" ] ],
	miss: [ [ "keeper", "So close! To nothing." ], [ "bowler", "Did you even see that?" ], [ "batter", "I left it. On purpose." ], [ "partner", "Nice swing. Next time, hit the ball." ] ],
	leave: [ [ "keeper", "Good leave. Or was it sleep?" ], [ "batter", "Watching. I am watching." ] ],
	behind: [ [ "keeper", "Behind? No runs behind. Only homework." ] ],
	wide: [ [ "partner", "Wide! Even the cow saw it." ], [ "bowler", "Wide? It is the lane that is narrow." ] ],
	single: [ [ "partner", "Good running! Now breathe." ], [ "partner", "Quick one! Shabash!" ] ],
	scooterHit: [ [ "fielder", "Not the scooter! Look busy, look busy!" ], [ "partner", "That dent is old. Very old." ] ],
	oldWindow: [ [ "aunty", "AGAIN the same window?" ] ],
	won: [ [ "partner", "We won! Kulfi for everyone! ...Who has money?" ], [ "batter", "Told you. My bat." ] ],
	lost: [ [ "bowler", "We win! Tomorrow, same time. Bring a new excuse." ], [ "batter", "Best of three?" ] ],
	fast: [ [ "bowler", "Raju Express, platform one!" ] ],
	spin: [ [ "bowler", "Beta, I bowled before you were born." ] ],
	mystery: [ [ "bowler", "Even I do not know this one." ] ]
};
const lastUsed = {};
export function pickLine(key) {
	const list = LINES[key]; if (!list) { return null; }
	let i = Math.floor(Math.random() * list.length);
	if (list.length > 1 && i === lastUsed[key]) { i = (i + 1) % list.length; }
	lastUsed[key] = i;
	return { who: list[i][0], text: list[i][1] };
}
export const TITLES = { bowled: "BOWLED!", caught: "CAUGHT!", oneBounce: "ONE HAND, ONE BOUNCE!", window: "WINDOW GAYI!", over: "SIX... AND OUT!", runout: "RUN OUT!" };
export const WHY = {
	bowled: "The ball hit your wicket.", caught: "Caught on the full.", oneBounce: "House rule: the ball went up, bounced once, and was taken in one hand.",
	window: "House rule: broken window is out.", over: "House rule: over a roof or a wall is six, and you are out.", runout: "You were between the wickets when they broke the stumps."
};
