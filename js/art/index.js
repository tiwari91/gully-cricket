// The one door between the game and everything you can see.
// The rest of the code only calls these makers, so Blender models can replace them one by one.
import { buildLane } from "./lane.js";
import { CAST, MOODS, POSES, clueOver, mirror, person } from "./people.js";
import { SWEET, ball, bat, cow, dog, scooter, stumps, word } from "./things.js";

export const art = { lane: buildLane, person, cow, dog, scooter, stumps, bat, ball, word };
export { CAST, MOODS, POSES, SWEET, clueOver, mirror };
