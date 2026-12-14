// Space Ranger Spin: a target ride in Tomorrowland. Behind a silver front with
// a big ringed planet, little two-seat space cars glide through a dark, neon
// room of planets, rockets and friendly round aliens, and glowing star targets
// float everywhere. Tap a target on the screen to zap it (it spins and bursts
// into sparkles), or tap the wand to zap the nearest one ahead. Lean to spin
// the car round. Built under the park, behind the soft fade, like the small
// world. (The real ride's name as plain text; no film characters: our own
// targets and aliens.)

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

export const RANGER = { x: 73, z: 5 };
const R = { x: 73, y: -300, z: 5 };
const PATH = [[-24, -4], [-16, -15], [-2, -16], [10, -10], [22, -15], [27, -2], [20, 10], [6, 14], [-6, 8], [-18, 14], [-26, 6]];
const START = 1;
const LEVELS = [
  { name: 'Training Day', icon: '🎯', speed: 2.6, targets: 12 },
  { name: 'Planet Patrol', icon: '🪐', speed: 3.1, targets: 18 },
  { name: 'Galaxy Hero', icon: '🌟', speed: 3.6, targets: 24 },
];
const MAX_TARGETS = 24;
const NEON = ['#35e0ff', '#ff5fa2', '#b77bff', '#5fe08a', '#ffcf3a'];

function makeCar(i) {
  const car = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color: i % 2 ? '#e9eef8' : '#ffffff' });
  const glow = new THREE.MeshLambertMaterial({ color: NEON[i % NEON.length], emissive: NEON[i % NEON.length], emissiveIntensity: 0.7 });
  const seat = new THREE.MeshLambertMaterial({ color: '#3b4a6a' });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, 0.5, 20), shell);
  base.position.y = 0.45;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.08, 8, 28), glow);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.7;
  const back = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 10, 0, Math.PI, 0, Math.PI / 2), shell);
  back.rotation.y = Math.PI;
  back.scale.set(1, 0.9, 0.7);
  back.position.set(0, 0.7, -0.1);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.9), seat);
  cushion.position.set(0, 0.8, -0.1);
  car.add(base, rim, back, cushion);
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(car);
}

function makeAlien(i) {
  const alien = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: ['#7ee07a', '#9fd8ff', '#ff9ac0'][i % 3], emissive: ['#3a8a3a', '#3a6a9a', '#9a3a6a'][i % 3], emissiveIntensity: 0.3 });
  const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), skin);
  body.scale.y = 1.1;
  body.position.y = 0.9;
  alien.add(body);
  const eyes = i % 3 === 0 ? [0] : [-0.28, 0.28];
  for (const x of eyes) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(eyes.length === 1 ? 0.3 : 0.2, 12, 10), white);
    eye.position.set(x, 1.15, 0.65);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(eyes.length === 1 ? 0.13 : 0.09, 10, 8), dark);
    dot.position.set(x, 1.15, 0.86);
    alien.add(eye, dot);
  }
  for (const side of [-1, 1]) {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), skin);
    antenna.position.set(side * 0.3, 1.95, 0);
    antenna.rotation.z = side * -0.3;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcf3a' }));
    tip.position.set(side * 0.42, 2.25, 0);
    alien.add(antenna, tip);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 14, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.78, 0.78);
  alien.add(smile);
  return mergeInside(alien);
}

