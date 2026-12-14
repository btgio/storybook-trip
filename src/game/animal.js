// Animal Kingdom: the third park. You come in from the south; a great rock
// with a waterfall stands where the paths meet (an original centrepiece: the
// real park's carved tree is its signature and is deliberately not here);
// Africa and its safari are to the north-west, the dinosaurs to the
// south-east and the Glow-Wing grove to the south-west. Real names appear only
// as plain text on signs; everything else is built here from plain shapes and
// public-domain kit trees.

import * as THREE from 'three';
import { EVEREST } from './rides/everest.js';
import { DINO_RIDE } from './rides/dinosaur.js';
import { GLOW_RIVER } from './rides/glowriver.js';
import { monorailStop } from './epcot.js';
import { ANIMAL, MONORAIL, SAFARI } from './layout.js';
import { nameArch } from './shapes.js';
import { addGroundDetail } from './style.js';

function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

function groundTexture(size) {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(17);
  const m = S / size;
  const px = (x) => (x - ANIMAL.x + size / 2) * m;
  const pz = (z) => (z - ANIMAL.z + size / 2) * m;
  const grass = '#8fcb5c';
  g.fillStyle = grass;
  g.fillRect(0, 0, S, S);
  // The savanna in the north-west is drier and more golden.
  const dry = g.createRadialGradient(px(SAFARI.x), pz(SAFARI.z), 10 * m, px(SAFARI.x), pz(SAFARI.z), 46 * m);
  dry.addColorStop(0, 'rgba(226, 200, 110, 0.95)');
  dry.addColorStop(1, 'rgba(226, 200, 110, 0)');
  g.fillStyle = dry;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i += 1) {
    const x = random() * S;
    const y = random() * S;
    const r = 20 + random() * 70;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, random() < 0.5 ? '#a6da6c' : '#7dbb52');
    blot.addColorStop(1, 'rgba(125, 187, 82, 0)');
    g.globalAlpha = 0.2;
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  g.lineCap = 'round';
  const lands = Object.values(ANIMAL.lands);
  for (const [tone, grow] of [['#cfae74', 1.2], ['#ecd29a', 0]]) {
    g.strokeStyle = tone;
    g.fillStyle = tone;
    g.lineWidth = (6 + grow) * m;
    g.beginPath();
    g.arc(px(ANIMAL.x), pz(ANIMAL.z), ANIMAL.ring * m, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = (7 + grow) * m;
    g.beginPath();
    g.moveTo(px(ANIMAL.plaza.x), pz(MONORAIL.animal.z - 2));
    g.lineTo(px(ANIMAL.x), pz(ANIMAL.z + ANIMAL.ring));
    g.moveTo(px(MONORAIL.animal.x), pz(MONORAIL.animal.z - 3));
    g.lineTo(px(ANIMAL.plaza.x), pz(MONORAIL.animal.z - 6));
    g.stroke();
    g.lineWidth = (5.5 + grow) * m;
    for (const land of lands) {
      const d = Math.hypot(land.x - ANIMAL.x, land.z - ANIMAL.z);
      g.beginPath();
      g.moveTo(px(ANIMAL.x + ((land.x - ANIMAL.x) / d) * ANIMAL.ring), pz(ANIMAL.z + ((land.z - ANIMAL.z) / d) * ANIMAL.ring));
      g.lineTo(px(land.x), pz(land.z));
      g.stroke();
    }
    for (const spot of [ANIMAL.plaza, ...lands]) {
      g.beginPath();
      g.arc(px(spot.x), pz(spot.z), (spot.r + grow / 2) * m, 0, Math.PI * 2);
      g.fill();
    }
  }
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S * 0.5);
  edge.addColorStop(0, 'rgba(143, 203, 92, 0)');
  edge.addColorStop(1, grass);
  g.fillStyle = edge;
  g.fillRect(0, 0, S, S);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export async function buildAnimal(tools) {
  const { scene, put, solid, random, lampSpots, batch } = tools;
  const mats = new Map();
  const mat = (color, options) => {
    const key = color + (options ? JSON.stringify(options) : '');
    if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...options }));
    return mats.get(key);
  };
  const parts = [];
  const place = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    parts.push(mesh);
    return mesh;
  };

  const SIZE = 200;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshLambertMaterial({ map: groundTexture(SIZE) }));
  addGroundDetail(ground.material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(ANIMAL.x, 0, ANIMAL.z);
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- Lookout Rock: a tall heap of warm rock with a waterfall and a pool ----
  const rand = seeded(41);
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const tones = ['#c9a27a', '#b58c66', '#d8b48c'];
  for (let i = 0; i < 26; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 8.5;
    const r = 2.2 + rand() * 2.6;
    const tall = 0.9 + (1 - d / 8.5) * 2.2;
    const rock = place(new THREE.Mesh(rockGeo, mat(tones[i % 3])), ANIMAL.x + Math.cos(a) * d, r * tall * 0.34, ANIMAL.z + Math.sin(a) * d);
    rock.scale.set(r, r * tall, r);
    rock.rotation.set(rand() * 0.5, rand() * 6.28, rand() * 0.5);
  }
  solid(ANIMAL.x, ANIMAL.z, 9.6);
  // The waterfall tumbles down the south face, toward the way in.
  const water = mat('#8fdcff', { emissive: '#4ab4e8', emissiveIntensity: 0.5, transparent: true, opacity: 0.88, flatShading: false });
  const fall = place(new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 0.5), water), ANIMAL.x, 5.6, ANIMAL.z + 8.2);
  fall.rotation.x = 0.42;
  place(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.16, 20), water), ANIMAL.x, 0.1, ANIMAL.z + 12);
  place(new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.4, 6, 20), mat('#b58c66')), ANIMAL.x, 0.2, ANIMAL.z + 12).rotation.x = Math.PI / 2;
  lampSpots.push({ x: ANIMAL.x, y: 1.4, z: ANIMAL.z + 12, size: 10, tone: [0.6, 0.9, 1] });
  // Flowers tucked among the rocks.
  const petals = ['#ff7fb0', '#ffd24a', '#ff8f4a', '#b77bff', '#ffffff'];
  for (let i = 0; i < 40; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = 9.4 + rand() * 2.4;
    if (Math.abs(a - Math.PI / 2) < 0.5) continue; // the pool
    const bloom = place(new THREE.Mesh(new THREE.SphereGeometry(0.34, 6, 5), mat(petals[i % petals.length])), ANIMAL.x + Math.cos(a) * d, 0.5, ANIMAL.z + Math.sin(a) * d);
    bloom.scale.y = 0.6;
    place(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.5, 5), mat('#4cab58')), bloom.position.x, 0.2, bloom.position.z);
  }

  // ---- flat-topped savanna trees round Africa and the safari ----
  const acacia = (x, z, h) => {
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, h, 6), mat('#8a6a48')), x, h / 2, z);
    for (const [dx, dz, r] of [[0, 0, 2.6], [1.5, 0.6, 1.7], [-1.4, -0.8, 1.8]]) {
      const crown = place(new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), mat('#7fae4a')), x + dx, h + 0.2, z + dz);
      crown.scale.set(r, 0.5, r);
    }
    solid(x, z, 0.5);
  };
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2 + rand() * 0.2;
    const d = 25.5 + rand() * 7; // outside the safari road
    const x = SAFARI.x + Math.cos(a) * d;
    const z = SAFARI.z + Math.sin(a) * d;
    if (Math.hypot(x - ANIMAL.lands.africa.x, z - ANIMAL.lands.africa.z) < ANIMAL.lands.africa.r + 3) continue;
    if (x < ANIMAL.box.xMin + 1 || z < ANIMAL.box.zMin + 1) continue;
    acacia(x, z, 4 + rand() * 2.4);
  }
  for (const [dx, dz] of [[-3, 2], [4, -3], [1, 5.5]]) acacia(SAFARI.x + dx, SAFARI.z + dz, 5 + rand() * 2);
  // A thatched lodge at the edge of Africa.
  const africa = ANIMAL.lands.africa;
  place(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2.8, 12), mat('#d9a066')), africa.x + 9, 1.4, africa.z + 7.5);
  place(new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.4, 12), mat('#c9a24a')), africa.x + 9, 4.5, africa.z + 7.5);
  place(new THREE.Mesh(new THREE.BoxGeometry(1.2, 2, 0.2), mat('#7a5234')), africa.x + 7.2, 1, africa.z + 5.2).rotation.y = 0.7;
  solid(africa.x + 9, africa.z + 7.5, 3.4);

  // ---- the Glow-Wing Grove: giant mushrooms that glow, brightest at night ----
  const grove = ANIMAL.lands.glow;
  const caps = ['#6ff2ff', '#ff8ff0', '#b6ff6a', '#c48fff'];
  for (let i = 0; i < 13; i += 1) {
    const a = (i / 13) * Math.PI * 2 + 0.2;
    const toMiddle = Math.atan2(ANIMAL.z - grove.z, ANIMAL.x - grove.x);
    if (Math.abs(Math.atan2(Math.sin(a - toMiddle), Math.cos(a - toMiddle))) < 0.75) continue; // the way in and the launch pad
    const d = grove.r + 1.5 + rand() * 5;
    const h = 2.4 + rand() * 3.6;
    const x = grove.x + Math.cos(a) * d;
    const z = grove.z + Math.sin(a) * d;
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.28 + h * 0.05, 0.4 + h * 0.07, h, 8), mat('#f4efe6', { flatShading: false })), x, h / 2, z);
    const tone = caps[i % caps.length];
    const cap = place(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(tone, { emissive: tone, emissiveIntensity: 0.55, flatShading: false })), x, h - 0.1, z);
    cap.scale.set(1 + h * 0.34, 0.6 + h * 0.12, 1 + h * 0.34);
    const c = new THREE.Color(tone);
    lampSpots.push({ x, y: h + 0.4, z, size: 9, tone: [c.r, c.g, c.b] });
    solid(x, z, 0.6);
  }

  // ---- DinoLand: a fossil dig to run through ----
  const dino = ANIMAL.lands.dino;
  const bone = mat('#fff6dc', { flatShading: false });
  // A great rib cage half-buried in the sand: seven arches to run under.
  for (let i = 0; i < 7; i += 1) {
    const z = dino.z - 7.2 + i * 2.4;
    const size = 3.2 + Math.sin((i / 6) * Math.PI) * 1.5;
    const rib = place(new THREE.Mesh(new THREE.TorusGeometry(size, 0.26, 6, 14, Math.PI), bone), dino.x + 5, 0, z);
    rib.rotation.y = 0;
    for (const side of [-1, 1]) solid(dino.x + 5 + side * size, z, 0.4);
  }
  const spine = place(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 16.5, 8), bone), dino.x + 5, 4.5, dino.z);
  spine.rotation.x = Math.PI / 2;
  // The skull at one end, with a friendly grin.
  place(new THREE.Mesh(new THREE.SphereGeometry(1.7, 10, 8), bone), dino.x + 5, 3.2, dino.z + 10.4).scale.set(1, 0.9, 1.5);
  place(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 2.6), bone), dino.x + 5, 2.3, dino.z + 12.2);
  for (const side of [-1, 1]) place(new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mat('#3a3a44')), dino.x + 5 + side * 0.9, 3.7, dino.z + 11.4);
  place(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 2.6, 8), bone), dino.x + 5, 1.3, dino.z + 10.6);
  solid(dino.x + 5, dino.z + 10.8, 1.4);
  // A nest of bright eggs, and three giant footprints leading to it.
  place(new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.5, 6, 14), mat('#b58c66')), dino.x - 6, 0.3, dino.z + 4).rotation.x = Math.PI / 2;
  ['#ff8fb8', '#7fd8ff', '#ffd24a', '#b6ff6a'].forEach((tone, i) => {
    const egg = place(new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat(tone, { flatShading: false })), dino.x - 6 + Math.cos(i * 1.6) * 0.7, 0.7, dino.z + 4 + Math.sin(i * 1.6) * 0.7);
    egg.scale.y = 1.3;
  });
  solid(dino.x - 6, dino.z + 4, 2);
  for (let i = 0; i < 3; i += 1) {
    const print = place(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 3), mat('#c9a878')), dino.x - 5 + i * 2.6, 0.05, dino.z - 5 + (i % 2) * 2.2);
    print.rotation.y = Math.PI / 2;
  }

  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
    scene.add(part);
    batch.add(part);
  }

  // ---- names, lamps, the monorail stop and woods all round ----
  const signs = [
    ['Animal Kingdom', ANIMAL.plaza.x, ANIMAL.plaza.z - ANIMAL.plaza.r - 2.5, 0, 9.5, 5.2, '#3f8a4a'],
    ['Africa', africa.x + 7.5, africa.z + 0.5, -Math.PI / 4, 5.4, 3.6, '#c8553d'],
    ['DinoLand', ANIMAL.lands.dino.x - 9, ANIMAL.lands.dino.z - 5.5, Math.PI / 3, 5.6, 3.6, '#3f8a4a'],
    ['Glow-Wing Grove', ANIMAL.lands.glow.x + 8.5, ANIMAL.lands.glow.z - 5.5, -Math.PI / 3, 6.4, 3.6, '#7a4fd6'],
  ];
  for (const [text, x, z, turn, width, height, color] of signs) {
    const sign = nameArch(text, { width, height, color });
    sign.position.set(x, 0, z);
    sign.rotation.y = turn;
    scene.add(sign);
    batch.add(sign);
    for (const side of [-width / 2, width / 2]) solid(x + Math.cos(turn) * side, z - Math.sin(turn) * side, 0.4);
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    const x = ANIMAL.x + Math.cos(a) * (ANIMAL.ring + 4);
    const z = ANIMAL.z + Math.sin(a) * (ANIMAL.ring + 4);
    await put('city', 'streetlight', x, z, 5, a + Math.PI / 2);
    lampSpots.push({ x: x - Math.cos(a) * 1.4, y: 3.9, z: z - Math.sin(a) * 1.4, size: 8, tone: [1, 0.85, 0.55] });
    solid(x, z, 0.3);
  }
  monorailStop(scene, batch, mat, MONORAIL.animal, 1, '#3f8a4a');
  for (let x = -16; x <= 16; x += 4) solid(MONORAIL.animal.x + x, MONORAIL.animal.z + 2.9, 2);

  const trees = ['trees_A_large', 'trees_B_large', 'trees_A_medium', 'tree_single_A', 'tree_single_B'];
  const clear = (x, z) => {
    if (Math.hypot(x - SAFARI.x, z - SAFARI.z) < 36) return false;
    if (Math.abs(x - ANIMAL.plaza.x) < 22 && z > ANIMAL.plaza.z + 4) return false; // the way in and the stop
    for (const land of Object.values(ANIMAL.lands)) if (Math.hypot(x - land.x, z - land.z) < land.r + 22) return false;
    if (Math.hypot(x - EVEREST.x, z - EVEREST.z) < 30) return false; // the mountain coaster
    if (Math.hypot(x - DINO_RIDE.x, z - DINO_RIDE.z) < 14) return false; // the DINOSAUR ride's front
    if (Math.hypot(x - GLOW_RIVER.x, z - GLOW_RIVER.z) < 12) return false; // the Glow River's cave
    return true;
  };
  for (let i = 0; i < 90; i += 1) {
    const a = (i / 90) * Math.PI * 2 + random.range(-0.03, 0.03);
    const d = random.range(72, 92);
    const x = ANIMAL.x + Math.cos(a) * d;
    const z = ANIMAL.z + Math.sin(a) * d;
    if (!clear(x, z)) continue;
    await put('hex', random.pick(trees), x, z, random.range(6, 9), random() * 6.28);
    solid(x, z, 1);
  }
  // Clumps of trees in the gaps between the lands.
  for (const [dx, dz] of [[0, -40], [-12, -46], [44, -22], [52, -6], [26, 62], [-26, 62], [-64, 6], [-70, 22]]) { // (two clumps made way for the mountain coaster)
    for (let k = 0; k < 3; k += 1) {
      const x = ANIMAL.x + dx + random.range(-5, 5);
      const z = ANIMAL.z + dz + random.range(-5, 5);
      await put('hex', random.pick(trees), x, z, random.range(5.5, 8), random() * 6.28);
      solid(x, z, 1);
    }
  }
}
