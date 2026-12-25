// The one door between the game and everything you can see.
// The rest of the code only calls these makers, so Blender models can replace them one by one.
import { PICTURES, buildLane } from "./lane.js";
import { CAST, MOODS, POSES, clueOver, mirror, person, stride } from "./people.js";
import { figure, setNight } from "./figure.js";
import { loadModels, model } from "./models.js";
import { PLACE_FILES, buildTerrace } from "./places.js";
import { buildBeach } from "./beach.js";
import { buildMaidan } from "./maidan.js";
import { buildParking } from "./parking.js";
import { SWEET, ball, bat, cow, dog, scooter, stumps, word } from "./things.js";

const FILES = [ ...Object.keys(CAST), "lane", "things", ...PICTURES.map(n => "tex/" + n) ];
let asked = true;
// Call this first. `step` gets a number from 0 to 1. Gives the names of the models that did not load.
export const loadArt = (step, on = true) => (asked = on) ? loadModels(FILES, step) : Promise.resolve(FILES);
// The other places are loaded when somebody goes there for the first time.
const here = new Set([ "lane", "parking" ]);
export const placeReady = id => here.has(id) || !asked;
export const loadPlace = async (id, step) => { const failed = placeReady(id) ? [] : await loadModels(PLACE_FILES[id], step); here.add(id); return failed; };
const PLACES = { terrace: buildTerrace, beach: buildBeach, maidan: buildMaidan, parking: buildParking };
const place = id => (PLACES[id] || buildLane)();
// The sculpted person if the model is there, the simple one if not.
const anyone = kind => { const m = model(kind); if (m) { try { return figure(kind, m); } catch { /* use the simple one */ } } return person(kind); };
export const art = { place, person: anyone, cow, dog, scooter, stumps, bat, ball, word, night: setNight };
export { CAST, MOODS, POSES, SWEET, clueOver, mirror, stride };
