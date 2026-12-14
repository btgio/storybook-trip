// Spaceship Earth: a time-machine ride inside Epcot's big silver ball. The
// door is right underneath it. Little white time pods climb a spiral past
// scenes from long ago to now: a cave with a campfire and hand paintings, a
// hall of scrolls, a printing press with flying pages, an old telephone and
// radio, a computer and a rocket. At the very top the whole Earth glows among
// the stars; then the pods spiral gently back down.
//
// Each scene sleeps in the dark with a twinkling spark in front of it: tap
// the wand as the pods pass and the scene lights up, with a line about it.
// Lean to catch the glowing idea bulbs. Like the kitchen, the inside is built
// out of sight under the park and the ride starts behind a soft fade.
// Shares its shape with the Friendly Ghost Manor (rides/ghost.js).

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { BALL } from '../epcot.js';
import { EPCOT } from '../layout.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

const T = { x: EPCOT.plaza.x, y: -170, z: EPCOT.plaza.z }; // the inside, deep under the ball
const OUTER = 13.5;
const INNER = 7.5;
const TOP = 17;
const TURNS = 1.5;
// Up the outside in a spiral, then back down the inside.
const LOOP = [];
{
  const n = 22;
  for (let i = 0; i < n; i += 1) {
    const k = i / n;
    const a = k * TURNS * Math.PI * 2;
    LOOP.push([T.x + Math.cos(a) * OUTER, T.y + 1 + k * (TOP - 1), T.z + Math.sin(a) * OUTER]);
  }
  const m = 16;
  for (let i = 0; i < m; i += 1) {
    const k = i / m;
    const a = (TURNS + 0.12 - k * TURNS) * Math.PI * 2 + Math.PI * 0.12;
    LOOP.push([T.x + Math.cos(a) * INNER, T.y + TOP + 0.5 - k * (TOP - 0.5), T.z + Math.sin(a) * INNER]);
  }
}
const CARS = 2;
const GAP = 2.4;
const STATION = 1.5;
const LEVELS = [
  { name: 'Long Ago', icon: '🔥', speed: 3, bulbs: 10, spacing: 7 },
  { name: 'Clever Inventions', icon: '💡', speed: 3.6, bulbs: 14, spacing: 5.5 },
  { name: 'Into Space', icon: '🚀', speed: 4.2, bulbs: 18, spacing: 4.6 },
];
const MAX_BULBS = 18;
// The scenes, in order up the spiral: [share of the way up, what it is, what we say].
const SCENES = [
  [0.1, 'cave', 'Long, long ago, people painted on cave walls by firelight!'],
  [0.25, 'scrolls', 'Then people wrote their stories on long paper scrolls.'],
  [0.42, 'press', 'A printing press made lots of books, so everyone could read!'],
  [0.58, 'phone', 'Telephones and radios let people talk far away.'],
  [0.74, 'computer', 'Computers! And rockets that fly to the stars!'],
  [0.92, 'earth', 'Look! Our whole Earth, our home, shining in space.'],
];

function starTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#0b1240');
  sky.addColorStop(1, '#24306e');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  let n = 11;
  const random = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  for (let i = 0; i < 420; i += 1) {
    g.fillStyle = `rgba(255, ${230 + random() * 25}, ${200 + random() * 55}, ${0.4 + random() * 0.6})`;
    const r = random() * 1.3 + 0.3;
    g.beginPath();
    g.arc(random() * 512, random() * 256, r, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makePod(index) {
  const pod = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color: '#f4f7fd' });
  const band = new THREE.MeshLambertMaterial({ color: index % 2 ? '#7a4fd6' : '#3b6fd6', emissive: index % 2 ? '#3a1f86' : '#1a3f96', emissiveIntensity: 0.5 });
  const seat = new THREE.MeshLambertMaterial({ color: '#5a6a8a' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 2), shell);
  base.position.y = 0.45;
  const back = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  back.scale.set(0.85, 0.7, 0.45);
  back.rotation.x = -Math.PI / 2 + 0.3;
  back.position.set(0, 0.7, -0.8);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 2.06), band);
  stripe.position.y = 0.62;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 1.1), seat);
  cushion.position.set(0, 0.72, -0.15);
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.16), shell);
  front.position.set(0, 0.85, 0.92);
  pod.add(base, back, stripe, cushion, front);
  pod.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(pod);
}

