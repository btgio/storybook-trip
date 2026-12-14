// Glow River Journey: a gentle night boat ride in Animal Kingdom's Glow-Wing
// Grove. Behind a mossy, glowing cave mouth, a little reed boat drifts along a
// dark river through a forest where everything glows: giant mushrooms, curly
// ferns, floating seed lights and great flowers that open as you pass. Tap the
// wand at each cluster of flowers to make them bloom and sing a few soft notes
// (2 points); lean to catch the drifting glow-seeds (1). Our own forest (no film
// characters). Built under the park, behind the soft fade, like the small world
// (whose shape this shares).

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, at the edge of Glow-Wing Grove.
export const GLOW_RIVER = { x: -462, z: 182 };
const R = { x: -462, y: -460, z: 182 }; // the glowing forest, deep under the park
// The canal: [x, z] from the middle of the room, round its six corners.
const PATH = [[-24, -2], [-20, -14], [-6, -17], [6, -12], [18, -17], [27, -6], [24, 8], [12, 15], [0, 10], [-12, 16], [-24, 11]];
const START = 1;
const LEVELS = [
  { name: 'Firefly Drift', icon: '🌙', speed: 2.4, notes: 10, spacing: 8 },
  { name: 'Blooming Night', icon: '🌸', speed: 2.9, notes: 14, spacing: 6.5 },
  { name: 'Glowing Forest', icon: '🍄', speed: 3.4, notes: 18, spacing: 5.2 },
];
const MAX_NOTES = 18;
// The tune the dolls sing: our own little music-box melody (semitones above C).
const TUNE = [0, 4, 7, 12, 11, 7, 9, 7, 4, 5, 7, 4, 2, 0];
const SKIN = ['#f6d3b8', '#e8b48f', '#c98a5e', '#a86a42', '#7a4a2c', '#5a3420'];
const BRIGHT = ['#ff6fa8', '#ffcf3a', '#5fd0ff', '#7ee07a', '#b98aff', '#ff8a5a', '#ffffff'];

function makeDoll(i) {
  const doll = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: SKIN[i % SKIN.length] });
  const dress = new THREE.MeshLambertMaterial({ color: BRIGHT[i % BRIGHT.length] });
  const hair = new THREE.MeshLambertMaterial({ color: ['#2a1d18', '#5a3420', '#c98a3e', '#1a1410', '#8a4a2a'][i % 5] });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const pink = new THREE.MeshLambertMaterial({ color: '#ff9cc2' });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 14), dress);
  body.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skin);
  head.position.y = 1.12;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  top.position.y = 1.16;
  doll.add(body, head, top);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
    eye.position.set(side * 0.1, 1.14, 0.27);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), pink);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * 0.17, 1.05, 0.25);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), skin);
    arm.position.set(side * 0.3, 0.72, 0);
    arm.rotation.z = side * 0.6;
    doll.add(eye, cheek, arm);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.04, 0.28);
  doll.add(smile);
  return mergeInside(doll);
}

function makeBoat() {
  const boat = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: '#c9b890' });
  const trim = new THREE.MeshLambertMaterial({ color: '#5fd0ff', emissive: '#2a8ab0', emissiveIntensity: 0.6 });
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd24a' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.6, 4.6), hull);
  base.position.y = 0.15;
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.6, 16, 1, false, -Math.PI / 2, Math.PI), hull);
  bow.position.set(0, 0.15, 2.3);
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.14, 4.66), trim);
  band.position.y = 0.4;
  boat.add(base, bow, band);
  for (const z of [1.1, -0.9]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.5), gold);
    bench.position.set(0, 0.5, z);
    boat.add(bench);
  }
  boat.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(boat);
}

