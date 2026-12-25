# Gully Cricket

Cricket in a narrow Indian lane, up on the roof, on the beach, and on a big open field. You bat, because it is your bat. In a full match you also bowl.

Play it: https://tiwari91.github.io/gully-cricket/ (desktop browser, keyboard)

A 3D browser game for desktop. No build step. It loads three.js 0.186 from jsdelivr, so the first load needs the internet. The models and pictures of the lane are 9 MB on disk. GitHub Pages packs them, so a player downloads about 5.3 MB. The other places are loaded only when a player goes there for the first time.

## Run it

```bash
npm start
```

Then open http://localhost:8877. To use another port: `PORT=8878 npm start`.

## Controls

| Key | What it does |
|---|---|
| SPACE | Straight drive |
| Right + SPACE | Cut |
| Left + SPACE | Pull |
| Down + SPACE | Flick |
| Up + SPACE | Loft |
| Hold SPACE after the hit | Run. Let go to stop. Let go early to turn back |
| P or Esc | Pause |
| R | Start again. In a full match: the whole match |
| M | Sound on or off |

When you bowl:

| Key | What it does |
|---|---|
| Arrow keys | Move the ring where the ball will land |
| 1, 2, 3, 4 | Fast, slow, spin left, spin right. The bowler starts to run |
| SPACE | Let the ball go when the marker is in the yellow part. The same press for a catch and a throw |

W A S D work like the arrow keys. With a mouse, point above, below, left or right of the batter and click.

## What is in version 2

- First over: six slow balls that teach one shot each. You can skip it.
- A ring and the word SHORT, GOOD or FULL show where the ball will land. "Shot hints" turns the word off.
- A chalk line behind the bowler. A ball that rolls past it is worth two runs.
- Three lanes: afternoon, street bulb (with power cuts) and after the rain (with puddles).
- A kit bag. Stars open bats, lanes for Endless and a new bowler. Endless keeps a best score for each lane.
- Replays of sixes and wickets from a second camera. SPACE skips one. "Replays" turns them off.

## What is new in version 3

- Every person, the lane, the cow, the dog, the scooter, the bat and the wickets are sculpted models with real hands, cloth folds, hair, moods and blinking.
- Feet stay where they land. A new run, new swings and a proper way to get up after a dive.
- A bowler remembers. If you play one shot two times in a row, the next ball is less likely to suit it.
- Shot hints now help up to chase 3.
- In a power cut, everybody gets an edge of moonlight, so you can find the fielders.
- A replay lasts 3.4 seconds at most. The camera moves to the side where nobody stands in front of the ball.
- A loading screen. If a model does not arrive, the game uses the simple shapes of version 2 for that thing.

## What is new in version 3.1

- New swings for all five shots. The hands stay between waist and shoulder, the blade meets the ball where it is, and the bat stays clear of the face.
- A foot that is on the ground stays there, also for the bowlers.
- Uncle ji has real short hair. Sleeves, shirts and necks look more natural.
- Chases 6, 7 and 8 need fewer runs: 22 from 14 balls, 30 from 16 and 35 from 16.
- "Graphics: low" is much lighter: half the triangles, half the pixels and a third fewer draw calls. People have a soft dark spot under them instead of a shadow.

## What is new in version 3.2

- Everybody faces where they run. A bowler jogs back to the mark, turns, runs in faster and faster, and slows down over a few steps after the ball.
- A real right-hander's stance: side-on, both hands on the handle, the toe of the bat behind the back foot, and a backlift as the ball comes.
- The whole team bats: Chiku, Bunty, Rani, Golu and Appu. The board shows who bats, how many balls are left in the turn, and who is next. One run or three brings the other batter on strike.
- Pinky bowls too. A bowler who rests goes into the field.
- The friends who wait sit on a bench, chat, clap and shout. No two of them do the same thing at the same time.
- Wide lines in chalk, exactly where the rule is. A swing and a miss at a wide ball is still a wide. A touch with the bat is not.
- Close calls start an argument. An oath, a slipper toss or Aunty settles it, or the ball is bowled again. SPACE ends it. This happens once in a match at most, and never in the first over.
- A fielder takes the ball in both hands and winds up, and the ball leaves the hand as the arm comes over.
- Chase 2 needs 17, chase 3 needs 22, chase 4 needs 21 and chase 5 needs 29. The chance to win stays about the same as in version 3.1.

## What is new in version 3.9

- The season, part three: the final at night, under real lamps. The whole neighbourhood stands round the field. Golu bats for the other side, at number three. One plug feeds the lamps and the peanuts, so sometimes one ball is bowled in the dark.
- The end: the cup, a photo of your team, and the best players of the season.
- Who wins the cup opens a new place for full matches and Endless: Under the lamps.
- A second season: Golu comes back, every match has its own rule for the day, the others are a little better, and your players keep one star.
- In every talk, every face can be seen. A test looks at each line in two window sizes.

## What is new in version 3.8

