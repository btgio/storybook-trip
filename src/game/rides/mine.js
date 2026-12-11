// Sparkle Mine Train: a string of mine carts that climbs round a rocky hill,
// swoops down and rattles through a canyon full of glowing gems. Lean the
// stick toward a gem as the carts pass to scoop it up. From level 2, lanterns
// hang over the track to light with the wand; once lit they stay lit.
//
// Three levels, each faster than the last; every ride earns a medal.
// See carousel.js for what a ride must provide, and track.js for the rails.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

// Round the loop: [x, height, z]. Station, lift hill round the north side,
// the drop on the west, then east through the canyon and back.
const LOOP = [
  [-24, 1.0, -110], [-24, 1.0, -118], [-25.5, 2.6, -125], [-30, 5.2, -130], [-37, 7.6, -132.5],
  [-45, 8.4, -131.5], [-52, 7.2, -127], [-55, 4.6, -120], [-54, 2.2, -114], [-49.5, 1.3, -111.5],
  [-43, 1.2, -113], [-36, 1.2, -114.5], [-31.5, 1.1, -110.5], [-27.5, 1.0, -105.5], [-24.3, 1.0, -106.5],
];
const CARS = 3;
const GAP = 2.5; // metres between carts
const STATION = 6; // where the front cart waits, metres along the track
const LEVELS = [
  { name: 'Gem Canyon', icon: '💎', laps: 2, base: 4.8, gain: 1.2, climb: 4.2, spacing: 7.5, run: 1, swap: 7.5, lanterns: 0 },
  { name: 'Lantern Run', icon: '🏮', laps: 2, base: 6.2, gain: 1.35, climb: 5.2, spacing: 6, run: 2, swap: 8.5, lanterns: 4 },
  { name: 'Crystal Night', icon: '🌙', laps: 3, base: 7.2, gain: 1.5, climb: 6.2, spacing: 5, run: 3, swap: 9.5, lanterns: 7, night: true },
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
  const wood = new THREE.MeshLambertMaterial({ color: index % 2 ? '#b9794a' : '#a86a3e' });
  const iron = new THREE.MeshLambertMaterial({ color: '#4a4f5c' });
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
    // A headlamp to lead the way.
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff0b0' }));
    lamp.position.set(0, 1.1, 1.26);
    cart.add(lamp);
  }
  cart.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(cart);
}

