// Epcot: the second park. A lagoon ringed by a promenade and the eleven
// countries of World Showcase in their real order, an entrance plaza with a
// big silver ball, and a monorail stop. Everything here is original and
// built from plain shapes plus a few public-domain kit buildings: the
// countries are suggested by ordinary real-world architecture (a stepped
// pyramid, a pagoda, a bell tower), not copied from the park's own
// buildings. The big silver ball stands over the entrance plaza, as Mark
// asked (D-051). Real names appear only as plain text on signs.

import * as THREE from 'three';
import { EPCOT, ICE, MONORAIL, roundLagoon } from './layout.js';
import { nameArch } from './shapes.js';
import { addGroundDetail } from './style.js';

const SAND = '#f3e2b3';

function seeded(seed) {
  let n = seed;
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296;
    return n / 4294967296;
  };
}

// The painted ground: grass, the plaza, the way in, the promenade and a forecourt for each country.
function groundTexture(size) {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(9);
  const m = S / size;
  const px = (x) => (x - EPCOT.x + size / 2) * m;
  const pz = (z) => (z - (EPCOT.z - 10) + size / 2) * m;
  const grass = '#8fcb5c';
  g.fillStyle = grass;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i += 1) {
    const x = random() * S;
    const y = random() * S;
    const r = 20 + random() * 70;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, random() < 0.5 ? '#a6da6c' : '#7dbb52');
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.22;
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  g.lineCap = 'round';
  // Each walkway is drawn twice: a darker edge, then the sand on top.
  for (const [tone, grow] of [['#dcc48a', 1.2], [SAND, 0]]) {
    g.strokeStyle = tone;
    g.fillStyle = tone;
    g.lineWidth = (EPCOT.ringWidth + grow) * m;
    g.beginPath();
    g.arc(px(EPCOT.x), pz(EPCOT.z), EPCOT.ring * m, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = (8 + grow) * m;
    g.beginPath();
    g.moveTo(px(EPCOT.plaza.x), pz(EPCOT.plaza.z));
    g.lineTo(px(EPCOT.x), pz(EPCOT.z - EPCOT.ring));
    g.moveTo(px(EPCOT.plaza.x), pz(EPCOT.plaza.z));
    g.lineTo(px(EPCOT.plaza.x), pz(MONORAIL.epcot.z + 1));
    g.moveTo(px(MONORAIL.epcot.x), pz(MONORAIL.epcot.z + 3));
    g.lineTo(px(EPCOT.plaza.x), pz(MONORAIL.epcot.z + 6));
    g.stroke();
    g.beginPath();
    g.arc(px(EPCOT.plaza.x), pz(EPCOT.plaza.z), (EPCOT.plaza.r + grow / 2) * m, 0, Math.PI * 2);
    g.fill();
    // The path out to the ice boats, between Norway and China.
    g.lineWidth = (5 + grow) * m;
    g.beginPath();
    g.moveTo(px(roundLagoon(75, EPCOT.ring).x), pz(roundLagoon(75, EPCOT.ring).z));
    g.lineTo(px(ICE.from.x), pz(ICE.from.z));
    // ...and the path from the plaza across to Cosmic Rewind.
    g.moveTo(px(EPCOT.plaza.x), pz(EPCOT.plaza.z + 3));
    g.lineTo(px(25), pz(380));
    g.stroke();
    g.lineWidth = (6 + grow) * m;
    for (const country of EPCOT.countries) {
      const from = roundLagoon(country.turn, EPCOT.ring);
      const to = roundLagoon(country.turn, EPCOT.far - 5.5);
      g.beginPath();
      g.moveTo(px(from.x), pz(from.z));
      g.lineTo(px(to.x), pz(to.z));
      g.stroke();
    }
  }
  // Fade to plain grass at the edges so the square never shows.
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.4, S / 2, S / 2, S * 0.5);
  edge.addColorStop(0, 'rgba(143, 203, 92, 0)'); // the same green, see-through (from black it leaves a grey ring)
  edge.addColorStop(1, grass);
  g.fillStyle = edge;
  g.fillRect(0, 0, S, S);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function rippleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#3aa7df';
  g.fillRect(0, 0, 256, 256);
  const random = seeded(3);
  g.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  g.lineCap = 'round';
  for (let i = 0; i < 60; i += 1) {
    const x = random() * 256;
    const y = random() * 256;
    const w = 12 + random() * 26;
    g.lineWidth = 1.5 + random() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 5, x + w, y);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7);
  return map;
}

