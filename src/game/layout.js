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

// Ground kept clear for rides that stand beside a path rather than in a clearing: [x, z, radius].
export const RIDE_PADS = [
  [50.5, -80, 10.5], // Spinning Teacups
  [69, -113, 19], // Storybook Kiddie Coaster
];

// Is this point on a path, the hub or a land's clearing? Used to keep trees,
// rocks and poles off the walkways.
export function onWalkway(x, z, margin = 0) {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin) return true;
  for (const land of Object.values(LANDS)) if (Math.hypot(x - land.x, z - land.z) < land.r + margin) return true;
  for (const [px, pz, r] of RIDE_PADS) if (Math.hypot(x - px, z - pz) < r + margin) return true;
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
export const COMING_SOON = [
  ['Honey Pot Ride', -14, -111],
  ['Mine Train', 9, -114],
  ['Jungle River', -53, 4],
  ['Pirate Lagoon', -59, -9],
  ['Friendly Ghost Manor', -49, -60],
  ['Galaxy Coaster', 63, -29],
];
