// Pirates of the Caribbean: a gentle boat ride in Adventureland, from the
// brief's Pirate Lagoon Boat Ride. Behind an old stone fort with a striped flag,
// the boat drifts through a warm, lantern-lit night: a cove full of lanterns,
// a pirate ship and a fort trading harmless splash cannonballs, a little town
// where cheerful pirates sing, a dog with the jail keys in his mouth, and a
// cave piled with treasure. Never scary: the pirates are round and smiling, the
// cannons only make splashes, and there are no skeletons.
//
// Tap the wand as the boat passes each scene and it comes alive (the pirates
// sing a shanty of our own, the dog wags, the chests burst open). Lean to catch
// floating gold coins. Built under the park, behind the soft fade, like the
// small world (rides/smallworld.js, whose shape this shares).

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

// The front, in Adventureland's south-east corner.
export const PIRATES = { x: -27, z: 22 };
const R = { x: -27, y: -260, z: 22 }; // the cove, deep under the park
// The canal: [x, z] from the middle of the room, round its six corners.
const PATH = [[-24, -2], [-20, -14], [-6, -17], [6, -12], [18, -17], [27, -6], [24, 8], [12, 15], [0, 10], [-12, 16], [-24, 11]];
const START = 1;
const LEVELS = [
  { name: 'Lantern Cove', icon: '🏮', speed: 2.6, notes: 10, spacing: 8 },
  { name: 'Splash Battle', icon: '💦', speed: 3.1, notes: 14, spacing: 6.5 },
  { name: 'Treasure Cave', icon: '💰', speed: 3.6, notes: 18, spacing: 5.2 },
];
const MAX_NOTES = 18;
// The shanty the pirates sing: a jolly tune of our own (semitones above C).
const TUNE = [7, 7, 12, 12, 11, 9, 7, 4, 5, 7, 9, 7, 4, 2];
const SKIN = ['#f6d3b8', '#e8b48f', '#c98a5e', '#a86a42', '#7a4a2c', '#5a3420'];
const BRIGHT = ['#ff6fa8', '#ffcf3a', '#5fd0ff', '#7ee07a', '#b98aff', '#ff8a5a', '#ffffff'];

function makePirate(i) {
  const pirate = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: SKIN[(i * 2 + 1) % SKIN.length] });
  const shirt = new THREE.MeshLambertMaterial({ color: ['#ffffff', '#f2e6cf', '#ffe6a0'][i % 3] });
  const stripe = new THREE.MeshLambertMaterial({ color: ['#e8475c', '#3b6fd6', '#5fae4a'][i % 3] });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const boots = new THREE.MeshLambertMaterial({ color: '#3a2a20' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.8, 14), shirt);
  body.position.y = 0.75;
  pirate.add(body);
  for (let k = 0; k < 3; k += 1) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4 + k * 0.02, 0.41 + k * 0.02, 0.08, 14), stripe);
    band.position.y = 0.5 + k * 0.22;
    pirate.add(band);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skin);
  head.position.y = 1.42;
  const bandana = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), stripe);
  bandana.position.y = 1.45;
  pirate.add(head, bandana);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
    eye.position.set(side * 0.11, 1.46, 0.29);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 0.34), boots);
    boot.position.set(side * 0.17, 0.18, 0.03);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), shirt);
    arm.position.set(side * 0.46, 0.9, 0);
    arm.rotation.z = side * 0.5;
    pirate.add(eye, boot, arm);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12, Math.PI), dark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 1.34, 0.3);
  pirate.add(smile);
  return mergeInside(pirate);
}