// A monorail stop: a platform, a low beam, and a train waiting on it. `back`
// is +1 or -1: which way (along z) the beam lies from the platform.
export function monorailStop(scene, batch, mat, stop, back, stripe) {
  const parts = [];
  const add = (mesh, x, y, z) => {
    mesh.position.set(stop.x + x, y, stop.z + z);
    parts.push(mesh);
    return mesh;
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 3.6), mat('#e9e2d6')), 0, 0.15, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(11, 0.08, 0.5), mat('#ffd24a')), 0, 0.32, back * 1.5); // the yellow line
  add(new THREE.Mesh(new THREE.BoxGeometry(34, 0.8, 0.9), mat('#cfd3da')), 0, 0.6, back * 2.9); // the beam
  for (const x of [-15, -7.5, 0, 7.5, 15]) add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.5), mat('#b3b8c2')), x, 0.25, back * 2.9);
  // The train: three rounded cars, a coloured stripe and dark windows.
  for (const [i, x] of [[0, -5.6], [1, 0], [2, 5.6]]) {
    const car = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 3.2, 6, 14), mat('#ffffff'));
    car.rotation.z = Math.PI / 2;
    car.scale.set(1.15, i === 1 ? 1.2 : 1.12, 1);
    add(car, x, 2.25, back * 2.9);
    add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.36, 2.36), mat(stripe)), x, 1.75, back * 2.9);
    add(new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.62, 2.4), mat('#2f3d57')), x, 2.6, back * 2.9);
  }
  // A canopy over the platform, and a plain sign.
  for (const x of [-4.8, 4.8]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 8), mat('#b3b8c2')), x, 1.8, -back * 1.3);
  add(new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.18, 3.4), mat(stripe)), 0, 3.7, -back * 0.3);
  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
    scene.add(part);
    batch.add(part);
  }
  const sign = nameArch('Monorail', { width: 4.2, height: 2.5, color: '#3b6fd6' });
  sign.position.set(stop.x - 7.4, 0, stop.z - back * 2.2);
  scene.add(sign);
  batch.add(sign);
}

