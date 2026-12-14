// Where everything is.
//
// The park follows the real arrangement of Magic Kingdom, scaled down so a
// six-year-old can cross it in about a minute: the entrance in the south,
// Main Street running north to the hub, the castle north of the hub, and the
// lands around it in their real positions. North is -z, east is +x.
//
// Only the arrangement and the plain-text names are real. The buildings are
// this game's own designs.

export const CASTLE = { x: 0, z: -52, height: 34 };
export const PLAZA = { x: 0, z: -24, r: 10.5 }; // the hub
export const STREET = 3.9; // half the width of Main Street
export const BOUNDS = { xMin: -100, xMax: 78, zMin: -134, zMax: 60 };

// The story before the park (the prologue) is played on two small sets far
// outside the park, hidden from it by distance and haze: home, where she says
// goodbye, and the hotel, where she finds her room. `box` is where she can walk.
export const HOME = { x: 330, z: -40 };
HOME.box = { xMin: HOME.x - 13, xMax: HOME.x + 13, zMin: HOME.z - 5.5, zMax: HOME.z + 14 };
HOME.start = { x: HOME.x, z: HOME.z + 9 };
HOME.folks = { x: HOME.x, z: HOME.z - 3.4 }; // where Anya and Peepaw wait
export const HOTEL = { x: 330, z: 120 };
HOTEL.box = { xMin: HOTEL.x - 23, xMax: HOTEL.x + 23, zMin: HOTEL.z - 7.9, zMax: HOTEL.z + 19 };
HOTEL.start = { x: HOTEL.x, z: HOTEL.z + 15 };
HOTEL.door = { x: HOTEL.x + 11.5, z: HOTEL.z - 6.4 }; // in front of her room, under the veranda
export const CENTER = { x: -11, z: -37 }; // the middle of the park, for the scenery around it

// Each land is a round clearing with a name.
export const LANDS = {
  adventure: { name: 'Adventureland', x: -48, z: -6, r: 12 },
  frontier: { name: 'Frontierland', x: -78, z: -44, r: 12 },
  liberty: { name: 'Liberty Square', x: -41, z: -53, r: 10 },
  fantasy: { name: 'Fantasyland', x: 0, z: -98, r: 17 },
  circus: { name: '', x: 42, z: -114, r: 12 }, // the far corner of Fantasyland, where the little rides are
  tomorrow: { name: 'Tomorrowland', x: 52, z: -24, r: 13 },
};

// Paths between them: [points, width]. Main Street is first.
export const PATHS = [
  [[[0, 70], [0, CASTLE.z + 14]], STREET * 2],
  [[[-8, -21], [-28, -12], [LANDS.adventure.x, LANDS.adventure.z]], 5.4],
  [[[-8, -29], [-27, -37], [LANDS.liberty.x, LANDS.liberty.z]], 5.4],
  [[[LANDS.liberty.x, LANDS.liberty.z], [-60, -50], [LANDS.frontier.x, LANDS.frontier.z]], 5.4],
  [[[LANDS.adventure.x, LANDS.adventure.z], [-70, -20], [LANDS.frontier.x, LANDS.frontier.z]], 5.4],
  [[[LANDS.liberty.x, LANDS.liberty.z], [-40, -72], [-22, -92], [LANDS.fantasy.x, LANDS.fantasy.z]], 5.4],
  [[[8, -24], [30, -24], [LANDS.tomorrow.x, LANDS.tomorrow.z]], 6],
  [[[LANDS.tomorrow.x, LANDS.tomorrow.z], [50, -56], [34, -84], [LANDS.fantasy.x, LANDS.fantasy.z]], 5.4],
  [[[LANDS.fantasy.x, LANDS.fantasy.z], [22, -108], [LANDS.circus.x, LANDS.circus.z]], 5.4],
];

function toSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

// Is this point on a path (within `margin` of its edge)?
export function onPath(x, z, margin = 0) {
  for (const [points, width] of PATHS) {
    for (let i = 0; i < points.length - 1; i += 1) {
      if (toSegment(x, z, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]) < width / 2 + margin) return true;
    }
  }
  return false;
}

