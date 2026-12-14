// Test Track: a car ride in Epcot, west of the entrance. Behind a sleek silver
// front with a blue neon stripe, the family drives a shiny little test car round
// a testing hall at speed: three lanes of road, blue design stars to gather by
// steering, and orange cones that just bounce out of the way with a boing. On
// the last straight of every lap the car does its speed test: WHOOSH! Built
// under the park, behind the soft fade, from the kitchen ride's shape
// (rides/kitchen.js). The real ride's name, as plain text.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, west of Epcot's entrance; the testing hall deep under it.
export const TRACK = { x: -46, z: 370 };
const K = { x: -46, y: -420, z: 370 };
// Round the hall: [x, z] from the middle. A long straight on the south side for the speed test.
const PATH = [[-24, -12], [-8, -15], [8, -15], [24, -12], [29, -2], [24, 8], [12, 6], [4, 13], [-8, 13], [-22, 10], [-29, 0]];
const LANE = 1.8; // metres between lanes
const START = 1; // where the cart waits, metres along the path
const LEVELS = [
  { name: 'Test Drive', icon: '🚗', laps: 2, speed: 7, spacing: 5, run: 4, rollers: 3 },
  { name: 'Twisty Course', icon: '🛞', laps: 2, speed: 8.4, spacing: 4.6, run: 3, rollers: 5 },
  { name: 'Speed Test', icon: '⚡', laps: 3, speed: 9.6, spacing: 4.2, run: 3, rollers: 7 },
];
const MAX_STARS = 30;
const MAX_ROLLERS = 7;

function texture(draw, w, h, repeat = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repeat);
  return map;
}

// The test car: a shiny low car with four seats, a windscreen and a blue stripe.
function makeCart() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color: '#e8475c', shininess: 80, specular: '#ffffff' });
  const stripe = new THREE.MeshLambertMaterial({ color: '#35c8f0', emissive: '#1a7fb0', emissiveIntensity: 0.6 });
  const black = new THREE.MeshLambertMaterial({ color: '#2a2a32' });
  const glass = new THREE.MeshLambertMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 3.6), paint);
  body.position.y = 0.55;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2, 0.4, 0.8), paint);
  nose.position.set(0, 0.45, 2.1);
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.12, 3.64), stripe);
  band.position.y = 0.7;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.08), glass);
  screen.position.set(0, 1.05, 0.95);
  screen.rotation.x = -0.4;
  car.add(body, nose, band, screen);
  for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.2], [1, -1.2]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16), black);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.38, z);
    car.add(w);
  }
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(car);
}

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.22 : 0.5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  geometry.center();
  return geometry;
}

