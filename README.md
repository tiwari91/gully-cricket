# Gully Cricket

Quick cricket chases in a narrow Indian lane. You bat, because it is your bat.

A 3D browser game for desktop. No build step. It loads three.js 0.186 from jsdelivr, so the first load needs the internet.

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
| R | Start again |
| M | Sound on or off |

W A S D work like the arrow keys. With a mouse, point above, below, left or right of the batter and click.

## What is in version 2

- First over: six slow balls that teach one shot each. You can skip it.
- A ring and the word SHORT, GOOD or FULL show where the ball will land. "Shot hints" turns the word off.
- A chalk line behind the bowler. A ball that rolls past it is worth two runs.
- Three lanes: afternoon, street bulb (with power cuts) and after the rain (with puddles).
- A kit bag. Stars open bats, lanes for Endless and a new bowler. Endless keeps a best score for each lane.
- Replays of sixes and wickets from a second camera. SPACE skips one. "Replays" turns them off.

The timing windows, the speeds of the first three bowlers and the batting camera are the same as in version 1. A test makes sure that they stay the same.

For a quick look, add one of these to the address: `?lesson`, `?chase=4&go`, `?endless&go&place=rain`, `?endless&go&bowler=didi`, `?chase=1&go&bat=gold`.

## How the code is arranged

| Folder | What is in it |
|---|---|
| `js/sim/` | The game itself: lane, ball flight, bowling, shots, fielding, rules, chases. No drawing. Fixed step of 1/120 s and a seeded random generator, so it also runs in Node |
| `js/art/` | Everything you can see. The only folder that stage 2 has to replace |
| `js/view/` | Reads the simulation and moves the art. Camera, slow motion, replay, light, dust, ball trail |
| `js/ui.js`, `js/audio.js`, `js/lines.js`, `js/store.js` | Text on screen, sounds, spoken lines, saved results |

## Tests

```bash
npm test          # rules, every way of getting out, same seed = same game, 2,000 balls
npm run balance   # how often pretend players win each chase
npm run smoke     # one short Chrome run (needs Playwright; set PLAYWRIGHT_FROM to a package.json that has it)
```

## Replacing the art

`js/art/index.js` exports one object, `art`. The rest of the game only calls these makers. Replace a maker, keep what it returns, and nothing else changes.

Units are metres. Up is plus y. The origin is on the ground, and the front of every model points to **minus z**. In the lane, the batter stands at z = 0, the bowler's wicket is at z = -15 and the end wall at z = -32. Right (the off side) is plus x.

| Maker | Size (m) | Must return |
|---|---|---|
| `lane()` | 9 wide, z from 6.5 to -32, houses 4.6 to 6.4 high | `root`, `anchors` (`aunty`, `washing`, `gate`, `endWall`), `breakWindow(id)`, `mendWindows()`, `hitWashing(t)`, `setPlace(place, dark)`, `update(t, still)` |
| `person(kind)` | Height in `CAST` (1.10 to 1.74) | `root`, `height`, `body` (moving parts are its direct children), `setPose(pose)`, `setMood(mood)`, `mood`, `handPos(vector, side)`, `anchors.head` |
| `cow()` | 1.9 long, 0.72 wide, 1.35 high | `root`, `anchors.head`, `update(t, walking, surprised)` |
| `dog()` | 0.75 long, 0.55 high | `root`, `anchors.mouth`, `update(t, moving, hasBall)` |
| `scooter(colour)` | 1.7 long, 0.7 wide, 1.05 high | `root`, `anchors.seat`, `anchors.headlight`, `update(distance)` |
| `stumps(kind)` | bricks 0.38 x 0.66, chair 0.46 x 0.78 | `root`, `smash(direction)`, `reset()`, `update(dt)` |
| `bat({ blade, grip, mark })` | 0.80 long, 0.105 wide | a mesh. Origin at the grip, blade pointing to minus y, sweet spot 0.47 below |
| `ball(r)` | radius 0.036 | a mesh centred on its origin |
| `word(text, colour)` | 1 wide | a flat mesh on the ground |

**Walls and collisions.** `js/sim/layout.js` holds every wall, window, drain, balcony, wire and prop box. The simulation uses the same numbers, so a new model must fill its box and not stick out of it. To move something, change `layout.js`, not only the model.

**Poses.** `setPose` receives hips, hands and feet as fractions of body height, with lean, twist, nod and look angles in radians. See `POSES` in `js/art/people.js`. A rigged model can use these as IK targets, or play its own clips. The replay stores the position and rotation of `root`, `body` and the direct children of `body`, so a rigged model must also add its bones to the list in `js/view/replay.js`.

**Faces.** `setMood` takes calm, happy, shocked, angry or sad.

## Licence

MIT. See `LICENSE`. No recorded sound or music, no real players, teams or brands.