- The season, part two. A friend moves away, and you choose what he gets. An old rival and the smallest girl of the lane both want his place. Then the beach, six balls for a corner of the maidan, and the semi-final.
- Two new missions: Golu's last over, with one wicket, and "Hold the corner", in which you bowl.
- In the talks between matches everybody does something of his own: holds out the letter, counts the coins, hops, thinks.
- After two losses in the same place, the other side is a little tired. Nobody says so.

## What is new in version 3.7

- The season, part one. A letter invites your lane to the Neighbourhood Cup. Between the matches, friends talk, and you choose: repair the bat or buy a ball, homework or practice.
- Players get better when they do well: the best batter of a match, and one who bowls. Everybody learns one thing of his own, in three steps.
- Each match has a small extra to try, for ten rupees. You choose who bats first, and you can buy kulfi for the team.
- A lost match never ends the season. Try again, or go on by the side door: then the next side starts with four runs.
- The season is saved after every step. All chases, full matches and Endless are where they were.
- On the maidan, the wrong ball is bright pink, and it shines in the hand of the fielder.

## What is new in version 3.6

- A new place: the maidan, a big dusty field with ten matches at the same time. Around you, nine other teams bowl, hit and run. A train goes by behind the trees.
- House rules of the maidan: there are no walls, only a chalk line. Along the ground over it is 4, on the full is 6. Off the tree and caught is out.
- A ball from the next match can roll through. If a fielder picks up the wrong ball, run. Three balls at once stop play.
- Level scores in a full match bring a super over: three balls and two wickets for each side. If that is level too, you win, because it is your bat.
- The beach is a little harder in a friendly match and in a grudge match.

## What is new in version 3.5

- A new place: the beach, at low tide in the evening. The sand is slow. The water comes and goes, and its edge counts.
- House rules of the beach: in the air into the sea is out. Along the sand into the sea, you run while somebody swims (three at most). Past the old boat is 4 or 6. Over the dune is 4. The sandcastle is 4.
- A big wave stops play. Crabs, gulls, a fishing net and a coconut seller do not.
- The grudge match on the terrace is a little easier. The houses near the terrace have more detail.
- Fielders in the new places walk round things that stand in their way.

## What is new in version 3.4

- A new place: the terrace. Water tanks, washing lines, pigeons, and a kite fight in the sky. Play a full match or Endless there.
- Every place has a house rule of its own. On the terrace, a ball over the edge is lost and you are out. Down the stairs is four. A ball that hits the pigeon house is four.
- R in a full match starts the whole match again, not only the half.
- The camera keeps a very high ball and the catcher in the picture.
- Serious is now harder than friendly.

## What is new in version 3.3

- Full match: your team bats, and you bowl at the other side, in the order that you choose. Three levels: friendly, serious and grudge. If the runs are the same, you win, because it is your bat.
- You bowl: choose one of four balls, aim the ring, and press at the right moment. Too early goes further, too late is shorter. The dotted line turns gold if the ball will hit the wicket, and red if it will be a wide.
- Every batter of the other side has a habit. One pulls everything, one looks at his new shoes, one runs for everything. For the first two batters the game tells you the right ball. After that you find it.
- The same ball again and again gets hit. A change of speed is a surprise.
- One press in the field: for a catch, and for a throw at the wicket while they run.
- Lower houses behind the batter, so that the bowler sees sky.

The timing windows, the speeds of the first three bowlers and the batting camera are the same as in version 1. A test makes sure that they stay the same.

For a quick look, add one of these to the address: `?lesson`, `?chase=4&go`, `?endless&go&place=rain`, `?endless&go&bowler=didi`, `?chase=1&go&bat=gold`. `?simple` plays with the simple shapes and downloads no models.

## How the code is arranged

| Folder | What is in it |
|---|---|
| `js/sim/` | The game itself: lane, ball flight, bowling, shots, fielding, rules, chases. `bowl.js` is the half in which you bowl, `match.js` puts two halves together, `season.js` is the whole story of the season. `sites.js` holds the walls, boxes and ways of each place. No drawing. Fixed step of 1/120 s and a seeded random generator, so it also runs in Node |
| `js/art/` | Everything you can see. `index.js` is the only door. `figure.js` moves the sculpted people, `models.js` loads files, `poses.js` has the poses, `people.js` has the simple people. `lane.js`, `places.js`, `beach.js` and `maidan.js` build the places |
| `models/` | The sculpted models (`.glb`) and the painted walls and ground (`.webp`). Made by the scripts in `tools/blender/` |
| `js/view/` | Reads the simulation and moves the art. `mover.js` turns and moves the bodies, `life.js` is the bench and what people do while they wait. `swing.js` is the way of the bat, `feet.js` keeps feet in place. `aim.js` is the ring and the dotted line when you bowl. Camera, slow motion, replay, light, dust, ball trail |
| `js/matchui.js` | The screens of a full match, and the keys and the bar while you bowl |
| `js/seasonui.js`, `js/view/stage.js` | The screens of the season, and the small stage where friends stand and talk |
| `js/ui.js`, `js/audio.js`, `js/lines.js`, `js/store.js` | Text on screen, sounds, spoken lines, saved results |

## Tests

