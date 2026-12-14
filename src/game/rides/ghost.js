// Friendly Ghost Manor: a lilac Victorian manor in Liberty Square with warm
// lit windows, and a slow little carriage ride round it at night. The track
// runs through the garden and the manor's open ballroom, where pastel ghosts
// waltz overhead and the piano and harp play themselves. Shy ghosts peek out
// as the carriages come by: tap your wand while one is peeking and it does a
// silly trick with a giggle. Lean to catch the floating candles.
//
// Never scary: the ghosts are round, pastel and smiling, there are no
// skeletons, no screams and no dark corners, and nothing ever jumps at her.
//
// Three levels, each a little quicker with more ghosts; every ride earns a
// medal. Shares its shape with the Galaxy Coaster (rides/galaxy.js).

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';
import { aimAlong, buildTrack } from './track.js';

// The manor stands in the middle of the loop; the track goes round it: west
// along the front (the station), round the west end, east through the
// ballroom on the south side, and round the east end back to the station.
export const MANOR = { x: -54, z: -34 };
const LOOP = [];
{
  const ends = [[-50, 1], [-58, -1]]; // [centre x, which way the end bulges]
  // the front, heading west
  for (const x of [-50, -52.7, -55.3]) LOOP.push([x, 0.32, -39]);
  // the west end
  for (let i = 0; i <= 6; i += 1) {
    const a = -Math.PI / 2 - (i / 6) * Math.PI;
    LOOP.push([ends[1][0] + Math.cos(a) * 5, 0.32, MANOR.z + Math.sin(a) * 5]);
  }
  // the ballroom, heading east
  for (const x of [-55.3, -52.7]) LOOP.push([x, 0.32, -29]);
  // the east end
  for (let i = 0; i <= 6; i += 1) {
    const a = Math.PI / 2 - (i / 6) * Math.PI;
    LOOP.push([ends[0][0] + Math.cos(a) * 5, 0.32, MANOR.z + Math.sin(a) * 5]);
  }
  LOOP.pop(); // the loop closes itself
}
const CARS = 2;
const GAP = 2.3; // metres between carriages
const STATION = 2.6; // where the front carriage waits, metres along the track
const LEVELS = [
  { name: 'Moonlit Garden', icon: '🌙', laps: 2, speed: 2.5, ghosts: 3, spacing: 6.5, run: 1, swap: 6 },
  { name: 'Ghostly Ballroom', icon: '👻', laps: 2, speed: 3.0, ghosts: 5, spacing: 5.5, run: 2, swap: 6.5 },
  { name: 'Midnight Waltz', icon: '🕯️', laps: 3, speed: 3.4, ghosts: 7, spacing: 4.8, run: 2, swap: 6.5 },
];
const MAX_CANDLES = 20;
const MAX_GHOSTS = 7;
const PASTELS = ['#c9f5e4', '#e4d2ff', '#ffd6ec', '#d2e9ff', '#fff2bd', '#d8ffd0'];
const TRICKS = ['twirl', 'flip', 'grow', 'hop'];

// One friendly ghost: a round little sheet with a wavy hem, dot eyes, rosy cheeks and nub arms.
let ghostGeometry = null;
function ghostShape() {
  if (ghostGeometry) return ghostGeometry;
  const profile = [];
  const steps = 10;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push(new THREE.Vector2(Math.sin(a) * 0.5, 0.62 + Math.cos(a) * 0.5)); // the round head
  }
  profile.push(new THREE.Vector2(0.53, 0.35), new THREE.Vector2(0.58, 0.08), new THREE.Vector2(0.6, 0));
  const geometry = new THREE.LatheGeometry(profile, 24);
  // A wavy hem.
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) < 0.01) pos.setY(i, pos.getY(i) + Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 6) * 0.07);
  }
  geometry.computeVertexNormals();
  ghostGeometry = geometry;
  return geometry;
}
const faceMat = new THREE.MeshBasicMaterial({ color: '#3a2f4a' });
const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff9cc2' });
function makeGhost(tone, scale = 1) {
  const ghost = new THREE.Group();
  const sheet = new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.45, transparent: true, opacity: 0.92 });
  const body = new THREE.Mesh(ghostShape(), sheet);
  ghost.add(body);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), faceMat);
    eye.scale.set(0.8, 1.25, 0.6);
    eye.position.set(side * 0.17, 0.72, 0.46);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), cheekMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * 0.29, 0.58, 0.42);
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), sheet);
    arm.scale.set(1.4, 0.8, 0.8);
    arm.position.set(side * 0.58, 0.45, 0.05);
    arm.rotation.z = side * 0.5;
    ghost.add(eye, cheek, arm);
  }
  // A happy little smile.
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12, Math.PI), faceMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.6, 0.48);
  ghost.add(smile);
  mergeInside(ghost); // three draw calls a ghost: the sheet, the face and the cheeks
  ghost.scale.setScalar(scale);
  ghost.userData.sheet = sheet;
  return ghost;
}

