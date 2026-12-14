// Bouncing Honey Pot Ride: the family sits in a big clay honey pot that
// bounces along a winding path through three little worlds: a windy autumn
// forest, a bouncing meadow and a dreamy place full of bubbles. Tap the wand
// to make the pot hop, and time the hops to pop the honey pots, balloons and
// bubbles floating overhead; each pops with a chime. Three levels.
//
// Winnie-the-Pooh and Piglet wait at the door, and Owl, Eeyore, Rabbit, Kanga
// and Roo, and Tigger live along the path. They are drawn after A. A. Milne's
// books of 1926 and 1928, which are in the public domain in the United States
// (Pooh as E. H. Shepard first coloured him: a plain brown bear with no shirt).
// Nothing is taken from Disney's films: no red shirt, no golden-yellow fur, no
// bow on Eeyore's tail, no springy tail for Tigger. See docs/DECISIONS.md D-049.
// See carousel.js for what a ride must provide.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

const MIDDLE = { x: 27, z: -61 };
const ACROSS = 6.5; // the loop is an oval: this far east and west of its middle...
const ALONG = 12.5; // ...and this far north and south
const LEVELS = [
  { name: 'Windy Forest', icon: '🍃', laps: 2, speed: 3.4, spacing: 7.5, high: 0 },
  { name: 'Bouncing Meadow', icon: '🌼', laps: 3, speed: 4.2, spacing: 6, high: 0.5 },
  { name: 'Dreamy Bubbles', icon: '🫧', laps: 3, speed: 4.6, spacing: 5.4, high: 1, night: true },
];
const MAX_THINGS = 14;
const HOP = 9.5; // how hard the pot springs up
const FALL = 20;

function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

const paint = (() => {
  const made = new Map();
  return (color, options) => {
    const key = color + (options ? JSON.stringify(options) : '');
    if (!made.has(key)) made.set(key, new THREE.MeshLambertMaterial({ color, ...options }));
    return made.get(key);
  };
})();
const ball = (group, color, sx, sy, sz, x, y, z, options) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), paint(color, options));
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
};

// The honey pot the family rides in. Its floor is 1.2 m up; its rim is at 1.9 m.
function makePot() {
  const pot = new THREE.Group();
  const profile = [[0.9, 0], [1.5, 0.45], [1.7, 1.0], [1.55, 1.55], [1.35, 1.8], [1.5, 1.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const clay = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), new THREE.MeshLambertMaterial({ color: '#dd8f42', side: THREE.DoubleSide }));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), paint('#b9722e'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 1.2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 24), paint('#ffc93c'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.9;
  pot.add(clay, floor, rim);
  // Honey running down from the rim, and a blue band round the middle.
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ball(pot, '#ffc93c', 0.5, 0.7 + (i % 3) * 0.35, 0.3, Math.cos(a) * 1.5, 1.7 - (i % 3) * 0.12, Math.sin(a) * 1.5);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.71, 0.09, 6, 24), paint('#4aa8ff'));
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.0;
  pot.add(band);
  pot.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(pot, [], true);
}

