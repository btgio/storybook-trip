// Hang-Glider World Flight: the family hangs under a rainbow glider and flies
// a wide circle over Epcot's lagoon and all eleven countries. Steer with the
// stick (left, right, up and down) to fly through the breeze clouds, which
// pop with a chime. Three levels; the last is a night flight with fireworks
// over the lagoon. Nothing can go wrong: a missed cloud is just a missed cloud.
// See carousel.js for what a ride must provide.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { EPCOT, roundLagoon } from '../layout.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// Round the flight: [degrees round the lagoon, metres from its middle, height].
const ROUTE = [
  [340, 41, 2], [8, 42, 8], [38, 46, 15], [75, 51, 23], [115, 49, 27], [150, 48, 25], [185, 51, 24],
  [220, 48, 29], [255, 45, 24], [290, 40, 17], [316, 36, 9],
];
const LEVELS = [
  { name: 'Morning Breeze', icon: '🌤️', laps: 2, speed: 9, spacing: 22, wide: 0.62 },
  { name: 'Windy World', icon: '🌍', laps: 2, speed: 11.5, spacing: 17, wide: 0.8 },
  { name: 'Fireworks Night', icon: '🎆', laps: 3, speed: 13, spacing: 15, wide: 1, night: true },
];
const MAX_CLOUDS = 20;
const SIDE = 5; // how far the glider can slip to either side of its route
const LIFT = 3.6; // ...and above or below it
// The breezes: pine, ocean and citrus.
const BREEZES = ['#bff0c8', '#bfe6ff', '#fff0a8'];
const SHOW = ['#ff5fa2', '#35d0f0', '#ffcf3a', '#b77bff', '#5fe08a', '#ff8f4a'];

function makeGlider() {
  const glider = new THREE.Group();
  // The wing: five bright stripes fanning back from the nose.
  const stripes = ['#ff5f6d', '#ffb347', '#ffe66d', '#5fd68a', '#4aa8ff'];
  stripes.forEach((color, i) => {
    for (const side of [-1, 1]) {
      const a = (i / stripes.length) * 4.2;
      const b = ((i + 1) / stripes.length) * 4.2;
      const geometry = new THREE.BufferGeometry();
      // nose, then two points along the trailing edge
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 2.2, side * a, 0.15 + a * 0.06, -1.2 - a * 0.25, side * b, 0.15 + b * 0.06, -1.2 - b * 0.25], 3));
      geometry.computeVertexNormals();
      glider.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
    }
  });
  const pole = new THREE.MeshLambertMaterial({ color: '#e9e2d6' });
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), pole);
  keel.rotation.x = Math.PI / 2;
  keel.position.set(0, 0.36, 0.4);
  glider.add(keel);
  // The bench the family sits on, hung from the wing by four lines.
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 0.7), new THREE.MeshLambertMaterial({ color: '#c79a66' }));
  bench.position.set(0, -1.9, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.1), new THREE.MeshLambertMaterial({ color: '#ff8fb8' }));
  back.position.set(0, -1.6, -0.38);
  glider.add(bench, back);
  for (const x of [-1.7, 1.7]) {
    for (const z of [-0.3, 0.3]) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), pole);
      line.position.set(x * 0.8, -0.8, z);
      line.rotation.z = x > 0 ? 0.3 : -0.3;
      glider.add(line);
    }
  }
  glider.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(glider);
}

