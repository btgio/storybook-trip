// Peter Pan's Flight: a little pirate ship that flies. Behind a cosy town-house
// front in Fantasyland (a nursery window with a candle, the real ride's name as
// plain text), the family boards a galleon with glowing sails, and a twinkling
// fairy light leads it out over a moonlit city of rooftops and chimneys, round
// a great clock tower, and away across the sea to an island of palm trees, a
// lagoon with a pirate ship, and a sleepy smiling crocodile. Steer (left,
// right, up and down) through rings of golden fairy dust; tap the wand to
// sprinkle some of your own. No character from any film: just the flying ship
// and the fairy light (from J. M. Barrie's story, which is in the public domain
// in the US). Like the kitchen, the night sky is built out of sight under the
// park and the ride starts behind a soft fade. Copied from the Hang-Glider World
// Flight (rides/glider.js): fix one, check the other.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, north of the carousel; the sky inside, deep under the park.
export const PAN = { x: 13, z: -129 };
const P = { x: 13, y: -220, z: -129 };
// Round the flight: [x, height, z] from the middle of the sky. Over the city first
// (the -z half), round the clock tower, then out over the sea to the island (+z).
const ROUTE = [
  [-34, 14, -22], [-12, 17, -34], [12, 21, -30], [30, 24, -16], [38, 22, 6], [28, 19, 28], [6, 16, 38], [-18, 19, 32], [-34, 22, 14], [-40, 17, -4],
];
const LEVELS = [
  { name: 'Over the Rooftops', icon: '🌙', laps: 2, speed: 9, spacing: 20, wide: 0.62 },
  { name: 'Second Star', icon: '⭐', laps: 2, speed: 11, spacing: 16, wide: 0.8 },
  { name: 'Straight on till Morning', icon: '🏝️', laps: 3, speed: 12.5, spacing: 14, wide: 1 },
];
const MAX_CLOUDS = 20;
const SIDE = 5; // how far the glider can slip to either side of its route
const LIFT = 3.6; // ...and above or below it
// Fairy dust: warm golds.
const BREEZES = ['#ffe680', '#fff3b0', '#ffd24a'];
const SHOW = ['#ff5fa2', '#35d0f0', '#ffcf3a', '#b77bff', '#5fe08a', '#ff8f4a'];

function makeShip() {
  const ship = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const dark = new THREE.MeshLambertMaterial({ color: '#5a3a24' });
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd24a', emissive: '#a8761a', emissiveIntensity: 0.4 });
  const sail = new THREE.MeshLambertMaterial({ color: '#fff6dc', emissive: '#ffe6a0', emissiveIntensity: 0.55, side: THREE.DoubleSide });
  // The hull: a deck with low sides, a rounded bow and a raised stern.
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 5), wood);
  deck.position.y = -1.95;
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.6, 1, 4), dark);
  keel.rotation.y = Math.PI / 4;
  keel.scale.z = 1.9;
  keel.position.y = -2.6;
  ship.add(deck, keel);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 5), dark);
    wall.position.set(side * 1.3, -1.45, 0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 5.1), gold);
    rail.position.set(side * 1.3, -1.1, 0);
    ship.add(wall, rail);
  }
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.6, 4), wood);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  bow.scale.y = 0.7;
  bow.position.set(0, -1.95, 3.2);
  const stern = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.2), wood);
  stern.position.set(0, -1.3, -2.6);
  ship.add(bow, stern);
  // A mast and two glowing sails.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), dark);
  mast.position.set(0, 0.4, 0.6);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), sail);
  top.position.set(0, 1.7, 0.7);
  const low = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), sail);
  low.position.set(0, 0.1, 0.7);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), new THREE.MeshLambertMaterial({ color: '#e8475c', side: THREE.DoubleSide }));
  flag.position.set(0.35, 2.85, 0.6);
  ship.add(mast, top, low, flag);
  ship.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(ship);
}

