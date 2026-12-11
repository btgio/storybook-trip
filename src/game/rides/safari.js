// Savanna Safari Truck: an open spotted truck on a loop of dirt road through
// the savanna. Steer over the gold stars, and tap the wand near an animal to
// take its photo: a flash, a happy hop, and one fact about it. Three levels.
//
// It shares its shape with the Jungle River (rides/jungle.js): this file began
// as a copy of that one, as the ice boats did. The animals are built here from
// plain shapes. See carousel.js for what a ride must provide.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { SAFARI as RIVER } from '../layout.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

const LEVELS = [
  { name: 'Morning Drive', icon: '🚙', laps: 1, speed: 3.6, spacing: 8, weave: 0.55 },
  { name: 'Bumpy Trail', icon: '🌾', laps: 2, speed: 4.6, spacing: 6.4, weave: 1.25 },
  { name: 'Starlight Safari', icon: '🌙', laps: 2, speed: 5.2, spacing: 5.4, weave: 1.9, night: true },
];
const MAX_LILIES = 20;
const REACH = 1.5; // how far the truck can steer either side of the middle of the road
// The animals beside the road: which, how tall, which side (1 = outer), and one true thing about it.
const ANIMALS = [
  { make: 'giraffe', height: 4.6, bank: 1, fact: 'Giraffes are the tallest animals in the world!' },
  { make: 'zebra', height: 1.9, bank: -1, fact: 'Every zebra has its own pattern of stripes!' },
  { make: 'elephant', height: 3.1, bank: 1, fact: 'Elephants use their trunks like a hand!' },
  { make: 'lion', height: 1.5, bank: -1, fact: 'A lion can sleep for twenty hours a day!' },
  { make: 'hippo', height: 1.6, bank: 1, fact: 'Hippos love to spend the whole day in the water!' },
  { make: 'giraffe', height: 3.2, bank: -1, fact: 'A baby giraffe can stand up an hour after it is born!' },
];

