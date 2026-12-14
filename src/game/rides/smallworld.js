// "it's a small world": a gentle boat ride in Fantasyland. Behind a white-and-
// gold clock-tower front with pastel spires and a smiling sun on the clock, a
// little boat floats along a winding canal through a bright, sparkly room
// with one corner for each part of the world: snowy ice with penguins,
// windmills and tulips, pagodas and lanterns, a savanna with giraffes and
// acacias, a rainforest with parrots, and kangaroos in the outback.
//
// Dolls of every skin tone, in bright colours (no costumes or national dress),
// stand in each corner. Tap the wand as the boat passes a group and they spin,
// jump and sing a few notes of a music-box tune of our own (not the ride's
// famous song). Lean to catch floating music notes. Like the kitchen, the room
// is built out of sight under the park and the ride starts behind a soft fade.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, by Fantasyland (east of the carousel, west of the teacups).
export const SMALL_WORLD = { x: 45, z: -98 };
const R = { x: 45, y: -120, z: -98 }; // the room, deep under the park
// The canal: [x, z] from the middle of the room, round its six corners.
const PATH = [[-24, -2], [-20, -14], [-6, -17], [6, -12], [18, -17], [27, -6], [24, 8], [12, 15], [0, 10], [-12, 16], [-24, 11]];
const START = 1;
const LEVELS = [
  { name: 'Hello, World', icon: '🌍', speed: 2.6, notes: 10, spacing: 8 },
  { name: 'Sing Along', icon: '🎶', speed: 3.1, notes: 14, spacing: 6.5 },
  { name: 'Everyone Dances', icon: '💃', speed: 3.6, notes: 18, spacing: 5.2 },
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
  const hull = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const trim = new THREE.MeshLambertMaterial({ color: '#ff9ac0' });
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

export function createSmallWorld({ scene, world }) {
  // ---- the front: a white-and-gold clock tower with pastel spires ----
  const F = SMALL_WORLD;
  const front = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: '#fffdf6' });
  const goldMat = new THREE.MeshLambertMaterial({ color: '#ffd24a', emissive: '#a8761a', emissiveIntensity: 0.25 });
  const pastel = ['#ff9ac0', '#9fd8ff', '#b8f0a0', '#ffe08a', '#d2b8ff'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  // In its own frame: +z toward the way in (west), x across.
  put(new THREE.BoxGeometry(14, 6, 2), white, 0, 3, 0);
  put(new THREE.BoxGeometry(14.4, 0.4, 2.4), goldMat, 0, 6.1, 0);
  for (let i = 0; i < 9; i += 1) {
    const x = -6.4 + i * 1.6;
    const h = 2 + ((i * 7) % 5) * 0.6;
    put(new THREE.BoxGeometry(1.2, h, 1.2), white, x, 6.2 + h / 2, -0.2);
    put(new THREE.ConeGeometry(0.85, 2.2, 4), pastel[i % pastel.length], x, 6.2 + h + 1.1, -0.2).rotation.y = Math.PI / 4;
    put(new THREE.SphereGeometry(0.18, 8, 6), goldMat, x, 6.2 + h + 2.3, -0.2);
  }
  // The clock tower in the middle, with a smiling sun for a clock face.
  put(new THREE.BoxGeometry(3.4, 7, 2.6), white, 0, 9.5, 0);
  put(new THREE.ConeGeometry(2.4, 4, 4), pastel[3], 0, 15, 0).rotation.y = Math.PI / 4;
  put(new THREE.SphereGeometry(0.35, 10, 8), goldMat, 0, 17.2, 0);
  const sun = put(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 24), goldMat, 0, 10.6, 1.36);
  sun.rotation.x = Math.PI / 2;
  const face = put(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 24), new THREE.MeshLambertMaterial({ color: '#fff3a0' }), 0, 10.6, 1.42);
  face.rotation.x = Math.PI / 2;
  const hands = new THREE.Group();
  const hand = (len, w) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.06), new THREE.MeshBasicMaterial({ color: '#5c4a40' }));
    mesh.position.y = len / 2;
    const holder = new THREE.Group();
    holder.add(mesh);
    hands.add(holder);
    return holder;
  };
  const minute = hand(0.75, 0.08);
  const hour = hand(0.5, 0.11);
  hands.position.set(0, 10.6, 1.52);
  front.add(hands);
  // An arched doorway with a pink curtain, and a row of little flags.
  put(new THREE.BoxGeometry(3.4, 3.6, 0.2), pastel[0], 0, 1.8, 1.02);
  put(new THREE.CylinderGeometry(1.7, 1.7, 0.22, 20, 1, false, -Math.PI / 2, Math.PI), pastel[0], 0, 3.6, 1.02).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i += 1) put(new THREE.ConeGeometry(0.22, 0.5, 3), pastel[i % pastel.length], -6.6 + i * 1.2, 5.6, 1.1).rotation.z = Math.PI;
  front.position.set(F.x + 1.5, 0, F.z);
  front.rotation.y = -Math.PI / 2; // facing west, toward Fantasyland
  // The clock's hands keep moving, so they stay out of the merge.
  mergeInside(front, [hands], true);
  scene.add(front);
  for (let i = -3; i <= 3; i += 1) world.colliders.push({ x: F.x + 1.5, z: F.z + i * 2, r: 1.4 });
  const gate = { x: F.x - 3.2, z: F.z };
  const marker = rideMarker(scene, gate);
  const sign = nameArch("it's a small world", { width: 6.6, height: 4, color: '#ff6fa8' });
  sign.position.set(gate.x - 2.6, 0, F.z - 5.8);
  sign.rotation.y = Math.PI / 2;
  scene.add(sign);
  for (const side of [-3.3, 3.3]) world.colliders.push({ x: sign.position.x, z: sign.position.z + side, r: 0.3 });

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
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#fff3fb'), 0, -0.2, 0);
  // Walls in soft stripes, a ceiling of pale blue with gold stars.
  const stripes = ['#ffe3f0', '#e3f4ff', '#f0ffe3', '#fff6d8'];
  for (let i = 0; i < 14; i += 1) add(new THREE.BoxGeometry(5, 18, 0.4), flat(stripes[i % 4]), -32.5 + i * 5, 9, -23);
  for (let i = 0; i < 14; i += 1) add(new THREE.BoxGeometry(5, 18, 0.4), flat(stripes[(i + 2) % 4]), -32.5 + i * 5, 9, 23);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 18, 46), flat('#fff6d8'), x, 9, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#d8ecff'), 0, 18, 0);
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
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#5fc8ff', emissive: '#2a8fd0', emissiveIntensity: 0.35, side: THREE.DoubleSide, fog: false })));
  }

  // ---- six corners of the world, each with its own scenery and a group of dolls ----
  const corners = [];
  const CORNERS = ['snow', 'windmill', 'pagoda', 'savanna', 'rainforest', 'outback'];
  CORNERS.forEach((kind, i) => {
    const s = START + 6 + ((i + 0.5) / CORNERS.length) * (length - 10);
    frame(s);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * 6);
    const x = at.x - R.x;
    const z = at.z - R.z;
    const g = (geometry, color, dx, y, dz) => add(geometry, flat(color), x + dx, y, z + dz);
    // An island for the corner.
    g(new THREE.CylinderGeometry(4.2, 4.4, 0.5, 24), kind === 'snow' ? '#f6fbff' : kind === 'savanna' || kind === 'outback' ? '#f2d08a' : '#9fe08a', 0, 0.25, 0);
    if (kind === 'snow') {
      g(new THREE.ConeGeometry(2, 4, 6), '#e4f6ff', -1.8, 2.2, -1.8);
      g(new THREE.ConeGeometry(1.4, 3, 6), '#cfeaff', 1.6, 1.7, -2.2);
      for (let k = 0; k < 3; k += 1) {
        g(new THREE.SphereGeometry(0.35, 10, 8), '#2a2a32', 2 + k * 0.7, 0.85, 1.2).scale.y = 1.4;
        g(new THREE.SphereGeometry(0.22, 10, 8), '#ffffff', 2 + k * 0.7, 0.8, 1.42);
      }
    } else if (kind === 'windmill') {
      g(new THREE.CylinderGeometry(0.9, 1.3, 4.5, 8), '#e8564e', -1.6, 2.5, -1.8);
      g(new THREE.ConeGeometry(1.2, 1.4, 8), '#5a4a3a', -1.6, 5.4, -1.8);
      const sails = g(new THREE.BoxGeometry(5, 0.4, 0.1), '#fffdf6', -1.6, 4.4, -0.8);
      sails.rotation.z = 0.5;
      g(new THREE.BoxGeometry(0.4, 5, 0.1), '#fffdf6', -1.6, 4.4, -0.8).rotation.z = 0.5;
      for (let k = 0; k < 8; k += 1) g(new THREE.SphereGeometry(0.22, 8, 6), BRIGHT[k % 5], 0.5 + (k % 4) * 0.6, 0.75, 1.5 + Math.floor(k / 4) * 0.6);
    } else if (kind === 'pagoda') {
      for (let k = 0; k < 3; k += 1) {
        g(new THREE.BoxGeometry(2.4 - k * 0.5, 1.2, 2.4 - k * 0.5), '#e8564e', -1.5, 1.1 + k * 1.6, -1.6);
        g(new THREE.ConeGeometry(2.3 - k * 0.45, 0.6, 4), '#3f6fb8', -1.5, 1.9 + k * 1.6, -1.6).rotation.y = Math.PI / 4;
      }
      for (let k = 0; k < 4; k += 1) add(new THREE.SphereGeometry(0.3, 10, 8), flat('#ff8a5a', { emissive: '#ff6a2a', emissiveIntensity: 0.6 }), x + 0.5 + k * 0.8, 3.2, z + 1.4);
    } else if (kind === 'savanna') {
      g(new THREE.CylinderGeometry(0.2, 0.25, 2.6, 8), '#8a5a3a', -1.8, 1.8, -1.8);
      g(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 14), '#5fae4a', -1.8, 3.2, -1.8);
      g(new THREE.CylinderGeometry(0.16, 0.2, 2.6, 8), '#f2c04a', 1.8, 1.8, -1.2); // a giraffe's neck
      g(new THREE.BoxGeometry(0.5, 0.4, 0.8), '#f2c04a', 1.8, 3.2, -0.9);
      g(new THREE.BoxGeometry(1.2, 0.8, 1.8), '#f2c04a', 1.8, 1.0, -1.6);
    } else if (kind === 'rainforest') {
      for (let k = 0; k < 3; k += 1) {
        g(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 8), '#7a5a3a', -2 + k * 1.6, 2.1, -2);
        g(new THREE.SphereGeometry(1.3, 10, 8), '#3faa5a', -2 + k * 1.6, 4.2, -2);
      }
      for (const [dx, tone] of [[-1, '#e8564e'], [0.6, '#3b6fd6'], [2, '#ffcf3a']]) g(new THREE.SphereGeometry(0.3, 8, 6), tone, dx, 3.4, -1.1).scale.set(0.8, 1.2, 0.8);
    } else {
      g(new THREE.DodecahedronGeometry(1.6, 0), '#d8743c', -1.6, 1.2, -1.8);
      for (const dx of [1.2, 2.4]) {
        g(new THREE.SphereGeometry(0.5, 10, 8), '#c88a5a', dx, 1.2, -1.2).scale.set(0.8, 1.2, 0.8);
        g(new THREE.SphereGeometry(0.28, 10, 8), '#c88a5a', dx, 2.1, -1);
      }
    }
    // The dolls, in a little ring at the front of the island.
    const dolls = [];
    for (let k = 0; k < 5; k += 1) {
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
  const noteMat = new THREE.MeshBasicMaterial({ color: '#ff6fa8' });
  const notes = [];
  for (let i = 0; i < MAX_NOTES; i += 1) {
    const note = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), noteMat);
    head.scale.set(1.2, 0.9, 0.6);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.06), noteMat);
    stem.position.set(0.22, 0.35, 0);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), noteMat);
    flag.position.set(0.34, 0.68, 0);
    flag.rotation.z = -0.5;
    note.add(head, stem, flag);
    note.visible = false;
    inside.add(note);
    notes.push({ note, s: 0, side: 1, live: false, used: false });
  }
  const noteGlow = makeGlow(MAX_NOTES, { twinkle: 0.4, speed: 3, strength: 1 });
  notes.forEach((n, i) => {
    noteGlow.color.setXYZ(i, 1, 0.6, 0.85);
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
  const keeper = levelKeeper('omft.smallworld', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'notes and songs' });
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
    id: 'smallworld',
    name: "it's a small world",
    icon: '⛵',
    gate,
    exit: { x: gate.x - 1.6, z: gate.z, yaw: -Math.PI / 2 },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand as you float past the dolls and they will sing! Lean to catch the music notes.',
    score: () => `🎶 ${state.points}`,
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
      // The clock keeps time, a little fast.
      minute.rotation.z = -time * 0.5;
      hour.rotation.z = -time * 0.04;
    },

    begin({ people }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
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