export function createTestTrack({ scene, world }) {
  // ---- the front: a sleek silver building with a blue neon stripe, facing the plaza ----
  const front = new THREE.Group();
  const silver = new THREE.MeshPhongMaterial({ color: '#dfe5ee', shininess: 60, specular: '#ffffff' });
  const neon = new THREE.MeshLambertMaterial({ color: '#35c8f0', emissive: '#1a8fc0', emissiveIntensity: 0.9 });
  const part = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  part(new THREE.BoxGeometry(12, 5, 4), silver, 0, 2.5, 0);
  part(new THREE.CylinderGeometry(2.2, 2.2, 12.4, 24, 1, false, 0, Math.PI), silver, 0, 5, 0).rotation.z = Math.PI / 2;
  part(new THREE.BoxGeometry(12.2, 0.3, 4.2), neon, 0, 3.6, 0);
  part(new THREE.BoxGeometry(3, 2.8, 0.2), new THREE.MeshLambertMaterial({ color: '#2a2f45' }), 0, 1.4, 2.05);
  // A loop of test road sweeping out of the roof.
  const loop = part(new THREE.TorusGeometry(3.2, 0.3, 8, 32, Math.PI * 1.2), new THREE.MeshLambertMaterial({ color: '#5a6a8a' }), 3.2, 5.8, 0);
  loop.rotation.z = -0.3;
  front.position.set(TRACK.x, 0, TRACK.z);
  front.rotation.y = Math.PI / 2; // facing east, toward the entrance plaza
  mergeInside(front, [], true);
  scene.add(front);
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: TRACK.x, z: TRACK.z + i * 2.4, r: 2.2 });
  const gate = { x: TRACK.x + 4.6, z: TRACK.z };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Test Track', { width: 4.6, height: 3.6, color: '#3b6fd6' });
  sign.position.set(gate.x + 0.6, 0, TRACK.z - 6);
  sign.rotation.y = Math.PI / 2;
  scene.add(sign);
  world.colliders.push({ x: sign.position.x, z: sign.position.z - 2.3, r: 0.3 }, { x: sign.position.x, z: sign.position.z + 2.3, r: 0.3 });

  // ---- the giant kitchen (drawn only while the ride is on) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const room = new THREE.Group();
  room.position.set(K.x, K.y, K.z);
  const flat = (color, options) => new THREE.MeshLambertMaterial({ color, ...options });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  };
  const W = 36;
  const D = 22;
  const H = 18;
  put(new THREE.BoxGeometry(W * 2, 0.4, D * 2), flat('#3a4256'), 0, -0.2, 0);
  for (const [x, z, w, d] of [[0, -D, W * 2, 0.5], [0, D, W * 2, 0.5], [-W, 0, 0.5, D * 2], [W, 0, 0.5, D * 2]]) put(new THREE.BoxGeometry(w, H, d), flat('#1e2a44'), x, H / 2, z);
  put(new THREE.BoxGeometry(W * 2, 0.5, D * 2), flat('#141c30'), 0, H, 0);
  // Neon strips along the walls, test rigs and stacks of tyres.
  for (const z of [-D + 0.4, D - 0.4]) for (const y of [3, 6]) put(new THREE.BoxGeometry(W * 2 - 2, 0.2, 0.1), flat(y === 3 ? '#35c8f0' : '#ff5fa2', { emissive: y === 3 ? '#1a8fc0' : '#c03a7a', emissiveIntensity: 0.9 }), 0, y, z);
  for (const [x, z] of [[-30, -18], [30, 18], [-30, 18], [30, -18], [0, 0]]) {
    for (let k = 0; k < 4; k += 1) put(new THREE.TorusGeometry(0.8, 0.35, 8, 16), flat('#2a2a32'), x, 0.35 + k * 0.7, z).rotation.x = Math.PI / 2;
  }
  put(new THREE.BoxGeometry(6, 3, 4), flat('#dfe5ee'), -2, 1.5, 1); // a test rig in the middle
  put(new THREE.BoxGeometry(6.2, 0.3, 4.2), flat('#35c8f0', { emissive: '#1a8fc0', emissiveIntensity: 0.8 }), -2, 3.1, 1);
  room.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
  inside.add(mergeInside(room));
  // Bright lamps overhead.
  const lights = makeGlow(10, { twinkle: 0.1, speed: 1, strength: 0.8 });
  for (let i = 0; i < 10; i += 1) {
    lights.position.setXYZ(i, K.x - 30 + (i % 5) * 15, K.y + 16, K.z + (i < 5 ? -10 : 10));
    lights.color.setXYZ(i, 0.8, 0.9, 1);
    lights.size.setX(i, 6);
    lights.phase.setX(i, i * 0.2);
  }
  inside.add(lights.points);

  // ---- the path round the floor ----
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(K.x + x, K.y, K.z + z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const frame = (s, out = f) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, out.position);
    curve.getTangentAt(u, out.forward);
    out.right.crossVectors(out.forward, UP).normalize();
    return out;
  };
  // A runner rug along the way, so she can see the three lanes.
  {
    const rug = texture((g, w, h) => {
      g.fillStyle = '#4a4f5c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 3, h);
      g.fillRect(w - 3, 0, 3, h);
      g.fillStyle = '#ffe066';
      for (const x of [w / 3, (2 * w) / 3]) for (let y = 0; y < h; y += 16) g.fillRect(x - 1, y, 2, 8);
    }, 64, 64, [1, Math.round(length / 3)]);
    const steps = 200;
    const positions = [];
    const uvs = [];
    const index = [];
    for (let i = 0; i <= steps; i += 1) {
      frame((i / steps) * length);
      for (const side of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, side * LANE * 1.65);
        positions.push(p.x, p.y + 0.02, p.z);
        uvs.push(side < 0 ? 0 : 1, i / steps);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: rug, side: THREE.DoubleSide })));
  }

  // ---- the test car ----
  const cart = makeCart();
  inside.add(cart);

  // ---- cheese stars to gather ----
  const starGeo = starShape();
  const starMat = new THREE.MeshPhongMaterial({ color: '#5fd0ff', emissive: '#1a7fb0', emissiveIntensity: 0.6, shininess: 90, specular: '#ffffff' });
  const stars = [];
  for (let i = 0; i < MAX_STARS; i += 1) {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.visible = false;
    inside.add(mesh);
    stars.push({ mesh, s: 0, lane: 0, live: false, used: false });
  }
  const starGlow = makeGlow(MAX_STARS, { twinkle: 0.4, speed: 3, strength: 0 });
  stars.forEach((star, i) => {
    starGlow.color.setXYZ(i, 0.5, 0.85, 1);
    starGlow.size.setX(i, 0);
    starGlow.phase.setX(i, i * 0.13);
  });
  inside.add(starGlow.points);
  const setStar = (star, i, on) => {
    star.live = on;
    star.mesh.visible = on;
    starGlow.size.setX(i, on ? 2.2 : 0);
    starGlow.size.needsUpdate = true;
  };

  // ---- traffic cones on the road ----
  const coneGeo = new THREE.ConeGeometry(0.55, 1.3, 14);
  const coneMat = new THREE.MeshLambertMaterial({ color: '#ff8a3c' });
  const tomatoGeo = new THREE.SphereGeometry(0.75, 16, 12);
  const tomatoMat = new THREE.MeshLambertMaterial({ color: '#e8463c' });
  const leafMat = new THREE.MeshLambertMaterial({ color: '#4aa34a' });
  const corkGeo = new THREE.CylinderGeometry(0.5, 0.42, 1.1, 14);
  const corkMat = new THREE.MeshLambertMaterial({ color: '#c99a62' });
  const rollers = [];
  for (let i = 0; i < MAX_ROLLERS; i += 1) {
    const group = new THREE.Group();
    const tomato = false; // (traffic cones, which stand still and wait)
    const body = new THREE.Mesh(coneGeo, coneMat);
    body.position.y = 0.1;
    group.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.4, 0.16, 14), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    band.position.y = 0.15;
    group.add(band);
    if (tomato) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.25, 5), leafMat);
      leaf.position.y = 0.75;
      leaf.rotation.x = Math.PI;
      group.add(leaf);
    }
    group.visible = false;
    inside.add(group);
    rollers.push({ group, body, tomato, s: 0, home: 0, lane: 0, used: false, state: 'wait', since: 0, spin: 0 });
  }

  const keeper = levelKeeper('omft.testtrack', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'design stars' });
  const state = { s: START, speed: 0, lane: 0, travelled: 0, points: 0, possible: 1, done: false, wobble: 0, auto: false, caught: 0 };

  const laneX = (lane) => lane * LANE;
  function layOut(level) {
    // Stars come in runs along one lane, then the run moves over a lane.
    const order = [1, 0, -1, 1, -1, 0, 1, -1];
    let s = START + 10;
    let run = 0;
    let which = 0;
    let perLap = 0;
    const last = length + START - 6;
    stars.forEach((star, i) => {
      star.used = s < last;
      if (star.used) {
        star.s = s % length;
        star.lane = order[which % order.length];
        frame(star.s);
        star.mesh.position.copy(f.position).addScaledVector(f.right, laneX(star.lane));
        star.mesh.position.y += 1.3;
        starGlow.position.setXYZ(i, star.mesh.position.x, star.mesh.position.y, star.mesh.position.z);
        perLap += 1;
        run += 1;
        if (run >= level.run) {
          run = 0;
          which += 1;
          s += level.spacing * 1.8;
        } else {
          s += level.spacing;
        }
      }
      setStar(star, i, star.used);
    });
    starGlow.position.needsUpdate = true;
    // Rollers wait in a lane next to a run of stars, and roll toward the cart as it comes.
    rollers.forEach((roller, i) => {
      roller.used = i < level.rollers;
      roller.group.visible = false;
      roller.state = 'wait';
      if (!roller.used) return;
      roller.home = (START + 22 + ((i + 0.5) / level.rollers) * (length - 30)) % length;
      const near = stars.filter((star) => star.used).reduce((best, star) => (Math.abs(star.s - roller.home) < Math.abs(best.s - roller.home) ? star : best), stars[0]);
      roller.lane = near.lane === 0 ? (i % 2 ? 1 : -1) : 0;
    });
    return perLap * level.laps;
  }

  const wrap = (gap) => (gap > length / 2 ? gap - length : gap < -length / 2 ? gap + length : gap);
  const seat = new THREE.Vector3();
  const SEATS = [[-0.42, 0.25], [0.42, 0.25], [-0.42, -0.75], [0.42, -0.75]];

  function placeCart() {
    frame(state.s);
    cart.position.copy(f.position).addScaledVector(f.right, laneX(state.lane));
    cart.rotation.set(0, Math.atan2(f.forward.x, f.forward.z) + Math.sin(state.wobble * 18) * state.wobble * 0.8 - state.laneSpeed * 0.08, 0);
  }
  state.laneSpeed = 0;
  placeCart();

  return {
    id: 'testtrack',
    name: 'Test Track',
    icon: '🏎️',
    gate,
    exit: { x: gate.x + 1.6, z: gate.z, yaw: Math.PI / 2 },
    teleports: true,
    seconds: 120, // a safety net; the ride really ends after its laps
    hint: 'Steer left and right to gather the blue design stars. Cones just bounce out of the way! Hold on for the speed test!',
    score: () => `⭐ ${state.points}`,
    summary: () => (state.points === 1 ? 'You gathered 1 design star!' : `You gathered ${state.points} design stars!`),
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

    begin({ people, audio }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: START, speed: 0, lane: 0, laneSpeed: 0, travelled: 0, points: 0, done: false, wobble: 0, caught: 0 });
      starGlow.setStrength(1);
      state.possible = layOut(level);
      placeCart();
      audio.whoosh();
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length * level.laps;
      const left = total - state.travelled;
      let want = level.speed;
      // The speed test: the long straight on the south side, at the start of each lap.
      const lapAt = (state.s % length) / length;
      const testing = lapAt > 0.02 && lapAt < 0.22 && state.travelled > 8;
      if (testing) want *= 1.8;
      if (testing && !state.testing) {
        audio.whoosh();
        burst(cart.position.x, cart.position.y + 1, cart.position.z, 40, { speed: 5, size: 0.35, span: 0.6, color: new THREE.Color('#5fd0ff') });
      }
      state.testing = testing;
      if (state.travelled < 4) want = Math.min(want, 1.5 + state.travelled * 1.5);
      if (left < 8) want = Math.max(0.6, left * 0.8);
      state.speed += (want - state.speed) * Math.min(1, dt * 1.5);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;
      const here = state.s % length;

      // Steering: hold left or right to move over a lane, let go to come back to the middle.
      let steer = move.x;
      if (state.auto) {
        let nearest = Infinity;
        steer = 0;
        for (const star of stars) {
          const gap = star.used && star.live ? wrap(star.s - here) : -99;
          if (gap > -0.6 && gap < nearest) {
            nearest = gap;
            steer = star.lane;
          }
        }
      }
      const before = state.lane;
      state.lane += (Math.max(-1, Math.min(1, steer)) - state.lane) * Math.min(1, dt * 6);
      state.laneSpeed = (state.lane - before) / Math.max(dt, 0.001);
      state.wobble = Math.max(0, state.wobble - dt);
      placeCart();
      if (tap) {
        // A honk of the cart's little horn, and a sprinkle of cheese crumbs.
        audio.toot();
        burst(cart.position.x, cart.position.y + 1.8, cart.position.z, 12, { speed: 2.5, size: 0.28, span: 0.6, color: new THREE.Color('#ffd04a') });
      }

      stars.forEach((star, i) => {
        if (!star.used) return;
        const gap = wrap(star.s - here);
        if (star.live) {
          star.mesh.rotation.y = t * 2.5 + i;
          if (Math.abs(gap) < 1.3 && Math.abs(laneX(star.lane) - laneX(state.lane)) < 1.1) {
            setStar(star, i, false);
            state.caught += 1;
            state.points += 1;
            audio.chime(state.caught - 1);
            burst(star.mesh.position.x, star.mesh.position.y, star.mesh.position.z, 20, { speed: 3, size: 0.32, span: 0.8, color: new THREE.Color('#5fd0ff') });
          }
        } else if (gap < -15 && gap > -22 && left > 25) {
          setStar(star, i, true); // back again for the next lap
        }
      });

      rollers.forEach((roller) => {
        if (!roller.used) return;
        const gap = wrap(roller.home - here);
        if (roller.state === 'wait' && gap > 10 && gap < 24) {
          roller.state = 'roll';
          roller.s = roller.home;
          roller.group.visible = true;
        }
        if (roller.state === 'roll') {
          // (cones stand still)
          frame(roller.s);
          roller.group.position.copy(f.position).addScaledVector(f.right, laneX(roller.lane));
          roller.group.position.y += roller.tomato ? 0.75 : 0.5;
          roller.group.rotation.y = Math.atan2(f.forward.x, f.forward.z);
          const near = wrap(roller.s - here);
          if (Math.abs(near) < 1.6 && Math.abs(laneX(roller.lane) - laneX(state.lane)) < 1.3) {
            // Boing! It bounces away with a squeak, and the cart gives a happy wiggle.
            roller.state = 'bounce';
            roller.since = t;
            roller.side = laneX(roller.lane) >= laneX(state.lane) ? 1 : -1;
            state.wobble = 0.5;
            audio.boing();
            audio.giggle();
          } else if (near < -6) {
            roller.state = 'gone';
            roller.group.visible = false;
          }
        } else if (roller.state === 'bounce') {
          const k = (t - roller.since) / 0.9;
          frame(roller.s);
          roller.group.position.copy(f.position).addScaledVector(f.right, laneX(roller.lane) + roller.side * k * 5);
          roller.group.position.y += 0.75 + Math.sin(Math.min(1, k) * Math.PI) * 3;
          roller.body.rotation.z += dt * 10;
          if (k >= 1) {
            roller.state = 'gone';
            roller.group.visible = false;
          }
        }
        // Ready to roll again next lap.
        if (roller.state === 'gone' && gap < -8 && left > 30) roller.state = 'wait';
      });

      people.forEach((person, i) => {
        const [side, back] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, back).applyAxisAngle(UP, cart.rotation.y).add(cart.position);
        person.root.position.copy(seat);
        person.heading = cart.rotation.y;
        person.root.rotation.set(0, cart.rotation.y, 0);
      });
    },

    // Behind and just above the cart, low down like a mouse.
    view(t, ctx, position, look) {
      frame(state.s - 6.5);
      position.copy(f.position).addScaledVector(f.right, laneX(state.lane) * 0.6);
      position.y += 3.2;
      frame(state.s + 5);
      look.copy(f.position).addScaledVector(f.right, laneX(state.lane) * 0.4);
      look.y += 1.3;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      starGlow.setStrength(0);
      stars.forEach((star, i) => setStar(star, i, false));
      rollers.forEach((roller) => {
        roller.state = 'wait';
        roller.group.visible = false;
      });
      state.s = START;
      state.lane = 0;
      placeCart();
    },
  };
}