```bash
npm test          # the rules: no browser, about 5 seconds
npm run check     # everything, at the same time where possible: under 40 seconds
npm run balance   # how often pretend players win each chase
node tools/matches.mjs   # the same for the full matches. On the terrace: node tools/matches.mjs 100 terrace (or beach, or maidan)
node tools/season.mjs    # the same for the season
```

The browser tests need Playwright and Chrome. Set `PLAYWRIGHT_FROM` to a package.json that has Playwright. All of them share one Chrome. `tests/frames.mjs` measures how fast the pictures are drawn, so it runs alone first. A test that takes longer than 100 seconds is stopped.

## The models

All models and pictures are our own work. Scripts make them from numbers. No downloaded models, photos or textures are in this repository, so there is nothing to credit. The licence is the same as for the code.

| Script in `tools/blender/` | What it makes |
|---|---|
| `people.py` | 17 people: `Chiku`, `Bunty`, `Rani`, `Golu`, `Appu` (the batting side), `keeper`, `Pinky`, `Sonu`, `Munni`, `Tinku`, `Montu`, `fast` (Raju), `spin` (Uncle ji), `mystery` (Guddu), `didi` (Meera didi), `aunty`, `rider`. The table `CAST` at the top holds colours, clothes, hair and build |
| `lane.py` | `lane.glb` and its pictures in `models/tex/`. It reads the sizes from `js/sim/layout.js` |
| `beach.py` | `beach.glb` and the painted sand. The sea is drawn by `js/art/beach.js` |
| `maidan.py` | `maidan.glb` and the painted earth. The people of the other matches are moved by `js/art/maidan.js` |
| `terrace.py` | `terrace.glb` and its pictures. It uses the parts of `lane.py` |
| `things.py` | `things.glb`: cow, dog, scooter, chair, bricks, bat |
| `sculpt.py`, `glb.py` | Shared code: shapes, painting, writing small files |

To make them again (Blender 5.3):

```bash
blender -b --factory-startup -P tools/blender/people.py               # everybody
blender -b --factory-startup -P tools/blender/people.py -- aunty spin # only these two
blender -b --factory-startup -P tools/blender/lane.py
blender -b --factory-startup -P tools/blender/terrace.py
blender -b --factory-startup -P tools/blender/beach.py
blender -b --factory-startup -P tools/blender/maidan.py
blender -b --factory-startup -P tools/blender/things.py
```

## Replacing the art

`js/art/index.js` exports one object, `art`. The rest of the game only calls these makers. Replace a maker, keep what it returns, and nothing else changes.

Units are metres. Up is plus y. The origin is on the ground, and the front of every model points to **minus z**. In the lane, the batter stands at z = 0, the bowler's wicket is at z = -15 and the end wall at z = -32. Right (the off side) is plus x.

| Maker | Size (m) | Must return |
|---|---|---|
| `lane()` | 9 wide, z from 6.5 to -32, houses 4.6 to 6.4 high | `root`, `anchors` (`aunty`, `washing`, `gate`, `endWall`), `breakWindow(id)`, `mendWindows()`, `hitWashing(t)`, `setPlace(place, dark)`, `update(t, still)` |
| `person(kind)` | Height in `CAST` (1.10 to 1.74) | `root`, `height`, `body` (moving parts are its direct children), `setPose(pose)`, `setMood(mood)`, `live(seconds)` (eases the mood and blinks), `mood`, `handPos(vector, side)`, `anchors.head` |
| `cow()` | 1.9 long, 0.72 wide, 1.35 high | `root`, `anchors.head`, `update(t, walking, surprised)` |
| `dog()` | 0.75 long, 0.55 high | `root`, `anchors.mouth`, `update(t, moving, hasBall)` |
| `scooter(colour)` | 1.7 long, 0.7 wide, 1.05 high | `root`, `anchors.seat`, `anchors.headlight`, `update(distance)` |
| `stumps(kind)` | bricks 0.38 x 0.66, chair 0.46 x 0.78 | `root`, `smash(direction)`, `reset()`, `update(dt)` |
| `bat({ blade, grip, mark })` | 0.80 long, 0.105 wide | a mesh. Origin at the grip, blade pointing to minus y, sweet spot 0.47 below |
| `ball(r)` | radius 0.036 | a mesh centred on its origin |
| `night(d)` | d from 0 to 1 | nothing. Adds moonlight to the people in a power cut |
| `word(text, colour)` | 1 wide | a flat mesh on the ground |

**Walls and collisions.** `js/sim/layout.js` holds every wall, window, drain, balcony, wire and prop box. The simulation uses the same numbers, so a new model must fill its box and not stick out of it. To move something, change `layout.js`, not only the model.

**Poses.** `setPose` receives hips, hands and feet as fractions of body height, with lean, twist, nod and look angles in radians. See `POSES` in `js/art/poses.js`. The sculpted people use these as targets for hands and feet. The replay stores the position and rotation of `root`, `body` and the direct children of `body`, so every bone must be a direct child of `body`.

**Faces.** `setMood` takes calm, happy, shocked, angry or sad.

## Licence

MIT. See `LICENSE`. three.js is MIT too and is loaded from jsdelivr. No recorded sound or music, no real players, teams or brands.