// ---- the animals, each built from a few plain shapes, nose toward +z ----
function creature() {
  const group = new THREE.Group();
  const mats = new Map();
  const mat = (color) => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color }));
    return mats.get(color);
  };
  const ball = (color, sx, sy, sz, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), mat(color));
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const box = (color, sx, sy, sz, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat(color));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const leg = (color, r, h, x, z) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h, 8), mat(color));
    mesh.position.set(x, h / 2, z);
    group.add(mesh);
    return mesh;
  };
  const eyes = (y, z, gap, r = 0.05) => {
    for (const side of [-1, 1]) ball('#2f2f38', r * 2, r * 2, r * 2, side * gap, y, z);
  };
  return { group, ball, box, leg, eyes };
}
const MAKERS = {
  giraffe() {
    const c = creature();
    const coat = '#f4c95a';
    const spot = '#b5702a';
    c.ball(coat, 0.9, 0.95, 1.7, 0, 2.15, 0);
    for (const [x, z] of [[-0.28, 0.55], [0.28, 0.55], [-0.28, -0.55], [0.28, -0.55]]) c.leg(coat, 0.1, 1.9, x, z);
    const neck = c.box(coat, 0.34, 2.1, 0.36, 0, 3.35, 0.95);
    neck.rotation.x = 0.32;
    c.ball(coat, 0.42, 0.42, 0.8, 0, 4.4, 1.5);
    for (const side of [-1, 1]) {
      c.box(spot, 0.06, 0.26, 0.06, side * 0.1, 4.72, 1.32);
      c.ball(coat, 0.2, 0.12, 0.1, side * 0.26, 4.5, 1.25);
    }
    c.eyes(4.48, 1.72, 0.17);
    for (const [x, y, z] of [[0.44, 2.3, 0.3], [0.44, 2.0, -0.3], [-0.44, 2.25, -0.1], [-0.44, 2.05, 0.45], [0.18, 3.1, 1.0], [-0.18, 3.6, 1.2]]) c.ball(spot, 0.14, 0.34, 0.34, x, y, z);
    c.box(spot, 0.06, 0.8, 0.06, 0, 1.9, -0.9).rotation.x = -0.3;
    return c.group;
  },
  zebra() {
    const c = creature();
    c.ball('#ffffff', 0.8, 0.85, 1.6, 0, 1.15, 0);
    for (const [x, z] of [[-0.24, 0.5], [0.24, 0.5], [-0.24, -0.5], [0.24, -0.5]]) c.leg('#ffffff', 0.09, 0.95, x, z);
    c.box('#ffffff', 0.3, 0.8, 0.34, 0, 1.6, 0.75).rotation.x = 0.5;
    c.ball('#ffffff', 0.4, 0.42, 0.78, 0, 1.92, 1.15);
    c.ball('#2f2f38', 0.3, 0.3, 0.3, 0, 1.86, 1.48);
    c.eyes(2.0, 1.32, 0.17);
    for (let i = 0; i < 6; i += 1) c.box('#2f2f38', 0.82, 0.9, 0.09, 0, 1.15, -0.6 + i * 0.24).scale.y = 0.96 - Math.abs(i - 2.5) * 0.06;
    c.box('#2f2f38', 0.08, 0.7, 0.5, 0, 1.95, 0.72).rotation.x = 0.5;
    c.box('#2f2f38', 0.06, 0.6, 0.06, 0, 1.0, -0.86).rotation.x = -0.3;
    return c.group;
  },
  elephant() {
    const c = creature();
    const grey = '#a9adb8';
    c.ball(grey, 1.8, 1.8, 2.6, 0, 1.9, 0);
    for (const [x, z] of [[-0.5, 0.75], [0.5, 0.75], [-0.5, -0.75], [0.5, -0.75]]) c.leg(grey, 0.26, 1.3, x, z);
    c.ball(grey, 1.3, 1.4, 1.3, 0, 2.3, 1.45);
    for (const side of [-1, 1]) {
      c.ball(grey, 0.2, 1.3, 1.1, side * 0.78, 2.35, 1.25);
      const tusk = c.box('#fff6dc', 0.1, 0.1, 0.6, side * 0.3, 1.75, 2.0);
      tusk.rotation.x = -0.4;
    }
    const trunk = c.box(grey, 0.3, 1.5, 0.3, 0, 1.45, 2.15);
    trunk.rotation.x = -0.25;
    c.box(grey, 0.26, 0.26, 0.5, 0, 0.75, 2.5);
    c.eyes(2.5, 2.02, 0.36, 0.06);
    c.box(grey, 0.07, 0.9, 0.07, 0, 1.7, -1.35).rotation.x = -0.25;
    return c.group;
  },
  lion() {
    const c = creature();
    const coat = '#e3ae58';
    c.ball(coat, 0.8, 0.8, 1.7, 0, 0.9, 0);
    for (const [x, z] of [[-0.24, 0.55], [0.24, 0.55], [-0.24, -0.55], [0.24, -0.55]]) c.leg(coat, 0.11, 0.7, x, z);
    c.ball('#a8642a', 1.25, 1.3, 0.9, 0, 1.3, 0.85);
    c.ball(coat, 0.7, 0.7, 0.7, 0, 1.3, 1.15);
    c.ball('#fff0d8', 0.36, 0.26, 0.3, 0, 1.18, 1.46);
    c.ball('#2f2f38', 0.12, 0.1, 0.1, 0, 1.25, 1.6);
    c.eyes(1.42, 1.44, 0.16);
    for (const side of [-1, 1]) c.ball('#a8642a', 0.2, 0.2, 0.1, side * 0.3, 1.68, 1.0);
    const tail = c.box(coat, 0.07, 0.9, 0.07, 0, 1.1, -1.1);
    tail.rotation.x = -0.9;
    c.ball('#a8642a', 0.22, 0.22, 0.22, 0, 1.4, -1.48);
    return c.group;
  },
  hippo() {
    const c = creature();
    const hide = '#a98aa8';
    c.ball(hide, 1.5, 1.3, 2.4, 0, 0.95, 0);
    for (const [x, z] of [[-0.42, 0.7], [0.42, 0.7], [-0.42, -0.7], [0.42, -0.7]]) c.leg(hide, 0.2, 0.55, x, z);
    c.ball(hide, 1.1, 0.95, 1.2, 0, 1.15, 1.25);
    c.ball('#c4a6c2', 1.2, 0.8, 0.9, 0, 0.95, 1.8);
    for (const side of [-1, 1]) {
      c.ball(hide, 0.2, 0.22, 0.14, side * 0.36, 1.66, 1.0);
      c.ball('#2f2f38', 0.08, 0.06, 0.06, side * 0.2, 1.05, 2.24);
    }
    c.eyes(1.5, 1.52, 0.28, 0.055);
    return c.group;
  },
};