// ---- things to jump on (built by playground.js; listed here so trees keep clear of them) ----
// Drums to climb: [x, z, height, radius]. Each step is an easy jump.
export const DRUMS = [
  // West of the hub: a staircase to a Star Key
  [-15.5, -25, 0.9, 1.5], [-18.6, -24.4, 1.8, 1.5], [-21.8, -25.4, 2.7, 1.6],
  // Adventureland: stumps by the bazaar
  [-37.5, 3.2, 0.9, 1.3], [-40, 4.6, 1.8, 1.3], [-42.6, 3.4, 2.6, 1.4],
  // Liberty Square: a little podium
  [-33, -60, 0.9, 1.4], [-35.6, -61.4, 1.8, 1.4],
  // Fantasyland: a spiral near the stage
  [14, -84, 0.9, 1.4], [16.8, -85.2, 1.8, 1.4], [19.4, -83.6, 2.7, 1.4], [21.6, -81.2, 3.6, 1.5],
];

// Mushrooms that bounce: [x, z].
export const MUSHROOMS = [
  [14.5, -31], // east of the hub, under a Star Key
  [-12, -88], // Fantasyland
  [44, -38], [48.5, -41.5], // Tomorrowland, one after another
  [-61.5, -23.5], // between Adventureland and Frontierland, by the Friendly Ghost Manor
  [5.5, 49], // right by the start, to try jumping
];

// Crates that burst into coins when landed on (or stomped by the T-Rex): [x, z].
export const CRATES = [
  [16, -16], [18.2, -17.4], [17, -19.6], [19.6, -15.2],
  [-46, -16.5], [-48.2, -17.6], [-44.2, -18.4],
  [-88, -36], [-90.4, -37.4], [-87.2, -38.8], [-91, -34.6], [-85.6, -35.2], [-89.4, -40.2],
  [-84, -52], [-86.4, -53.4], [-82.2, -54.6],
  [-9, 48], [-11.4, 49.2],
  [30, -100], [32.2, -101.6],
];

// The lake between Liberty Square and Frontierland (the real park has its river here).
export const LAKE = { x: -62, z: -74, r: 15 };

// The pirate ship moored in the lake, and the pier out to it. The ship's own
// measurements (before `scale`) run along its length: bow at -9, stern at +6.
export const SHIP = { x: -64, z: -76, turn: Math.PI / 2, scale: 1.3 };
// A point on the ship, from its own measurements to the park's.
export function onShip(along, across = 0) {
  const c = Math.cos(SHIP.turn);
  const s = Math.sin(SHIP.turn);
  return { x: SHIP.x + (along * c + across * s) * SHIP.scale, z: SHIP.z + (-along * s + across * c) * SHIP.scale };
}
// Its decks as round patches to stand on: [along, across, radius, height], in the ship's measurements.
export const DECKS = [
  [-8.3, 0, 1.0, 1.9], [-6.6, 0, 1.8, 1.6], [-4.7, 0, 2.2, 1.48], // the bow
  [-1.2, 0, 2.35, 1.0], [1.3, 0, 2.35, 1.0], // the main deck
  [4.65, 1.1, 1.5, 1.91], [4.65, -1.1, 1.5, 1.91], // the stern
];
// The pier steps up from the east shore to the main deck: each piece's height.
export const PIER = { z: SHIP.z - 0.5 * SHIP.scale, from: -47.9, step: 2.5, tops: [0.4, 0.8, 1.2, 1.2, 1.2] };

// Treasure chests that burst into coins when she reaches them: [x, z, height, turn].
const stern = onShip(5.1, 0);
export const CHESTS = [
  [10.5, 46.5, 0, -2.2], // by the entrance, to show what chests do
  [-47.5, 2.5, 0, 2.6], // Adventureland
  [stern.x, stern.z, 1.91 * SHIP.scale, Math.PI / 2], // the ship's stern deck
  [-79.5, -77, 0, 1.6], // the far shore of the lake
  [-5, -111, 0, 0], // behind Fantasyland
  [62.5, -13.5, 0, -2.4], // Tomorrowland, by the parked ship
  [-75.5, -54.5, 0, 0.3], // Frontierland
];