// A doom-buggy-style carriage: a rounded plum shell with a hood over the seat.
function makeCarriage(index) {
  const car = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color: index % 2 ? '#6f4c9a' : '#7d56ad' });
  const trim = new THREE.MeshLambertMaterial({ color: '#ffd27a', emissive: '#a8761a', emissiveIntensity: 0.4 });
  const seat = new THREE.MeshLambertMaterial({ color: '#c45a8a' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 1.9), shell);
  base.position.y = 0.45;
  car.add(base);
  // The back and hood: half a ball behind and over the riders.
  const hood = new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell);
  hood.scale.set(0.9, 1.05, 0.62);
  hood.rotation.x = -Math.PI / 2 + 0.25;
  hood.position.set(0, 0.75, -0.75);
  car.add(hood);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 1.1), seat);
  cushion.position.set(0, 0.7, -0.15);
  car.add(cushion);
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.18), shell);
  front.position.set(0, 0.8, 0.88);
  car.add(front);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.22), trim);
  band.position.set(0, 1.07, 0.88);
  car.add(band);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 1.8), shell);
    wall.position.set(side * 0.9, 0.78, 0);
    car.add(wall);
  }
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(car);
}

// A checkerboard for the ballroom floor.
function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      g.fillStyle = (x + y) % 2 ? '#f3e6ff' : '#b79be0';
      g.fillRect(x * 8, y * 8, 8, 8);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 1.2);
  return texture;
}