function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

// A strip of ground or water that follows the river, `half` metres either side.
function ribbon(frame, length, half, y, material) {
  const steps = 180;
  const positions = [];
  const uvs = [];
  const index = [];
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  for (let i = 0; i <= steps; i += 1) {
    frame((i / steps) * length, f);
    for (const side of [-1, 1]) {
      positions.push(f.position.x + f.right.x * side * half, y, f.position.z + f.right.z * side * half);
      uvs.push(side > 0 ? 1 : 0, (i / steps) * (length / (half * 2)));
    }
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

// The water's surface: pale ripples on blue, which slide along with the flow.
function rippleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#d2a86a';
  g.fillRect(0, 0, 128, 128);
  const random = seeded(5);
  g.strokeStyle = 'rgba(120, 82, 40, 0.28)'; // tyre scuffs, where the river has ripples
  g.lineCap = 'round';
  for (let i = 0; i < 22; i += 1) {
    const x = random() * 128;
    const y = random() * 128;
    const w = 10 + random() * 22;
    g.lineWidth = 1.5 + random() * 2;
    for (const shift of [-128, 0, 128]) {
      g.beginPath();
      g.moveTo(x, y + shift);
      g.quadraticCurveTo(x + w / 2, y + shift - 5, x + w, y + shift);
      g.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A speech bubble with a heart in it: "say hello to me!".
function helloBubble() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 54, 46, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(48, 92);
  g.lineTo(64, 124);
  g.lineTo(80, 92);
  g.fill();
  g.fillStyle = '#ff5f8f';
  g.beginPath();
  g.moveTo(64, 82);
  g.bezierCurveTo(20, 50, 44, 18, 64, 40);
  g.bezierCurveTo(84, 18, 108, 50, 64, 82);
  g.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// The truck: open-topped, sunny yellow with brown spots, and a spare wheel on the back.
function makeBoat() {
  const truck = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({ color: '#f4c95a' });
  const spot = new THREE.MeshLambertMaterial({ color: '#b5702a' });
  const dark = new THREE.MeshLambertMaterial({ color: '#3a3a44' });
  const wood = new THREE.MeshLambertMaterial({ color: '#a86a3e' });
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    truck.add(mesh);
    return mesh;
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 5), paint), 0, 0.75, 0); // the floor
  for (const side of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 4.2), paint), side * 1.12, 1.25, -0.4);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 0.16), paint), 0, 1.25, -2.45);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.3), paint), 0, 1.3, 2.05); // the bonnet
  add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), new THREE.MeshLambertMaterial({ color: '#cfeaff', transparent: true, opacity: 0.5 })), 0, 1.95, 1.4);
  for (const [x, y, z, r] of [[1.21, 1.3, 0.4, 0.3], [1.21, 1.15, -1.2, 0.24], [-1.21, 1.35, -0.6, 0.3], [-1.21, 1.2, 1.0, 0.22], [0.5, 1.74, 2.2, 0.28], [-0.6, 1.74, 1.8, 0.2]]) {
    const patch = add(new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), spot), x, y, z);
    patch.scale.set(Math.abs(x) > 1 ? 0.2 : 1, y > 1.7 ? 0.2 : 1, 1);
  }
  for (const side of [-1, 1]) {
    for (const z of [1.7, -1.6]) {
      const wheel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 14), dark), side * 1.25, 0.55, z);
      wheel.rotation.z = Math.PI / 2;
    }
    add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3b0' })), side * 0.8, 1.35, 2.72);
  }
  const spare = add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), dark), 0, 1.3, -2.68);
  spare.rotation.x = Math.PI / 2;
  for (const z of [0.2, -1.5]) add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.5), wood), 0, 1.12, z);
  truck.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(truck);
}

