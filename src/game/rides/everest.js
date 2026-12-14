// Expedition Everest: a mountain coaster in Animal Kingdom's Asia corner (north-east
// of the great rock). Wooden train cars climb round a tall snowy mountain, swoop
// down past colourful prayer-flag rings, and meet a friendly fluffy yeti at the
// bottom of the big drop: tap the wand as you pass and he laughs and waves.
// Lean toward the snow crystals to scoop them up; tap the wand inside a ring
// for a whoosh of speed. (A real ride name, as plain text; the yeti is our own:
// round, white and smiling, never scary.)
//
// Three levels, each faster than the last; every ride earns a medal. It shares
// its shape with the Galaxy Coaster and the Sparkle Mine Train.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

// Round the loop: [x, height, z]. Station on the west side, the lift round the
// north face of the mountain, the big drop down the east side past the yeti.
export const EVEREST = { x: -402, z: 77 };
const LOOP = [
  [-418.88, 1.00, 92.00], [-418.88, 1.00, 79.50], [-417.25, 4.06, 68.88], [-412.12, 8.82, 60.75], [-404.25, 13.24, 56.38], [-395.25, 15.28, 58.88], [-388.00, 13.24, 67.00], [-384.50, 8.48, 77.00], [-385.75, 4.06, 87.00], [-390.75, 1.85, 94.50], [-398.62, 1.34, 97.00], [-407.62, 1.34, 96.38], [-414.88, 1.17, 97.62], [-418.50, 1.00, 96.38],
];
const CARS = 3;
const GAP = 2.5; // metres between carts
const STATION = 6; // where the front cart waits, metres along the track
const LEVELS = [
  { name: 'Foothills', icon: '🏔️', laps: 2, base: 5, gain: 1.0, climb: 4.4, spacing: 7.5, run: 1, swap: 7.5, lanterns: 3 },
  { name: 'Snowy Pass', icon: '❄️', laps: 2, base: 6.2, gain: 1.15, climb: 5.2, spacing: 6, run: 2, swap: 8.5, lanterns: 5 },
  { name: 'Yeti Peak', icon: '🐾', laps: 3, base: 7.2, gain: 1.3, climb: 6.2, spacing: 5, run: 3, swap: 9.5, lanterns: 7 },
];
const MAX_GEMS = 24;
const MAX_LANTERNS = 7;
const GEM_TONES = ['#bfeaff', '#e4f6ff', '#9fd8ff', '#ffffff', '#c9b8ff'];

// A small repeatable random, so the hill looks the same every time.
function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

function makeCart(index) {
  const cart = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: index % 2 ? '#b9794a' : '#a86a3e' });
  const iron = new THREE.MeshLambertMaterial({ color: '#c0392b' });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 2.2), wood);
  floor.position.y = 0.55;
  cart.add(floor);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 2.2), wood);
    wall.position.set(side * 0.95, 0.9, 0);
    wall.rotation.z = -side * 0.12;
    const end = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 0.14), wood);
    end.position.set(0, 0.9, side * 1.08);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 0.2), iron);
    band.position.set(0, 1.25, side * 1.08);
    cart.add(wall, end, band);
    for (const z of [0.6, -0.6]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), iron);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.55, 0.24, z);
      cart.add(wheel);
    }
  }
  if (index === 0) {
    // A little steam-engine front and a headlamp to lead the way.
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.3, 12), new THREE.MeshLambertMaterial({ color: '#2f3d57' }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.9, 1.75);
    cart.add(nose);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff0b0' }));
    lamp.position.set(0, 0.9, 2.7);
    cart.add(lamp);
  }
  cart.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(cart);
}