export function createMine({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#6b6f7c', tie: '#7a5234', post: '#8a5a3a' });
  const gate = { x: -20.6, z: -113.5 };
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

  // ---- the rocky hill, the canyon walls and their gems ----
  const random = seeded(77);
  const hill = new THREE.Group();
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMats = ['#c08a5e', '#a9744e', '#d19c70'].map((color) => new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const rocks = [];
  for (let tries = 0; tries < 420 && rocks.length < 64; tries += 1) {
    const x = -59 + random() * 34;
    const z = -136 + random() * 31;
    const r = 1.3 + random() * 2.3;
    const { distance } = nearestRail(x, z);
    const within = inside(x, z);
    // Inside the loop is all hill; outside, only a wall along the canyon's far side and a few round the back.
    const outsideWall = !within && distance < r + 5.5 && ((z > -110.5 && x < -31) || (x < -52 && z < -112) || (z < -131 && x < -30));
    if (distance < r + 2.7 || !(within || outsideWall)) continue;
    if (rocks.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.45)) continue;
    const tall = within ? 0.9 + Math.min(1, Math.max(0, (distance - 3.5) / 7)) * 1.5 : 0.8 + random() * 0.4;
    const rock = new THREE.Mesh(rockGeo, rockMats[rocks.length % rockMats.length]);
    rock.scale.set(r, r * tall, r * (0.85 + random() * 0.3));
    rock.position.set(x, r * tall * 0.32, z);
    rock.rotation.set(random() * 0.5, random() * 6.28, random() * 0.5);
    rock.castShadow = true;
    rock.receiveShadow = true;
    hill.add(rock);
    rocks.push({ x, z, r, tall });
    world.colliders.push({ x, z, r: r * 0.8 });
  }
  scene.add(mergeInside(hill));

  // Gems poking out of the rocks, on the side that faces the rails.
  const sparkle = [];
  for (const rock of rocks) {
    const { distance, at } = nearestRail(rock.x, rock.z);
    if (distance > rock.r + 7 || random() < 0.25) continue;
    const dx = (at.x - rock.x) / distance;
    const dz = (at.z - rock.z) / distance;
    const turn = (random() - 0.5) * 1.2;
    const cx = dx * Math.cos(turn) - dz * Math.sin(turn);
    const cz = dx * Math.sin(turn) + dz * Math.cos(turn);
    sparkle.push({ x: rock.x + cx * rock.r * 0.86, y: 0.4 + random() * rock.r * rock.tall * 0.7, z: rock.z + cz * rock.r * 0.86, size: 0.28 + random() * 0.3 });
  }
  const tones = GEM_TONES.map((tone) => new THREE.Color(tone));
  const sparkleMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshPhongMaterial({ shininess: 120, specular: '#ffffff', emissive: '#40304a', flatShading: true }), Math.max(1, sparkle.length));
  const sparkleGlow = makeGlow(Math.max(1, sparkle.length), { twinkle: 0.8, speed: 2.4, star: 1, strength: 0.9 });
  const dummy = new THREE.Object3D();
  sparkle.forEach((gem, i) => {
    dummy.position.set(gem.x, gem.y, gem.z);
    dummy.rotation.set(random() * 3, random() * 3, random() * 3);
    dummy.scale.set(gem.size, gem.size * 1.5, gem.size);
    dummy.updateMatrix();
    sparkleMesh.setMatrixAt(i, dummy.matrix);
    const tone = tones[i % tones.length];
    sparkleMesh.setColorAt(i, tone);
    sparkleGlow.position.setXYZ(i, gem.x, gem.y, gem.z);
    sparkleGlow.color.setXYZ(i, tone.r, tone.g, tone.b);
    sparkleGlow.size.setX(i, 1.6 + gem.size * 2);
    sparkleGlow.phase.setX(i, random());
  });
  scene.add(sparkleMesh, sparkleGlow.points);

  // ---- the station: a plank platform, timber posts and a name board ----
  const timber = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const station = new THREE.Group();
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 9), new THREE.MeshLambertMaterial({ color: '#c79a66' }));
  platform.position.set(-22.2, 0.25, -113.5);
  platform.receiveShadow = true;
  station.add(platform);
  for (const z of [-109.5, -117.5]) {
    for (const x of [-21.2, -25.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), timber);
      pole.position.set(x, 2.3, z);
      pole.castShadow = true;
      station.add(pole);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 0.22), timber);
    beam.position.set(-23.4, 4.6, z);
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
  const posts = new THREE.Group();
  const lanterns = lanternSpots.map((s, i) => {
    track.frame(s, f);
    const side = i % 2 ? 1 : -1;
    const top = f.position.y + 3.9;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, top, 6), timber);
    post.position.copy(f.position).addScaledVector(f.right, side * 1.9);
    post.position.y = top / 2;
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), timber);
    arm.position.copy(f.position).addScaledVector(f.right, side * 0.95);
    arm.position.y = top - 0.1;
    arm.rotation.y = Math.atan2(-f.right.z, f.right.x);
    posts.add(post, arm);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 8), new THREE.MeshBasicMaterial({ color: '#7d8799' }));
    glass.position.set(f.position.x, top - 0.5, f.position.z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 8), timber);
    cap.position.y = 0.36;
    glass.add(cap);
    scene.add(glass);
    return { s, glass, lit: false, used: false, y: top - 0.5 };
  });
  scene.add(mergeInside(posts));
  const lampGlow = makeGlow(MAX_LANTERNS, { twinkle: 0.5, speed: 4, strength: 1 });
  lanterns.forEach((lantern, i) => {
    lampGlow.position.setXYZ(i, lantern.glass.position.x, lantern.y, lantern.glass.position.z);
    lampGlow.phase.setX(i, i * 0.23);
  });
  scene.add(lampGlow.points);
  // Lit lanterns are warm gold; ones waiting for the wand twinkle white; the rest glow softly.
  const showLantern = (lantern, i) => {
    const waiting = lantern.used && !lantern.lit;
    lantern.glass.material.color.set(waiting ? '#aab4c8' : '#ffd27a');
    if (waiting) lampGlow.color.setXYZ(i, 0.8, 0.9, 1);
    else lampGlow.color.setXYZ(i, 1, 0.75, 0.3);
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

  const keeper = levelKeeper('omft.mine', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'gems' });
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
    id: 'mine',
    name: 'Sparkle Mine Train',
    icon: '💎',
    gate,
    exit: { x: gate.x + 1.6, z: gate.z, yaw: -Math.PI / 2 },
    seconds: 190, // a safety net; the ride really ends after its laps
    get hint() {
      return keeper.level().lanterns ? 'Lean to scoop gems, and light the lanterns with your wand!' : 'Lean left and right to scoop up the gems!';
    },
    score: () => `💎 ${state.points}`,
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
        audio.sparkle();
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