// The big silver ball over the entrance: a geodesic sphere of little raised
// triangular panels on three pairs of legs, high enough to walk under. Its
// panels catch the light as the camera moves, and at night a scatter of
// coloured lights twinkles over it.
export const BALL = { r: 9.5, y: 16 };
function buildBall({ scene, plaza, solid, bulbs, night, place, mat }) {
  const { r, y } = BALL;
  const base = new THREE.IcosahedronGeometry(r, 5); // not indexed: three corners per face
  const from = base.attributes.position;
  const positions = [];
  const colors = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const m = new THREE.Vector3();
  const tone = new THREE.Color();
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < from.count; i += 3) {
    a.fromBufferAttribute(from, i);
    b.fromBufferAttribute(from, i + 1);
    c.fromBufferAttribute(from, i + 2);
    // Each face becomes a shallow three-sided pyramid, like the ball's panels.
    m.copy(a).add(b).add(c).divideScalar(3).setLength(r * 1.028);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      positions.push(p.x, p.y, p.z, q.x, q.y, q.z, m.x, m.y, m.z);
      tone.setHSL(0.6, 0.2, 0.72 + random() * 0.14);
      for (let k = 0; k < 3; k += 1) colors.push(tone.r, tone.g, tone.b);
    }
  }
  base.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); // flat, since no corner is shared
  const silver = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 70, specular: '#f4f8ff', emissive: '#4f4ad0', emissiveIntensity: 0 });
  const ball = new THREE.Mesh(geometry, silver);
  ball.position.set(plaza.x, y, plaza.z);
  ball.castShadow = true;
  ball.receiveShadow = true;
  scene.add(ball);
  if (night) night.fades.push((k) => (silver.emissiveIntensity = k * 0.55));

  // Three pairs of legs, leaning in a little, with the way through the middle left clear.
  const legMat = mat('#dfe4ec');
  const up = new THREE.Vector3(0, 1, 0);
  const foot = new THREE.Vector3();
  const top = new THREE.Vector3();
  for (const turn of [0, 120, 240]) {
    const t = (turn * Math.PI) / 180;
    const out = { x: Math.cos(t), z: Math.sin(t) };
    const side = { x: -out.z, z: out.x };
    for (const s of [-0.9, 0.9]) {
      foot.set(plaza.x + out.x * 4.4 + side.x * s, 0, plaza.z + out.z * 4.4 + side.z * s);
      const reach = 3.9;
      top.set(plaza.x + out.x * reach + side.x * s * 0.8, y - Math.sqrt(r * r - reach * reach) + 0.6, plaza.z + out.z * reach + side.z * s * 0.8);
      const length = foot.distanceTo(top);
      const leg = place(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, length, 8), legMat), (foot.x + top.x) / 2, length / 2, (foot.z + top.z) / 2);
      leg.quaternion.setFromUnitVectors(up, m.copy(top).sub(foot).normalize());
      leg.position.y = (foot.y + top.y) / 2;
      solid(foot.x, foot.z, 0.55);
    }
    // A wide foot plate under each pair.
    place(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.3, 12), mat('#cfd5de')), plaza.x + out.x * 4.4, 0.15, plaza.z + out.z * 4.4);
  }

  // Coloured lights scattered over the ball, to twinkle after dark.
  if (bulbs) {
    const shades = ['#ffffff', '#9fd0ff', '#d7a8ff', '#ffb0e0', '#a8ffe0'].map((hex) => new THREE.Color(hex));
    const golden = Math.PI * (3 - Math.sqrt(5));
    const count = 90;
    for (let i = 0; i < count; i += 1) {
      const h = 1 - ((i + 0.5) / count) * 1.7; // the top of the ball and most of the way down
      const ring = Math.sqrt(1 - h * h);
      const a = i * golden;
      const reach = r * 1.04;
      bulbs.push({ x: plaza.x + Math.cos(a) * ring * reach, y: y + h * reach, z: plaza.z + Math.sin(a) * ring * reach, tone: shades[i % shades.length] });
    }
  }
}