export function createEverest({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#c0392b', tie: '#8a5a3a', post: '#f4efe6' });
  const gate = { x: LOOP[0][0] - 3.6, z: (LOOP[0][2] + LOOP[1][2]) / 2 };
  const marker = rideMarker(scene, gate);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };

  // Where the rails run, for keeping walkers and rocks clear of them.
  const line = [];
  for (let s = 0; s < track.length; s += 1.5) {
    track.frame(s, f);
    line.push({ x: f.position.x, y: f.position.y, z: f.position.z });
    if (f.position.y < 3.2 && Math.round(s / 1.5) % 2 === 0) world.colliders.push({ x: f.position.x, z: f.position.z, r: 1.1 });
  }
  const nearestRail = (x, z) => {
    let best = Infinity;
    let at = line[0];
    for (const p of line) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < best) {
        best = d;
        at = p;
      }
    }
    return { distance: best, at };
  };
  // Is this spot inside the loop of track?
  const inside = (x, z) => {
    let hit = false;
    for (let i = 0, j = line.length - 1; i < line.length; j = i, i += 1) {
      const a = line[i];
      const b = line[j];
      if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
    }
    return hit;
  };

  // ---- the mountain in the middle: rock, snow and a little village at its foot ----
  const random = seeded(31);
  const tones = GEM_TONES.map((tone) => new THREE.Color(tone));
  const peak = new THREE.Group();
  const rock = new THREE.MeshLambertMaterial({ color: '#b5aaa0', flatShading: true });
  const rockDark = new THREE.MeshLambertMaterial({ color: '#a0948a', flatShading: true });
  const snow = new THREE.MeshLambertMaterial({ color: '#f6fbff', flatShading: true });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    peak.add(mesh);
    return mesh;
  };
  const E = EVEREST;
  add(new THREE.ConeGeometry(13, 30, 9, 3), rock, E.x, 15, E.z).rotation.y = 0.3;
  add(new THREE.ConeGeometry(8, 18, 7, 2), rockDark, E.x + 5, 9, E.z + 3).rotation.y = 1.1;
  add(new THREE.ConeGeometry(7, 14, 7, 2), rock, E.x - 5, 7, E.z - 4).rotation.y = 2;
  add(new THREE.ConeGeometry(7.2, 13.5, 9, 1), snow, E.x, 23.5, E.z).rotation.y = 0.3;
  add(new THREE.ConeGeometry(4, 6.5, 7, 1), snow, E.x + 5, 15.6, E.z + 3).rotation.y = 1.1;
  add(new THREE.ConeGeometry(3.2, 5, 7, 1), snow, E.x - 5, 11.8, E.z - 4).rotation.y = 2;
  // Snowy ledges.
  for (let i = 0; i < 9; i += 1) {
    const a = random() * Math.PI * 2;
    const h = 6 + random() * 12;
    const r = 13 * (1 - h / 30) + 0.4;
    const ledge = add(new THREE.DodecahedronGeometry(1 + random() * 1.2, 0), snow, E.x + Math.cos(a) * r, h, E.z + Math.sin(a) * r);
    ledge.scale.y = 0.45;
  }
  // Bright prayer flags strung down from the peak.
  const flagTones = ['#3b6fd6', '#ffffff', '#e8475c', '#5fae6a', '#f5c542'];
  for (const [a, reach] of [[0.6, 14], [2.4, 13], [4.2, 15]]) {
    for (let i = 0; i < 9; i += 1) {
      const k = (i + 1) / 10;
      const r = 2 + k * reach;
      const flag = add(new THREE.BoxGeometry(0.7, 0.5, 0.04), new THREE.MeshLambertMaterial({ color: flagTones[i % flagTones.length] }), E.x + Math.cos(a) * r, 27 - k * 22, E.z + Math.sin(a) * r);
      flag.rotation.y = -a;
    }
  }
  scene.add(mergeInside(peak, [], true));
  world.colliders.push({ x: E.x, z: E.z, r: 12.5 }, { x: E.x + 5, z: E.z + 3, r: 7 }, { x: E.x - 5, z: E.z - 4, r: 6 });

  // ---- the friendly yeti, at the foot of the big drop ----
  const yeti = new THREE.Group();
  yeti.name = 'yeti';
  {
    const fur = new THREE.MeshLambertMaterial({ color: '#f4f7fb' });
    const face = new THREE.MeshLambertMaterial({ color: '#a9c4e8' });
    const dark = new THREE.MeshBasicMaterial({ color: '#2a3040' });
    const pink = new THREE.MeshLambertMaterial({ color: '#ff9cc2' });
    const ball = (material, sx, sy, sz, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), material);
      mesh.scale.set(sx, sy, sz);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      yeti.add(mesh);
      return mesh;
    };
    ball(fur, 1.5, 1.8, 1.3, 0, 2.1, 0); // a big round body
    ball(face, 0.95, 1.1, 0.4, 0, 2, 0.95); // a pale blue tummy
    ball(fur, 1.05, 1, 1, 0, 4.2, 0); // head
    ball(face, 0.75, 0.62, 0.4, 0, 4.1, 0.7); // face
    for (const side of [-1, 1]) {
      ball(dark, 0.11, 0.15, 0.08, side * 0.28, 4.25, 1.05); // eyes
      ball(pink, 0.15, 0.09, 0.05, side * 0.48, 3.95, 1.0); // rosy cheeks
      ball(fur, 0.5, 0.45, 0.6, side * 0.7, 0.35, 0.2); // feet
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 14, Math.PI), dark);
    smile.rotation.z = Math.PI;
    smile.position.set(0, 3.88, 1.08);
    yeti.add(smile);
  }
  const yetiArms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    const limb = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshLambertMaterial({ color: '#f4f7fb' }));
    limb.scale.set(0.42, 1.2, 0.42);
    limb.position.y = 1;
    limb.castShadow = true;
    arm.add(limb);
    arm.position.set(side * 1.35, 2.9, 0);
    arm.userData.side = side;
    yeti.add(arm);
    yetiArms.push(arm);
  }
  // Where he stands: outside the track at the foot of the drop, facing it.
  let yetiS = 0;
  {
    // the track nearest a spot part-way down the big drop on the east side
    let best = Infinity;
    for (let s = 0; s < track.length; s += 0.5) {
      track.frame(s, f);
      const d = Math.hypot(f.position.x - (E.x + 16.5), f.position.z - (E.z + 12));
      if (d < best) {
        best = d;
        yetiS = s;
      }
    }
    track.frame(yetiS, f);
    const out = new THREE.Vector2(f.position.x - E.x, f.position.z - E.z).normalize();
    yeti.position.set(f.position.x + out.x * 4.6, 0, f.position.z + out.y * 4.6);
    yeti.rotation.set(0, Math.atan2(f.position.x - yeti.position.x, f.position.z - yeti.position.z), 0); // facing the track
    world.colliders.push({ x: yeti.position.x, z: yeti.position.z, r: 1.6 });
  }
  scene.add(yeti);
  const yetiState = { happy: 0, greeted: false };

  // ---- the station: a plank platform, timber posts and a name board ----
  const timber = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const station = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 9), new THREE.MeshLambertMaterial({ color: '#d9b98a' }));
  platform.position.set(gate.x + 0.8, 0.25, gate.z);
  platform.receiveShadow = true;
  station.add(platform);
  for (const z of [gate.z + 4, gate.z - 4]) {
    for (const x of [gate.x - 0.2, gate.x + 5.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), timber);
      pole.position.set(x, 2.3, z);
      pole.castShadow = true;
      station.add(pole);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.22, 0.22), timber);
    beam.position.set(gate.x + 2.7, 4.6, z);
    station.add(beam);
  }
  scene.add(mergeInside(station));

  // ---- lantern posts over the low parts of the track ----
  const lanternSpots = [];
  {
    const low = [];
    for (let s = STATION + 12; s < track.length + STATION - 10; s += 2) {
      track.frame(s, f);
      if (f.position.y < 3) low.push(s);
    }
    for (let i = 0; i < MAX_LANTERNS; i += 1) lanternSpots.push(low[Math.floor(((i + 0.5) / MAX_LANTERNS) * low.length)] % track.length);
  }
  // The star-gates: tall rings the rockets fly through.
  const lanterns = lanternSpots.map((s) => {
    track.frame(s, f);
    const glass = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.2, 8, 36), new THREE.MeshBasicMaterial({ color: '#ff8a5a' }));
    glass.position.set(f.position.x, f.position.y + 2.4, f.position.z);
    glass.rotation.y = Math.atan2(f.forward.x, f.forward.z);
    scene.add(glass);
    return { s, glass, lit: false, used: false, y: f.position.y + 6.2 };
  });
  const lampGlow = makeGlow(MAX_LANTERNS, { twinkle: 0.5, speed: 4, strength: 1 });
  lanterns.forEach((lantern, i) => {
    lampGlow.position.setXYZ(i, lantern.glass.position.x, lantern.y, lantern.glass.position.z);
    lampGlow.phase.setX(i, i * 0.23);
  });
  scene.add(lampGlow.points);
  // Lit lanterns are warm gold; ones waiting for the wand twinkle white; the rest glow softly.
  const showLantern = (lantern, i) => {
    const waiting = lantern.used && !lantern.lit;
    lantern.glass.material.color.set(waiting ? '#c9b8a0' : lantern.lit ? '#ffe66d' : '#ff8a5a');
    if (waiting) lampGlow.color.setXYZ(i, 0.8, 0.9, 1);
    else lampGlow.color.setXYZ(i, 1, 0.7, 0.45);
    lampGlow.size.setX(i, waiting ? 2.2 : lantern.lit ? 5 : 2.6);
    lampGlow.color.needsUpdate = true;
    lampGlow.size.needsUpdate = true;
  };
  lanterns.forEach(showLantern);

  // ---- the carts ----
  const cars = [];
  for (let i = 0; i < CARS; i += 1) {
    const car = makeCart(i);
    scene.add(car);
    cars.push(car);
  }

  // ---- gems to scoop up beside the rails ----
  const gemGeo = new THREE.OctahedronGeometry(0.5, 0);
  const gemMats = GEM_TONES.map((tone) => new THREE.MeshPhongMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.55, shininess: 120, specular: '#ffffff', flatShading: true }));
  const gems = [];
  for (let i = 0; i < MAX_GEMS; i += 1) {
    const mesh = new THREE.Mesh(gemGeo, gemMats[i % gemMats.length]);
    mesh.scale.set(1.1, 1.6, 1.1);
    mesh.visible = false;
    scene.add(mesh);
    gems.push({ mesh, s: 0, side: 1, live: false, used: false, tone: tones[i % tones.length] });
  }
  const gemGlow = makeGlow(MAX_GEMS, { twinkle: 0.4, speed: 3, strength: 0 });
  gems.forEach((gem, i) => {
    gemGlow.color.setXYZ(i, gem.tone.r, gem.tone.g, gem.tone.b);
    gemGlow.size.setX(i, 0);
    gemGlow.phase.setX(i, i * 0.19);
  });
  scene.add(gemGlow.points);
  const setGem = (gem, i, on) => {
    gem.live = on;
    gem.mesh.visible = on;
    gemGlow.size.setX(i, on ? 3 : 0);
    gemGlow.size.needsUpdate = true;
  };

  // Lays the gems and lanterns out for a level. Returns the points one whole ride holds.
  function layOut(level) {
    let perLap = 0;
    let onSide = 0;
    let side = 1;
    let s = STATION + 14;
    const last = track.length + STATION - 8;
    gems.forEach((gem, i) => {
      gem.used = s < last;
      if (gem.used) {
        track.frame(s, f);
        gem.s = s % track.length;
        gem.side = side;
        gem.mesh.position.copy(f.position).addScaledVector(f.right, side * 1.7);
        gem.mesh.position.y += 1.5;
        gemGlow.position.setXYZ(i, gem.mesh.position.x, gem.mesh.position.y, gem.mesh.position.z);
        perLap += 1;
        onSide += 1;
        if (onSide >= level.run) {
          onSide = 0;
          side = -side;
          s += level.swap;
        } else {
          s += level.spacing;
        }
      }
      setGem(gem, i, gem.used);
    });
    gemGlow.position.needsUpdate = true;
    let lamps = 0;
    lanterns.forEach((lantern, i) => {
      // Spread the level's lanterns evenly among the posts.
      lantern.used = level.lanterns > 0 && Math.floor(((i + 1) * level.lanterns) / MAX_LANTERNS) > Math.floor((i * level.lanterns) / MAX_LANTERNS);
      lantern.lit = false;
      if (lantern.used) lamps += 1;
      showLantern(lantern, i);
    });
    return perLap * level.laps + lamps * 2;
  }

  const keeper = levelKeeper('omft.everest', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'snow crystals and rings' });
  let highest = 0;
  for (const [, y] of LOOP) highest = Math.max(highest, y);
  const state = { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, possible: 1, travelled: 0, done: false, clack: 0, wasHigh: false, auto: false };

  function place(lean) {
    cars.forEach((car, i) => {
      track.frame(state.s - i * GAP, f);
      aimAlong(car, f, lean * 0.3 * (1 - i * 0.25));
    });
  }
  place(0);

  const seat = new THREE.Vector3();
  // [which cart, how far to the side]: the girls in front, the grown-ups behind.
  const SEATS = [[0, 0.4], [1, 0.42], [1, -0.42], [0, -0.4]];

  return {
    // The yeti, for the autograph book: a spot on the ground in front of him (on the outside).
    yeti: (() => {
      const out = new THREE.Vector2(yeti.position.x - EVEREST.x, yeti.position.z - EVEREST.z).normalize();
      return { x: yeti.position.x + out.x * 3, z: yeti.position.z + out.y * 3 };
    })(),
    greetYeti(audio) {
      yetiState.happy = 2.5;
      audio.roar();
      setTimeout(() => audio.giggle(), 450);
    },
    id: 'everest',
    name: 'Expedition Everest',
    icon: '🏔️',
    gate,
    exit: { x: gate.x - 1.6, z: gate.z, yaw: -Math.PI / 2 },
    seconds: 190, // a safety net; the ride really ends after its laps
    hint: 'Lean to scoop the snow crystals, tap your wand inside a ring to boost, and wave to the yeti!',
    score: () => `❄️ ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding, dt) {
      marker.idle(time, riding);
      // The yeti sways and waves now and then; when greeted he jumps and waves with both arms.
      yetiState.happy = Math.max(0, yetiState.happy - (dt || 0.016));
      const happy = yetiState.happy > 0;
      yeti.position.y = happy ? Math.abs(Math.sin(time * 9)) * 0.6 : 0;
      yeti.rotation.z = Math.sin(time * (happy ? 8 : 1.2)) * (happy ? 0.08 : 0.03);
      for (const arm of yetiArms) {
        const side = arm.userData.side;
        const waving = happy || (side > 0 && Math.sin(time * 0.6) > 0.6);
        arm.rotation.z = side * (waving ? 2.3 + Math.sin(time * 10) * 0.35 : 0.35);
      }
    },

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, travelled: 0, done: false, wasHigh: false });
      gemGlow.setStrength(0.9);
      state.possible = layOut(level) + level.laps * 3; // and three for waving to the yeti each lap
      state.yetiLap = -1;
      if (level.night && night) night(true);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      track.frame(state.s, f);
      const total = track.length * level.laps;
      const left = total - state.travelled;
      // Fast in the dips, slow at the top, and a steady pull up the lift hill.
      const climbing = f.forward.y > 0.12;
      let want = level.base + (highest - f.position.y) * level.gain * 0.5;
      if (climbing) want = Math.min(want, level.climb);
      if (left < 12) want = Math.max(0.6, left * 0.7); // glide back into the station
      state.speed += (want - state.speed) * Math.min(1, dt * (want > state.speed ? 1.6 : 2.4));
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;

      // The rattle of the rails, and a whoosh over the top.
      state.clack -= dt * (climbing ? 1 : state.speed / 9);
      if (state.clack <= 0 && state.speed > 1) {
        state.clack = 0.22;
        audio.clack();
      }
      const high = f.position.y > highest - 0.6;
      if (state.wasHigh && !high) audio.whoosh();
      state.wasHigh = high;

      const here = state.s % track.length;
      const wrap = (gap) => (gap > track.length / 2 ? gap - track.length : gap < -track.length / 2 ? gap + track.length : gap);
      let lean = move.x;
      let wave = tap;
      if (state.auto) {
        // For the automated check only: leans toward the next gem and lights every lantern.
        let nearest = Infinity;
        for (const gem of gems) {
          const gap = gem.used && gem.live ? wrap(gem.s - here) : -99;
          if (gap > -1.3 && gap < nearest) {
            nearest = gap;
            lean = gem.side;
          }
        }
        wave = true;
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 7);
      place(state.lean);
      if (tap) burst(cars[0].position.x, cars[0].position.y + 2.4, cars[0].position.z, 16, { speed: 3, size: 0.3, span: 0.8 });

      // Lanterns: the wand lights the one the carts are passing under.
      const reach = Math.max(2.6, state.speed * 0.24);
      lanterns.forEach((lantern, i) => {
        if (!lantern.used || lantern.lit || !wave || Math.abs(wrap(lantern.s - here)) > reach) return;
        lantern.lit = true;
        showLantern(lantern, i);
        state.points += 2;
        state.speed += 4.5; // a whoosh of speed through the gate
        audio.sparkle();
        audio.whoosh();
        burst(lantern.glass.position.x, lantern.y, lantern.glass.position.z, 30, { speed: 4.5, size: 0.4, span: 0.9, color: new THREE.Color('#ffd27a') });
      });
      // The yeti: wave the wand as the train passes him, once a lap.
      const lap = Math.floor(state.travelled / track.length);
      if (wave && state.yetiLap !== lap && Math.abs(wrap(yetiS - here)) < 6) {
        state.yetiLap = lap;
        state.points += 3;
        yetiState.happy = 2.5;
        audio.roar();
        setTimeout(() => audio.giggle(), 450);
        burst(yeti.position.x, 4.5, yeti.position.z, 40, { speed: 4, size: 0.4, span: 1, color: new THREE.Color('#e4f6ff') });
      }
      gems.forEach((gem, i) => {
        if (!gem.used) return;
        const gap = wrap(gem.s - here);
        if (gem.live) {
          gem.mesh.rotation.y += dt * 2.4;
          if (Math.abs(gap) < 1.3 && state.lean * gem.side > 0.35) {
            setGem(gem, i, false);
            state.caught += 1;
            state.points += 1;
            audio.chime(state.caught - 1);
            burst(gem.mesh.position.x, gem.mesh.position.y, gem.mesh.position.z, 24, { speed: 3.5, size: 0.36, span: 0.9, color: gem.tone });
          }
        } else if (gap < -20 && gap > -26 && left > 30) {
          setGem(gem, i, true); // back again for the next lap
        }
      });

      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const car = cars[which];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, -0.05).applyQuaternion(car.quaternion).add(car.position);
        person.root.position.copy(seat);
        person.heading = Math.atan2(f.forward.x, f.forward.z);
        person.root.rotation.y = person.heading;
      });
    },

    // Behind and above the carts, looking down the track ahead.
    view(t, ctx, position, look) {
      track.frame(state.s - 11.5, f);
      position.copy(f.position);
      position.y += 5;
      track.frame(state.s + 3.5, f);
      look.copy(f.position);
      look.y += 1.6;
    },

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      gemGlow.setStrength(0);
      gems.forEach((gem, i) => setGem(gem, i, false));
      lanterns.forEach((lantern, i) => {
        lantern.used = false;
        showLantern(lantern, i);
      });
      if (keeper.level().night && night) night(false);
      yetiState.happy = 0;
      state.s = STATION;
      place(0);
    },
  };
}