export function createSafari({ scene, world, say }) {
  const curve = new THREE.CatmullRomCurve3(RIVER.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  // Fills out with the middle of the stream s metres along, which way it flows, and its right bank.
  const frame = (s, out) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, out.position);
    curve.getTangentAt(u, out.forward);
    out.right.crossVectors(out.forward, UP).normalize();
    return out;
  };
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  frame(0, f);
  // +1 if "right" points away from the middle of the loop, -1 if toward it.
  const outer = f.right.x * (f.position.x - RIVER.x) + f.right.z * (f.position.z - RIVER.z) > 0 ? 1 : -1;

  // ---- water, sandy banks ----
  const sand = ribbon(frame, length, RIVER.half + 1.5, 0.035, new THREE.MeshLambertMaterial({ color: '#e0c084' }));
  const waterMap = rippleTexture();
  const water = ribbon(frame, length, RIVER.half, 0.075, new THREE.MeshLambertMaterial({ map: waterMap }));
  scene.add(sand, water);

  // ---- the dock and gate, on the bank nearest Adventureland ----
  let home = 0;
  {
    let best = Infinity;
    for (let s = 0; s < length; s += 0.5) {
      frame(s, f);
      const d = Math.hypot(f.position.x - RIVER.from.x, f.position.z - RIVER.from.z);
      if (d < best) {
        best = d;
        home = s;
      }
    }
  }
  frame(home, f);
  const out = { x: f.right.x * outer, z: f.right.z * outer }; // from midstream toward the dock
  const gate = { x: f.position.x + out.x * (RIVER.half + 3.5), z: f.position.z + out.z * (RIVER.half + 3.5) };
  const marker = rideMarker(scene, gate);
  const dock = new THREE.Group();
  const planks = new THREE.MeshLambertMaterial({ color: '#c79a66' });
  const timber = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 3.4), planks); // low enough to walk across
  deck.position.y = 0.1;
  deck.receiveShadow = true;
  dock.add(deck);
  for (const x of [-2.6, 2.6]) {
    for (const z of [-1.55, 1.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, z < 0 ? 1.5 : 0.9, 8), timber);
      post.position.set(x, z < 0 ? 0.75 : 0.45, z);
      post.castShadow = true;
      dock.add(post);
    }
  }
  dock.position.set(f.position.x + out.x * (RIVER.half + 1.3), 0, f.position.z + out.z * (RIVER.half + 1.3));
  dock.rotation.y = Math.atan2(f.forward.x, f.forward.z) + Math.PI / 2; // long side along the bank, posts by the water
  if (outer > 0) dock.rotation.y += Math.PI;
  scene.add(mergeInside(dock));

  // ---- reeds and stones along the banks ----
  const random = seeded(31);
  const dummy = new THREE.Object3D();
  const reedSpots = [];
  const stoneSpots = [];
  for (let s = 0; s < length; s += 1.1) {
    frame(s, f);
    const nearDock = Math.abs(((s - home + length * 1.5) % length) - length / 2) < 5;
    for (const side of [-1, 1]) {
      if (nearDock && side === outer) continue;
      const d = RIVER.half + 0.2 + random() * 1.1;
      if (random() < 0.62) reedSpots.push([f.position.x + f.right.x * side * d, f.position.z + f.right.z * side * d, 0.7 + random() * 0.9]);
      else if (random() < 0.3) stoneSpots.push([f.position.x + f.right.x * side * (d + 0.5), f.position.z + f.right.z * side * (d + 0.5), 0.3 + random() * 0.45]);
    }
  }
  const reedGeo = new THREE.ConeGeometry(0.09, 1, 4);
  reedGeo.translate(0, 0.5, 0);
  const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshLambertMaterial({ color: '#d9c56a' }), reedSpots.length * 3); // dry grass
  reedSpots.forEach(([x, z, h], i) => {
    for (let k = 0; k < 3; k += 1) {
      dummy.position.set(x + (random() - 0.5) * 0.4, 0, z + (random() - 0.5) * 0.4);
      dummy.rotation.set((random() - 0.5) * 0.3, random() * 6.28, (random() - 0.5) * 0.3);
      dummy.scale.set(1, h * (0.7 + random() * 0.5), 1);
      dummy.updateMatrix();
      reeds.setMatrixAt(i * 3 + k, dummy.matrix);
    }
  });
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#b7b2a8', flatShading: true }), Math.max(1, stoneSpots.length));
  stoneSpots.forEach(([x, z, r], i) => {
    dummy.position.set(x, r * 0.3, z);
    dummy.rotation.set(random(), random() * 6.28, random());
    dummy.scale.set(r, r * 0.75, r);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
  });
  stones.castShadow = true;
  scene.add(reeds, stones);

  // ---- fireflies, for the night level ----
  const FLIES = 46;
  const flies = makeGlow(FLIES, { twinkle: 1, speed: 2.2, strength: 0 });
  for (let i = 0; i < FLIES; i += 1) {
    frame(random() * length, f);
    const side = (random() - 0.5) * 9;
    flies.position.setXYZ(i, f.position.x + f.right.x * side, 0.8 + random() * 2.6, f.position.z + f.right.z * side);
    flies.color.setXYZ(i, 0.8, 1, 0.45);
    flies.size.setX(i, 1.2 + random() * 1.4);
    flies.phase.setX(i, random());
  }
  scene.add(flies.points);

  // ---- the boat ----
  const boat = makeBoat();
  scene.add(boat);

  // ---- water lilies to float over ----
  const padGeo = new THREE.CircleGeometry(0.62, 14, 0.35, Math.PI * 2 - 0.7);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshLambertMaterial({ color: '#ffd24a', side: THREE.DoubleSide });
  const petalGeo = new THREE.OctahedronGeometry(0.3, 0);
  const petalMats = ['#ffb347', '#ffe66d', '#ffd24a'].map((color) => new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.35, shininess: 60, flatShading: true }));
  const heartMat = new THREE.MeshBasicMaterial({ color: '#ffd24a' });
  const lilies = [];
  for (let i = 0; i < MAX_LILIES; i += 1) {
    const lily = new THREE.Group();
    const pad = new THREE.Mesh(padGeo, padMat);
    const bloom = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    bloom.scale.set(1.3, 0.75, 1.3);
    bloom.position.y = 0.24;
    const twin = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    twin.scale.set(1.3, 0.75, 1.3);
    twin.rotation.y = Math.PI / 4;
    twin.position.y = 0.24;
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), heartMat);
    heart.position.y = 0.46;
    lily.add(pad, bloom, twin, heart);
    lily.visible = false;
    scene.add(lily);
    lilies.push({ mesh: lily, s: 0, across: 0, live: false, used: false });
  }
  const lilyGlow = makeGlow(MAX_LILIES, { twinkle: 0.4, speed: 3, strength: 0 });
  lilies.forEach((lily, i) => {
    lilyGlow.color.setXYZ(i, 1, 0.85, 0.4);
    lilyGlow.size.setX(i, 0);
    lilyGlow.phase.setX(i, i * 0.21);
  });
  scene.add(lilyGlow.points);
  const setLily = (lily, i, on) => {
    lily.live = on;
    lily.mesh.visible = on;
    lilyGlow.size.setX(i, on ? 2.6 : 0);
    lilyGlow.size.needsUpdate = true;
  };

  // ---- the animals beside the road ----
  const bubbleMap = helloBubble();
  const animals = ANIMALS.map((kind, i) => {
    const s = home + ((i + 0.75) / ANIMALS.length) * length;
    frame(s, f);
    const side = kind.bank * outer;
    const root = new THREE.Group();
    root.position.set(f.position.x + f.right.x * side * (RIVER.half + 2.6), 0, f.position.z + f.right.z * side * (RIVER.half + 2.6));
    root.rotation.y = Math.atan2(-f.right.x * side, -f.right.z * side) + 0.5; // looking at the river, a little upstream
    scene.add(root);
    world.colliders.push({ x: root.position.x, z: root.position.z, r: 0.9 });
    const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleMap, depthWrite: false }));
    bubble.scale.set(1.1, 1.1, 1);
    bubble.position.set(root.position.x, kind.height + 1.1, root.position.z);
    bubble.visible = false;
    scene.add(bubble);
    return { kind, s: s % length, root, bubble, model: null, mixer: null, jump: null, greeted: false, hop: 0, turn: root.rotation.y };
  });
  for (const animal of animals) {
    const model = MAKERS[animal.kind.make]();
    const natural = { giraffe: 4.9, zebra: 2.2, elephant: 3.0, lion: 2.0, hippo: 1.8 }[animal.kind.make];
    model.scale.setScalar(animal.kind.height / natural);
    model.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    const merged = mergeInside(model);
    animal.root.add(merged);
    animal.model = merged;
  }

  const keeper = levelKeeper('omft.safari', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'stars and photos', goldenNote: 'Gold on every level!' });
  const state = { s: home, across: 0, speed: 0, steer: 0, points: 0, possible: 1, travelled: 0, done: false, auto: false, caught: 0, flow: 0 };
  const moor = outer * 1.2; // tied up beside the dock

  function placeBoat(t, across, steer) {
    frame(state.s, f);
    boat.position.set(f.position.x + f.right.x * across, Math.abs(Math.sin(t * 5.2)) * 0.05, f.position.z + f.right.z * across); // a little bounce on the dirt
    boat.rotation.set(Math.sin(t * 1.3) * 0.02, Math.atan2(f.forward.x, f.forward.z) - steer * 0.22, -steer * 0.07 + Math.sin(t * 1.7) * 0.02);
  }
  placeBoat(0, moor, 0);

  // Lays the lilies out for a level and wakes every animal. Returns the points one whole ride holds.
  function layOut(level) {
    let perLap = 0;
    let s = home + 12;
    const last = home + length - 7;
    lilies.forEach((lily, i) => {
      lily.used = s < last;
      if (lily.used) {
        frame(s, f);
        lily.s = s % length;
        // A gentle weave from bank to bank; wider on the harder levels.
        lily.across = Math.sin(i * level.weave + 0.6) * (REACH - 0.15);
        lily.mesh.position.set(f.position.x + f.right.x * lily.across, 0.1, f.position.z + f.right.z * lily.across);
        lily.mesh.rotation.y = i * 1.7;
        lilyGlow.position.setXYZ(i, lily.mesh.position.x, 0.5, lily.mesh.position.z);
        perLap += 1;
        s += level.spacing;
      }
      setLily(lily, i, lily.used);
    });
    lilyGlow.position.needsUpdate = true;
    let friends = 0;
    for (const animal of animals) {
      animal.greeted = false;
      if (animal.model) friends += 1;
    }
    return (perLap + friends * 2) * level.laps;
  }

  const seat = new THREE.Vector3();
  // [how far to the side, how far forward]: the girls in front, the grown-ups behind.
  const SEATS = [[0.45, 0.55], [0.5, -1.15], [-0.5, -1.15], [-0.45, 0.55]];
  const pink = new THREE.Color('#ffffff'); // a camera flash, where the river has pink hearts

  return {
    id: 'safari',
    name: 'Savanna Safari Truck',
    icon: '🦒',
    gate,
    exit: { x: gate.x + out.x * 1.6, z: gate.z + out.z * 1.6, yaw: Math.atan2(-out.x, -out.z) },
    seconds: 150, // a safety net; the ride really ends after its laps
    hint: 'Steer over the gold stars, and tap your wand to take a photo of each animal!',
    score: () => `📸 ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    idle(time, isRiding, dt = 0, ctx = null) {
      marker.idle(time, isRiding);
      // The animals are only drawn when she is near enough to see them.
      const her = ctx && ctx.people && ctx.people[0] ? ctx.people[0].root.position : null;
      const near = isRiding || !her || Math.hypot(her.x - RIVER.x, her.z - RIVER.z) < 75;
      // The river flows, the boat bobs at its mooring, and the dinosaurs breathe.
      if (!isRiding) placeBoat(time, moor, 0);
      for (const animal of animals) {
        animal.root.visible = near;
        if (!near) continue;
        if (animal.mixer) animal.mixer.update(dt);
        // A happy hop and a twirl after a hello.
        if (animal.hop > 0) {
          animal.hop = Math.max(0, animal.hop - dt * 1.1);
          const p = 1 - animal.hop;
          animal.root.position.y = Math.abs(Math.sin(p * Math.PI * 2)) * 0.7 * animal.hop + Math.sin(p * Math.PI) * 0.25;
          animal.root.rotation.y = animal.turn + p * Math.PI * 2;
        } else {
          animal.root.position.y = 0;
          animal.root.rotation.y = animal.turn;
        }
        animal.bubble.visible = isRiding && Boolean(animal.model) && !animal.greeted;
        animal.bubble.position.y = animal.kind.height + 1.1 + Math.sin(time * 3 + animal.s) * 0.12;
      }
    },

    begin({ people, night }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: home, across: moor, speed: 0, steer: 0, points: 0, travelled: 0, done: false, caught: 0 });
      lilyGlow.setStrength(0.8);
      state.possible = layOut(level);
      if (level.night) {
        flies.setStrength(1.1);
        if (night) night(true);
      }
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length * level.laps;
      const left = total - state.travelled;
      const want = left < 9 ? Math.max(0.5, left * 0.55) : level.speed;
      state.speed += (want - state.speed) * Math.min(1, dt * 1.4);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;

      const here = ((state.s % length) + length) % length;
      const wrap = (gap) => (gap > length / 2 ? gap - length : gap < -length / 2 ? gap + length : gap);
      let steer = move.x;
      let wave = tap;
      if (state.auto) {
        // For the automated check only: steers at the next lily and greets everyone.
        let nearest = Infinity;
        steer = 0;
        for (const lily of lilies) {
          const gap = lily.used && lily.live ? wrap(lily.s - here) : -99;
          if (gap > -1 && gap < nearest) {
            nearest = gap;
            steer = Math.max(-1, Math.min(1, (lily.across - state.across) * 3));
          }
        }
        wave = true;
      }
      // Coming home, the boat drifts back to the dock by itself.
      if (left < 9) steer = Math.max(-1, Math.min(1, (moor - state.across) * 2));
      state.steer += (steer - state.steer) * Math.min(1, dt * 6);
      state.across = Math.max(-REACH, Math.min(REACH, state.across + state.steer * 3.4 * dt));
      placeBoat(t, state.across, state.steer);
      if (tap) burst(boat.position.x, 2.6, boat.position.z, 14, { speed: 3, size: 0.3, span: 0.8 });

      lilies.forEach((lily, i) => {
        if (!lily.used) return;
        const gap = wrap(lily.s - here);
        if (lily.live) {
          lily.mesh.position.y = 0.1 + Math.sin(t * 2 + i) * 0.03;
          if (Math.abs(gap) < 1.5 && Math.abs(lily.across - state.across) < 1.0) {
            setLily(lily, i, false);
            state.caught += 1;
            state.points += 1;
            audio.chime(state.caught - 1);
            burst(lily.mesh.position.x, 0.6, lily.mesh.position.z, 22, { speed: 3.2, size: 0.34, span: 0.9, color: pink });
          }
        } else if (gap < -18 && gap > -24 && left > 28) {
          setLily(lily, i, true); // back again for the next lap
        }
      });

      for (const animal of animals) {
        if (!animal.model) continue;
        const gap = wrap(animal.s - here);
        if (!animal.greeted && wave && Math.abs(gap) < 6.5) {
          animal.greeted = true;
          animal.hop = 1;
          state.points += 2;
          audio.sparkle();
          audio.boing();
          if (say) say(`📸 ${animal.kind.fact}`, 4.5);
          burst(animal.root.position.x, animal.kind.height + 0.6, animal.root.position.z, 30, { speed: 4, size: 0.42, span: 1.1, color: pink });
        } else if (animal.greeted && gap < -20 && gap > -26 && left > 30) {
          animal.greeted = false; // ready to say hello again next time round
        }
      }

      frame(state.s, f);
      const heading = Math.atan2(f.forward.x, f.forward.z) - state.steer * 0.22;
      people.forEach((person, i) => {
        const [side, along] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.5 - 0.42 * s, along - 0.35).applyQuaternion(boat.quaternion).add(boat.position);
        person.root.position.copy(seat);
        person.heading = heading;
        person.root.rotation.y = heading;
      });
    },

    // Behind and above the boat, looking downstream.
    view(t, ctx, position, look) {
      frame(state.s - 8.5, f);
      position.set(f.position.x + f.right.x * state.across * 0.4, 5.2, f.position.z + f.right.z * state.across * 0.4);
      frame(state.s + 4, f);
      look.set(f.position.x + f.right.x * state.across * 0.6, 1.0, f.position.z + f.right.z * state.across * 0.6);
    },

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      lilyGlow.setStrength(0);
      lilies.forEach((lily, i) => setLily(lily, i, false));
      flies.setStrength(0);
      if (keeper.level().night && night) night(false);
      state.s = home;
      placeBoat(0, moor, 0);
    },
  };
}
