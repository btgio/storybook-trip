// Cosmic Rewind: Epcot's space coaster, made after her favourite ride. Like
// the real one it starts with a launch BACKWARDS, its round cars spin to face
// the action, and it flies through the dark past planets with music playing.
// Push the stick left or right to spin the cars and face the star crystals as
// they go by; tap the wand inside a ring for a time jump (a burst of speed
// and a full spin). Three levels; every ride earns a medal.
//
// What it does not have: any character, ship, name or song from the film the
// real ride is themed to. The cars, planets and music are this game's own;
// only the ride's own name appears, as plain text on its sign.
//
// It shares its shape with the Galaxy Coaster and the Sparkle Mine Train
// (rides/galaxy.js, rides/mine.js): this file began as a copy.
// See carousel.js for what a ride must provide.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

// Round the loop: [x, height, z]. Station, lift hill round the north side,
// the drop on the west, then east through the canyon and back.
// Round the loop: [x, height, z]. North out of the station (the launch), up and
// round the north side at full height, down the east side and home along the south.
const LOOP = [
  [30, 1.0, 386], [30, 1.0, 376], [30, 1.0, 366], [32, 3, 358.5], [38, 6.5, 354.5], [48, 10, 353],
  [59, 13, 353.5], [70, 14, 355.5], [80, 13, 360], [87, 11, 367], [89, 8.5, 375], [86, 6.5, 382],
  [80, 4.5, 388], [70, 3, 390.5], [58, 2, 391], [46, 1.4, 391], [37, 1.1, 390.5], [32, 1.0, 389.5],
];
const LAUNCH = 46; // metres flown backwards at the start
const CARS = 2; // the girls in the front car, the grown-ups in the second
const GAP = 3.7; // metres between cars
const STATION = 6; // where the front cart waits, metres along the track
const LEVELS = [
  { name: 'Star Jump', icon: '⭐', laps: 2, base: 6, gain: 1.1, climb: 99, spacing: 11, run: 1, swap: 11, lanterns: 3, night: true },
  { name: 'Time Twist', icon: '🌀', laps: 2, base: 7.4, gain: 1.25, climb: 99, spacing: 9, run: 2, swap: 12, lanterns: 5, night: true },
  { name: 'Big Bang', icon: '💥', laps: 3, base: 8.6, gain: 1.4, climb: 99, spacing: 7.5, run: 2, swap: 11, lanterns: 7, night: true },
];
const MAX_GEMS = 24;
const MAX_LANTERNS = 7;
const GEM_TONES = ['#ff5fa2', '#35d0f0', '#ffcf3a', '#b77bff', '#5fe08a'];

// A small repeatable random, so the hill looks the same every time.
function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

// A round car: a saucer with a glowing rim, a low wall, and a bright arrow on its nose
// so it is easy to see which way it is facing as it spins.
function makeCart(index) {
  const car = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: '#f1f4fb' });
  const tone = ['#ff5fa2', '#35d0f0', '#ffcf3a'][index % 3];
  const neon = new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.7 });
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  };
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.25, 0.5, 20), hull), 0, 0.37, 0);
  const wall = add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.55, 0.6, 20, 1, true), new THREE.MeshLambertMaterial({ color: '#dfe6f5', side: THREE.DoubleSide })), 0, 0.92, 0);
  wall.castShadow = true;
  const rim = add(new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.11, 8, 28), neon), 0, 1.22, 0);
  rim.rotation.x = Math.PI / 2;
  const under = add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.14, 8, 24), neon), 0, 0.14, 0);
  under.rotation.x = Math.PI / 2;
  const nose = add(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 10), neon), 0, 0.8, 1.9);
  nose.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3b0' })), side * 0.7, 0.8, 1.45);
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(car);
}