export function createGlider({ scene }) {
  const curve = new THREE.CatmullRomCurve3(
    ROUTE.map(([turn, distance, height]) => {
      const spot = roundLagoon(turn, distance);
      return new THREE.Vector3(spot.x, height, spot.z);
    }),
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

  // The launch pad sits under the lowest point of the route.
  frame(0, f);
  const pad = { x: f.position.x, z: f.position.z };
  const stand = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.4, 20), new THREE.MeshLambertMaterial({ color: '#e9e2d6' }));
  deck.position.y = 0.2;
  deck.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.16, 8, 28), new THREE.MeshLambertMaterial({ color: '#4aa8ff' }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.42;
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5, 10), new THREE.MeshLambertMaterial({ color: '#ff8f4a' }));
  sock.rotation.z = Math.PI / 2;
  sock.position.set(-2.4, 4.3, -2.6);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 6), new THREE.MeshLambertMaterial({ color: '#e9e2d6' }));
  mast.position.set(-3.1, 2.2, -2.6);
  stand.add(deck, ring, sock, mast);
  stand.position.set(pad.x, 0, pad.z);
  scene.add(mergeInside(stand));
  const toLagoon = { x: EPCOT.x - pad.x, z: EPCOT.z - pad.z };
  const reach = Math.hypot(toLagoon.x, toLagoon.z);
  const gate = { x: pad.x + (toLagoon.x / reach) * 4.6, z: pad.z + (toLagoon.z / reach) * 4.6 };
  const marker = rideMarker(scene, gate);

  const glider = makeGlider();
  scene.add(glider);

  // ---- breeze clouds to fly through ----
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  const clouds = [];
  for (let i = 0; i < MAX_CLOUDS; i += 1) {
    const tone = new THREE.Color(BREEZES[i % BREEZES.length]);
    const material = new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    const cloud = new THREE.Group();
    for (const [x, y, z, r] of [[0, 0, 0, 1.25], [1.1, -0.2, 0.2, 0.9], [-1.1, -0.15, -0.2, 0.95], [0.3, 0.6, 0, 0.8]]) {
      const puff = new THREE.Mesh(puffGeo, material);
      puff.position.set(x, y, z);
      puff.scale.setScalar(r);
      cloud.add(puff);
    }
    cloud.visible = false;
    scene.add(cloud);
    clouds.push({ mesh: cloud, s: 0, live: false, used: false, tone });
  }
  const cloudGlow = makeGlow(MAX_CLOUDS, { twinkle: 0.3, speed: 2, strength: 0 });
  clouds.forEach((cloud, i) => {
    cloudGlow.color.setXYZ(i, cloud.tone.r, cloud.tone.g, cloud.tone.b);
    cloudGlow.size.setX(i, 0);
    cloudGlow.phase.setX(i, i * 0.17);
  });
  scene.add(cloudGlow.points);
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

  const keeper = levelKeeper('omft.glider', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'clouds', goldenNote: 'Gold on every level!' });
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
  const SEATS = [0.45, 1.35, -1.35, -0.45]; // the girls in the middle, a grown-up at each end

  return {
    id: 'glider',
    name: 'Hang-Glider World Flight',
    icon: '🪂',
    gate,
    exit: { x: gate.x + (toLagoon.x / reach) * 1.8, z: gate.z + (toLagoon.z / reach) * 1.8, yaw: Math.atan2(-toLagoon.x, -toLagoon.z) },
    seconds: 150, // a safety net; the flight really ends after its laps
    hint: 'Steer left, right, up and down to fly through the breeze clouds!',
    score: () => `☁️ ${state.points}`,
    summary: () => (state.points === 1 ? 'You popped 1 cloud!' : `You popped ${state.points} clouds!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding) {
      marker.idle(time, riding);
      if (!riding) {
        // Waiting on its pad, rocking a little in the breeze.
        glider.position.y = 2.3 + 2 + Math.sin(time * 1.4) * 0.05;
        glider.rotation.z = Math.sin(time * 1.1) * 0.03;
      }
    },

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: 0, across: 0, lift: 0, steer: 0, climb: 0, speed: 0, points: 0, travelled: 0, done: false, show: 0 });
      cloudGlow.setStrength(0.7);
      state.possible = layOut(level);
      if (level.night && night) night(true);
    },

    update(dt, t, { people, move, audio, burst }) {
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

      // The night flight has fireworks over the lagoon.
      if (level.night) {
        state.show -= dt;
        if (state.show <= 0) {
          state.show = 1.1 + Math.random() * 0.9;
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 16;
          burst(EPCOT.x + Math.cos(a) * r, 26 + Math.random() * 14, EPCOT.z + Math.sin(a) * r, 70, { speed: 9, size: 0.9, span: 1.6, up: 0.5, color: new THREE.Color(SHOW[Math.floor(Math.random() * SHOW.length)]) });
          audio.sparkle();
        }
      }

      const heading = Math.atan2(f.forward.x, f.forward.z);
      people.forEach((person, i) => {
        const s = person.height / 2.2;
        seat.set(SEATS[i % SEATS.length], -1.45 - 0.42 * s, 0.05).applyQuaternion(glider.quaternion).add(glider.position);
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

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      cloudGlow.setStrength(0);
      clouds.forEach((cloud, i) => setCloud(cloud, i, false));
      if (keeper.level().night && night) night(false);
      state.s = 0;
      state.across = 0;
      state.lift = 0;
      placeGlider(0);
    },
  };
}