export function createSpaceship({ scene, world, say }) {
  // ---- the way in: right under the ball, and its name over the path from the monorail ----
  const gate = { x: EPCOT.plaza.x - 1.6, z: EPCOT.plaza.z };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Spaceship Earth', { width: 7.4, height: 4.6, color: '#5a6a8a' });
  sign.position.set(EPCOT.plaza.x, 0, EPCOT.plaza.z - BALL.r - 3.4);
  scene.add(sign);
  for (const side of [-3.7, 3.7]) world.colliders.push({ x: sign.position.x + side, z: sign.position.z, r: 0.3 });

  // ---- the inside (drawn only while the ride is on) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 20), new THREE.MeshBasicMaterial({ map: starTexture(), side: THREE.BackSide }));
  dome.position.set(T.x, T.y + 8, T.z);
  inside.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 40), new THREE.MeshLambertMaterial({ color: '#2a2f5a' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(T.x, T.y, T.z);
  inside.add(floor);
  const track = buildTrack(inside, LOOP, { rail: '#9fd0ff', tie: '#5a6a8a', post: '#c9d2e6', gauge: 0.45, ground: T.y, posts: false }); // the track floats, like magic
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  // How far along the track the top of the climb is.
  let climb = 0;
  {
    let best = -Infinity;
    for (let s = 0; s < track.length; s += 0.5) {
      track.frame(s, f);
      if (f.position.y > best) {
        best = f.position.y;
        climb = s;
      }
    }
  }

  // ---- the scenes, on ledges outside the climb ----
  const mats = new Map();
  const mat = (color, glow = 0) => {
    const key = `${color}|${glow}`;
    if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, emissive: glow ? color : '#000000', emissiveIntensity: glow }));
    return mats.get(key);
  };
  const scenes = SCENES.map(([share, kind, words], i) => {
    const s = (STATION + share * climb) % track.length;
    track.frame(s, f);
    const out = f.position.clone().sub(new THREE.Vector3(T.x, f.position.y, T.z)).normalize();
    const at = f.position.clone().addScaledVector(out, 4.2);
    const group = new THREE.Group();
    group.position.set(at.x, f.position.y - 0.4, at.z);
    group.lookAt(f.position.x, f.position.y - 0.4, f.position.z);
    const add = (geometry, color, x, y, z, glow = 0) => {
      const mesh = new THREE.Mesh(geometry, mat(color, glow));
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    // A round ledge for every scene.
    add(new THREE.CylinderGeometry(3, 3.2, 0.5, 20), '#3a4070', 0, 0, 0);
    const lamps = []; // what lights up when the scene wakes
    if (kind === 'cave') {
      for (let j = 0; j < 7; j += 1) {
        const a = Math.PI * (0.15 + (j / 6) * 0.7);
        add(new THREE.DodecahedronGeometry(1 + (j % 2) * 0.3, 0), '#8a6a52', Math.cos(a) * 2.4, 1.2 + Math.sin(a) * 1.4, -1.2 - Math.sin(a) * 0.5);
      }
      for (const [x, y] of [[-1, 2], [0.2, 2.4], [1.2, 1.8]]) lamps.push(add(new THREE.CircleGeometry(0.28, 5), '#e8603c', x, y, -0.4));
      add(new THREE.ConeGeometry(0.5, 0.25, 6), '#5a3a2a', 0, 0.35, 0.8);
      lamps.push(add(new THREE.ConeGeometry(0.35, 0.9, 6), '#ff9a3c', 0, 0.9, 0.8));
    } else if (kind === 'scrolls') {
      for (const x of [-2, 2]) add(new THREE.CylinderGeometry(0.3, 0.34, 3.6, 12), '#efe6d2', x, 2, -0.6);
      add(new THREE.BoxGeometry(4.8, 0.4, 1.2), '#efe6d2', 0, 4, -0.6);
      add(new THREE.BoxGeometry(2.6, 1.8, 0.8), '#a8703e', 0, 1.15, -0.9);
      for (let j = 0; j < 6; j += 1) {
        const scroll = add(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 8), '#fff3c4', -0.9 + (j % 3) * 0.9, 0.8 + Math.floor(j / 3) * 0.75, -0.45);
        scroll.rotation.z = Math.PI / 2;
        lamps.push(scroll);
      }
    } else if (kind === 'press') {
      add(new THREE.BoxGeometry(2, 1.4, 1.4), '#5a4a3a', -0.6, 0.95, -0.4);
      add(new THREE.BoxGeometry(0.3, 2.4, 0.3), '#3a2f2a', -0.6, 2.4, -0.4);
      add(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), '#c9a46a', -0.6, 3.5, -0.4).rotation.z = Math.PI / 2;
      for (let j = 0; j < 4; j += 1) add(new THREE.BoxGeometry(0.9, 0.18, 0.7), ['#e8603c', '#3b6fd6', '#5fae6a', '#f2a81d'][j], 1.4, 0.35 + j * 0.2, 0.2);
      for (let j = 0; j < 4; j += 1) {
        const page = add(new THREE.PlaneGeometry(0.6, 0.8), '#fffdf6', -1.6 + j * 1.1, 2.6 + (j % 2) * 0.8, 0.6);
        page.rotation.set(0.3, j * 0.6, 0.2);
        lamps.push(page);
      }
    } else if (kind === 'phone') {
      add(new THREE.CylinderGeometry(0.3, 0.6, 0.2, 12), '#2a2a2a', -1, 0.35, 0);
      add(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), '#2a2a2a', -1, 1.2, 0);
      add(new THREE.CylinderGeometry(0.3, 0.2, 0.4, 12), '#2a2a2a', -1, 2.1, 0);
      add(new THREE.BoxGeometry(1.8, 1.2, 0.9), '#a8703e', 1, 0.85, -0.3);
      lamps.push(add(new THREE.CircleGeometry(0.35, 16), '#ffe6a0', 1, 0.95, 0.16));
      lamps.push(add(new THREE.BoxGeometry(1.2, 0.3, 0.05), '#ffe6a0', 1, 0.5, 0.16));
    } else if (kind === 'computer') {
      add(new THREE.BoxGeometry(3, 0.2, 1.4), '#c9d2e6', -0.5, 1.4, -0.2);
      for (const x of [-1.8, 0.8]) add(new THREE.BoxGeometry(0.15, 1.3, 1.2), '#c9d2e6', x, 0.7, -0.2);
      add(new THREE.BoxGeometry(1.6, 1.1, 0.2), '#e9eef8', -0.5, 2.15, -0.6);
      lamps.push(add(new THREE.PlaneGeometry(1.35, 0.85), '#5fe0ff', -0.5, 2.15, -0.48));
      add(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 14), '#ffffff', 1.9, 1.35, 0);
      add(new THREE.ConeGeometry(0.4, 0.9, 14), '#e8475c', 1.9, 2.9, 0);
      lamps.push(add(new THREE.ConeGeometry(0.3, 0.7, 10), '#ffb84a', 1.9, 0, 0));
    } else {
      const earth = add(new THREE.SphereGeometry(2.6, 28, 20), '#3b7fe0', 0, 3.4, -0.6, 0.15);
      for (let j = 0; j < 6; j += 1) {
        const land = add(new THREE.SphereGeometry(0.9 + (j % 3) * 0.3, 12, 8), '#5fbf6a', 0, 3.4, -0.6, 0.1);
        land.scale.set(1, 0.6, 0.25);
        const a = j * 1.1;
        const b = 0.6 - (j % 3) * 0.5;
        land.position.set(Math.cos(a) * Math.cos(b) * 2.45, 3.4 + Math.sin(b) * 2.45, -0.6 + Math.sin(a) * Math.cos(b) * 2.45);
        land.lookAt(group.position.x, 3.4, group.position.z);
      }
      lamps.push(earth);
    }
    lamps.forEach((lamp) => {
      lamp.material = lamp.material.clone();
      lamp.userData.tone = lamp.material.color.clone();
      lamp.material.color.multiplyScalar(0.35);
    });
    inside.add(group);
    const spark = f.position.clone().addScaledVector(out, 2.2);
    spark.y += 2;
    return { s, kind, words, group, lamps, lit: false, spark, i };
  });
  const sparkGlow = makeGlow(SCENES.length, { twinkle: 0.6, speed: 4, strength: 1 });
  scenes.forEach((scene_, i) => {
    sparkGlow.position.setXYZ(i, scene_.spark.x, scene_.spark.y, scene_.spark.z);
    sparkGlow.color.setXYZ(i, 0.7, 0.9, 1);
    sparkGlow.size.setX(i, 2.2);
    sparkGlow.phase.setX(i, i * 0.17);
  });
  inside.add(sparkGlow.points);
  const light = (scene_, on) => {
    scene_.lit = on;
    scene_.lamps.forEach((lamp) => {
      lamp.material.color.copy(lamp.userData.tone).multiplyScalar(on ? 1 : 0.35);
      lamp.material.emissive.copy(lamp.userData.tone);
      lamp.material.emissiveIntensity = on ? 0.8 : 0;
    });
    sparkGlow.size.setX(scene_.i, on ? 0 : 2.2);
    sparkGlow.size.needsUpdate = true;
  };

  // ---- idea bulbs to catch, mostly on the way back down ----
  const bulbGeo = new THREE.SphereGeometry(0.28, 12, 10);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3a0' });
  const baseGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.22, 10);
  const baseMat = new THREE.MeshLambertMaterial({ color: '#b0b8c8' });
  const bulbs = [];
  for (let i = 0; i < MAX_BULBS; i += 1) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(bulbGeo, bulbMat));
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.3;
    group.add(base);
    group.visible = false;
    inside.add(group);
    bulbs.push({ group, s: 0, side: 1, live: false, used: false });
  }
  const bulbGlow = makeGlow(MAX_BULBS, { twinkle: 0.3, speed: 3, strength: 1 });
  bulbs.forEach((bulb, i) => {
    bulbGlow.color.setXYZ(i, 1, 0.95, 0.55);
    bulbGlow.size.setX(i, 0);
    bulbGlow.phase.setX(i, i * 0.11);
  });
  inside.add(bulbGlow.points);
  const setBulb = (bulb, i, on) => {
    bulb.live = on;
    bulb.group.visible = on;
    bulbGlow.size.setX(i, on ? 1.8 : 0);
    bulbGlow.size.needsUpdate = true;
  };

  function layOut(level) {
    let side = 1;
    let s = STATION + climb * 0.3;
    let count = 0;
    bulbs.forEach((bulb, i) => {
      bulb.used = i < level.bulbs && s < track.length - 3;
      if (bulb.used) {
        track.frame(s, f);
        bulb.s = s;
        bulb.side = side;
        bulb.group.position.copy(f.position).addScaledVector(f.right, side * 1.5);
        bulb.group.position.y += 1.5;
        bulbGlow.position.setXYZ(i, bulb.group.position.x, bulb.group.position.y, bulb.group.position.z);
        count += 1;
        side = (i + 1) % 2 ? side : -side;
        s += level.spacing;
      }
      setBulb(bulb, i, bulb.used);
    });
    bulbGlow.position.needsUpdate = true;
    scenes.forEach((scene_) => light(scene_, false));
    return count + scenes.length * 2;
  }

  const cars = [];
  for (let i = 0; i < CARS; i += 1) {
    const pod = makePod(i);
    inside.add(pod);
    cars.push(pod);
  }
  const keeper = levelKeeper('omft.spaceship', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'scenes and bulbs' });
  const state = { s: STATION, speed: 0, lean: 0, points: 0, possible: 1, travelled: 0, done: false, caught: 0, auto: false };
  const place = () => {
    cars.forEach((car, i) => {
      track.frame(state.s - i * GAP, f);
      aimAlong(car, f, state.lean * 0.12);
    });
  };
  place();
  const seat = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const SEATS = [[0, 0.38], [0, -0.38], [1, 0.4], [1, -0.4]];

  return {
    id: 'spaceship',
    name: 'Spaceship Earth',
    icon: '🌍',
    gate,
    exit: { x: gate.x, z: gate.z - 2, yaw: Math.PI },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand at each twinkling spark to light up the story, and lean to catch the idea bulbs!',
    score: () => `💡 ${state.points}`,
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

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: STATION, speed: 0, lean: 0, points: 0, travelled: 0, done: false, caught: 0 });
      state.possible = layOut(level);
      place();
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = track.length - 2;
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

      let lean = move.x;
      let wave = tap;
      if (state.auto) {
        let nearest = Infinity;
        for (const bulb of bulbs) {
          const gap = bulb.used && bulb.live ? bulb.s - here : -99;
          if (gap > -1.2 && gap < nearest) {
            nearest = gap;
            lean = bulb.side;
          }
        }
        wave = scenes.some((sc) => !sc.lit && Math.abs(sc.s - here) < 1.5);
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 7);
      place();
      if (tap) {
        audio.sparkle();
        burst(cars[0].position.x, cars[0].position.y + 2.2, cars[0].position.z, 12, { speed: 2.5, size: 0.28, span: 0.7, color: new THREE.Color('#9fd0ff') });
      }
      scenes.forEach((sc) => {
        if (sc.lit || !wave) return;
        const gap = sc.s - here;
        if (gap > -4 && gap < 4.5) {
          light(sc, true);
          state.points += 2;
          audio.chime(sc.i + 2);
          audio.fanfare && sc.kind === 'earth' && audio.fanfare();
          burst(sc.spark.x, sc.spark.y, sc.spark.z, 30, { speed: 3.5, size: 0.36, span: 0.9, color: new THREE.Color('#ffe6a0') });
          if (say) say(sc.words, 4);
        }
      });
      bulbs.forEach((bulb, i) => {
        if (!bulb.used || !bulb.live) return;
        bulb.group.rotation.y = t * 2 + i;
        if (Math.abs(bulb.s - here) < 1.2 && state.lean * bulb.side > 0.35) {
          setBulb(bulb, i, false);
          state.caught += 1;
          state.points += 1;
          audio.chime(state.caught - 1);
          burst(bulb.group.position.x, bulb.group.position.y, bulb.group.position.z, 18, { speed: 2.6, size: 0.3, span: 0.8, color: new THREE.Color('#fff3a0') });
        }
      });

      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const car = cars[which];
        const s = person.height / 2.2;
        seat.set(side, 0.95 - 0.42 * s, -0.15).applyQuaternion(car.quaternion).add(car.position);
        person.root.position.copy(seat);
        facing.set(0, 0, 1).applyQuaternion(car.quaternion);
        person.heading = Math.atan2(facing.x, facing.z);
        person.root.rotation.set(0, person.heading, 0);
      });
    },

    // Behind and above the pods, looking ahead and a little out toward the scenes.
    view(t, ctx, position, look) {
      track.frame(state.s - 7, f);
      position.copy(f.position);
      position.y += 3.6;
      const climbing = state.s < climb;
      position.addScaledVector(f.right, climbing ? 1.2 : 0);
      track.frame(state.s + 4, f);
      look.copy(f.position).addScaledVector(f.right, climbing ? -1.5 : 0);
      look.y += 1.2;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      bulbs.forEach((bulb, i) => setBulb(bulb, i, false));
      state.s = STATION;
      place();
    },
  };
}