export function createSpaceRanger({ scene, world }) {
  // ---- the front: silver walls, neon trim and a big ringed planet ----
  const F = RANGER;
  const front = new THREE.Group();
  const silver = new THREE.MeshLambertMaterial({ color: '#e1e6ef' });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  put(new THREE.BoxGeometry(9, 5, 2.4), silver, 0, 2.5, 0);
  put(new THREE.BoxGeometry(9.4, 0.25, 2.6), new THREE.MeshLambertMaterial({ color: '#35e0ff', emissive: '#1a8fb0', emissiveIntensity: 0.8 }), 0, 5.1, 0);
  put(new THREE.BoxGeometry(2.4, 3, 0.2), new THREE.MeshLambertMaterial({ color: '#2a2f5a' }), 0, 1.5, 1.25);
  const planet = put(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshLambertMaterial({ color: '#b77bff', emissive: '#6a3ab0', emissiveIntensity: 0.35 }), 0, 8.2, 0);
  const ring = put(new THREE.TorusGeometry(3.4, 0.22, 8, 40), new THREE.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#b08a10', emissiveIntensity: 0.4 }), 0, 8.2, 0);
  ring.rotation.set(1.2, 0, 0.3);
  for (const x of [-3.6, 3.6]) put(new THREE.ConeGeometry(0.5, 2.6, 10), new THREE.MeshLambertMaterial({ color: '#ff5f8f' }), x, 6.4, 0);
  front.position.set(F.x, 0, F.z);
  front.rotation.y = Math.atan2(-20, -28); // facing Tomorrowland's middle, to the north-west
  mergeInside(front, [planet, ring], true);
  scene.add(front);
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: F.x + Math.cos(front.rotation.y) * i * 2, z: F.z - Math.sin(front.rotation.y) * i * 2, r: 1.5 });
  const facing = { x: Math.sin(front.rotation.y), z: Math.cos(front.rotation.y) };
  const gate = { x: F.x + facing.x * 3.6, z: F.z + facing.z * 3.6 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Space Ranger Spin', { width: 6, height: 3.6, color: '#3b6fd6' });
  sign.position.set(gate.x + Math.cos(front.rotation.y) * 6, 0, gate.z - Math.sin(front.rotation.y) * 6);
  sign.rotation.y = front.rotation.y;
  scene.add(sign);

  // ---- the room: dark space with neon, planets, rockets and aliens (drawn only while riding) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const room = new THREE.Group();
  const flat = (color, glow = 0) => new THREE.MeshLambertMaterial({ color, emissive: glow ? color : '#000000', emissiveIntensity: glow, fog: false });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(R.x + x, R.y + y, R.z + z);
    room.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#141a3a'), 0, -0.2, 0);
  for (const z of [-23, 23]) add(new THREE.BoxGeometry(70, 16, 0.4), flat('#0e1430'), 0, 8, z);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 16, 46), flat('#0e1430'), x, 8, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#0a0e26'), 0, 16, 0);
  // Big glowing planets round the walls, and rockets on stands.
  [[-28, 9, -18, 4, '#ff9f5a'], [26, 8, -18, 3.4, '#5fd0ff'], [28, 10, 16, 4.6, '#b77bff'], [-27, 7, 17, 3, '#5fe08a'], [0, 11, 0, 3.6, '#ffcf3a']].forEach(([x, y, z, r, c]) => add(new THREE.SphereGeometry(r, 24, 16), flat(c, 0.45), x, y, z));
  for (const [x, z] of [[-10, -4], [12, 2], [-2, 20], [16, -20]]) {
    add(new THREE.CylinderGeometry(0.6, 0.6, 3, 14), flat('#ffffff'), x, 2.5, z);
    add(new THREE.ConeGeometry(0.6, 1.4, 14), flat('#ff5f8f'), x, 4.7, z);
    for (const a of [0, 2.1, 4.2]) add(new THREE.BoxGeometry(0.1, 1, 0.7), flat('#35e0ff', 0.5), x + Math.cos(a) * 0.6, 1.5, z + Math.sin(a) * 0.6).rotation.y = -a;
  }
  inside.add(mergeInside(room, [], true));
  const stars = makeGlow(80, { twinkle: 0.8, speed: 2, strength: 1 });
  for (let i = 0; i < 80; i += 1) {
    stars.position.setXYZ(i, R.x - 33 + ((i * 41) % 66), R.y + 3 + ((i * 7) % 12), R.z + (i % 2 ? -22.5 : 22.5) * (i % 3 ? 1 : 0.2));
    const c = new THREE.Color(NEON[i % NEON.length]);
    stars.color.setXYZ(i, c.r, c.g, c.b);
    stars.size.setX(i, 0.8 + (i % 3) * 0.5);
    stars.phase.setX(i, (i * 0.31) % 1);
  }
  inside.add(stars.points);

  // ---- the path the cars glide along ----
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(R.x + x, R.y, R.z + z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const frame = (s) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, f.position);
    curve.getTangentAt(u, f.forward);
    f.right.crossVectors(f.forward, UP).normalize();
    return f;
  };
  // A glowing neon guide line along the floor.
  {
    const points = [];
    for (let i = 0; i <= 200; i += 1) {
      frame((i / 200) * length);
      points.push(f.position.clone().setY(R.y + 0.05));
    }
    inside.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 200, 0.12, 6, true), new THREE.MeshBasicMaterial({ color: '#35e0ff', fog: false })));
  }

  // ---- friendly aliens along the way ----
  for (let i = 0; i < 8; i += 1) {
    frame(START + 8 + (i / 8) * (length - 10));
    const side = i % 2 ? 1 : -1;
    const alien = makeAlien(i);
    alien.position.copy(f.position).addScaledVector(f.right, side * 5.2);
    alien.rotation.y = Math.atan2(f.position.x - alien.position.x, f.position.z - alien.position.z);
    inside.add(alien);
  }

  // ---- the star targets ----
  const targetGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.12, 24);
  const targets = [];
  for (let i = 0; i < MAX_TARGETS; i += 1) {
    const group = new THREE.Group();
    const tone = NEON[i % NEON.length];
    const outer = new THREE.Mesh(targetGeo, new THREE.MeshBasicMaterial({ color: tone, fog: false }));
    outer.rotation.x = Math.PI / 2;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }));
    mid.rotation.x = Math.PI / 2;
    const middle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 18), new THREE.MeshBasicMaterial({ color: tone, fog: false }));
    middle.rotation.x = Math.PI / 2;
    group.add(outer, mid, middle);
    group.visible = false;
    inside.add(group);
    targets.push({ group, s: 0, live: false, used: false, spin: 0, hitAt: 0, tone: new THREE.Color(tone) });
  }
  const pickable = targets.map((t) => t.group);

  function layOut(level) {
    let count = 0;
    targets.forEach((target, i) => {
      target.used = i < level.targets;
      target.group.visible = false;
      target.live = false;
      if (!target.used) return;
      const s = START + 6 + ((i + 0.5) / level.targets) * (length - 10);
      frame(s);
      const side = i % 2 ? 1 : -1;
      target.s = s;
      target.group.position.copy(f.position).addScaledVector(f.right, side * (2.6 + (i % 3) * 0.9));
      target.group.position.y += 1.6 + ((i * 5) % 4) * 0.7;
      target.group.rotation.set(0, Math.atan2(f.position.x - target.group.position.x, f.position.z - target.group.position.z), 0);
      target.group.scale.setScalar(1);
      target.group.visible = true;
      target.live = true;
      count += 1;
    });
    return count;
  }

  const cars = [makeCar(0), makeCar(1)];
  for (const car of cars) inside.add(car);
  const keeper = levelKeeper('omft.ranger', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'targets' });
  const state = { s: START, speed: 0, turn: 0, points: 0, possible: 1, travelled: 0, done: false, auto: false, aims: [] };
  const place = (t) => {
    cars.forEach((car, i) => {
      frame(state.s - i * 2.8);
      car.position.copy(f.position);
      car.position.y += 0.05 + Math.sin(t * 2 + i) * 0.04;
      car.rotation.set(0, Math.atan2(f.forward.x, f.forward.z) + state.turn * (i ? -1 : 1), 0);
    });
  };
  place(0);
  const seat = new THREE.Vector3();
  const SEATS = [[0, 0.4], [0, -0.4], [1, 0.4], [1, -0.4]];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function zap(target, audio, burst) {
    target.live = false;
    target.hitAt = state.clock;
    state.points += 1;
    audio.chime(state.points % 8);
    audio.boing();
    burst(target.group.position.x, target.group.position.y, target.group.position.z, 34, { speed: 4, size: 0.4, span: 0.9, color: target.tone });
  }

  return {
    id: 'ranger',
    name: 'Space Ranger Spin',
    icon: '🎯',
    gate,
    exit: { x: gate.x + facing.x * 1.8, z: gate.z + facing.z * 1.8, yaw: Math.atan2(facing.x, facing.z) },
    teleports: true,
    seconds: 150,
    hint: 'Tap the glowing star targets on the screen to zap them! The wand zaps the nearest one. Lean to spin your car.',
    score: () => `🎯 ${state.points}`,
    summary: () => (state.points === 1 ? 'You zapped 1 target!' : `You zapped ${state.points} targets!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),
    // A tap on the screen during the ride, in -1..1 screen units: zaps a target under the finger.
    aim(x, y, camera) {
      state.aims.push([x, y, camera]);
    },

    idle(time, riding) {
      marker.idle(time, riding);
      planet.rotation.y = time * 0.3;
      ring.rotation.z = 0.3 + time * 0.2;
    },

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: START, speed: 0, turn: 0, points: 0, travelled: 0, done: false, aims: [], clock: 0 });
      state.possible = layOut(level);
      place(0);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      state.clock = t;
      const total = length - 2;
      const left = total - state.travelled;
      let want = level.speed;
      if (state.travelled < 3) want = Math.min(want, 0.8 + state.travelled);
      if (left < 6) want = Math.max(0.5, left * 0.6);
      state.speed += (want - state.speed) * Math.min(1, dt * 2);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;
      const here = state.s;
      // Lean to spin the car round (it comes back by itself).
      state.turn += (move.x * 1.4 - state.turn) * Math.min(1, dt * 3);
      place(t);

      // Taps on the screen: a ray from the camera through the finger.
      for (const [x, y, camera] of state.aims) {
        pointer.set(x, y);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pickable.filter((g, i) => targets[i].live), true);
        if (hits.length) {
          let object = hits[0].object;
          while (object.parent && !pickable.includes(object)) object = object.parent;
          const target = targets[pickable.indexOf(object)];
          if (target && target.live) zap(target, audio, burst);
        }
      }
      state.aims.length = 0;
      // The wand (and the test autopilot) zaps the nearest live target just ahead.
      const wave = tap || (state.auto && targets.some((target) => target.live && target.s - here > 0 && target.s - here < 3));
      if (wave) {
        let best = null;
        for (const target of targets) {
          if (!target.live) continue;
          const gap = target.s - here;
          if (gap > -2 && gap < 9 && (!best || gap < best.s - here)) best = target;
        }
        if (best) zap(best, audio, burst);
        else audio.sparkle();
      }
      // Zapped targets spin away and shrink.
      for (const target of targets) {
        if (!target.used) continue;
        if (target.live) {
          target.group.rotation.z = Math.sin(t * 2 + target.s) * 0.2;
        } else if (target.group.visible) {
          const k = (t - target.hitAt) / 0.7;
          target.group.rotation.y += dt * 14;
          target.group.scale.setScalar(Math.max(0.01, 1 - k));
          if (k >= 1) target.group.visible = false;
        }
      }

      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const car = cars[which];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, -0.1).applyAxisAngle(UP, car.rotation.y).add(car.position);
        person.root.position.copy(seat);
        person.heading = car.rotation.y;
        person.root.rotation.set(0, car.rotation.y, 0);
      });
    },

    view(t, ctx, position, look) {
      frame(state.s - 7);
      position.copy(f.position);
      position.y += 4.2;
      frame(state.s + 5);
      look.copy(f.position);
      look.y += 1.6;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      for (const target of targets) target.group.visible = false;
      state.s = START;
      state.turn = 0;
      place(0);
    },
  };
}
