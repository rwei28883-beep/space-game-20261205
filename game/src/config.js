// Starlight Survey: a survey ship charts the fictional Veyra system.
// config.js — every constant and every place in the system: the star, the
// six planets, the derelict, the home station and the asteroid belt.
// All names, colours and numbers are original to this game.

/** Canvas the game draws into (CSS pixels, scaled by devicePixelRatio). */
export const VIEW_W = 1280;
export const VIEW_H = 800;

/** World size in game units; the camera follows the ship inside it. */
export const WORLD_W = 6400;
export const WORLD_H = 6400;

/** Physics: thrust acceleration, drag and the ship's top speed. */
export const THRUST = 260;
export const DRAG = 0.55;
export const MAX_SPEED = 420;
export const BRAKE = 320;

/** Ship numbers. */
export const SHIP_RADIUS = 14;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const FUEL_BURN = 2.6; // per second of thrust
export const SCAN_RANGE = 190;
export const DOCK_RANGE = 90;
export const STAR_HEAT_RANGE = 420;
export const STAR_HEAT_DPS = 9;

/** Mission economy. */
export const SURVEY_CREDIT = 120;
export const DERELICT_CREDIT = 200;
export const DELIVERY_BONUS = 150;
export const REFUEL_RATE = 26; // fuel per second while docked at Haven Ring
export const REPAIR_RATE = 10; // hull per second while docked

/** How long a scan takes once it starts, in seconds. */
export const SCAN_TIME = 2.2;

/** Star of the system. */
export const STAR = {
  id: 'veyra',
  name: 'Veyra',
  kind: 'star',
  x: WORLD_W / 2,
  y: WORLD_H / 2,
  radius: 190,
  color: '#ffb347',
  core: '#fff3c4',
  blurb: 'A calm G-type star. Its light is the only free thing out here.',
};

/** The six planets, in orbit order. `orbit` is distance from the star. */
export const PLANETS = [
  {
    id: 'cinder', name: 'Cinder', kind: 'planet', orbit: 520, radius: 46,
    color: '#c96f3f', detail: '#7a3b1e', bands: true,
    resource: 'ferrum ore', amount: 38, unit: 't',
    blurb: 'A scorched iron world. Its canyons glitter with exposed ferrum veins.',
    discovery: 'Ferrum veins mapped across Cinder’s equatorial canyon.',
  },
  {
    id: 'tessell', name: 'Tessell', kind: 'planet', orbit: 880, radius: 58,
    color: '#7fb069', detail: '#4c7a45', bands: false,
    resource: 'spore samples', amount: 24, unit: 'vials',
    blurb: 'A green marsh world. Something in the fog photosynthesises.',
    discovery: 'Bioluminescent spores collected from Tessell’s fog marshes.',
  },
  {
    id: 'kestrel', name: 'Kestrel', kind: 'planet', orbit: 1240, radius: 52,
    color: '#5aa9e6', detail: '#2f6db3', bands: true,
    resource: 'water ice', amount: 46, unit: 't',
    blurb: 'An ocean world under a thin shell of ice. The ice sings when it cracks.',
    discovery: 'Kestrel’s ice shell hides a liquid ocean — and something moving in it.',
  },
  {
    id: 'marrow', name: 'Marrow', kind: 'planet', orbit: 1780, radius: 84,
    color: '#d9a441', detail: '#9c6b1d', bands: true, ring: true,
    resource: 'helium-3', amount: 52, unit: 'canisters',
    blurb: 'A ringed gas giant. Its storms refine helium-3 for the taking.',
    discovery: 'Helium-3 scooped from Marrow’s upper storms. The rings hum.',
  },
  {
    id: 'pale', name: 'Pale', kind: 'planet', orbit: 2280, radius: 40,
    color: '#cfd6dd', detail: '#8d99a5', bands: false,
    resource: 'crystal shards', amount: 18, unit: 'crates',
    blurb: 'A pale, cratered world of glassy crystal fields.',
    discovery: 'Resonant crystal shards harvested on Pale’s night side.',
  },
  {
    id: 'nantucket', name: 'Nantucket', kind: 'planet', orbit: 2760, radius: 64,
    color: '#8e6fc0', detail: '#5b3f8f', bands: true,
    resource: 'aether gas', amount: 31, unit: 'tanks',
    blurb: 'A violet giant at the edge of the chart. Its auroras never switch off.',
    discovery: 'Aether gas bottled from Nantucket’s endless aurora.',
  },
];

/** The derelict station — a discovery site, not a planet. */
export const DERELICT = {
  id: 'pale-ark', name: 'The Pale Ark', kind: 'derelict',
  x: 1180, y: 980, radius: 60,
  color: '#9aa7b5', detail: '#5d6b7a',
  resource: 'archive cores', amount: 3, unit: 'cores',
  blurb: 'A silent generation ship, dark for a century. Its archive still answers.',
  discovery: 'The Pale Ark’s archive cores recovered. Someone left the lights on.',
};

/** Home station: refuel, repair and deliver survey data here. */
export const HAVEN = {
  id: 'haven', name: 'Haven Ring', kind: 'station',
  x: 3200, y: 1120, radius: 74,
  color: '#59c2a5', detail: '#2f7d68',
  blurb: 'Home. Fuel, repairs and a warm dock — and a buyer for your charts.',
};

/** Asteroid belt ring, between Kestrel and Marrow. */
export const BELT = { inner: 1420, outer: 1620, count: 130, minR: 7, maxR: 26 };

/** Where the ship starts, just off Haven Ring. */
export const SHIP_START = { x: HAVEN.x + 150, y: HAVEN.y + 190, angle: -Math.PI / 2 };

/** Best-survey memory key. */
export const BEST_KEY = 'starlight-survey-best';

/** Fixed step for the simulation. */
export const STEP = 1 / 60;