// Ground kept clear for rides that stand beside a path rather than in a clearing: [x, z, radius].
export const RIDE_PADS = [
  [50.5, -80, 10.5], // Spinning Teacups
  [69, -113, 19], // Storybook Kiddie Coaster
  [-41, -120, 20], // Sparkle Mine Train
  [-76, 24, 20], // Jungle River
  [14, 56, 10], // the monorail stop by the gate
  [-12, 54, 5], // the Fly Home signpost
  [78, -70, 20], // Galaxy Coaster
  [27, -62, 17], // Bouncing Honey Pot Ride
];

// The Jungle River: a loop of water south-west of Adventureland. The points
// are the middle of the stream, in the order the boat sails them.
export const RIVER = {
  x: -76,
  z: 24,
  half: 2.7, // half the width of the water
  points: [
    [-62, 24], [-64.7, 30.5], [-68.5, 37], [-76, 38], [-82.3, 34.8], [-89, 31.5],
    [-90, 24], [-89.4, 16.3], [-82.5, 12.7], [-76, 12], [-68.8, 11.4], [-64.7, 17.5],
  ],
};

// Is this point on a path, the hub or a land's clearing? Used to keep trees,
// rocks and poles off the walkways.
export function onWalkway(x, z, margin = 0) {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin) return true;
  for (const land of Object.values(LANDS)) if (Math.hypot(x - land.x, z - land.z) < land.r + margin) return true;
  for (const [px, pz, r] of RIDE_PADS) if (Math.hypot(x - px, z - pz) < r + margin) return true;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2.5 + margin) return true;
  for (const list of [DRUMS, MUSHROOMS, CRATES, CHESTS]) for (const [px, pz] of list) if (Math.hypot(x - px, z - pz) < 2.6 + margin) return true;
  return onPath(x, z, margin);
}

// The point `distance` metres along a path, and the direction the path runs there.
export function alongPath(index, distance) {
  const points = PATHS[index][0];
  let left = distance;
  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1][0] - points[i][0];
    const dz = points[i + 1][1] - points[i][1];
    const length = Math.hypot(dx, dz);
    if (left <= length || i === points.length - 2) {
      const t = Math.min(1, left / length);
      return { x: points[i][0] + dx * t, z: points[i][1] + dz * t, turn: Math.atan2(dx, dz), width: PATHS[index][1] };
    }
    left -= length;
  }
  return null;
}

// Where each land's name hangs over a path: [name, path number, metres along it].
export const ARCHES = [
  ['Main Street, U.S.A.', 0, 30.5],
  [LANDS.adventure.name, 1, 8],
  [LANDS.liberty.name, 2, 8],
  [LANDS.frontier.name, 3, 9],
  [LANDS.frontier.name, 4, 12],
  [LANDS.fantasy.name, 5, 24],
  [LANDS.fantasy.name, 7, 40],
  [LANDS.tomorrow.name, 6, 9],
];

// Rides from the brief that are not built yet, at their real places in the
// park. Each gets an "Opening soon" signpost, and is removed from this list
// when it opens.
export const COMING_SOON = []; // (the Friendly Ghost Manor opened in build 50)