// ---- the storybook animals, each about a metre tall, facing +z ----
// Winnie-the-Pooh: a round brown bear with a big tummy, little round ears and no clothes at all.
function makePooh() {
  const bear = new THREE.Group();
  const fur = '#a8723e';
  const pale = '#d2a274';
  ball(bear, fur, 1.55, 1.6, 1.4, 0, 0.82, 0); // tummy
  ball(bear, pale, 1.0, 1.05, 0.6, 0, 0.78, 0.46);
  ball(bear, fur, 1.18, 1.08, 1.08, 0, 1.86, 0.04); // head
  ball(bear, pale, 0.52, 0.4, 0.44, 0, 1.74, 0.5); // muzzle
  ball(bear, '#2a1c14', 0.15, 0.11, 0.1, 0, 1.82, 0.72); // nose
  for (const side of [-1, 1]) {
    ball(bear, fur, 0.38, 0.38, 0.18, side * 0.44, 2.32, -0.02); // ears
    ball(bear, '#2a1c14', 0.08, 0.1, 0.06, side * 0.19, 1.98, 0.54); // eyes
    ball(bear, fur, 0.52, 0.46, 0.86, side * 0.48, 0.22, 0.5); // legs, out in front
  }
  ball(bear, fur, 0.4, 0.9, 0.4, -0.8, 1.0, 0.22).rotation.z = -0.5; // the arm round his honey pot
  // The arm that waves stays its own piece.
  const merged = mergeInside(bear, [], true);
  const arm = new THREE.Group();
  arm.position.set(0.72, 1.25, 0.15);
  ball(arm, fur, 0.4, 0.95, 0.4, 0.12, 0.38, 0);
  merged.add(arm);
  merged.userData.arm = arm;
  return merged;
}
// Piglet: very small, pale pink, with big ears.
function makePiglet() {
  const pig = new THREE.Group();
  const skin = '#f3c4c4';
  ball(pig, skin, 0.62, 0.72, 0.58, 0, 0.44, 0);
  ball(pig, skin, 0.56, 0.54, 0.52, 0, 0.98, 0.04);
  ball(pig, '#e9a4a8', 0.22, 0.17, 0.12, 0, 0.94, 0.3);
  for (const side of [-1, 1]) {
    ball(pig, skin, 0.17, 0.2, 0.06, side * 0.22, 1.24, 0.02).rotation.z = -side * 0.7; // small ears, out to the sides
    ball(pig, '#2a1c14', 0.06, 0.07, 0.05, side * 0.1, 1.06, 0.25);
    ball(pig, skin, 0.16, 0.3, 0.16, side * 0.14, 0.12, 0.02);
  }
  return mergeInside(pig, [], true);
}
// Eeyore: a grey donkey with a long sad face, drooping ears and a dark mane.
function makeEeyore() {
  const donkey = new THREE.Group();
  const coat = '#9a9ea8';
  ball(donkey, coat, 0.8, 0.8, 1.5, 0, 0.95, 0);
  for (const [x, z] of [[-0.24, 0.5], [0.24, 0.5], [-0.24, -0.5], [0.24, -0.5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.7, 6), paint(coat));
    leg.position.set(x, 0.35, z);
    leg.castShadow = true;
    donkey.add(leg);
  }
  const neck = ball(donkey, coat, 0.36, 0.7, 0.36, 0, 1.3, 0.62);
  neck.rotation.x = 0.7;
  ball(donkey, coat, 0.46, 0.46, 0.9, 0, 1.38, 1.05).rotation.x = 0.45; // the long head, hanging low
  ball(donkey, '#c9cbd2', 0.36, 0.3, 0.3, 0, 1.18, 1.42);
  for (const side of [-1, 1]) {
    ball(donkey, coat, 0.14, 0.5, 0.14, side * 0.2, 1.52, 0.82).rotation.z = side * 1.1; // drooping ears
    ball(donkey, '#2a1c14', 0.06, 0.05, 0.05, side * 0.16, 1.45, 1.22);
  }
  ball(donkey, '#3a3a44', 0.12, 0.2, 0.6, 0, 1.4, 0.45); // mane
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5), paint('#3a3a44'));
  tail.position.set(0, 0.8, -0.8);
  tail.rotation.x = 0.4;
  donkey.add(tail);
  return mergeInside(donkey, [], true);
}
// Kanga, with Roo in her pouch.
function makeKanga() {
  const roo = new THREE.Group();
  const coat = '#b48a5c';
  ball(roo, coat, 0.8, 1.2, 0.7, 0, 0.78, 0);
  ball(roo, '#d9bc94', 0.5, 0.56, 0.3, 0, 0.66, 0.28); // the pouch
  ball(roo, coat, 0.5, 0.5, 0.56, 0, 1.52, 0.08);
  ball(roo, coat, 0.26, 0.24, 0.36, 0, 1.46, 0.36);
  for (const side of [-1, 1]) {
    ball(roo, coat, 0.14, 0.38, 0.1, side * 0.15, 1.86, 0);
    ball(roo, '#2a1c14', 0.06, 0.06, 0.05, side * 0.12, 1.58, 0.3);
    ball(roo, coat, 0.26, 0.22, 0.6, side * 0.22, 0.1, 0.22); // big feet
  }
  const tail = ball(roo, coat, 0.26, 0.26, 1.0, 0, 0.24, -0.6);
  tail.rotation.x = -0.3;
  // Roo, peeking out.
  ball(roo, '#c49a6c', 0.3, 0.3, 0.3, 0, 0.96, 0.36);
  for (const side of [-1, 1]) {
    ball(roo, '#c49a6c', 0.07, 0.17, 0.06, side * 0.08, 1.15, 0.34);
    ball(roo, '#2a1c14', 0.04, 0.04, 0.03, side * 0.06, 0.99, 0.5);
  }
  return mergeInside(roo, [], true);
}
// Tigger: a striped tiger standing on his hind legs (he bounces on his feet, as in the book).
function makeTigger() {
  const tiger = new THREE.Group();
  const coat = '#e8913c';
  const stripe = '#3a2a22';
  ball(tiger, coat, 0.7, 1.1, 0.62, 0, 0.82, 0);
  ball(tiger, '#f6dcb4', 0.42, 0.66, 0.2, 0, 0.82, 0.26);
  ball(tiger, coat, 0.6, 0.56, 0.56, 0, 1.6, 0.06);
  ball(tiger, '#f6dcb4', 0.3, 0.22, 0.24, 0, 1.52, 0.3);
  ball(tiger, '#2a1c14', 0.1, 0.07, 0.06, 0, 1.58, 0.42);
  for (const side of [-1, 1]) {
    ball(tiger, coat, 0.17, 0.2, 0.1, side * 0.22, 1.9, 0);
    ball(tiger, '#2a1c14', 0.06, 0.07, 0.05, side * 0.12, 1.68, 0.3);
    ball(tiger, coat, 0.2, 0.5, 0.24, side * 0.18, 0.2, 0.04); // legs
  }
  for (const y of [0.55, 0.8, 1.05]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 5, 16), paint(stripe));
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    tiger.add(band);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6), paint(coat));
  tail.position.set(0, 0.6, -0.42);
  tail.rotation.x = 0.8;
  tiger.add(tail);
  return mergeInside(tiger, [], true);
}
function makeBunny(coat) {
  const bunny = new THREE.Group();
  ball(bunny, coat, 0.9, 0.85, 1.1, 0, 0.42, 0);
  ball(bunny, coat, 0.66, 0.62, 0.66, 0, 0.92, 0.3);
  for (const side of [-1, 1]) {
    ball(bunny, coat, 0.16, 0.8, 0.2, side * 0.14, 1.5, 0.24).rotation.z = -side * 0.18;
    ball(bunny, '#3a2a22', 0.07, 0.07, 0.05, side * 0.13, 0.98, 0.6);
  }
  ball(bunny, '#ff9fb8', 0.08, 0.07, 0.06, 0, 0.88, 0.63);
  ball(bunny, '#ffffff', 0.3, 0.3, 0.3, 0, 0.42, -0.56);
  return mergeInside(bunny, [], true);
}
function makeOwl() {
  const owl = new THREE.Group();
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 10), paint('#8a6a48'));
  stump.position.y = 0.35;
  owl.add(stump);
  ball(owl, '#a9825a', 0.8, 1.0, 0.7, 0, 1.2, 0);
  ball(owl, '#f1d3a6', 0.5, 0.6, 0.3, 0, 1.1, 0.26);
  for (const side of [-1, 1]) {
    ball(owl, '#ffffff', 0.3, 0.3, 0.14, side * 0.17, 1.42, 0.3);
    ball(owl, '#3a2a22', 0.13, 0.13, 0.08, side * 0.17, 1.42, 0.37);
    ball(owl, '#8a6a48', 0.14, 0.26, 0.14, side * 0.26, 1.72, 0.05);
  }
  ball(owl, '#ffb347', 0.1, 0.12, 0.14, 0, 1.3, 0.38);
  return mergeInside(owl, [], true);
}
// The words on Pooh's pot, as he spells them in the book.
function hunnyLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff8e8';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#5c3a1e';
  g.font = 'bold 34px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HUNNY', 64, 34);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createHoney({ scene, world }) {
  // The winding path: an oval with a wiggle, flat on the ground.
  const points = [];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const wiggle = 1 + Math.sin(a * 3) * 0.1;
    points.push(new THREE.Vector3(MIDDLE.x + Math.sin(a) * ACROSS * wiggle, 0, MIDDLE.z - Math.cos(a) * ALONG * wiggle));
  }
  const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 300;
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
  const random = seeded(61);

  // ---- the path itself: a ribbon of honey-gold paving ----
  {
    const steps = 140;
    const half = 1.5;
    const positions = [];
    const index = [];
    for (let i = 0; i <= steps; i += 1) {
      frame((i / steps) * length, f);
      for (const side of [-1, 1]) positions.push(f.position.x + f.right.x * side * half, 0.04, f.position.z + f.right.z * side * half);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const road = new THREE.Mesh(geometry, paint('#f6d58a'));
    road.receiveShadow = true;
    scene.add(road);
  }

  // ---- the way in: a giant open storybook, a honey tree, and Pooh and Piglet ----
  frame(0, f); // the path's most northerly point
  const gate = { x: f.position.x - 0.5, z: f.position.z - 4.6 };
  const marker = rideMarker(scene, gate);
  const door = new THREE.Group();
  const page = paint('#fff8e8');
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.16), page);
    leaf.position.set(side * 1.28, 1.9, -0.25);
    leaf.rotation.y = -side * 0.42;
    leaf.rotation.x = -0.12;
    door.add(leaf);
    for (let i = 0; i < 5; i += 1) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(1.7 - (i % 2) * 0.4, 0.1, 0.05), paint(['#ff8fb8', '#4aa8ff', '#ffc93c', '#5fd68a', '#b77bff'][i]));
      line.position.set(side * 1.28, 2.9 - i * 0.48, -0.12 + 0.02);
      line.rotation.copy(leaf.rotation);
      door.add(line);
    }
  }
  const cover = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.7, 0.14), paint('#e8475c'));
  cover.position.set(0, 1.9, -0.72);
  cover.rotation.x = -0.12;
  door.add(cover);
  door.position.set(gate.x + 5.2, 0, gate.z + 1.2);
  door.rotation.y = -0.5;
  door.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(mergeInside(door, [], true));
  world.colliders.push({ x: door.position.x, z: door.position.z, r: 2.4 });

  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 4.6, 10), paint('#8a6a48'));
  trunk.position.y = 2.3;
  tree.add(trunk);
  for (const [x, y, z, r] of [[0, 6, 0, 5.4], [2, 5.2, 0.8, 3.6], [-2, 5.3, -0.6, 3.8], [0.4, 7.4, -0.4, 3.4]]) ball(tree, '#6fbf5a', r, r * 0.8, r, x, y, z);
  // A beehive, and honey dripping from the branches.
  for (let i = 0; i < 4; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 - Math.abs(i - 1.5) * 0.1, 0.16, 6, 14), paint('#ffc93c'));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(1.5, 3.9 - i * 0.26, 0.9);
    tree.add(ring);
  }
  for (const [x, y, z] of [[-1.6, 4.2, 0.9], [0.2, 4.0, 1.5], [-0.6, 4.4, -1.4], [2.2, 4.3, -0.4]]) ball(tree, '#ffc93c', 0.3, 0.9, 0.3, x, y, z);
  tree.position.set(gate.x - 5, 0, gate.z + 1.5);
  tree.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(mergeInside(tree, [], true));
  world.colliders.push({ x: tree.position.x, z: tree.position.z, r: 1.3 });
  const teddy = makePooh();
  teddy.scale.setScalar(1.25);
  teddy.position.set(tree.position.x + 1.9, 0, tree.position.z + 1.6);
  teddy.rotation.y = 0.9;
  scene.add(teddy);
  world.colliders.push({ x: teddy.position.x, z: teddy.position.z, r: 1 });
  const piglet = makePiglet();
  piglet.scale.setScalar(1.25);
  piglet.position.set(tree.position.x + 0.5, 0, tree.position.z + 2.7);
  piglet.rotation.y = 0.7;
  scene.add(piglet);
  world.colliders.push({ x: piglet.position.x, z: piglet.position.z, r: 0.6 });
  {
    // His honey pot, labelled the way he spells it.
    const jar = new THREE.Group();
    ball(jar, '#dd8f42', 0.8, 0.8, 0.8, 0, 0.4, 0);
    ball(jar, '#ffc93c', 0.6, 0.2, 0.6, 0, 0.8, 0);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshLambertMaterial({ map: hunnyLabel() }));
    label.position.set(0, 0.42, 0.405);
    jar.add(label);
    jar.position.set(teddy.position.x + 1.1, 0, teddy.position.z + 0.9);
    jar.rotation.y = 0.9;
    scene.add(jar);
  }
  // Where a grown-up's button appears to meet Pooh: in front of him, away from the ride's gate.
  const poohSpot = { x: teddy.position.x + Math.sin(0.9) * 2.2, z: teddy.position.z + Math.cos(0.9) * 2.2 };
  let poohHop = 0;

  // ---- the three little worlds along the path ----
  const scenery = new THREE.Group();
  const friends = [];
  const friend = (model, s, side, scale) => {
    frame(s, f);
    model.scale.setScalar(scale);
    model.position.set(f.position.x + f.right.x * side * 3.1, 0, f.position.z + f.right.z * side * 3.1);
    model.rotation.y = Math.atan2(-f.right.x * side, -f.right.z * side);
    scene.add(model);
    friends.push({ model, s, hop: 0 });
  };
  const third = length / 3;
  // 1. Windy Forest: autumn trees all leaning the same way, and leaves on the wind.
  const leaves = makeGlow(26, { twinkle: 0.9, speed: 2.6, star: 0, strength: 0.75 });
  for (let i = 0; i < 9; i += 1) {
    frame(third * 0.12 + (i / 9) * third * 0.8, f);
    // Only on the outside of the loop, and well back: the camera rides low and close to the path.
    const side = f.right.x * (f.position.x - MIDDLE.x) + f.right.z * (f.position.z - MIDDLE.z) > 0 ? 1 : -1;
    const d = 6 + random() * 2.4;
    const x = f.position.x + f.right.x * side * d;
    const z = f.position.z + f.right.z * side * d;
    const h = 3 + random() * 1.6;
    const lean = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 6), paint('#8a6a48'));
    stem.position.y = h / 2;
    lean.add(stem);
    ball(lean, ['#ff9f3c', '#ffc93c', '#e8643c'][i % 3], 2.3, 2.8, 2.3, 0.2, h + 0.8, 0);
    ball(lean, ['#ffc93c', '#e8643c', '#ff9f3c'][i % 3], 1.6, 2.0, 1.6, 0.7, h + 0.2, 0.3);
    lean.position.set(x, 0, z);
    lean.rotation.z = -0.24; // blown over by the wind
    scenery.add(lean);
    world.colliders.push({ x, z, r: 0.5 });
  }
  for (let i = 0; i < 26; i += 1) {
    frame(third * 0.05 + random() * third * 0.9, f);
    const side = (random() - 0.5) * 9;
    leaves.position.setXYZ(i, f.position.x + f.right.x * side, 0.8 + random() * 4.5, f.position.z + f.right.z * side);
    const tone = new THREE.Color(['#ff9f3c', '#ffc93c', '#e8643c'][i % 3]);
    leaves.color.setXYZ(i, tone.r, tone.g, tone.b);
    leaves.size.setX(i, 1 + random() * 1.2);
    leaves.phase.setX(i, random());
  }
  scene.add(leaves.points);
  friend(makeOwl(), third * 0.35, 1, 1.5);
  friend(makeEeyore(), third * 0.7, -1, 1.25);
  // 2. Bouncing Meadow: flowers, spotted mushrooms and bunnies.
  for (let i = 0; i < 34; i += 1) {
    frame(third * 1.05 + random() * third * 0.9, f);
    const side = (random() < 0.5 ? -1 : 1) * (2.2 + random() * 3.4);
    const x = f.position.x + f.right.x * side;
    const z = f.position.z + f.right.z * side;
    const h = 0.5 + random() * 0.6;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h, 5), paint('#4cab58'));
    stem.position.set(x, h / 2, z);
    scenery.add(stem);
    ball(scenery, ['#ff8fb8', '#ffc93c', '#ffffff', '#b77bff', '#ff9f3c'][i % 5], 0.5, 0.36, 0.5, x, h, z);
  }
  for (let i = 0; i < 4; i += 1) {
    frame(third * 1.15 + (i / 4) * third * 0.75, f);
    const side = i % 2 ? -1 : 1;
    const x = f.position.x + f.right.x * side * 4.3;
    const z = f.position.z + f.right.z * side * 4.3;
    const h = 1.2 + (i % 3) * 0.5;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, h, 8), paint('#fff8e8'));
    stem.position.set(x, h / 2, z);
    scenery.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), paint('#e8475c'));
    cap.scale.set(1.3, 0.8, 1.3);
    cap.position.set(x, h - 0.05, z);
    scenery.add(cap);
    for (let k = 0; k < 5; k += 1) ball(scenery, '#ffffff', 0.34, 0.16, 0.34, x + Math.cos(k * 1.26) * 0.75, h + 0.5, z + Math.sin(k * 1.26) * 0.75);
    world.colliders.push({ x, z, r: 0.6 });
  }
  friend(makeBunny('#c9a77a'), third * 1.3, -1, 1.5); // Rabbit
  friend(makeKanga(), third * 1.65, 1, 1.3);
  // 3. Dreamy Bubbles: pastel cloud-puffs on the ground and big bubbles drifting overhead.
  for (let i = 0; i < 10; i += 1) {
    frame(third * 2.08 + (i / 10) * third * 0.86, f);
    const side = (i % 2 ? -1 : 1) * (3 + random() * 2.4);
    const x = f.position.x + f.right.x * side;
    const z = f.position.z + f.right.z * side;
    const tone = ['#ffd6ea', '#d6ecff', '#e6d6ff', '#fff3c4'][i % 4];
    ball(scenery, tone, 2.6, 1.4, 2.2, x, 0.5, z);
    ball(scenery, tone, 1.8, 1.2, 1.6, x + 0.9, 0.8, z + 0.3);
  }
  scenery.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(mergeInside(scenery, [], true));
  const BUBBLES = 16;
  const bubbleSpots = [];
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhongMaterial({ color: '#ffffff', transparent: true, opacity: 0.34, shininess: 120, specular: '#ffffff', depthWrite: false }), BUBBLES);
  for (let i = 0; i < BUBBLES; i += 1) {
    frame(third * 2.05 + random() * third * 0.9, f);
    const side = (random() - 0.5) * 11;
    bubbleSpots.push({ x: f.position.x + f.right.x * side, y: 2.2 + random() * 5, z: f.position.z + f.right.z * side, r: 0.5 + random() * 0.8, phase: random() * 6.28 });
    bubbles.setColorAt(i, new THREE.Color(['#ffd6ea', '#d6ecff', '#e6d6ff', '#ffffff'][i % 4]));
  }
  bubbles.instanceColor.needsUpdate = true;
  scene.add(bubbles);
  friend(makeTigger(), third * 2.4, 1, 1.4);
  const tigger = friends[friends.length - 1];
  tigger.bouncy = true;
  const dummy = new THREE.Object3D();
  const floatBubbles = (time) => {
    for (let i = 0; i < BUBBLES; i += 1) {
      const spot = bubbleSpots[i];
      dummy.position.set(spot.x + Math.sin(time * 0.4 + spot.phase) * 0.5, spot.y + Math.sin(time * 0.7 + spot.phase) * 0.5, spot.z);
      dummy.scale.setScalar(spot.r);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
  floatBubbles(0);
  bubbles.computeBoundingSphere(); // (they only drift half a metre, so where they start is near enough)

  // ---- the pot ----
  const pot = makePot();
  scene.add(pot);

  // ---- things to pop: honey pots, balloons and bubbles, floating over the path ----
  const things = [];
  for (let i = 0; i < MAX_THINGS; i += 1) {
    const thing = new THREE.Group();
    const kind = i % 3;
    let tone;
    if (kind === 0) {
      tone = new THREE.Color('#ffc93c');
      ball(thing, '#dd8f42', 1.1, 1.1, 1.1, 0, 0, 0);
      ball(thing, '#ffc93c', 0.9, 0.3, 0.9, 0, 0.5, 0, { emissive: '#ffc93c', emissiveIntensity: 0.4 });
    } else if (kind === 1) {
      const color = ['#ff5f8f', '#4aa8ff', '#5fd68a', '#b77bff'][i % 4];
      tone = new THREE.Color(color);
      ball(thing, color, 1.2, 1.45, 1.2, 0, 0, 0, { emissive: color, emissiveIntensity: 0.3 });
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 4), paint('#ffffff'));
      string.position.y = -1.25;
      thing.add(string);
    } else {
      tone = new THREE.Color('#d6ecff');
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), new THREE.MeshPhongMaterial({ color: '#e6f4ff', emissive: '#9fd4ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.55, shininess: 120, specular: '#ffffff' }));
      thing.add(bubble);
    }
    thing.visible = false;
    scene.add(thing);
    things.push({ mesh: thing, s: 0, y: 4, live: false, used: false, tone });
  }
  const thingGlow = makeGlow(MAX_THINGS, { twinkle: 0.4, speed: 3, strength: 0 });
  things.forEach((thing, i) => {
    thingGlow.color.setXYZ(i, thing.tone.r, thing.tone.g, thing.tone.b);
    thingGlow.size.setX(i, 0);
    thingGlow.phase.setX(i, i * 0.21);
  });
  scene.add(thingGlow.points);
  const setThing = (thing, i, on) => {
    thing.live = on;
    thing.mesh.visible = on;
    thingGlow.size.setX(i, on ? 4 : 0);
    thingGlow.size.needsUpdate = true;
  };
  function layOut(level) {
    let perLap = 0;
    let s = 9;
    const last = length - 5;
    things.forEach((thing, i) => {
      thing.used = s < last;
      if (thing.used) {
        frame(s, f);
        thing.s = s;
        // Mostly an easy hop up; on the harder levels some float higher and need a well-timed one.
        thing.y = 3.9 + (i % 4 === 3 ? 1.1 : (i % 2) * 0.4) * level.high + (i % 3) * 0.15;
        thing.mesh.position.set(f.position.x, thing.y, f.position.z);
        thingGlow.position.setXYZ(i, f.position.x, thing.y, f.position.z);
        perLap += 1;
        s += level.spacing;
      }
      setThing(thing, i, thing.used);
    });
    thingGlow.position.needsUpdate = true;
    return perLap * level.laps;
  }

  const keeper = levelKeeper('omft.honey', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'pops', goldenNote: 'Gold on every level!' });
  const state = { s: 0, y: 0, vy: 0, queued: 0, speed: 0, points: 0, possible: 1, travelled: 0, done: false, auto: false, squash: 0 };

  function placePot(time) {
    frame(state.s, f);
    // On the ground it jiggles along; in the air it stretches, and squashes when it lands.
    const jiggle = state.y <= 0 ? Math.abs(Math.sin(time * 7)) * 0.1 : 0;
    pot.position.set(f.position.x, state.y + jiggle, f.position.z);
    pot.rotation.y = Math.atan2(f.forward.x, f.forward.z);
    const stretch = 1 + Math.max(-0.22, Math.min(0.18, state.vy * 0.018)) - state.squash * 0.25;
    pot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
  }
  placePot(0);

  const seat = new THREE.Vector3();
  const SEATS = [[0.5, 0.45], [0.55, -0.5], [-0.55, -0.5], [-0.5, 0.45]]; // the girls in front

  return {
    id: 'honey',
    // For the button that meets Pooh (in game.js), and his bounce when she does.
    pooh: poohSpot,
    greetPooh() {
      poohHop = 1.6;
    },
    name: 'Bouncing Honey Pot Ride',
    icon: '🍯',
    gate,
    exit: { x: gate.x, z: gate.z - 1.8, yaw: 0 },
    seconds: 150, // a safety net; the ride really ends after its laps
    hint: 'Tap your wand to bounce! Hop up to pop the honey pots, balloons and bubbles.',
    score: () => `🍯 ${state.points}`,
    summary: () => (state.points === 1 ? 'You popped 1!' : `You popped ${state.points}!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, riding, dt = 0) {
      marker.idle(time, riding);
      teddy.userData.arm.rotation.z = -0.9 + Math.sin(time * (poohHop > 0 ? 9 : 4)) * 0.45; // a friendly wave
      // After a hello, Pooh and Piglet give a happy little bounce.
      poohHop = Math.max(0, poohHop - dt);
      const bounce = poohHop > 0 ? Math.abs(Math.sin(poohHop * 8)) * 0.35 : 0;
      teddy.position.y = bounce;
      piglet.position.y = bounce * 1.3;
      if (!riding) placePot(time);
      // The woodland friends hop for a moment whenever the pot goes by.
      for (const friendly of friends) {
        friendly.hop = Math.max(0, friendly.hop - dt);
        // Tigger never stops bouncing.
        friendly.model.position.y = friendly.bouncy ? Math.abs(Math.sin(time * 4.5)) * (friendly.hop > 0 ? 1.1 : 0.55) : friendly.hop > 0 ? Math.abs(Math.sin(friendly.hop * 9)) * 0.5 : 0;
      }
      floatBubbles(time);
    },

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: 0, y: 0, vy: 0, queued: 0, speed: 0, points: 0, travelled: 0, done: false, squash: 0 });
      thingGlow.setStrength(0.8);
      state.possible = layOut(level);
      if (level.night && night) night(true);
    },

    update(dt, t, { people, tap, audio, burst }) {
      const level = keeper.level();
      const total = length * level.laps;
      const left = total - state.travelled;
      const want = left < 6 ? Math.max(0.5, left * 0.6) : level.speed;
      state.speed += (want - state.speed) * Math.min(1, dt * 1.6);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05 && state.y <= 0) state.done = true;

      const here = ((state.s % length) + length) % length;
      const wrap = (gap) => (gap > length / 2 ? gap - length : gap < -length / 2 ? gap + length : gap);
      let hop = tap;
      if (state.auto && state.y <= 0) {
        // For the automated check only: hops so the pot is high as it reaches the next thing.
        for (const thing of things) {
          const gap = thing.used && thing.live ? wrap(thing.s - here) : -99;
          if (gap > 0.2 && gap < state.speed * 0.5 + 0.3) hop = true;
        }
      }
      // A tap in the air is remembered for a moment, so the pot bounces again as it lands.
      if (hop) state.queued = 0.3;
      state.queued = Math.max(0, state.queued - dt);
      state.squash = Math.max(0, state.squash - dt * 4);
      if (state.y <= 0 && state.queued > 0 && left > 1.5) {
        state.vy = HOP;
        state.y = 0.001;
        state.queued = 0;
        audio.boing();
      }
      if (state.y > 0) {
        state.vy -= FALL * dt;
        state.y += state.vy * dt;
        if (state.y <= 0) {
          state.y = 0;
          state.vy = 0;
          state.squash = 1;
        }
      }
      placePot(t);

      things.forEach((thing, i) => {
        if (!thing.used) return;
        const gap = wrap(thing.s - here);
        if (thing.live) {
          thing.mesh.position.y = thing.y + Math.sin(t * 2 + i) * 0.12;
          thing.mesh.rotation.y += dt * 0.8;
          // Popped when the pot, and the heads poking out of it, are up at its height as it goes by.
          if (Math.abs(gap) < 1.5 && state.y > thing.y - 3.9) {
            setThing(thing, i, false);
            state.points += 1;
            audio.chime(state.points - 1);
            burst(thing.mesh.position.x, thing.mesh.position.y, thing.mesh.position.z, 26, { speed: 4, size: 0.4, span: 0.9, color: thing.tone });
          }
        } else if (gap < -14 && gap > -19 && left > 22) {
          setThing(thing, i, true); // back again for the next lap
        }
      });
      for (const friendly of friends) if (Math.abs(wrap(friendly.s - here)) < 3 && friendly.hop <= 0) friendly.hop = 1.4;

      const heading = Math.atan2(f.forward.x, f.forward.z);
      people.forEach((person, i) => {
        const [side, along] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.58 - 0.42 * s, along).applyAxisAngle(UP, heading).add(pot.position);
        person.root.position.copy(seat);
        person.heading = heading;
        person.root.rotation.y = heading;
      });
    },

    // Behind and above the pot, looking along the path.
    view(t, ctx, position, look) {
      frame(state.s - 8, f);
      position.set(f.position.x, 5 + state.y * 0.35, f.position.z);
      frame(state.s + 3, f);
      look.set(f.position.x, 2.2 + state.y * 0.5, f.position.z);
    },

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      thingGlow.setStrength(0);
      things.forEach((thing, i) => setThing(thing, i, false));
      if (keeper.level().night && night) night(false);
      Object.assign(state, { s: 0, y: 0, vy: 0, squash: 0 });
      placePot(0);
    },
  };
}