export function createGhostManor({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#ffd27a', tie: '#5b3f7a', post: '#e9e0f5', gauge: 0.45 });
  const gate = { x: -54, z: -42.4 };
  const marker = rideMarker(scene, gate);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const solid = (x, z, r) => world.colliders.push({ x, z, r });

  // Walkers keep off the rails.
  for (let s = 0; s < track.length; s += 1.5) {
    track.frame(s, f);
    if (Math.round(s / 1.5) % 2 === 0) solid(f.position.x, f.position.z, 1.1);
  }

  const still = new THREE.Group();
  const mats = new Map();
  const mat = (color, options) => {
    const key = color + JSON.stringify(options || {});
    if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, ...options }));
    return mats.get(key);
  };
  const add = (geometry, color, x, y, z, options) => {
    const mesh = new THREE.Mesh(geometry, mat(color, options));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    still.add(mesh);
    return mesh;
  };
  const box = (w, h, d, color, x, y, z, options) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z, options);
  const windowLit = { emissive: '#ffb84a', emissiveIntensity: 0.9 };
  const lampSpots = [];

  // ---- the manor: two storeys, a steep roof, a round tower and warm windows ----
  const M = MANOR;
  const W = 6.4; // east-west
  const D = 4.6; // north-south
  box(W, 3.2, D, '#c3b0e3', M.x, 1.6, M.z);
  box(W + 0.3, 0.25, D + 0.3, '#fff3dc', M.x, 3.25, M.z);
  box(W - 0.2, 2.7, D - 0.2, '#b6a0da', M.x, 4.7, M.z);
  box(W + 0.4, 0.22, D + 0.4, '#fff3dc', M.x, 6.1, M.z);
  // A steep hipped roof.
  const roof = add(new THREE.ConeGeometry(1, 1, 4), '#5b3f7a', M.x, 7.7, M.z);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set((W + 0.6) * 0.72, 3.2, (D + 0.6) * 0.72);
  box(0.7, 2.2, 0.7, '#8a5a6a', M.x + 1.6, 8.2, M.z + 0.6); // chimney
  // The round tower at the front-west corner, with a pointed roof and a gold star.
  const tower = { x: M.x - W / 2 + 0.4, z: M.z - D / 2 + 0.3 };
  add(new THREE.CylinderGeometry(1.15, 1.25, 8.6, 16), '#c3b0e3', tower.x, 4.3, tower.z);
  add(new THREE.CylinderGeometry(1.35, 1.35, 0.25, 16), '#fff3dc', tower.x, 8.6, tower.z);
  add(new THREE.ConeGeometry(1.45, 3.6, 16), '#5b3f7a', tower.x, 10.5, tower.z);
  add(new THREE.OctahedronGeometry(0.35, 0), '#ffd24a', tower.x, 12.6, tower.z, { emissive: '#c88a10', emissiveIntensity: 0.6 });
  solid(M.x - 1.6, M.z, 2.6);
  solid(M.x + 1.6, M.z, 2.6);
  // Windows all round, lit warm (they glow brighter at night).
  const windows = [];
  for (const [y, h] of [[1.8, 1.3], [4.7, 1.2]]) {
    for (const x of [-2.2, -0.75, 0.75, 2.2]) {
      for (const side of [-1, 1]) windows.push([M.x + x, y, M.z + side * (D / 2 + 0.03), 0.8, h, 0.06]);
    }
    for (const z of [-1, 1]) for (const side of [-1, 1]) windows.push([M.x + side * (W / 2 + 0.03), y, M.z + z, 0.06, h, 0.8]);
  }
  for (const y of [3.4, 6.2]) windows.push([tower.x, y, tower.z - 1.2, 0.6, 1, 0.1]);
  for (const [x, y, z, w, h, d] of windows) {
    if (Math.abs(x - M.x) < 1 && z < M.z && y < 3) continue; // the front door goes here
    box(w, h, d, '#ffd98a', x, y, z, windowLit);
    box(w + 0.2, 0.12, d + 0.2, '#fff3dc', x, y - h / 2 - 0.06, z); // the sill
  }
  // The front door, with a round window and a lantern each side.
  box(1.2, 2.1, 0.1, '#6a3f6a', M.x, 1.05, M.z - D / 2 - 0.05);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14), '#ffd98a', M.x, 1.7, M.z - D / 2 - 0.12, windowLit).rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    box(0.26, 0.4, 0.26, '#ffe6a0', M.x + side * 1.05, 2.2, M.z - D / 2 - 0.2, { emissive: '#ffb84a', emissiveIntensity: 1 });
    lampSpots.push([M.x + side * 1.05, 2.2, M.z - D / 2 - 0.25, 3.2]);
  }

  // ---- the ballroom: an open hall along the manor's south side, with a chandelier ----
  const hall = { x: M.x, z: -28.9, w: 11, d: 4.8 };
  const floor = new THREE.Mesh(new THREE.BoxGeometry(hall.w, 0.16, hall.d), new THREE.MeshLambertMaterial({ map: floorTexture() }));
  floor.position.set(hall.x, 0.08, hall.z);
  floor.receiveShadow = true;
  still.add(floor);
  const columns = [];
  for (const x of [-hall.w / 2 + 0.3, -1.8, 1.8, hall.w / 2 - 0.3]) columns.push([hall.x + x, hall.z + hall.d / 2 - 0.25]);
  for (const x of [-hall.w / 2 + 0.3, hall.w / 2 - 0.3]) columns.push([hall.x + x, hall.z - hall.d / 2 + 0.3]);
  for (const [x, z] of columns) {
    add(new THREE.CylinderGeometry(0.2, 0.24, 6, 12), '#fff3dc', x, 3, z);
    add(new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12), '#ffd27a', x, 6, z);
    solid(x, z, 0.35);
  }
  box(hall.w + 0.4, 0.4, hall.d + 0.4, '#6f4c9a', hall.x, 6.3, hall.z);
  box(hall.w + 0.6, 0.16, hall.d + 0.6, '#fff3dc', hall.x, 6.55, hall.z);
  // Little gold crowns along the roof edge.
  for (let i = 0; i < 9; i += 1) add(new THREE.ConeGeometry(0.16, 0.45, 4), '#ffd24a', hall.x - hall.w / 2 + 0.6 + (i * (hall.w - 1.2)) / 8, 6.85, hall.z + hall.d / 2 + 0.2);
  // The piano and the harp that play themselves, on the far side of the floor.
  const piano = { x: hall.x - 3.4, z: hall.z + 1.75 };
  box(1.7, 0.95, 0.7, '#2f2640', piano.x, 0.95, piano.z);
  box(1.7, 0.08, 0.3, '#ffffff', piano.x, 1.42, piano.z - 0.45);
  for (let i = 0; i < 7; i += 1) box(0.08, 0.04, 0.16, '#2f2640', piano.x - 0.65 + i * 0.22, 1.47, piano.z - 0.5);
  for (const side of [-1, 1]) box(0.08, 0.5, 0.08, '#2f2640', piano.x + side * 0.75, 0.25, piano.z);
  const harp = { x: hall.x + 3.6, z: hall.z + 1.75 };
  const harpFrame = add(new THREE.TorusGeometry(0.75, 0.07, 6, 20, Math.PI * 0.75), '#ffd24a', harp.x, 1.3, harp.z, { emissive: '#a8761a', emissiveIntensity: 0.4 });
  harpFrame.rotation.z = Math.PI * 0.35;
  box(0.1, 1.9, 0.1, '#ffd24a', harp.x - 0.45, 1.05, harp.z);
  for (let i = 0; i < 6; i += 1) box(0.015, 0.4 + i * 0.18, 0.015, '#ffffff', harp.x - 0.3 + i * 0.13, 0.75 + i * 0.09, harp.z);
  solid(piano.x, piano.z, 0.9);
  solid(harp.x, harp.z, 0.6);
  // The chandelier.
  const chandelier = { x: hall.x, y: 5.3, z: hall.z };
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), '#ffd24a', chandelier.x, 5.75, chandelier.z);
  add(new THREE.TorusGeometry(0.85, 0.06, 6, 24), '#ffd24a', chandelier.x, chandelier.y, chandelier.z).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const x = chandelier.x + Math.cos(a) * 0.85;
    const z = chandelier.z + Math.sin(a) * 0.85;
    box(0.08, 0.22, 0.08, '#fff8e8', x, chandelier.y + 0.15, z);
    lampSpots.push([x, chandelier.y + 0.36, z, 1.1]);
  }

  // ---- the garden: round hedges, topiary, smiling pumpkins and lamp posts ----
  const outside = [
    [-64.6, -37.5], [-65.2, -31], [-62.4, -26.6], [-43.4, -36.8], [-43.2, -30.6], [-46.5, -25.8],
  ];
  outside.forEach(([x, z], i) => {
    if (i % 3 === 0) {
      add(new THREE.SphereGeometry(0.9, 12, 10), '#3f8f5a', x, 0.8, z);
      add(new THREE.SphereGeometry(0.55, 12, 10), '#4aa36a', x, 2.1, z);
    } else if (i % 3 === 1) {
      add(new THREE.ConeGeometry(0.8, 2.6, 10), '#3f8f5a', x, 1.3, z);
    } else {
      // A smiling pumpkin.
      const pumpkin = add(new THREE.SphereGeometry(0.6, 14, 10), '#ff9a3c', x, 0.5, z);
      pumpkin.scale.y = 0.8;
      add(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), '#4a7a3a', x, 1.05, z);
      lampSpots.push([x, 0.6, z, 1.6]);
    }
    solid(x, z, 0.9);
  });
  for (const [x, z] of [[-60.2, -41.6], [-47.8, -41.6], [-64.4, -34.2], [-43.5, -33.7]]) {
    add(new THREE.CylinderGeometry(0.08, 0.1, 3, 8), '#3a2f4a', x, 1.5, z);
    box(0.36, 0.48, 0.36, '#ffe6a0', x, 3.15, z, { emissive: '#ffb84a', emissiveIntensity: 1 });
    add(new THREE.ConeGeometry(0.3, 0.3, 4), '#3a2f4a', x, 3.55, z).rotation.y = Math.PI / 4;
    lampSpots.push([x, 3.15, z, 3.4]);
    solid(x, z, 0.3);
  }

  // ---- the station: a lilac platform in front of the manor, and the name over the way in ----
  box(8, 0.42, 1.7, '#e9e0f5', M.x, 0.21, -41.1);
  for (const x of [-3.6, 3.6]) {
    add(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 8), '#3a2f4a', M.x + x, 1.6, -41.8);
  }
  box(7.6, 0.18, 1.1, '#6f4c9a', M.x, 3.25, -41.6);
  scene.add(mergeInside(still, [], true));
  const sign = nameArch('Friendly Ghost Manor', { width: 6.6, height: 4.4, color: '#7d56ad' });
  sign.position.set(gate.x - 4.6, 0, -43.6);
  scene.add(sign);
  for (const side of [-3.3, 3.3]) solid(sign.position.x + side, sign.position.z, 0.3);

  // Warm glows for every lamp, window light and candle flame (bright at night, faint by day).
  const lampGlow = makeGlow(lampSpots.length, { twinkle: 0.15, speed: 2, strength: 0.25 });
  lampSpots.forEach(([x, y, z, size], i) => {
    lampGlow.position.setXYZ(i, x, y, z);
    lampGlow.color.setXYZ(i, 1, 0.8, 0.45);
    lampGlow.size.setX(i, size);
    lampGlow.phase.setX(i, i * 0.17);
  });
  scene.add(lampGlow.points);

  // ---- ghosts who waltz above the ballroom floor, in pairs, all the time ----
  const dancers = [];
  for (let i = 0; i < 6; i += 1) {
    const ghost = makeGhost(PASTELS[i % PASTELS.length], 0.85);
    scene.add(ghost);
    dancers.push({ ghost, pair: Math.floor(i / 2), side: i % 2 });
  }
  const waltz = (time) => {
    dancers.forEach(({ ghost, pair, side }) => {
      const cx = hall.x - 3.6 + pair * 3.6;
      const a = time * 1.1 + pair * 2 + side * Math.PI;
      ghost.position.set(cx + Math.cos(a) * 0.65, 3.2 + Math.sin(time * 2.2 + pair) * 0.25, hall.z + Math.sin(a) * 0.65);
      ghost.rotation.y = -a + (side ? Math.PI / 2 : -Math.PI / 2) + Math.PI / 2;
      ghost.rotation.z = Math.sin(time * 2.2 + pair) * 0.12;
    });
  };
  // Music notes drifting up from the piano and harp.
  const notes = makeGlow(10, { twinkle: 0.3, speed: 3, strength: 0.8 });
  for (let i = 0; i < 10; i += 1) {
    notes.color.setXYZ(i, i % 2 ? 1 : 0.75, i % 2 ? 0.85 : 0.8, 1);
    notes.size.setX(i, 0.7);
    notes.phase.setX(i, i * 0.1);
  }
  scene.add(notes.points);
  const playNotes = (time) => {
    for (let i = 0; i < 10; i += 1) {
      const from = i % 2 ? piano : harp;
      const k = (time * 0.35 + i * 0.2) % 1;
      notes.position.setXYZ(i, from.x + Math.sin(k * 9 + i) * 0.4, 1.6 + k * 3, from.z + Math.cos(k * 7 + i) * 0.3);
    }
    notes.position.needsUpdate = true;
  };

  // ---- the carriages ----
  const cars = [];
  for (let i = 0; i < CARS; i += 1) {
    const car = makeCarriage(i);
    scene.add(car);
    cars.push(car);
  }

  // ---- shy ghosts who peek out as the carriages pass ----
  // Seven hiding places round the loop, alternating sides.
  const spots = [];
  for (let i = 0; i < MAX_GHOSTS; i += 1) spots.push((STATION + 6 + ((i + 0.3) / MAX_GHOSTS) * (track.length - 9)) % track.length);
  const peekers = spots.map((s, i) => {
    const ghost = makeGhost(PASTELS[(i + 2) % PASTELS.length], 1);
    ghost.visible = false;
    scene.add(ghost);
    track.frame(s, f);
    const side = i % 2 ? 1 : -1;
    const at = f.position.clone().addScaledVector(f.right, side * 2.2);
    return { ghost, s, side, at, used: false, state: 'hidden', since: 0, trick: TRICKS[i % TRICKS.length], rise: 0 };
  });

  // ---- floating candles to scoop up ----
  const candleBody = new THREE.CylinderGeometry(0.1, 0.11, 0.5, 10);
  const candleMat = new THREE.MeshLambertMaterial({ color: '#fff8e8', emissive: '#ffe0a0', emissiveIntensity: 0.3 });
  const flameGeo = new THREE.ConeGeometry(0.08, 0.22, 8);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
  const candles = [];
  for (let i = 0; i < MAX_CANDLES; i += 1) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(candleBody, candleMat));
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.36;
    group.add(flame);
    group.visible = false;
    scene.add(group);
    candles.push({ group, s: 0, side: 1, live: false, used: false, y: 0 });
  }
  const candleGlow = makeGlow(MAX_CANDLES, { twinkle: 0.45, speed: 5, strength: 0 });
  candles.forEach((candle, i) => {
    candleGlow.color.setXYZ(i, 1, 0.75, 0.35);
    candleGlow.size.setX(i, 0);
    candleGlow.phase.setX(i, i * 0.21);
  });
  scene.add(candleGlow.points);
  const setCandle = (candle, i, on) => {
    candle.live = on;
    candle.group.visible = on;
    candleGlow.size.setX(i, on ? 1.6 : 0);
    candleGlow.size.needsUpdate = true;
  };

  function layOut(level) {
    let perLap = 0;
    let onSide = 0;
    let side = 1;
    let s = STATION + 5;
    const last = track.length + STATION - 4;
    candles.forEach((candle, i) => {
      candle.used = s < last;
      if (candle.used) {
        track.frame(s, f);
        candle.s = s % track.length;
        candle.side = side;
        candle.group.position.copy(f.position).addScaledVector(f.right, side * 1.45);
        candle.y = f.position.y + 1.45;
        candle.group.position.y = candle.y;
        candleGlow.position.setXYZ(i, candle.group.position.x, candle.y + 0.38, candle.group.position.z);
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
      setCandle(candle, i, candle.used);
    });
    candleGlow.position.needsUpdate = true;
    let shy = 0;
    peekers.forEach((peeker, i) => {
      peeker.used = Math.floor(((i + 1) * level.ghosts) / MAX_GHOSTS) > Math.floor((i * level.ghosts) / MAX_GHOSTS);
      peeker.state = 'hidden';
      peeker.ghost.visible = false;
      if (peeker.used) shy += 1;
    });
    // A candle is a point; a ghost's trick is two, and every ghost peeks out once a lap.
    return (perLap + shy * 2) * level.laps;
  }

  const keeper = levelKeeper('omft.ghost', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'candles and ghosts' });
  const state = { s: STATION, speed: 0, lean: 0, turn: 0, points: 0, possible: 1, travelled: 0, done: false, caught: 0, notes: 0, auto: false, lap: 0 };

  function place(lean, turn) {
    cars.forEach((car, i) => {
      track.frame(state.s - i * GAP, f);
      aimAlong(car, f, lean * 0.12);
      car.rotateY(turn * (1 - i * 0.2));
    });
  }
  place(0, 0);

  const seat = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const SEATS = [[0, 0.38], [0, -0.38], [1, 0.4], [1, -0.4]];
  const wrap = (gap) => (gap > track.length / 2 ? gap - track.length : gap < -track.length / 2 ? gap + track.length : gap);

  // Shy ghosts: out of sight until the carriages come near, then they rise up and peek.
  function showPeekers(t, dt, here, wave, { audio, burst }) {
    let target = null;
    peekers.forEach((peeker) => {
      if (!peeker.used) return;
      const gap = wrap(peeker.s - here);
      const { ghost, at } = peeker;
      if (peeker.state === 'hidden' && gap < 8 && gap > 1) {
        peeker.state = 'peek';
        peeker.since = t;
        ghost.visible = true;
        audio.organ(Math.floor(peeker.s));
      }
      if (peeker.state === 'peek') {
        const k = Math.min(1, (t - peeker.since) / 0.8);
        ghost.position.set(at.x, 0.3 + k * 1.2 + Math.sin(t * 3 + peeker.s) * 0.12, at.z);
        ghost.userData.sheet.opacity = 0.92 * k;
        // Facing the carriages, with a shy little sway. (Set as plain angles: lookAt can give an
        // upside-down set of angles that a sway would then turn over.)
        ghost.rotation.set(0, Math.atan2(cars[0].position.x - at.x, cars[0].position.z - at.z), Math.sin(t * 4) * 0.15);
        if (gap > -3 && gap < 5 && (!target || gap < target.gap)) target = { peeker, gap };
        if (wave && gap > -3.5 && gap < 5.5) {
          peeker.state = 'trick';
          peeker.since = t;
          peeker.yaw = ghost.rotation.y;
          state.points += 2;
          audio.giggle();
          audio.sparkle();
          burst(at.x, ghost.position.y + 0.7, at.z, 26, { speed: 3, size: 0.32, span: 0.9, color: new THREE.Color(ghost.userData.sheet.color) });
        } else if (gap < -4) {
          peeker.state = 'bye';
          peeker.since = t;
        }
      } else if (peeker.state === 'trick') {
        // Every ghost has its own silly trick, then floats off with a wave.
        const k = (t - peeker.since) / 1.4;
        const lift = 1.5 + k * k * 2.5;
        ghost.position.set(at.x, lift, at.z);
        ghost.rotation.set(0, peeker.yaw || 0, 0);
        ghost.scale.setScalar(1);
        if (peeker.trick === 'twirl') ghost.rotation.y += k * Math.PI * 6;
        else if (peeker.trick === 'flip') ghost.rotation.x = k * Math.PI * 2;
        else if (peeker.trick === 'grow') ghost.scale.setScalar(1 + Math.sin(Math.min(1, k) * Math.PI) * 0.7);
        else ghost.position.y = lift + Math.abs(Math.sin(k * Math.PI * 4)) * 0.8;
        ghost.userData.sheet.opacity = 0.92 * Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
        if (k >= 1) {
          peeker.state = 'gone';
          ghost.visible = false;
          ghost.scale.setScalar(1);
        }
      } else if (peeker.state === 'bye') {
        // Missed: it waves and sinks gently out of sight. No harm done.
        const k = (t - peeker.since) / 1;
        ghost.position.y -= dt * 1.4;
        ghost.rotation.z = Math.sin(t * 10) * 0.3;
        ghost.userData.sheet.opacity = 0.92 * Math.max(0, 1 - k);
        if (k >= 1) {
          peeker.state = 'gone';
          ghost.visible = false;
        }
      }
      // Back in hiding for the next lap, once the carriages are well past.
      if (peeker.state === 'gone' && gap < -10 && state.travelled < track.length * keeper.level().laps - 12) peeker.state = 'hidden';
    });
    return target;
  }

  return {
    id: 'ghost',
    name: 'Friendly Ghost Manor',
    icon: '👻',
    gate,
    exit: { x: gate.x, z: gate.z - 1.6, yaw: Math.PI },
    seconds: 150, // a safety net; the ride really ends after its laps
    hint: 'Tap your wand when a shy ghost peeks out, and lean to catch the floating candles!',
    score: () => `👻 ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding, dt, ctx) {
      marker.idle(time, riding);
      // The dancers and their music only while she is near enough to see them.
      const hero = ctx && ctx.hero && ctx.hero.root.position;
      const near = riding || !hero || Math.hypot(hero.x - MANOR.x, hero.z - MANOR.z) < 75;
      for (const { ghost } of dancers) ghost.visible = near;
      notes.points.visible = near;
      if (!near) return;
      waltz(time);
      playNotes(time);
    },

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: STATION, speed: 0, lean: 0, turn: 0, points: 0, travelled: 0, done: false, caught: 0, notes: 0 });
      candleGlow.setStrength(1);
      lampGlow.setStrength(1);
      state.possible = layOut(level);
      if (night) night(true);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = track.length * level.laps;
      const left = total - state.travelled;
      let want = level.speed;
      if (state.travelled < 3) want = Math.min(want, 0.8 + state.travelled); // roll gently away
      if (left < 6) want = Math.max(0.5, left * 0.6); // and glide back in
      state.speed += (want - state.speed) * Math.min(1, dt * 2);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;

      const here = state.s % track.length;
      let lean = move.x;
      let wave = tap;
      if (state.auto) {
        // For the automated check only: leans to the next candle and taps for every ghost.
        let nearest = Infinity;
        for (const candle of candles) {
          const gap = candle.used && candle.live ? wrap(candle.s - here) : -99;
          if (gap > -1.2 && gap < nearest) {
            nearest = gap;
            lean = candle.side;
          }
        }
        wave = peekers.some((p) => p.used && p.state === 'peek' && Math.abs(wrap(p.s - here) - 1) < 1.5);
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 7);
      if (tap) {
        // The wand always does something: a little organ note and a puff of sparkles.
        audio.organ(state.notes);
        state.notes += 1;
        burst(cars[0].position.x, cars[0].position.y + 2.2, cars[0].position.z, 12, { speed: 2.5, size: 0.28, span: 0.7, color: new THREE.Color('#e4d2ff') });
      }
      const target = showPeekers(t, dt, here, wave, { audio, burst });
      // Like a real ghost-house carriage, the carriage turns to face a ghost who is peeking.
      const wantTurn = target ? target.peeker.side * -0.7 : 0;
      state.turn += (wantTurn - state.turn) * Math.min(1, dt * 2.5);
      place(state.lean, state.turn);

      candles.forEach((candle, i) => {
        if (!candle.used) return;
        const gap = wrap(candle.s - here);
        if (candle.live) {
          candle.group.position.y = candle.y + Math.sin(t * 2 + i) * 0.12;
          if (Math.abs(gap) < 1.2 && state.lean * candle.side > 0.35) {
            setCandle(candle, i, false);
            state.caught += 1;
            state.points += 1;
            audio.chime(state.caught - 1);
            burst(candle.group.position.x, candle.group.position.y + 0.4, candle.group.position.z, 18, { speed: 2.6, size: 0.3, span: 0.8, color: new THREE.Color('#ffd27a') });
          }
        } else if (gap < -12 && gap > -18 && left > 20) {
          setCandle(candle, i, true); // lit again for the next lap
        }
      });

      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const car = cars[which];
        const s = person.height / 2.2;
        seat.set(side, 0.92 - 0.42 * s, -0.15).applyQuaternion(car.quaternion).add(car.position);
        person.root.position.copy(seat);
        facing.set(0, 0, 1).applyQuaternion(car.quaternion);
        person.heading = Math.atan2(facing.x, facing.z);
        person.root.rotation.set(0, person.heading, 0);
      });
    },

    // Close behind the carriages and a little above, looking ahead along the track.
    view(t, ctx, position, look) {
      track.frame(state.s - 8.5, f);
      position.copy(f.position);
      position.y += 4.6;
      track.frame(state.s + 4, f);
      look.copy(f.position);
      look.y += 1.1;
    },

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      candleGlow.setStrength(0);
      lampGlow.setStrength(0.25);
      candles.forEach((candle, i) => setCandle(candle, i, false));
      peekers.forEach((peeker) => {
        peeker.state = 'hidden';
        peeker.ghost.visible = false;
      });
      if (night) night(false);
      state.s = STATION;
      state.turn = 0;
      place(0, 0);
    },
  };
}