export function createGlowRiver({ scene, world }) {
  // ---- the front: a mossy cave mouth with glowing mushrooms ----
  const F = GLOW_RIVER;
  const front = new THREE.Group();
  const rock = new THREE.MeshLambertMaterial({ color: '#6a7a8a', flatShading: true });
  const moss = new THREE.MeshLambertMaterial({ color: '#4a8a5a', flatShading: true });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  for (const [x, y, r] of [[-3.2, 2.2, 2.6], [3.2, 2.2, 2.6], [-1.8, 5, 2.2], [1.8, 5, 2.2], [0, 6.4, 2], [-4.6, 1.2, 1.8], [4.6, 1.2, 1.8]]) put(new THREE.DodecahedronGeometry(r, 0), y > 4 ? moss : rock, x, y, 0);
  put(new THREE.CircleGeometry(2, 20), new THREE.MeshBasicMaterial({ color: '#0e1430' }), 0, 2, 1.3);
  const glows = [];
  for (const [x, h, c] of [[-4.4, 2.2, '#5fd0ff'], [4.2, 1.8, '#b77bff'], [-2.6, 1.4, '#5fe0a0'], [2.8, 2.6, '#ff8ad8']]) {
    put(new THREE.CylinderGeometry(0.14, 0.18, h, 8), new THREE.MeshLambertMaterial({ color: '#e9e2f6' }), x, h / 2, 2.2);
    const cap = put(new THREE.SphereGeometry(0.8, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.8 }), x, h, 2.2);
    glows.push(cap);
  }
  front.position.set(F.x, 0, F.z);
  front.rotation.y = Math.atan2(-14, -20); // facing the grove
  mergeInside(front, [], true);
  scene.add(front);
  const facing = { x: Math.sin(front.rotation.y), z: Math.cos(front.rotation.y) };
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: F.x + Math.cos(front.rotation.y) * i * 2, z: F.z - Math.sin(front.rotation.y) * i * 2, r: 1.8 });
  const gate = { x: F.x + facing.x * 4.4, z: F.z + facing.z * 4.4 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Glow River Journey', { width: 6.4, height: 3.6, color: '#7a4fd6' });
  sign.position.set(gate.x + Math.cos(front.rotation.y) * 6, 0, gate.z - Math.sin(front.rotation.y) * 6);
  sign.rotation.y = front.rotation.y;
  scene.add(sign);

  // ---- the room, with its canal (drawn only while the ride is on) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const room = new THREE.Group();
  room.position.set(R.x, R.y, R.z);
  const flat = (color, options) => new THREE.MeshLambertMaterial({ color, fog: false, ...options }); // (indoors: no haze)
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#16203a'), 0, -0.2, 0);
  // Walls in soft stripes, a ceiling of pale blue with gold stars.
  for (const z of [-23, 23]) add(new THREE.BoxGeometry(70, 18, 0.4), flat('#0e1430'), 0, 9, z);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 18, 46), flat('#0e1430'), x, 9, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#080c22'), 0, 18, 0);
  // Giant glowing mushrooms and curly ferns all along the edges.
  const GLOWS = ['#5fd0ff', '#b77bff', '#5fe0a0', '#ff8ad8', '#ffe066'];
  for (let i = 0; i < 24; i += 1) {
    const x = -33 + (i % 12) * 6;
    const z = i < 12 ? -19 : 19;
    const h = 3 + (i % 4) * 1.4;
    const c = GLOWS[i % GLOWS.length];
    add(new THREE.CylinderGeometry(0.3, 0.45, h, 8), flat('#e9e2f6', { emissive: '#6a6a9a', emissiveIntensity: 0.3 }), x, h / 2, z);
    add(new THREE.SphereGeometry(2 + (i % 3) * 0.6, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), flat(c, { emissive: c, emissiveIntensity: 0.7 }), x, h, z);
  }
  // The canal: a ribbon of bright blue water along the path.
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(R.x + x, R.y + 0.12, R.z + z)), true, 'catmullrom', 0.5);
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
  {
    const steps = 220;
    const positions = [];
    const index = [];
    for (let i = 0; i <= steps; i += 1) {
      frame((i / steps) * length);
      for (const side of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, side * 2.6);
        positions.push(p.x, p.y, p.z);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#2a4aa0', emissive: '#2a5ad0', emissiveIntensity: 0.5, side: THREE.DoubleSide, fog: false })));
  }

  // ---- six corners of the world, each with its own scenery and a group of dolls ----
  const corners = [];
  const CORNERS = ['bloom', 'bloom', 'bloom', 'bloom', 'bloom', 'bloom'];
  const flowers = [];
  CORNERS.forEach((kind, i) => {
    const s = START + 6 + ((i + 0.5) / CORNERS.length) * (length - 10);
    frame(s);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * 5.6);
    const x = at.x - R.x;
    const z = at.z - R.z;
    add(new THREE.CylinderGeometry(3.6, 3.8, 0.3, 20), flat('#1e3a3a'), x, 0.15, z);
    // Three great flowers on tall stems: they glow dimly until the wand wakes them.
    const tone = ['#ff8ad8', '#5fd0ff', '#ffe066', '#b77bff', '#5fe0a0', '#ff9f5a'][i];
    for (let k = 0; k < 3; k += 1) {
      const fx = x + Math.cos(k * 2.1 + i) * 1.8;
      const fz = z + Math.sin(k * 2.1 + i) * 1.8;
      const h = 2 + k * 0.8;
      add(new THREE.CylinderGeometry(0.1, 0.14, h, 6), flat('#3a8a5a'), fx, h / 2, fz);
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.9, 8, 1, true), new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.15, side: THREE.DoubleSide, fog: false }));
      flower.rotation.x = Math.PI;
      flower.position.set(R.x + fx, R.y + h + 0.3, R.z + fz);
      flower.scale.set(0.4, 0.6, 0.4);
      inside.add(flower);
      flowers.push({ mesh: flower, corner: i });
    }
    // The dolls, in a little ring at the front of the island.
    const dolls = [];
    for (let k = 0; k < 0; k += 1) {
      const doll = makeDoll(i * 5 + k);
      const a = -0.9 + (k / 4) * 1.8;
      doll.position.set(at.x + Math.sin(a) * 2.6 * -side, R.y + 0.5, at.z + Math.cos(a) * 2.6);
      doll.userData.base = doll.position.clone();
      const dx = f.position.x - doll.position.x;
      const dz = f.position.z - doll.position.z;
      doll.rotation.set(0, Math.atan2(dx, dz), 0);
      doll.userData.yaw = doll.rotation.y;
      inside.add(doll);
      dolls.push(doll);
    }
    const spark = at.clone().addScaledVector(f.right, -side * 2.4);
    spark.y = R.y + 3;
    corners.push({ s, kind, dolls, spark, sung: false, since: 0, i });
  });
  room.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
  inside.add(mergeInside(room, [], true));
  const sparks = makeGlow(corners.length, { twinkle: 0.6, speed: 4, strength: 1 });
  corners.forEach((corner, i) => {
    sparks.position.setXYZ(i, corner.spark.x, corner.spark.y, corner.spark.z);
    sparks.color.setXYZ(i, 1, 0.85, 1);
    sparks.size.setX(i, 2.4);
    sparks.phase.setX(i, i * 0.2);
  });
  inside.add(sparks.points);
  // Twinkly lights all over the ceiling.
  const twinkles = makeGlow(60, { twinkle: 0.8, speed: 2, strength: 0.9 });
  for (let i = 0; i < 60; i += 1) {
    twinkles.position.setXYZ(i, R.x - 32 + ((i * 37) % 64), R.y + 17.5, R.z - 21 + ((i * 23) % 42));
    const c = new THREE.Color(BRIGHT[i % BRIGHT.length]);
    twinkles.color.setXYZ(i, c.r, c.g, c.b);
    twinkles.size.setX(i, 1.4);
    twinkles.phase.setX(i, (i * 0.37) % 1);
  }
  inside.add(twinkles.points);

  // ---- music notes to catch ----
  const noteMat = new THREE.MeshBasicMaterial({ color: '#bff0ff' });
  const notes = [];
  for (let i = 0; i < MAX_NOTES; i += 1) {
    const note = new THREE.Group();
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), noteMat);
    note.add(seed);
    for (let k = 0; k < 5; k += 1) {
      const hair = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 4), noteMat);
      hair.position.set(Math.cos(k * 1.26) * 0.2, 0.2, Math.sin(k * 1.26) * 0.2);
      hair.rotation.set(Math.sin(k * 1.26) * 0.7, 0, -Math.cos(k * 1.26) * 0.7);
      note.add(hair);
    }
    note.visible = false;
    inside.add(note);
    notes.push({ note, s: 0, side: 1, live: false, used: false });
  }
  const noteGlow = makeGlow(MAX_NOTES, { twinkle: 0.4, speed: 3, strength: 1 });
  notes.forEach((n, i) => {
    noteGlow.color.setXYZ(i, 0.6, 0.95, 1);
    noteGlow.size.setX(i, 0);
    noteGlow.phase.setX(i, i * 0.11);
  });
  inside.add(noteGlow.points);
  const setNote = (n, i, on) => {
    n.live = on;
    n.note.visible = on;
    noteGlow.size.setX(i, on ? 1.6 : 0);
    noteGlow.size.needsUpdate = true;
  };

  function layOut(level) {
    let s = START + 8;
    let side = 1;
    let count = 0;
    notes.forEach((n, i) => {
      n.used = i < level.notes && s < length - 4;
      if (n.used) {
        frame(s);
        n.s = s;
        n.side = side;
        n.note.position.copy(f.position).addScaledVector(f.right, side * 1.5);
        n.note.position.y += 1.6;
        noteGlow.position.setXYZ(i, n.note.position.x, n.note.position.y, n.note.position.z);
        count += 1;
        side = (i + 1) % 2 ? side : -side;
        s += level.spacing;
      }
      setNote(n, i, n.used);
    });
    noteGlow.position.needsUpdate = true;
    corners.forEach((corner) => {
      corner.sung = false;
      sparks.size.setX(corner.i, 2.4);
    });
    sparks.size.needsUpdate = true;
    return count + corners.length * 2;
  }

  const boat = makeBoat();
  inside.add(boat);
  const keeper = levelKeeper('omft.glowriver', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'seeds and flowers' });
  const state = { s: START, speed: 0, lean: 0, points: 0, possible: 1, travelled: 0, done: false, caught: 0, auto: false };
  const place = (t) => {
    frame(state.s);
    boat.position.copy(f.position).addScaledVector(f.right, state.lean * 0.5);
    boat.position.y += Math.sin(t * 1.6) * 0.05;
    boat.rotation.set(0, Math.atan2(f.forward.x, f.forward.z), Math.sin(t * 1.2) * 0.03 - state.lean * 0.05);
  };
  place(0);
  const seat = new THREE.Vector3();
  const SEATS = [[-0.42, 1.1], [0.42, 1.1], [-0.42, -0.9], [0.42, -0.9]];

  return {
    id: 'glowriver',
    name: 'Glow River Journey',
    icon: '🌸',
    gate,
    exit: { x: gate.x + facing.x * 1.8, z: gate.z + facing.z * 1.8, yaw: Math.atan2(facing.x, facing.z) },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand at the sleepy flowers and they will bloom and sing! Lean to catch the glowing seeds.',
    score: () => `🌸 ${state.points}`,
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
      for (const flower of flowers) {
        flower.mesh.scale.set(0.4, 0.6, 0.4);
        flower.mesh.material.emissiveIntensity = 0.15;
      }
      Object.assign(state, { s: START, speed: 0, lean: 0, points: 0, travelled: 0, done: false, caught: 0 });
      state.possible = layOut(level);
      place(0);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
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

      let lean = move.x;
      let wave = tap;
      if (state.auto) {
        let nearest = Infinity;
        for (const n of notes) {
          const gap = n.used && n.live ? n.s - here : -99;
          if (gap > -1.2 && gap < nearest) {
            nearest = gap;
            lean = n.side;
          }
        }
        wave = corners.some((c) => !c.sung && Math.abs(c.s - here) < 2);
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 6);
      place(t);
      if (tap) {
        audio.chime(Math.floor(Math.random() * 6));
        burst(boat.position.x, boat.position.y + 2.2, boat.position.z, 12, { speed: 2.5, size: 0.28, span: 0.7, color: new THREE.Color('#ff9ac0') });
      }
      corners.forEach((corner) => {
        const gap = corner.s - here;
        if (!corner.sung && wave && gap > -5 && gap < 6) {
          corner.sung = true;
          corner.since = t;
          state.points += 2;
          sparks.size.setX(corner.i, 0);
          sparks.size.needsUpdate = true;
          // They sing a few notes of the music-box tune, one after another.
          TUNE.slice((corner.i * 3) % 8, ((corner.i * 3) % 8) + 6).forEach((step, k) => setTimeout(() => audio.chime(step % 12), k * 170));
          burst(corner.spark.x, corner.spark.y, corner.spark.z, 34, { speed: 3.5, size: 0.36, span: 1, color: new THREE.Color(BRIGHT[corner.i % BRIGHT.length]) });
        }
        // Dancing: a spin and a hop for a few seconds after they sing, a gentle sway otherwise.
        const dancing = corner.sung && t - corner.since < 4;
        corner.dolls.forEach((doll, k) => {
          const { base, yaw } = doll.userData;
          doll.position.y = base.y + (dancing ? Math.abs(Math.sin(t * 8 + k)) * 0.45 : 0);
          doll.rotation.set(0, yaw + (dancing ? (t - corner.since) * 6 : Math.sin(t * 2 + k) * 0.25), 0);
        });
      });
      // Flowers open wide and glow bright once their corner has been woken.
      for (const flower of flowers) {
        const corner = corners[flower.corner];
        const want = corner.sung ? 1 : 0.4;
        const k = Math.min(1, dt * 3);
        flower.mesh.scale.x += (want - flower.mesh.scale.x) * k;
        flower.mesh.scale.z += (want - flower.mesh.scale.z) * k;
        flower.mesh.scale.y += ((corner.sung ? 0.8 : 0.6) - flower.mesh.scale.y) * k;
        flower.mesh.material.emissiveIntensity += ((corner.sung ? 0.9 : 0.15) - flower.mesh.material.emissiveIntensity) * k;
      }
      notes.forEach((n, i) => {
        if (!n.used || !n.live) return;
        n.note.rotation.y = t * 2 + i;
        if (Math.abs(n.s - here) < 1.2 && state.lean * n.side > 0.35) {
          setNote(n, i, false);
          state.caught += 1;
          state.points += 1;
          audio.chime(state.caught - 1);
          burst(n.note.position.x, n.note.position.y, n.note.position.z, 16, { speed: 2.6, size: 0.3, span: 0.8, color: new THREE.Color('#ff9ac0') });
        }
      });

      people.forEach((person, i) => {
        const [side, back] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, back).applyAxisAngle(UP, boat.rotation.y).add(boat.position);
        person.root.position.copy(seat);
        person.heading = boat.rotation.y;
        person.root.rotation.set(0, boat.rotation.y, 0);
      });
    },

    view(t, ctx, position, look) {
      frame(state.s - 7.5);
      position.copy(f.position);
      position.y += 4;
      frame(state.s + 4);
      look.copy(f.position);
      look.y += 1.2;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      notes.forEach((n, i) => setNote(n, i, false));
      state.s = START;
      place(0);
    },
  };
}