// Epcot: a second park, far to the south of the Magic Kingdom, beyond the
// mountains that ring it (which reach to about z = 270). As in the real one, you come in from the north, the lagoon lies
// ahead, and the eleven countries ring it: Mexico first on your left, round
// to Canada on your right. `turn` is degrees round the lagoon from the way in.
export const EPCOT = { x: 0, z: 440, lagoon: 24, ring: 31, ringWidth: 7, far: 45 };
EPCOT.plaza = { x: 0, z: 376, r: 13 };
EPCOT.box = { xMin: -66, xMax: 100, zMin: 351, zMax: 506 };
EPCOT.countries = ['Mexico', 'Norway', 'China', 'Germany', 'Italy', 'The American Adventure', 'Japan', 'Morocco', 'France', 'United Kingdom', 'Canada'].map((name, i) => ({ name, turn: 30 * (i + 1) }));
// A spot `distance` metres from the middle of the lagoon, `turn` degrees round from the way in (clockwise seen walking in).
export const roundLagoon = (turn, distance) => {
  const a = (turn * Math.PI) / 180;
  return { x: EPCOT.x + Math.sin(a) * distance, z: EPCOT.z - Math.cos(a) * distance, out: { x: Math.sin(a), z: -Math.cos(a) } };
};
// The monorail: one stop by the Magic Kingdom's gate, one at Epcot's. `at` is
// where its button appears; `arrive` is where the family steps off.
export const MONORAIL = {
  park: { x: 14, z: 55.5, at: { x: 14, z: 52.6 }, arrive: { x: 9, z: 50, yaw: Math.PI } },
  epcot: { x: 12, z: 356.5, at: { x: 12, z: 359.4 }, arrive: { x: 0, z: 363, yaw: 0 } },
};

// The Nordic Ice Palace Boat Ride: a loop of icy canal out beyond Norway and
// China. The points are the middle of the canal, in the order the boat sails them.
{
  const middle = roundLagoon(75, 82);
  const reach = [12, 11, 13, 12, 10.5, 13, 12, 13.5, 11, 10.5, 12.5, 11];
  EPCOT.ice = {
    x: middle.x,
    z: middle.z,
    half: 2.7,
    from: roundLagoon(75, 62), // where the path from the promenade arrives
    points: reach.map((r, i) => [middle.x + Math.cos((i * Math.PI) / 6) * r, middle.z + Math.sin((i * Math.PI) / 6) * r]),
  };
}
export const ICE = EPCOT.ice;

// Animal Kingdom: a third park, far to the south-west. As in the real one you
// come in from the south, a great rock stands in the middle where the paths
// meet, Africa and its safari lie to the north-west and the dinosaurs to the
// south-east.
export const ANIMAL = { x: -430, z: 130, ring: 17 };
ANIMAL.box = { xMin: -522, xMax: -340, zMin: 44, zMax: 216 };
ANIMAL.plaza = { x: ANIMAL.x, z: ANIMAL.z + 60, r: 11 };
ANIMAL.lands = {
  africa: { name: 'Africa', x: ANIMAL.x - 34, z: ANIMAL.z - 30, r: 10 },
  dino: { name: 'DinoLand', x: ANIMAL.x + 46, z: ANIMAL.z + 28, r: 12 },
  glow: { name: 'Glow-Wing Grove', x: ANIMAL.x - 46, z: ANIMAL.z + 30, r: 11 },
};
// The safari road: a loop through the savanna north-west of Africa. The points
// are the middle of the road, in the order the truck drives them.
{
  const middle = { x: ANIMAL.x - 58, z: ANIMAL.z - 56 };
  const reach = [19, 17, 20, 18, 16.5, 20, 19, 21, 17, 16.5, 19.5, 17];
  ANIMAL.safari = {
    x: middle.x,
    z: middle.z,
    half: 2.7,
    from: { x: ANIMAL.lands.africa.x - 4, z: ANIMAL.lands.africa.z - 4 },
    points: reach.map((r, i) => [middle.x + Math.cos((i * Math.PI) / 6) * r, middle.z + Math.sin((i * Math.PI) / 6) * r]),
  };
}
export const SAFARI = ANIMAL.safari;
MONORAIL.animal = { x: ANIMAL.x + 13, z: ANIMAL.z + 78, at: { x: ANIMAL.x + 13, z: ANIMAL.z + 75.1 }, arrive: { x: ANIMAL.x, z: ANIMAL.z + 71, yaw: Math.PI } };
