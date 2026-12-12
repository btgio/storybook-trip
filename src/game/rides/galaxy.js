// Galaxy Coaster: a string of rocket cars on a glowing track through a little
// cosmos of planets in Tomorrowland. It always runs at night. Lean the stick
// toward a cosmic gem as the rockets pass to scoop it up, and tap the wand
// inside a star-gate to light it and get a whoosh of speed.
//
// Three levels, each faster than the last; every ride earns a medal.
// It shares its shape with the Sparkle Mine Train (rides/mine.js): this file
// began as a copy of that one. See carousel.js for what a ride must provide.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

// Round the loop: [x, height, z]. Station, lift hill round the north side,
// the drop on the west, then east through the canyon and back.
// (kept east of x = 63: the Spinning Teacups are just to the west)
const LOOP = [
  [64.5, 1.0, -58], [64.5, 1.0, -68], [65.8, 2.8, -76.5], [69.9, 5.6, -83], [76.2, 8.2, -86.5], [83.4, 9.4, -84.5], [89.2, 8.2, -78], [92.0, 5.4, -70], [91.0, 2.8, -62], [87.0, 1.5, -56], [80.7, 1.2, -54], [73.5, 1.2, -54.5], [67.7, 1.1, -53.5], [64.8, 1.0, -54.5],
];
const CARS = 3;
const GAP = 2.5; // metres between carts
const STATION = 6; // where the front cart waits, metres along the track
const LEVELS = [
  { name: 'Star Hop', icon: '⭐', laps: 2, base: 5, gain: 1.2, climb: 4.4, spacing: 7.5, run: 1, swap: 7.5, lanterns: 3, night: true },
  { name: 'Comet Chase', icon: '☄️', laps: 2, base: 6.4, gain: 1.35, climb: 5.4, spacing: 6, run: 2, swap: 8.5, lanterns: 5, night: true },
  { name: 'Hyperspace', icon: '🚀', laps: 3, base: 7.4, gain: 1.5, climb: 6.4, spacing: 5, run: 3, swap: 9.5, lanterns: 7, night: true },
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

function makeCart(index) {
  const cart = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: index % 2 ? '#e3e9f5' : '#f6f8fd' }); // (a rocket's hull, where the mine cart has planks)
  const iron = new THREE.MeshLambertMaterial({ color: '#35c8f0', emissive: '#1a7fb0', emissiveIntensity: 0.6 });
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
    // A nose cone and a headlamp to lead the way.
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 12), new THREE.MeshLambertMaterial({ color: '#ff5f8f' }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.9, 1.9);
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

export function createGalaxy({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#35e0ff', tie: '#c8d2e6', post: '#e9eef8' });
  const gate = { x: 61.9, z: -63 };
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

  // ---- a little cosmos inside the loop: planets, a ringed one, and soft pink asteroids ----
  const random = seeded(23);
  const tones = GEM_TONES.map((tone) => new THREE.Color(tone));
  const cosmos = new THREE.Group();
  const worlds = [
    [76.2, 8.5, -70, 2.8, '#ff9f5a'], [82.5, 5.5, -63, 1.7, '#7fd8ff'], [72.6, 5, -62, 1.4, '#b6ff6a'],
    [79.8, 11.5, -76, 1.9, '#c48fff'], [85.2, 4.2, -72, 1.2, '#ffd86a'],
  ];
  const planetGlow = makeGlow(worlds.length, { twinkle: 0.2, speed: 1, strength: 0.7 });
  worlds.forEach(([x, y, z, r, tone], i) => {
    const planet = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.45 }));
    planet.position.set(x, y, z);
    cosmos.add(planet);
    if (i === 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, 0.22, 6, 32), new THREE.MeshLambertMaterial({ color: '#fff0c4', emissive: '#fff0c4', emissiveIntensity: 0.5 }));
      ring.position.copy(planet.position);
      ring.rotation.set(1.25, 0.3, 0);
      ring.scale.z = 0.3;
      cosmos.add(ring);
    }
    const c = new THREE.Color(tone);
    planetGlow.position.setXYZ(i, x, y, z);
    planetGlow.color.setXYZ(i, c.r, c.g, c.b);
    planetGlow.size.setX(i, r * 7);
    planetGlow.phase.setX(i, i * 0.3);
  });
  for (let i = 0; i < 9; i += 1) {
    const x = 68 + random() * 18;
    const z = -80 + random() * 22;
    if (nearestRail(x, z).distance < 4 || !inside(x, z)) continue;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.9 + random() * 0.7, 10, 8), new THREE.MeshLambertMaterial({ color: i % 2 ? '#ffd0e4' : '#ffffff' }));
    puff.scale.y = 0.7;
    puff.position.set(x, 0.5, z);
    puff.castShadow = true;
    cosmos.add(puff);
    world.colliders.push({ x, z, r: 1 });
  }
  scene.add(mergeInside(cosmos), planetGlow.points);

  // ---- the station: a plank platform, timber posts and a name board ----
  const timber = new THREE.MeshLambertMaterial({ color: '#c8d2e6' });
  const station = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 9), new THREE.MeshLambertMaterial({ color: '#e9eef8' }));
  platform.position.set(62.7, 0.25, -63);
  platform.receiveShadow = true;
  station.add(platform);
  for (const z of [-59, -67]) {
    for (const x of [61.7, 66.1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), timber);
      pole.position.set(x, 2.3, z);
      pole.castShadow = true;
      station.add(pole);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 0.22), timber);
    beam.position.set(63.9, 4.6, z);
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

  const keeper = levelKeeper('omft.galaxy', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'gems and gates' });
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
    id: 'galaxy',
    name: 'Galaxy Coaster',
    icon: '🚀',
    gate,
    exit: { x: gate.x - 1.6, z: gate.z, yaw: Math.PI / 2 },
    seconds: 190, // a safety net; the ride really ends after its laps
    hint: 'Lean to scoop the cosmic gems, and tap your wand inside a star-gate to boost!',
    score: () => `🌠 ${state.points}`,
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
      Object.assign(state, { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, travelled: 0, done: false, wasHigh: false });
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
      state.s = STATION;
      place(0);
    },
  };
}