export function createCosmic({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#c48fff', tie: '#d6dcee', post: '#eef1f9' });
  const gate = { x: 26.2, z: 380 };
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

  // ---- the cosmos the ride flies through: a great ringed planet, a blue-green world,
  // a moon, soft clouds of colour, and a sky full of stars that comes out for the ride ----
  const random = seeded(57);
  const tones = GEM_TONES.map((tone) => new THREE.Color(tone));
  const cosmos = new THREE.Group();
  const glowing = (color, strength = 0.45) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: strength });
  const giant = new THREE.Mesh(new THREE.SphereGeometry(6.5, 28, 18), glowing('#ffb36a'));
  giant.position.set(58, 12, 371);
  const band = new THREE.Mesh(new THREE.SphereGeometry(6.56, 28, 6, 0, Math.PI * 2, 1.25, 0.32), glowing('#ff8f5a'));
  band.position.copy(giant.position);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(10.5, 1.1, 4, 48), glowing('#ffe9c4', 0.55));
  ring.position.copy(giant.position);
  ring.rotation.set(1.32, 0.25, 0);
  ring.scale.z = 0.08;
  const home = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 16), glowing('#4aa8ff'));
  home.position.set(77, 17, 376);
  cosmos.add(giant, band, ring, home);
  for (let i = 0; i < 7; i += 1) {
    // green lands on the blue world
    const land = new THREE.Mesh(new THREE.SphereGeometry(1.2 + random() * 0.9, 8, 6), glowing('#5fd68a'));
    const a = random() * Math.PI * 2;
    const up = (random() - 0.5) * 2.2;
    land.position.set(77 + Math.cos(a) * 3 * Math.cos(up), 17 + Math.sin(up) * 3, 376 + Math.sin(a) * 3 * Math.cos(up));
    land.scale.setScalar(0.62);
    cosmos.add(land);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2, 18, 12), glowing('#e9eef8', 0.5));
  moon.position.set(42, 15, 364);
  const little = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10), glowing('#c48fff'));
  little.position.set(70, 6, 366);
  cosmos.add(moon, little);
  scene.add(mergeInside(cosmos));
  // Soft clouds of colour: three big round glows, shown only for the ride.
  const haze = new THREE.Group();
  {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    fade.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)');
    fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(canvas);
    for (const [x, y, z, size, color] of [[48, 17, 381, 30, '#ff5fa2'], [82, 12, 362, 26, '#35d0f0'], [66, 22, 357, 32, '#b77bff']]) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      glow.position.set(x, y, z);
      glow.scale.set(size, size * 0.6, 1);
      haze.add(glow);
    }
  }
  haze.visible = false;
  scene.add(haze);
  // The dark of space: a great dome and floor that close round the whole track for the ride,
  // so nothing of the park shows (the real ride is indoors, in the dark).
  const SPACE = { x: 57, z: 370, r: 38 }; // set a little north-west, to clear the ice boats' tall crystals
  const space = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: '#070a1f', side: THREE.BackSide, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SPACE.r, 32, 20), dark);
  dome.scale.y = 1.15;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(SPACE.r, 40), new THREE.MeshBasicMaterial({ color: '#0a0d26', fog: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.3;
  space.add(dome, floor);
  space.position.set(SPACE.x, 0, SPACE.z);
  space.visible = false;
  scene.add(space);
  const STARS = 150;
  const stars = makeGlow(STARS, { twinkle: 0.8, speed: 2.4, star: 1, strength: 0 });
  for (let i = 0; i < STARS; i += 1) {
    const a = random() * Math.PI * 2;
    const d = 6 + random() * 29; // all inside the dome
    stars.position.setXYZ(i, SPACE.x + Math.cos(a) * d, 1.5 + random() * 26, SPACE.z + Math.sin(a) * d);
    const tone = tones[i % tones.length];
    stars.color.setXYZ(i, 0.6 + tone.r * 0.4, 0.6 + tone.g * 0.4, 0.6 + tone.b * 0.4);
    stars.size.setX(i, 1 + random() * 1.8);
    stars.phase.setX(i, random());
  }
  scene.add(stars.points);
  // Its name, in plain letters, over the way to the station.
  const sign = nameArch('Cosmic Rewind', { width: 6.6, height: 4, color: '#7a4fd6' });
  sign.position.set(21.4, 0, 380);
  sign.rotation.y = Math.PI / 2;
  scene.add(sign);
  for (const side of [-3.3, 3.3]) world.colliders.push({ x: 21.4, z: 380 + side, r: 0.4 });

  // ---- the station: a plank platform, timber posts and a name board ----
  const timber = new THREE.MeshLambertMaterial({ color: '#c8d2e6' });
  const station = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 9), new THREE.MeshLambertMaterial({ color: '#e9eef8' }));
  platform.position.set(28.2, 0.25, 380);
  platform.receiveShadow = true;
  station.add(platform);
  for (const z of [376, 384]) {
    for (const x of [27.2, 31.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), timber);
      pole.position.set(x, 2.3, z);
      pole.castShadow = true;
      station.add(pole);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 0.22), timber);
    beam.position.set(29.4, 4.6, z);
    station.add(beam);
  }
  scene.add(mergeInside(station));

  // ---- lantern posts over the low parts of the track ----
  const lanternSpots = [];
  {
    const low = [];
    for (let s = STATION + LAUNCH + 8; s < track.length + STATION - 14; s += 2) {
      track.frame(s, f);
      low.push(s); // the rings hang in mid-air all round the flight, not only near the ground
    }
    for (let i = 0; i < MAX_LANTERNS; i += 1) lanternSpots.push(low[Math.floor(((i + 0.5) / MAX_LANTERNS) * low.length)] % track.length);
  }
  // The star-gates: tall rings the rockets fly through.
  const lanterns = lanternSpots.map((s) => {
    track.frame(s, f);
    const glass = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.2, 8, 36), new THREE.MeshBasicMaterial({ color: '#6ff2ff' }));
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
    lantern.glass.material.color.set(waiting ? '#7d86b8' : lantern.lit ? '#ffe66d' : '#6ff2ff');
    if (waiting) lampGlow.color.setXYZ(i, 0.8, 0.9, 1);
    else lampGlow.color.setXYZ(i, 0.45, 0.95, 1);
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
    mesh.scale.set(1.5, 2.2, 1.5);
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
    let s = STATION + LAUNCH + 12;
    const last = track.length + STATION - 10;
    gems.forEach((gem, i) => {
      gem.used = s < last;
      if (gem.used) {
        track.frame(s, f);
        gem.s = s % track.length;
        gem.side = side;
        gem.mesh.position.copy(f.position).addScaledVector(f.right, side * 4.2); // out to the side: the cars must turn to face it
        gem.mesh.position.y += 1.8;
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

  const keeper = levelKeeper('omft.cosmic', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'crystals and rings', goldenNote: 'Gold on every level!' });
  let highest = 0;
  for (const [, y] of LOOP) highest = Math.max(highest, y);
  const state = { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, possible: 1, travelled: 0, done: false, clack: 0, wasHigh: false, auto: false };

  // Every car follows the rails and is turned on the spot by `state.yaw`.
  function place() {
    cars.forEach((car, i) => {
      track.frame(state.s - i * GAP, f);
      aimAlong(car, f, 0);
      car.rotateY(state.yaw || 0);
    });
  }
  place();

  const seat = new THREE.Vector3();
  const nose = new THREE.Vector3();

  // [which cart, how far to the side]: the girls in front, the grown-ups behind.
  const SEATS = [[0, 0.4], [1, 0.42], [1, -0.42], [0, -0.4]];

  return {
    id: 'cosmic',
    name: 'Cosmic Rewind',
    icon: '🌌',
    gate,
    exit: { x: gate.x - 1.6, z: gate.z, yaw: Math.PI / 2 },
    seconds: 190, // a safety net; the ride really ends after its laps
    hint: 'Hold on: it launches backwards! Then push left or right to spin and face the star crystals, and tap your wand inside a ring.',
    score: () => `🌌 ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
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

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, travelled: 0, done: false, wasHigh: false, face: Math.PI, yaw: Math.PI, spin: 0, hold: 1.3, music: false });
      stars.setStrength(1);
      space.visible = true;
      haze.visible = true;
      gemGlow.setStrength(0.9);
      state.possible = layOut(level);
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
      // The launch: a moment's wait, then away backwards at full speed.
      const launching = state.travelled < LAUNCH;
      state.hold = Math.max(0, state.hold - dt);
      if (launching) want = state.hold > 0 ? 0 : level.base + 7;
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
      // Which way the cars face: backwards for the launch, then wherever the stick points
      // (a quarter turn left or right), plus one whole spin after each time jump.
      const facing = launching ? Math.PI : -state.lean * (Math.PI / 2);
      state.face += (facing - state.face) * Math.min(1, dt * (launching ? 8 : 4.5));
      state.spin = Math.max(0, state.spin - dt * 0.9);
      const eased = state.spin * state.spin * (3 - 2 * state.spin);
      state.yaw = state.face + eased * Math.PI * 2;
      if (!state.music) {
        state.music = true;
        audio.setParade(true); // the upbeat tune with drums
      }
      place();
      if (tap) burst(cars[0].position.x, cars[0].position.y + 2.4, cars[0].position.z, 16, { speed: 3, size: 0.3, span: 0.8 });

      // Lanterns: the wand lights the one the carts are passing under.
      const reach = Math.max(2.6, state.speed * 0.24);
      lanterns.forEach((lantern, i) => {
        if (!lantern.used || lantern.lit || !wave || Math.abs(wrap(lantern.s - here)) > reach) return;
        lantern.lit = true;
        showLantern(lantern, i);
        state.points += 2;
        state.speed += 4.5; // a whoosh of speed through the ring
        state.spin = 1; // ...and one whole spin
        audio.sparkle();
        audio.whoosh();
        burst(lantern.glass.position.x, lantern.y, lantern.glass.position.z, 30, { speed: 4.5, size: 0.4, span: 0.9, color: new THREE.Color('#ffd27a') });
      });
      gems.forEach((gem, i) => {
        if (!gem.used) return;
        const gap = wrap(gem.s - here);
        if (gem.live) {
          gem.mesh.rotation.y += dt * 2.4;
          if (Math.abs(gap) < 2.4 && state.lean * gem.side > 0.5 && !launching) {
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
        // Everyone faces the way their car faces.
        nose.set(0, 0, 1).applyQuaternion(car.quaternion);
        person.heading = Math.atan2(nose.x, nose.z);
        person.root.rotation.y = person.heading;
      });
    },

    // Behind the cars and not far above them, looking well ahead and a little up, so the
    // planets fill the view. For the backwards launch the riders are facing this way, so
    // the camera comes in closer to see their faces.
    view(t, ctx, position, look) {
      const k = Math.min(1, Math.max(0, (state.travelled - (LAUNCH - 10)) / 14));
      const out = k * k * (3 - 2 * k); // 0 during the launch, 1 after it
      track.frame(state.s - 11, f);
      position.copy(f.position);
      position.y += 5.4 - 1.6 * out; // higher for the launch, to see over the back cars to the girls in front
      track.frame(state.s - 2 + 11 * out, f);
      look.copy(f.position);
      look.y += 1.0 + 2.1 * out;
    },

    end({ people, night, audio }) {
      if (audio && state.music) audio.setParade(false);
      state.music = false;
      stars.setStrength(0);
      space.visible = false;
      haze.visible = false;
      state.yaw = 0;
      people.forEach((person) => person.sit(false));
      gemGlow.setStrength(0);
      gems.forEach((gem, i) => setGem(gem, i, false));
      lanterns.forEach((lantern, i) => {
        lantern.used = false;
        showLantern(lantern, i);
      });
      if (keeper.level().night && night) night(false);
      state.s = STATION;
      place(0);
    },
  };
}