export function createPanFlight({ scene, world }) {
  const curve = new THREE.CatmullRomCurve3(
    ROUTE.map(([x, y, z]) => new THREE.Vector3(P.x + x, P.y + y, P.z + z)),
    true,
    'catmullrom',
    0.5,
  );
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  const frame = (s, out) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, out.position);
    curve.getTangentAt(u, out.forward);
    out.right.crossVectors(out.forward, UP).normalize();
    return out;
  };
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };

  // ---- the front: a cosy town house with a nursery window ----
  const front = new THREE.Group();
  const paint = (color, glow = 0) => new THREE.MeshLambertMaterial({ color, emissive: glow ? color : '#000000', emissiveIntensity: glow });
  const box = (group, w, h, d, material, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  box(front, 10, 7, 3, paint('#f2e6cf'), 0, 3.5, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 3.6, 4), paint('#5a6a8a'));
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.45;
  roof.position.set(0, 8.8, 0);
  front.add(roof);
  for (const x of [-3.2, 3.2]) box(front, 0.9, 3, 0.9, paint('#b5533c'), x, 10, -0.2); // chimneys
  // The nursery window, open, with a candle glowing in it, and two more windows.
  box(front, 3, 2.4, 0.2, paint('#ffd98a', 0.9), 0, 5, 1.55);
  box(front, 3.4, 0.2, 0.4, paint('#ffffff'), 0, 3.7, 1.6);
  for (const x of [-3.4, 3.4]) box(front, 1.6, 1.8, 0.2, paint('#ffd98a', 0.6), x, 5, 1.55);
  box(front, 2, 3, 0.2, paint('#3f6fb8'), 0, 1.5, 1.55); // the door
  front.position.set(PAN.x, 0, PAN.z);
  scene.add(mergeInside(front, [], true));
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: PAN.x + i * 2, z: PAN.z, r: 1.6 });
  const gate = { x: PAN.x, z: PAN.z + 4.4 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch("Peter Pan's Flight", { width: 6, height: 3.6, color: '#3f6fb8' });
  sign.position.set(PAN.x + 7.2, 0, PAN.z + 3);
  sign.rotation.y = -0.5;
  scene.add(sign);
  world.colliders.push({ x: sign.position.x - 2.6, z: sign.position.z - 1.4, r: 0.3 }, { x: sign.position.x + 2.6, z: sign.position.z + 1.4, r: 0.3 });

  // ---- the night sky, the city and the island (drawn only while flying) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const sky = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const g = canvas.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0e1450');
    grad.addColorStop(0.7, '#3a3a8a');
    grad.addColorStop(1, '#6a5aa8');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 300; i += 1) {
      g.fillStyle = `rgba(255, 250, 220, ${0.3 + ((i * 37) % 70) / 100})`;
      g.fillRect((i * 173) % 512, (i * 97) % 180, 1.5, 1.5);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  })();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 18), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false }));
  dome.position.set(P.x, P.y, P.z);
  inside.add(dome);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: '#fff6cc', fog: false }));
  moon.position.set(P.x + 20, P.y + 44, P.z - 64);
  moon.lookAt(P.x, P.y + 20, P.z);
  inside.add(moon);
  const world2 = new THREE.Group();
  const night = (color, glow = 0) => new THREE.MeshLambertMaterial({ color, emissive: glow ? color : '#000000', emissiveIntensity: glow, fog: false });
  // Sea all round.
  const sea = new THREE.Mesh(new THREE.CircleGeometry(78, 48), night('#24407a', 0.25));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(P.x, P.y, P.z);
  world2.add(sea);
  // The city: rows of houses with lit windows and chimneys, on the -z side.
  const roofs = [night('#4a5a7a'), night('#6a4a5a'), night('#3a4a6a')];
  const walls = [night('#8a8aa8'), night('#a8909a'), night('#7a8aa0')];
  const lit = night('#ffd98a', 1);
  let n = 7;
  const rand = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = P.x - 50 + col * 9 + rand() * 2;
      const z = P.z - 62 + row * 9 + rand() * 2;
      if (Math.hypot(x - P.x, z - P.z) > 72) continue;
      const h = 5 + rand() * 6;
      box(world2, 7, h, 7, walls[(row + col) % 3], x, P.y + h / 2, z);
      const top = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3, 4), roofs[(row * 3 + col) % 3]);
      top.rotation.y = Math.PI / 4;
      top.position.set(x, P.y + h + 1.5, z);
      world2.add(top);
      box(world2, 0.9, 2.2, 0.9, walls[col % 3], x + 2, P.y + h + 1.4, z - 1.5);
      for (let k = 0; k < 2; k += 1) box(world2, 1.2, 1.2, 0.1, lit, x - 1.5 + k * 3, P.y + h * 0.6, z + 3.56);
    }
  }
  // The great clock tower, its face glowing like a second moon.
  box(world2, 6, 34, 6, night('#a89a7a'), P.x - 4, P.y + 17, P.z - 30);
  box(world2, 7, 7, 7, night('#b8aa8a'), P.x - 4, P.y + 37, P.z - 30);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), night('#fff3c4', 0.9));
  clock.position.set(P.x - 4, P.y + 37, P.z - 26.45);
  world2.add(clock);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 9, 4), night('#4a5a7a'));
  spire.rotation.y = Math.PI / 4;
  spire.position.set(P.x - 4, P.y + 45, P.z - 30);
  world2.add(spire);
  // The island: sand, green hills, palms, a lagoon with a little pirate ship, and a sleepy crocodile.
  const isle = { x: P.x + 4, z: P.z + 34 };
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 2, 32), night('#e8d29a'));
  sand.position.set(isle.x, P.y, isle.z);
  world2.add(sand);
  for (const [dx, dz, r, h] of [[-6, 4, 10, 10], [8, -2, 8, 7], [2, 10, 7, 13]]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), night('#4aa35a'));
    hill.position.set(isle.x + dx, P.y + 1 + h / 2, isle.z + dz);
    world2.add(hill);
  }
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * Math.PI * 2;
    const x = isle.x + Math.cos(a) * 17;
    const z = isle.z + Math.sin(a) * 17;
    box(world2, 0.5, 7, 0.5, night('#8a5a3a'), x, P.y + 4.5, z);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), night('#3fae5a'));
    leaf.scale.y = 0.4;
    leaf.position.set(x, P.y + 8.2, z);
    world2.add(leaf);
  }
  const lagoon = new THREE.Mesh(new THREE.CircleGeometry(6, 24), night('#3fb0d0', 0.4));
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.set(isle.x + 10, P.y + 1.05, isle.z + 8);
  world2.add(lagoon);
  box(world2, 2, 1, 5, night('#8a5a3a'), isle.x + 10, P.y + 1.5, isle.z + 8);
  box(world2, 0.2, 4, 0.2, night('#5a3a24'), isle.x + 10, P.y + 3.5, isle.z + 8);
  box(world2, 2.2, 1.6, 0.05, night('#fff6dc', 0.4), isle.x + 10, P.y + 3.8, isle.z + 8.1);
  // The crocodile: long, green, smiling, and fast asleep.
  box(world2, 6, 1.1, 1.8, night('#5fae4a'), isle.x - 12, P.y + 1.6, isle.z - 10);
  box(world2, 2.4, 0.7, 1.4, night('#6fbe5a'), isle.x - 8, P.y + 1.4, isle.z - 10);
  box(world2, 1.8, 0.1, 1.2, night('#ffffff'), isle.x - 8, P.y + 1.1, isle.z - 10);
  for (const side of [-0.5, 0.5]) box(world2, 0.5, 0.3, 0.4, night('#5fae4a'), isle.x - 9.6, P.y + 2.3, isle.z - 10 + side);
  inside.add(mergeInside(world2));
  // The fairy light that leads the way, and twinkling stars.
  const fairy = makeGlow(1, { twinkle: 0.5, speed: 8, strength: 1 });
  fairy.color.setXYZ(0, 1, 0.95, 0.6);
  fairy.size.setX(0, 2.6);
  inside.add(fairy.points);
  const stars = makeGlow(70, { twinkle: 0.8, speed: 2, strength: 1 });
  for (let i = 0; i < 70; i += 1) {
    const a = (i / 70) * Math.PI * 2 + rand();
    const b = 0.3 + rand() * 1.1;
    stars.position.setXYZ(i, P.x + Math.cos(a) * Math.cos(b) * 74, P.y + Math.sin(b) * 74, P.z + Math.sin(a) * Math.cos(b) * 74);
    stars.color.setXYZ(i, 1, 0.97, 0.85);
    stars.size.setX(i, 2 + rand() * 2);
    stars.phase.setX(i, rand());
  }
  inside.add(stars.points);

  const glider = makeShip();
  inside.add(glider);

  // ---- rings of fairy dust to fly through ----
  const ringGeo = new THREE.TorusGeometry(1.6, 0.18, 8, 28);
  const clouds = [];
  for (let i = 0; i < MAX_CLOUDS; i += 1) {
    const tone = new THREE.Color(BREEZES[i % BREEZES.length]);
    const material = new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    const cloud = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, material);
    cloud.add(ring);
    cloud.visible = false;
    inside.add(cloud);
    clouds.push({ mesh: cloud, s: 0, live: false, used: false, tone });
  }
  const cloudGlow = makeGlow(MAX_CLOUDS, { twinkle: 0.3, speed: 2, strength: 0 });
  clouds.forEach((cloud, i) => {
    cloudGlow.color.setXYZ(i, cloud.tone.r, cloud.tone.g, cloud.tone.b);
    cloudGlow.size.setX(i, 0);
    cloudGlow.phase.setX(i, i * 0.17);
  });
  inside.add(cloudGlow.points);
  const setCloud = (cloud, i, on) => {
    cloud.live = on;
    cloud.mesh.visible = on;
    cloudGlow.size.setX(i, on ? 7 : 0);
    cloudGlow.size.needsUpdate = true;
  };

  // Lays the clouds out for a level. Returns how many one whole flight holds.
  function layOut(level) {
    let perLap = 0;
    let s = 34;
    const last = length - 22;
    clouds.forEach((cloud, i) => {
      cloud.used = s < last;
      if (cloud.used) {
        frame(s, f);
        cloud.s = s;
        // Each cloud sits a little off the route, further off on the harder levels.
        const across = Math.sin(i * 1.9 + 0.4) * SIDE * 0.85 * level.wide;
        const lift = Math.cos(i * 1.3) * LIFT * 0.8 * level.wide;
        cloud.across = across;
        cloud.lift = lift;
        cloud.mesh.position.copy(f.position).addScaledVector(f.right, across);
        cloud.mesh.position.y += lift;
        cloudGlow.position.setXYZ(i, cloud.mesh.position.x, cloud.mesh.position.y, cloud.mesh.position.z);
        perLap += 1;
        s += level.spacing;
      }
      setCloud(cloud, i, cloud.used);
    });
    cloudGlow.position.needsUpdate = true;
    return perLap * level.laps;
  }

  const keeper = levelKeeper('omft.pan', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'fairy-dust rings', goldenNote: 'Gold on every level!' });
  const state = { s: 0, across: 0, lift: 0, steer: 0, climb: 0, speed: 0, points: 0, possible: 1, travelled: 0, done: false, auto: false, show: 0 };
  const quat = new THREE.Quaternion();
  const look = new THREE.Matrix4();
  const tilt = new THREE.Quaternion();
  const AXIS_Z = new THREE.Vector3(0, 0, 1);
  const here = new THREE.Vector3();

  function placeGlider(bank) {
    frame(state.s, f);
    here.copy(f.position).addScaledVector(f.right, state.across);
    here.y += state.lift + 2.3; // the route is where the bench flies; the wing is above it
    glider.position.copy(here);
    // Nose along the route, rolled into the turn.
    look.lookAt(f.forward, new THREE.Vector3(0, 0, 0), UP);
    quat.setFromRotationMatrix(look);
    glider.quaternion.copy(quat).multiply(tilt.setFromAxisAngle(AXIS_Z, -bank * 0.4));
  }
  placeGlider(0);

  const seat = new THREE.Vector3();
  const SHIP_SEATS = [[-0.5, 1.6], [0.5, 1.6], [-0.6, -0.9], [0.6, -0.9]]; // the girls at the bow, the grown-ups behind

  return {
    id: 'pan',
    name: "Peter Pan's Flight",
    icon: '🏴‍☠️',
    gate,
    exit: { x: gate.x, z: gate.z + 1.8, yaw: 0 },
    teleports: true,
    seconds: 150, // a safety net; the flight really ends after its laps
    hint: 'Follow the fairy light! Steer left, right, up and down through the rings of fairy dust.',
    score: () => `✨ ${state.points}`,
    summary: () => (state.points === 1 ? 'You flew through 1 ring!' : `You flew through ${state.points} rings!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding) {
      marker.idle(time, riding);

    },

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: 0, across: 0, lift: 0, steer: 0, climb: 0, speed: 0, points: 0, travelled: 0, done: false, show: 0 });
      cloudGlow.setStrength(0.7);
      state.possible = layOut(level);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length * level.laps;
      const left = total - state.travelled;
      const want = left < 16 ? Math.max(1.2, left * 0.6) : level.speed;
      state.speed += (want - state.speed) * Math.min(1, dt * 1.2);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;

      const at = ((state.s % length) + length) % length;
      const wrap = (gap) => (gap > length / 2 ? gap - length : gap < -length / 2 ? gap + length : gap);
      let steer = move.x;
      let climb = move.y;
      if (state.auto) {
        // For the automated check only: flies at the next cloud.
        let nearest = Infinity;
        steer = 0;
        climb = 0;
        for (const cloud of clouds) {
          const gap = cloud.used && cloud.live ? wrap(cloud.s - at) : -99;
          if (gap > -1 && gap < nearest) {
            nearest = gap;
            steer = Math.max(-1, Math.min(1, (cloud.across - state.across) * 2));
            climb = Math.max(-1, Math.min(1, (cloud.lift - state.lift) * 2));
          }
        }
      }
      // Coming in to land, the glider drifts back onto its route by itself.
      if (left < 20 || state.travelled < 6) {
        steer = Math.max(-1, Math.min(1, -state.across));
        climb = Math.max(-1, Math.min(1, -state.lift));
      }
      state.steer += (steer - state.steer) * Math.min(1, dt * 5);
      state.climb += (climb - state.climb) * Math.min(1, dt * 5);
      state.across = Math.max(-SIDE, Math.min(SIDE, state.across + state.steer * 6.5 * dt));
      state.lift = Math.max(-LIFT, Math.min(LIFT, state.lift + state.climb * 5 * dt));
      placeGlider(state.steer);

      clouds.forEach((cloud, i) => {
        if (!cloud.used) return;
        const gap = wrap(cloud.s - at);
        if (cloud.live) {
          cloud.mesh.rotation.y += dt * 0.4;
          if (Math.abs(gap) < 2.2 && Math.hypot(cloud.across - state.across, cloud.lift - state.lift) < 2) {
            setCloud(cloud, i, false);
            state.points += 1;
            audio.chime(state.points - 1);
            burst(cloud.mesh.position.x, cloud.mesh.position.y, cloud.mesh.position.z, 26, { speed: 4, size: 0.5, span: 0.9, up: 0.4, color: cloud.tone });
          }
        } else if (gap < -40 && gap > -52 && left > 60) {
          setCloud(cloud, i, true); // back again for the next lap
        }
      });

      // The fairy light flies ahead, and the wand sprinkles fairy dust.
      frame(state.s + 7, f);
      fairy.position.setXYZ(0, f.position.x + Math.sin(t * 3) * 0.8, f.position.y + 2.6 + Math.sin(t * 5) * 0.4, f.position.z);
      fairy.position.needsUpdate = true;
      frame(state.s, f);
      if (tap) {
        audio.sparkle();
        burst(glider.position.x, glider.position.y + 1, glider.position.z, 30, { speed: 3, size: 0.35, span: 1.2, up: -0.5, color: new THREE.Color('#ffe680') });
      }

      const heading = Math.atan2(f.forward.x, f.forward.z);
      people.forEach((person, i) => {
        const s = person.height / 2.2;
        seat.set(SHIP_SEATS[i % SHIP_SEATS.length][0], -1.3 - 0.42 * s, SHIP_SEATS[i % SHIP_SEATS.length][1]).applyQuaternion(glider.quaternion).add(glider.position);
        person.root.position.copy(seat);
        person.heading = heading;
        person.root.rotation.y = heading;
      });
    },

    // Behind and a little above the glider, looking where it is going.
    view(t, ctx, position, lookAt) {
      frame(state.s - 9.5, f);
      position.copy(f.position).addScaledVector(f.right, state.across * 0.7);
      position.y += state.lift * 0.7 + 4.4;
      frame(state.s + 6, f);
      lookAt.copy(f.position).addScaledVector(f.right, state.across * 0.8);
      lookAt.y += state.lift * 0.8 + 0.6;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      cloudGlow.setStrength(0);
      clouds.forEach((cloud, i) => setCloud(cloud, i, false));
      state.s = 0;
      state.across = 0;
      state.lift = 0;
      placeGlider(0);
    },
  };
}