export async function buildEpcot(tools) {
  const { scene, put, solid, random, lampSpots, batch, waters, bulbs, night } = tools;
  // One material per colour, shared by every building, so the whole park bakes into a few meshes.
  const mats = new Map();
  const mat = (color, options) => {
    const key = color + (options ? JSON.stringify(options) : '');
    if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...options }));
    return mats.get(key);
  };

  // ---- ground and lagoon ----
  const SIZE = 190;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshLambertMaterial({ map: groundTexture(SIZE) }));
  addGroundDetail(ground.material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(EPCOT.x, 0, EPCOT.z - 10);
  ground.receiveShadow = true;
  const ripples = rippleTexture();
  const lagoon = new THREE.Mesh(new THREE.CircleGeometry(EPCOT.lagoon, 56), new THREE.MeshPhongMaterial({ map: ripples, shininess: 60, specular: '#3a6a7a', transparent: true, opacity: 0.94 }));
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.set(EPCOT.x, 0.06, EPCOT.z);
  const shore = new THREE.Mesh(new THREE.RingGeometry(EPCOT.lagoon - 0.2, EPCOT.lagoon + 1.2, 56), mat('#ecd9a0'));
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(EPCOT.x, 0.04, EPCOT.z);
  shore.receiveShadow = true;
  scene.add(ground, lagoon, shore);
  // The lagoon is a paddle at its edge and closed off further in.
  if (waters) {
    waters.push((x, z) => {
      const within = EPCOT.lagoon - 0.5 - Math.hypot(x - EPCOT.x, z - EPCOT.z);
      return within <= 0 ? 0 : Math.min(1, within / 2.4) * 0.5;
    });
  }
  solid(EPCOT.x, EPCOT.z, EPCOT.lagoon - 4.5);

  // A little island of fountains in the middle of the lagoon.
  const parts = [];
  const place = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    parts.push(mesh);
    return mesh;
  };
  place(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.7, 20), mat('#e9e2d6')), EPCOT.x, 0.35, EPCOT.z);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const r = i === 6 ? 0 : 2.6;
    const h = i === 6 ? 6.5 : 3.2;
    place(new THREE.Mesh(new THREE.ConeGeometry(0.34, h, 8), mat('#dff4ff', { emissive: '#9fdcff', emissiveIntensity: 0.5, transparent: true, opacity: 0.85 })), EPCOT.x + Math.cos(a) * r, 0.7 + h / 2, EPCOT.z + Math.sin(a) * r);
  }

  // ---- the entrance plaza: the big silver ball on its legs, with flags round it ----
  const plaza = EPCOT.plaza;
  buildBall({ scene, plaza, solid, bulbs, night, place, mat });
  // Eleven tall flags round the plaza, one colour for each country to come.
  const flagTones = ['#3fae5a', '#d8382e', '#f5c542', '#2b2b2b', '#58c98a', '#3b6fd6', '#ffffff', '#c8382e', '#3f6fd6', '#b03a4a', '#e8483c'];
  flagTones.forEach((tone, i) => {
    const a = ((i + 0.5) / flagTones.length) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.34) return; // keep the way through the plaza clear
    const x = plaza.x + Math.sin(a) * (plaza.r - 1);
    const z = plaza.z + Math.cos(a) * (plaza.r - 1);
    place(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 7, 6), mat('#e9e2d6')), x, 3.5, z);
    const flag = place(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.05, 0.06), mat(tone)), x + 0.9, 6.3, z);
    flag.rotation.y = 0;
    solid(x, z, 0.3);
  });

  // ---- the eleven countries ----
  // Every pavilion is built facing the lagoon, in its own frame: +z toward the water, x across.
  const makers = {
    Mexico(b) {
      // A stepped pyramid with a little temple on top.
      [[12, 9], [9.6, 7.2], [7.2, 5.4], [4.8, 3.6]].forEach(([w, d], i) => b.box('#dcb56c', w, 1.8, d, 0, 0.9 + i * 1.8, -1));
      b.box('#c79a52', 3, 1.6, 2.4, 0, 8, -1);
      b.box('#e8483c', 3.4, 0.4, 2.8, 0, 9, -1);
      b.box('#f1cf8e', 2.2, 7.4, 1.2, 0, 3.7, 2.6).rotation.x = -0.72; // the grand stair
      for (const x of [-5.4, 5.6]) {
        b.cyl('#4cab58', 0.36, 0.4, 2.6, x, 1.3, 4.6, 8);
        b.cyl('#4cab58', 0.22, 0.24, 1.1, x + 0.6, 1.7, 4.6, 8);
      }
    },
    Norway(b) {
      // A dark timber hall with steep stacked roofs, and a turf-roofed hut.
      b.box('#6b4630', 8, 3.6, 6, -1, 1.8, -1);
      b.hip('#8a3a2a', 9.4, 7.4, 3.6, -1, 3.6, -1);
      b.box('#6b4630', 4, 2, 3, -1, 6.2, -1);
      b.hip('#8a3a2a', 5.2, 4.2, 3, -1, 7.2, -1);
      b.cone('#5a2a20', 0.5, 2.6, -1, 11, -1, 6);
      b.box('#7a5234', 3.4, 2.2, 3, 5.2, 1.1, 1.5);
      b.hip('#6bbf5a', 4.4, 4, 1.5, 5.2, 2.2, 1.5);
    },
    China(b) {
      // A round hall with three blue roofs, on a white terrace.
      b.cyl('#f4efe6', 6.6, 7, 0.9, 0, 0.45, -1, 24);
      b.cyl('#c8382e', 4, 4, 3, 0, 2.4, -1, 16);
      b.cone('#3f6fb8', 5.4, 1.7, 0, 4.75, -1, 16);
      b.cyl('#c8382e', 3, 3, 1.5, 0, 5.9, -1, 16);
      b.cone('#3f6fb8', 4.1, 1.6, 0, 7.45, -1, 16);
      b.cyl('#c8382e', 2, 2, 1.3, 0, 8.5, -1, 16);
      b.cone('#3f6fb8', 3, 2.6, 0, 10.45, -1, 16);
      b.cyl('#f5c542', 0.3, 0.3, 0.9, 0, 12.1, -1, 8);
      for (const x of [-5, 5]) {
        b.cyl('#c8382e', 0.25, 0.25, 3.6, x, 1.8, 5, 8);
      }
      b.box('#3f6fb8', 11.4, 0.5, 1.2, 0, 3.8, 5);
    },
    Italy(b) {
      // A tall brick bell tower beside a rose-coloured palace with arches.
      b.box('#c66a4a', 2.8, 12, 2.8, -4.2, 6, -1);
      b.box('#f4efe6', 3.1, 2, 3.1, -4.2, 13, -1);
      b.hip('#5aa88a', 3.2, 3.2, 3.4, -4.2, 14, -1);
      b.cyl('#f5c542', 0.3, 0.3, 0.6, -4.2, 17.6, -1, 8);
      b.box('#f2c3b4', 8, 5, 5.4, 2.6, 2.5, -1.2);
      b.box('#f4efe6', 8.3, 0.5, 5.7, 2.6, 5.2, -1.2);
      for (let i = 0; i < 5; i += 1) {
        b.box('#8a4a3a', 0.9, 2.2, 0.2, -0.6 + i * 1.6, 1.1, 1.55);
        b.box('#f4efe6', 0.5, 0.9, 0.2, -0.6 + i * 1.6, 3.7, 1.55);
      }
    },
    'The American Adventure'(b) {
      // A red-brick hall with a white portico and a cupola.
      b.box('#b5533c', 13, 5.4, 6.6, 0, 2.7, -1.4);
      b.hip('#5a6a8a', 13.6, 7.2, 2.4, 0, 5.4, -1.4);
      for (const x of [-2.7, -0.9, 0.9, 2.7]) b.cyl('#ffffff', 0.32, 0.36, 4.6, x, 2.3, 3, 10);
      b.box('#ffffff', 7.2, 0.5, 2.2, 0, 4.85, 2.6);
      b.prism('#ffffff', 7.2, 1.7, 2.2, 0, 5.1, 2.6);
      b.cyl('#ffffff', 1.3, 1.3, 2, 0, 8.4, -1.4, 10);
      b.ball('#5a6a8a', 1.4, 0, 9.4, -1.4);
      b.cyl('#f5c542', 0.08, 0.08, 1.8, 0, 11.6, -1.4, 6);
      for (const x of [-5, -3.6, 3.6, 5]) b.box('#fff6dc', 0.9, 1.5, 0.2, x, 2.6, 1.95);
    },
    Japan(b) {
      // A red gate in front, and a five-storey pagoda behind.
      for (const x of [-2.4, 2.4]) b.cyl('#d8382e', 0.3, 0.34, 5.4, x, 2.7, 4.6, 10);
      b.box('#d8382e', 7.4, 0.5, 0.7, 0, 5.5, 4.6);
      b.box('#2b2b2b', 8.2, 0.3, 0.9, 0, 5.9, 4.6);
      b.box('#d8382e', 5.6, 0.36, 0.5, 0, 4.4, 4.6);
      for (let i = 0; i < 5; i += 1) {
        const w = 5.2 - i * 0.75;
        b.box('#f4efe6', w, 1.5, w, 0, 1 + i * 2.4, -1.6);
        b.hip('#4a6a7a', w + 2.4, w + 2.4, 1, 0, 1.75 + i * 2.4, -1.6);
      }
      b.cyl('#f5c542', 0.1, 0.14, 2.6, 0, 14.3, -1.6, 6);
    },
    Morocco(b) {
      // A sand-coloured tower with a green crown, and a walled gate.
      b.box('#dba269', 3, 11, 3, 4, 5.5, -1.6);
      b.box('#3f9a6a', 3.2, 0.7, 3.2, 4, 9.4, -1.6);
      b.box('#dba269', 1.7, 2.4, 1.7, 4, 12.2, -1.6);
      b.ball('#3f9a6a', 0.9, 4, 13.6, -1.6);
      b.box('#e6b47c', 8, 4.4, 5, -2.4, 2.2, -1.2);
      for (let i = 0; i < 5; i += 1) b.box('#e6b47c', 0.9, 0.8, 5, -5.7 + i * 1.65, 4.8, -1.2);
      b.box('#8a4a2a', 2, 3, 0.2, -2.4, 1.5, 1.35);
      b.cyl('#8a4a2a', 1, 1, 0.2, -2.4, 3, 1.35, 16).rotation.x = Math.PI / 2;
    },
    France(b) {
      // A cream town house with a slate roof, and a tall iron tower behind it.
      b.box('#f1e6cf', 9, 5, 5.6, -1.6, 2.5, -0.6);
      b.taper('#5a6a8a', 9.4, 6, 2.4, 0.72, -1.6, 5, -0.6);
      for (const x of [-4.4, -2.5, -0.6, 1.3]) {
        b.box('#8fb8d8', 0.9, 1.6, 0.2, x, 3, 2.25);
        b.box('#5a6a8a', 0.8, 0.9, 0.5, x, 6, 2.1);
      }
      b.box('#c8553d', 3.4, 0.3, 1.4, -1.6, 2, 2.9); // an awning
      b.taper('#7a6a5a', 4.4, 4.4, 4.6, 0.5, 4.6, 0, -2.6);
      b.box('#5f5246', 2.8, 0.3, 2.8, 4.6, 4.7, -2.6);
      b.taper('#7a6a5a', 2.2, 2.2, 5, 0.4, 4.6, 4.8, -2.6);
      b.box('#5f5246', 1.3, 0.3, 1.3, 4.6, 9.9, -2.6);
      b.taper('#7a6a5a', 0.9, 0.9, 6.5, 0.12, 4.6, 10, -2.6);
    },
    Canada(b) {
      // A grand stone lodge with steep green roofs and a pointed turret.
      b.box('#b9a892', 9, 6, 5.6, -1, 3, -1.2);
      b.hip('#3f8a6a', 9.8, 6.4, 5, -1, 6, -1.2);
      b.cyl('#b9a892', 1.5, 1.5, 9, 4.6, 4.5, 0.4, 12);
      b.cone('#3f8a6a', 1.9, 4.2, 4.6, 11.1, 0.4, 12);
      for (const x of [-3.6, -1, 1.6]) b.box('#8fb8d8', 1, 1.5, 0.2, x, 3.2, 1.65);
      b.box('#7a5234', 1.4, 2.4, 0.2, -1, 1.2, 1.66);
      for (const [x, z, s] of [[-6.2, 2.6, 1.2], [6.6, 3.4, 0.9]]) {
        b.cyl('#7a5234', 0.2, 0.26, 1.2 * s, x, 0.6 * s, z, 6);
        b.cone('#2f7a4a', 1.5 * s, 2.6 * s, x, 2.3 * s, z, 8);
        b.cone('#2f7a4a', 1.1 * s, 2.2 * s, x, 3.7 * s, z, 8);
      }
    },
  };

  for (const country of EPCOT.countries) {
    const spot = roundLagoon(country.turn, EPCOT.far);
    const facing = Math.atan2(-spot.out.x, -spot.out.z); // turned to look at the lagoon
    const group = new THREE.Group();
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = facing;
    const add = (mesh, x, y, z) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const b = {
      box: (color, w, h, d, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)), x, y, z),
      cyl: (color, top, bottom, h, x, y, z, sides = 12) => add(new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, sides), mat(color)), x, y, z),
      cone: (color, r, h, x, y, z, sides = 12) => add(new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat(color)), x, y, z),
      ball: (color, r, x, y, z) => add(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat(color)), x, y, z),
      // A four-sided roof coming to a point; `y` is its base.
      hip: (color, w, d, h, x, y, z) => b.taper(color, w, d, h, 0.001, x, y, z),
      // A four-sided block that narrows to `top` (0 to 1) of its footprint; `y` is its base.
      taper(color, w, d, h, top, x, y, z) {
        const geometry = new THREE.CylinderGeometry(Math.SQRT1_2 * top, Math.SQRT1_2, 1, 4, 1);
        geometry.rotateY(Math.PI / 4);
        const mesh = add(new THREE.Mesh(geometry, mat(color)), x, y + h / 2, z);
        mesh.scale.set(w, h, d);
        return mesh;
      },
      // A triangular gable, `w` wide and `d` deep; `y` is its base.
      prism(color, w, h, d, x, y, z) {
        const geometry = new THREE.CylinderGeometry(0.001, 0.5, 1, 4, 1);
        geometry.rotateY(Math.PI / 4);
        const mesh = add(new THREE.Mesh(geometry, mat(color)), x, y + h / 2, z);
        mesh.scale.set(w * Math.SQRT2, h, d * 0.9);
        return mesh;
      },
    };
    if (makers[country.name]) makers[country.name](b);
    scene.add(group);
    batch.add(group);
    solid(spot.x, spot.z, 5.4);
    const across = { x: spot.out.z, z: -spot.out.x };
    for (const side of [-4.4, 4.4]) solid(spot.x + across.x * side, spot.z + across.z * side, 3);

    // The two countries built from kit houses.
    if (country.name === 'Germany') {
      await put('hex', 'building_home_B_yellow', spot.x - across.x * 3.4, spot.z - across.z * 3.4, 7.6, facing);
      await put('hex', 'building_tower_A_red', spot.x + across.x * 3.2 + spot.out.x * 1.5, spot.z + across.z * 3.2 + spot.out.z * 1.5, 8.4, facing);
      await put('hex', 'building_well_yellow', spot.x + across.x * 1.4 - spot.out.x * 5.4, spot.z + across.z * 1.4 - spot.out.z * 5.4, 4, facing);
    }
    if (country.name === 'United Kingdom') {
      await put('hex', 'building_tavern_red', spot.x - across.x * 3, spot.z - across.z * 3, 7.6, facing);
      await put('hex', 'building_home_A_green', spot.x + across.x * 3.8 + spot.out.x, spot.z + across.z * 3.8 + spot.out.z, 6.6, facing);
      // A red telephone box by the door.
      const phone = new THREE.Group();
      const red = new THREE.Mesh(new THREE.BoxGeometry(1, 2.5, 1), mat('#d8382e'));
      red.position.y = 1.25;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.3, 0.7), mat('#dff4ff'));
      glass.position.y = 1.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.1), mat('#b02a22'));
      top.position.y = 2.6;
      phone.add(red, glass, top);
      phone.position.set(spot.x + across.x * 0.6 - spot.out.x * 5.6, 0, spot.z + across.z * 0.6 - spot.out.z * 5.6);
      phone.rotation.y = facing;
      phone.traverse((o) => {
        o.castShadow = true;
      });
      scene.add(phone);
      batch.add(phone);
      solid(phone.position.x, phone.position.z, 0.7);
    }

    // Its name, on a plain sign where its forecourt meets the promenade.
    const gate = roundLagoon(country.turn, EPCOT.ring + EPCOT.ringWidth / 2 + 0.6);
    const sign = nameArch(country.name, { width: 4.6, height: 3.1, color: '#3b6fd6' });
    sign.position.set(gate.x, 0, gate.z);
    sign.rotation.y = facing;
    scene.add(sign);
    batch.add(sign);
    for (const side of [-2.3, 2.3]) solid(gate.x + across.x * side, gate.z + across.z * side, 0.3);

    // A lamp between this country and the next.
    const lamp = roundLagoon(country.turn + 15, EPCOT.ring + EPCOT.ringWidth / 2 + 0.4);
    await put('city', 'streetlight', lamp.x, lamp.z, 5, Math.atan2(-lamp.out.x, -lamp.out.z) - Math.PI / 2);
    lampSpots.push({ x: lamp.x - lamp.out.x * 1.4, y: 3.9, z: lamp.z - lamp.out.z * 1.4, size: 8, tone: [1, 0.85, 0.55] });
    solid(lamp.x, lamp.z, 0.3);
  }

  for (const part of parts) {
    part.castShadow = true;
    part.receiveShadow = true;
    scene.add(part);
    batch.add(part);
  }

  // ---- the name over the way in, the monorail stop, and woods all round ----
  const arch = nameArch('Epcot', { width: 9, height: 5.2, color: '#7a4fd6' });
  arch.position.set(plaza.x, 0, plaza.z + plaza.r + 3);
  scene.add(arch);
  batch.add(arch);
  for (const side of [-4.5, 4.5]) solid(plaza.x + side, plaza.z + plaza.r + 3, 0.4);
  const showcase = nameArch('World Showcase', { width: 8.4, height: 4.6, color: '#3b6fd6' });
  showcase.position.set(EPCOT.x, 0, EPCOT.z - EPCOT.ring - EPCOT.ringWidth / 2 - 2);
  scene.add(showcase);
  batch.add(showcase);
  for (const side of [-4.2, 4.2]) solid(EPCOT.x + side, showcase.position.z, 0.4);
  monorailStop(scene, batch, mat, MONORAIL.epcot, -1, '#7a4fd6');
  for (let x = -16; x <= 16; x += 4) solid(MONORAIL.epcot.x + x, MONORAIL.epcot.z - 2.9, 2);
  // ...and its twin by the Magic Kingdom's gate.
  monorailStop(scene, batch, mat, MONORAIL.park, 1, '#3b6fd6');
  for (let x = -16; x <= 16; x += 4) solid(MONORAIL.park.x + x, MONORAIL.park.z + 2.9, 2);

  const trees = ['trees_A_large', 'trees_B_large', 'trees_A_medium', 'tree_single_A', 'tree_single_B'];
  for (let i = 0; i < 64; i += 1) {
    const turn = (i / 64) * 360 + random.range(-2, 2);
    const off = Math.min(turn % 360, 360 - (turn % 360));
    if (off < 16) continue; // the way in
    if (turn % 360 > 52 && turn % 360 < 98) continue; // the path out to the ice boats
    if (turn % 360 > 17 && turn % 360 <= 52) continue; // Cosmic Rewind flies here, behind Mexico
    const spot = roundLagoon(turn, EPCOT.far + random.range(12, 21));
    await put('hex', random.pick(trees), spot.x, spot.z, random.range(5.5, 8.5), random() * 6.28);
    solid(spot.x, spot.z, 1);
  }
  // Snowy pines round the far side of the ice canal.
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const x = ICE.x + Math.cos(a) * random.range(19.5, 23);
    const z = ICE.z + Math.sin(a) * random.range(19.5, 23);
    if (Math.hypot(x - ICE.from.x, z - ICE.from.z) < 12 || Math.hypot(x - EPCOT.x, z - EPCOT.z) < EPCOT.far + 8) continue;
    if (Math.hypot(x - 59.5, z - 372) < 42) continue; // Cosmic Rewind's dome of space closes over this ground
    await put('hex', random.pick(['tree_single_A', 'tree_single_B', 'trees_A_medium']), x, z, random.range(5.5, 8), random() * 6.28);
    solid(x, z, 1);
  }
  // Flower beds and trees beside the way in.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) { // stopping short of the glider's launch pad
      const z = MONORAIL.epcot.z - 6 + i * 6.4;
      const x = plaza.x + side * (Math.abs(z - plaza.z) < plaza.r + 3 ? plaza.r + random.range(5, 9) : random.range(11, 18));
      if (side > 0 && z > 352) continue; // the way across to Cosmic Rewind, and the edge of its dome
      await put('hex', random.pick(trees), x, z, random.range(5, 7.5), random() * 6.28);
      solid(x, z, 1);
    }
    for (let i = 0; i < 4; i += 1) await put('city', 'bush', plaza.x + side * 5.4, plaza.z + plaza.r + 6 + i * 3.4, 2.6, random() * 6.28);
  }

  return { ripples };
}