function makeBoat() {
  const boat = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const trim = new THREE.MeshLambertMaterial({ color: '#c0392b' });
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

export function createPirates({ scene, world }) {
  // ---- the front: an old stone fort with a striped flag, palms and lanterns ----
  const F = PIRATES;
  const front = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: '#c9b99a' });
  const stoneDark = new THREE.MeshLambertMaterial({ color: '#a89878' });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    front.add(mesh);
    return mesh;
  };
  // In its own frame: +z toward the way in (north), x across.
  put(new THREE.BoxGeometry(8, 4.6, 3), stone, 0, 2.3, 0);
  for (let i = 0; i < 6; i += 1) put(new THREE.BoxGeometry(0.9, 0.8, 3.1), stoneDark, -3.4 + i * 1.36, 5, 0);
  for (const x of [-4.4, 4.4]) {
    put(new THREE.CylinderGeometry(1.3, 1.5, 6.4, 10), stone, x, 3.2, 0);
    put(new THREE.CylinderGeometry(1.5, 1.5, 0.6, 10), stoneDark, x, 6.7, 0);
  }
  put(new THREE.BoxGeometry(2.6, 3.2, 0.3), new THREE.MeshLambertMaterial({ color: '#3a2a20' }), 0, 1.6, 1.4); // the doorway
  put(new THREE.CylinderGeometry(1.3, 1.3, 0.32, 16, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#3a2a20' }), 0, 3.2, 1.4).rotation.x = Math.PI / 2;
  put(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), new THREE.MeshLambertMaterial({ color: '#5a3a24' }), 4.4, 9.4, 0);
  const flag = put(new THREE.BoxGeometry(1.8, 1.1, 0.05), new THREE.MeshLambertMaterial({ color: '#e8475c' }), 5.3, 11.2, 0);
  for (let k = 0; k < 2; k += 1) put(new THREE.BoxGeometry(1.8, 0.2, 0.06), new THREE.MeshLambertMaterial({ color: '#ffffff' }), 5.3, 10.95 + k * 0.45, 0);
  for (const x of [-2, 2]) put(new THREE.BoxGeometry(0.4, 0.55, 0.4), new THREE.MeshLambertMaterial({ color: '#ffe6a0', emissive: '#ffb84a', emissiveIntensity: 0.9 }), x, 3.4, 1.65);
  // Two palm trees and a barrel.
  for (const x of [-6.6, 6.6]) {
    put(new THREE.CylinderGeometry(0.22, 0.3, 6, 8), new THREE.MeshLambertMaterial({ color: '#8a5a3a' }), x, 3, 1.4);
    const leaves = put(new THREE.SphereGeometry(2, 8, 6), new THREE.MeshLambertMaterial({ color: '#3fae5a' }), x, 6.2, 1.4);
    leaves.scale.y = 0.35;
  }
  put(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 12), new THREE.MeshLambertMaterial({ color: '#a8703e' }), 2.6, 0.45, 2.2);
  front.position.set(F.x, 0, F.z);
  front.rotation.y = Math.PI; // facing north, toward Adventureland's paths
  mergeInside(front, [], true);
  scene.add(front);
  for (let i = -2; i <= 2; i += 1) world.colliders.push({ x: F.x + i * 2.2, z: F.z, r: 1.6 });
  const gate = { x: F.x, z: F.z - 3.6 };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Pirates of the Caribbean', { width: 7, height: 3.8, color: '#c0392b' });
  sign.position.set(F.x - 6.6, 0, F.z - 4.6);
  sign.rotation.y = 0.5;
  scene.add(sign);
  world.colliders.push({ x: sign.position.x - 3, z: sign.position.z + 1.6, r: 0.3 }, { x: sign.position.x + 3, z: sign.position.z - 1.6, r: 0.3 });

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
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#3a3050'), 0, -0.2, 0);
  // Walls in soft stripes, a ceiling of pale blue with gold stars.
  // Night: deep blue walls and sky, with rocky edges.
  for (const z of [-23, 23]) add(new THREE.BoxGeometry(70, 18, 0.4), flat('#1e2a5a'), 0, 9, z);
  for (const x of [-35, 35]) add(new THREE.BoxGeometry(0.4, 18, 46), flat('#1e2a5a'), x, 9, 0);
  add(new THREE.BoxGeometry(70, 0.4, 46), flat('#141c44'), 0, 18, 0);
  for (let i = 0; i < 22; i += 1) {
    const rock = add(new THREE.DodecahedronGeometry(2 + (i % 3), 0), flat('#5a5070'), -33 + (i % 11) * 6.6, 1.2, i < 11 ? -21 : 21);
    rock.scale.y = 0.7;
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
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: '#2f6fae', emissive: '#1a4f8a', emissiveIntensity: 0.45, side: THREE.DoubleSide, fog: false })));
  }

  // ---- six corners of the world, each with its own scenery and a group of dolls ----
  const corners = [];
  const CORNERS = ['lanterns', 'ship', 'fort', 'town', 'dog', 'treasure'];
  const lanternSpots = [];
  CORNERS.forEach((kind, i) => {
    const s = START + 6 + ((i + 0.5) / CORNERS.length) * (length - 10);
    frame(s);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * 6);
    const x = at.x - R.x;
    const z = at.z - R.z;
    const g = (geometry, color, dx, y, dz, glow = 0) => add(geometry, flat(color, glow ? { emissive: color, emissiveIntensity: glow } : undefined), x + dx, y, z + dz);
    g(new THREE.CylinderGeometry(4.2, 4.4, 0.5, 24), kind === 'treasure' ? '#6a5a7a' : '#d8c08a', 0, 0.25, 0);
    if (kind === 'lanterns') {
      for (let k = 0; k < 4; k += 1) g(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 6), '#5a3a24', -2 + k * 1.3, 1.9, -1.6);
      for (let k = 0; k < 9; k += 1) {
        g(new THREE.BoxGeometry(0.4, 0.5, 0.4), '#ffb84a', -2.2 + (k % 5) * 1.1, 3.2 + Math.floor(k / 5) * 0.8, -1.2, 1);
        lanternSpots.push([at.x - 2.2 + (k % 5) * 1.1, R.y + 3.2 + Math.floor(k / 5) * 0.8, at.z - 1.2]);
      }
    } else if (kind === 'ship') {
      g(new THREE.BoxGeometry(6, 1.6, 2.4), '#8a5a3a', 0, 1.3, -1.8);
      g(new THREE.BoxGeometry(1.8, 1.2, 2.4), '#6a4a2a', -2.6, 2.4, -1.8);
      g(new THREE.CylinderGeometry(0.12, 0.14, 6, 8), '#5a3a24', 0.6, 4.6, -1.8);
      g(new THREE.BoxGeometry(3, 2, 0.08), '#fff6dc', 0.6, 4.8, -1.75, 0.2);
      g(new THREE.BoxGeometry(1, 0.6, 0.05), '#e8475c', 0.6, 7.7, -1.8);
      for (const dx of [-1.2, 0.4, 2]) g(new THREE.CylinderGeometry(0.18, 0.2, 0.9, 10), '#2a2a32', dx, 1.6, -0.5).rotation.x = Math.PI / 2;
    } else if (kind === 'fort') {
      g(new THREE.BoxGeometry(6, 3, 2.4), '#c9b99a', 0, 1.6, -2);
      for (let k = 0; k < 5; k += 1) g(new THREE.BoxGeometry(0.8, 0.7, 2.4), '#a89878', -2.4 + k * 1.2, 3.4, -2);
      for (const dx of [-1.5, 1.5]) g(new THREE.CylinderGeometry(0.2, 0.22, 1.1, 10), '#2a2a32', dx, 2.2, -0.6).rotation.x = Math.PI / 2;
    } else if (kind === 'town') {
      for (const [dx, tone] of [[-2.2, '#f2c4a0'], [0, '#c4d8f2'], [2.2, '#f2e6a0']]) {
        g(new THREE.BoxGeometry(2, 3, 2), tone, dx, 1.6, -2.2);
        g(new THREE.ConeGeometry(1.6, 1.4, 4), '#b5533c', dx, 3.8, -2.2).rotation.y = Math.PI / 4;
        g(new THREE.BoxGeometry(0.6, 0.6, 0.05), '#ffd98a', dx, 2, -1.18, 0.9);
      }
    } else if (kind === 'dog') {
      // A little jail with a barred window, and the dog sitting outside with the keys.
      g(new THREE.BoxGeometry(3, 3, 2), '#a89878', -1.2, 1.6, -2);
      for (let k = 0; k < 4; k += 1) g(new THREE.BoxGeometry(0.08, 1, 0.08), '#2a2a32', -1.8 + k * 0.4, 2.2, -0.95);
      g(new THREE.SphereGeometry(0.5, 12, 10), '#c98a5e', 1.4, 0.95, 0.2).scale.set(0.9, 1, 1.2); // body
      g(new THREE.SphereGeometry(0.36, 12, 10), '#c98a5e', 1.4, 1.65, 0.7); // head
      for (const ex of [-0.25, 0.25]) g(new THREE.SphereGeometry(0.16, 8, 6), '#8a5a3a', 1.4 + ex, 1.8, 0.6).scale.set(0.6, 1.4, 0.5); // ears
      g(new THREE.TorusGeometry(0.14, 0.03, 6, 12), '#ffd24a', 1.4, 1.5, 1.05, 0.6); // the key ring
      g(new THREE.BoxGeometry(0.05, 0.3, 0.05), '#ffd24a', 1.48, 1.3, 1.08, 0.6);
    } else {
      for (let k = 0; k < 4; k += 1) {
        const pile = g(new THREE.ConeGeometry(1 + (k % 2) * 0.5, 1 + (k % 2) * 0.6, 10), '#ffd24a', -2 + k * 1.4, 0.9, -1.8 + (k % 2) * 0.6, 0.45);
        pile.rotation.y = k;
      }
      for (const dx of [-1, 1.4]) {
        g(new THREE.BoxGeometry(1.2, 0.8, 0.8), '#8a5a3a', dx, 0.9, 0.2);
        g(new THREE.BoxGeometry(1.24, 0.2, 0.84), '#ffd24a', dx, 1.2, 0.2, 0.4);
      }
    }
    // The dolls, in a little ring at the front of the island.
    const dolls = [];
    const crew = kind === 'town' ? 4 : kind === 'ship' || kind === 'fort' ? 2 : 0;
    for (let k = 0; k < crew; k += 1) {
      const doll = makePirate(i * 5 + k);
      const a = -0.9 + (k / Math.max(1, crew - 1)) * 1.8;
      doll.position.set(at.x + Math.sin(a) * 2.6 * -side, R.y + (kind === 'ship' ? 2.1 : kind === 'fort' ? 3.1 : 0.5), at.z + Math.cos(a) * 2.6 - (kind === 'town' ? 0 : 1.6));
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
  // Warm glows for the lanterns.
  const lampGlow = makeGlow(Math.max(1, lanternSpots.length), { twinkle: 0.3, speed: 3, strength: 1 });
  lanternSpots.forEach(([lx, ly, lz], k) => {
    lampGlow.position.setXYZ(k, lx, ly, lz);
    lampGlow.color.setXYZ(k, 1, 0.75, 0.4);
    lampGlow.size.setX(k, 2.2);
    lampGlow.phase.setX(k, k * 0.13);
  });
  inside.add(lampGlow.points);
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
    twinkles.color.setXYZ(i, 1, 0.97, 0.85);
    twinkles.size.setX(i, 1.4);
    twinkles.phase.setX(i, (i * 0.37) % 1);
  }
  inside.add(twinkles.points);

  // ---- music notes to catch ----
  const noteMat = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
  const notes = [];
  for (let i = 0; i < MAX_NOTES; i += 1) {
    const note = new THREE.Group();
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18), noteMat);
    coin.rotation.x = Math.PI / 2;
    note.add(coin);
    note.visible = false;
    inside.add(note);
    notes.push({ note, s: 0, side: 1, live: false, used: false });
  }
  const noteGlow = makeGlow(MAX_NOTES, { twinkle: 0.4, speed: 3, strength: 1 });
  notes.forEach((n, i) => {
    noteGlow.color.setXYZ(i, 1, 0.85, 0.4);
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
  const keeper = levelKeeper('omft.pirates', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'coins and scenes' });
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
    id: 'pirates',
    name: 'Pirates of the Caribbean',
    icon: '🦜',
    gate,
    exit: { x: gate.x, z: gate.z - 1.8, yaw: Math.PI },
    teleports: true,
    seconds: 150,
    hint: 'Tap your wand at each scene to bring it to life, and lean to catch the gold coins!',
    score: () => `💰 ${state.points}`,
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
      // The ship and the fort trade splash cannonballs: harmless fountains in the water.
      state.splash = (state.splash || 0) - dt;
      if (state.splash <= 0) {
        state.splash = 1.4;
        for (const corner of corners) {
          if (corner.kind !== 'ship' && corner.kind !== 'fort') continue;
          if (Math.abs(corner.s - here) > 26) continue;
          const sx = corner.spark.x + (Math.random() - 0.5) * 4;
          const sz = corner.spark.z + (Math.random() - 0.5) * 4;
          burst(sx, R.y + 0.3, sz, 26, { speed: 3.5, size: 0.4, span: 0.9, up: 4, color: new THREE.Color('#bfe6ff') });
          audio.splash(false);
        }
      }
      corners.forEach((corner) => {
        const gap = corner.s - here;
        if (!corner.sung && wave && gap > -5 && gap < 6) {
          corner.sung = true;
          corner.since = t;
          state.points += 2;
          sparks.size.setX(corner.i, 0);
          sparks.size.needsUpdate = true;
          // The pirates sing a few notes of the shanty; the dog barks happily; the chests burst with gold.
          TUNE.slice((corner.i * 3) % 8, ((corner.i * 3) % 8) + 6).forEach((step, k) => setTimeout(() => audio.chime(step % 12), k * 170));
          if (corner.kind === 'dog') audio.boing();
          if (corner.kind === 'treasure') audio.treasure();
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
