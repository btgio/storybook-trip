// Little Chef Kitchen Adventure, by France in Epcot. Chef Pip, a little
// mouse chef in a tall white hat, shrinks the family to mouse size and drives
// them round a giant kitchen in a cheese-wedge cart: under the tables, past
// the stove and round a whole wheel of cheese. Steer left and right to gather
// golden cheese stars; rolling tomatoes and corks just bounce off with a squeak.
//
// The kitchen is its own little world, built out of sight under Epcot, so the
// ride starts and ends behind a soft fade (`teleports`). Three levels, each a
// little quicker with more to dodge; every ride earns a medal.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { nameArch, rideMarker } from '../shapes.js';
import { EPCOT, roundLagoon } from '../layout.js';
import { levelKeeper } from './levels.js';

// The kitchen, deep under Epcot where nothing else can be seen from it.
const K = { x: EPCOT.x, y: -80, z: EPCOT.z };
// Round the kitchen floor: [x, z] from the middle of the room.
const PATH = [[-20, -11], [-6, -13], [8, -11], [20, -12], [26, -4], [24, 6], [14, 11], [2, 9], [-10, 12], [-21, 10], [-27, 1]];
const LANE = 1.8; // metres between lanes
const START = 1; // where the cart waits, metres along the path
const LEVELS = [
  { name: 'Breakfast Rush', icon: '🥐', laps: 2, speed: 6, spacing: 5, run: 4, rollers: 3 },
  { name: 'Lunchtime Bustle', icon: '🥖', laps: 2, speed: 7.2, spacing: 4.5, run: 3, rollers: 5 },
  { name: 'Dinner Party', icon: '🧁', laps: 3, speed: 8.2, spacing: 4.2, run: 3, rollers: 7 },
];
const MAX_STARS = 30;
const MAX_ROLLERS = 7;

function texture(draw, w, h, repeat = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(...repeat);
  return map;
}

// Chef Pip: a cream mouse with round pink ears, a pink nose, a red neckerchief and a tall chef's hat.
export function makeChefPip() {
  const pip = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: '#efe3d2' });
  const pink = new THREE.MeshLambertMaterial({ color: '#ffaac4' });
  const white = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const dark = new THREE.MeshBasicMaterial({ color: '#2a2230' });
  const red = new THREE.MeshLambertMaterial({ color: '#e0443c' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), fur);
  body.scale.set(1, 1.15, 0.9);
  body.position.y = 0.38;
  const apron = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.55), white);
  apron.position.set(0, 0.36, 0.06);
  apron.scale.set(1, 1.15, 0.95);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), fur);
  head.position.set(0, 0.86, 0.04);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), fur);
  snout.scale.set(1, 0.8, 1.3);
  snout.position.set(0, 0.8, 0.28);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), pink);
  nose.position.set(0, 0.83, 0.44);
  pip.add(body, apron, head, snout, nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16), fur);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(side * 0.22, 1.08, -0.02);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 16), pink);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(side * 0.22, 1.08, 0.0);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
    eye.position.set(side * 0.1, 0.92, 0.23);
    const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.008, 0.008), dark);
    whisker.position.set(side * 0.2, 0.8, 0.34);
    whisker.rotation.y = side * 0.25;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), fur);
    paw.position.set(side * 0.33, 0.45, 0.12);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), pink);
    foot.scale.set(1, 0.5, 1.5);
    foot.position.set(side * 0.14, 0.04, 0.12);
    pip.add(ear, inner, eye, whisker, paw, foot);
  }
  // The chef's hat: a band and a puffy top.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.2, 14), white);
  band.position.set(0, 1.18, -0.02);
  const puff = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), white);
  puff.scale.set(1, 0.8, 1);
  puff.position.set(0, 1.38, -0.02);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 18), red);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 0.66, 0.02);
  // A long curly tail.
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.2, -0.28), new THREE.Vector3(0, 0.1, -0.6), new THREE.Vector3(0.15, 0.3, -0.85), new THREE.Vector3(0, 0.5, -0.9)]), 16, 0.03, 6), pink);
  pip.add(band, puff, scarf, tail);
  pip.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(pip);
}

// The cart: a big wedge of cheese with holes, on four wheels.
function makeCart() {
  const cart = new THREE.Group();
  const cheese = new THREE.MeshLambertMaterial({ color: '#ffd04a' });
  const hole = new THREE.MeshLambertMaterial({ color: '#e0a826' });
  const wheel = new THREE.MeshLambertMaterial({ color: '#c0392b' });
  // The wedge: a low slice the family sits in, rising to a tall rind at the back.
  const shape = new THREE.Shape();
  shape.moveTo(-1.6, 0);
  shape.lineTo(1.7, 0);
  shape.lineTo(1.7, 0.45);
  shape.lineTo(-1.6, 1.0);
  shape.closePath();
  const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }), cheese);
  for (const side of [-1, 1]) {
    const wall = wedge.clone();
    wall.rotation.y = -Math.PI / 2;
    wall.position.set(side < 0 ? -0.55 : 0.9, 0.35, 0);
    cart.add(wall);
    for (const [z, y, r] of [[-0.9, 0.85, 0.15], [0.3, 0.65, 0.11], [-0.2, 0.52, 0.09]]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), hole);
      dot.scale.x = 0.3;
      dot.position.set(side * 0.92, y, z);
      cart.add(dot);
    }
  }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 3.3), cheese);
  floor.position.set(0, 0.45, 0.05);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 0.3), cheese);
  back.position.set(0, 0.95, -1.5);
  cart.add(floor, back);
  for (const [x, z] of [[-0.95, 1.1], [0.95, 1.1], [-0.95, -1.1], [0.95, -1.1]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14), wheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.32, z);
    cart.add(w);
  }
  cart.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(cart);
}

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.22 : 0.5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  geometry.center();
  return geometry;
}

export function createKitchen({ scene, world }) {
  // ---- the way in, by France: a sign, and Chef Pip waiting on a barrel ----
  const spot = roundLagoon(262, 39);
  const gate = { x: spot.x, z: spot.z };
  const marker = rideMarker(scene, gate);
  const sign = nameArch('Little Chef Kitchen', { width: 6, height: 3.8, color: '#3b6fd6' });
  sign.position.set(gate.x - 2.2, 0, gate.z + 0.4);
  sign.rotation.y = Math.PI / 2;
  scene.add(sign);
  for (const side of [-3, 3]) world.colliders.push({ x: sign.position.x, z: sign.position.z + side, r: 0.3 });
  const greeter = makeChefPip();
  greeter.position.set(gate.x - 0.4, 0.9, gate.z + 3.2);
  greeter.rotation.y = Math.PI / 2 - 0.4;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 14), new THREE.MeshLambertMaterial({ color: '#a8703e' }));
  barrel.position.set(greeter.position.x, 0.45, greeter.position.z);
  barrel.castShadow = true;
  scene.add(greeter, barrel);
  world.colliders.push({ x: greeter.position.x, z: greeter.position.z, r: 0.6 });
  let pipHappy = 0;

  // ---- the giant kitchen (drawn only while the ride is on) ----
  const inside = new THREE.Group();
  inside.visible = false;
  scene.add(inside);
  const room = new THREE.Group();
  room.position.set(K.x, K.y, K.z);
  const flat = (color, options) => new THREE.MeshLambertMaterial({ color, ...options });
  const put = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    room.add(mesh);
    return mesh;
  };
  const W = 34;
  const D = 20;
  const H = 34;
  const tiles = texture((g, w, h) => {
    g.fillStyle = '#f6efe2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9c7a6';
    g.fillRect(0, 0, w / 2, h / 2);
    g.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, 32, 32, [W / 3, D / 3]);
  tiles.magFilter = THREE.NearestFilter;
  put(new THREE.BoxGeometry(W * 2, 0.4, D * 2), new THREE.MeshLambertMaterial({ map: tiles }), 0, -0.2, 0);
  // Walls: blue-and-white tiles low down, warm cream above.
  const wallTiles = texture((g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7fb3e8';
    g.fillRect(2, 2, w / 2 - 4, h / 2 - 4);
    g.fillRect(w / 2 + 2, h / 2 + 2, w / 2 - 4, h / 2 - 4);
  }, 32, 32, [20, 3]);
  const lower = new THREE.MeshLambertMaterial({ map: wallTiles });
  const upper = flat('#f7e7c6');
  for (const [x, z, w, d] of [[0, -D, W * 2, 0.5], [0, D, W * 2, 0.5], [-W, 0, 0.5, D * 2], [W, 0, 0.5, D * 2]]) {
    put(new THREE.BoxGeometry(w, 8, d), lower, x, 4, z);
    put(new THREE.BoxGeometry(w, H - 8, d), upper, x, 8 + (H - 8) / 2, z);
  }
  put(new THREE.BoxGeometry(W * 2, 0.5, D * 2), flat('#efe0c0'), 0, H, 0);
  // A big window on the far wall, looking out over painted rooftops at sunset.
  const view = texture((g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#7ab8f0');
    sky.addColorStop(0.65, '#ffd2a8');
    sky.addColorStop(1, '#ffb88a');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // An iron tower far off, and rows of grey roofs with chimneys.
    g.fillStyle = '#6a5a7a';
    g.beginPath();
    g.moveTo(w * 0.7, h * 0.12);
    g.lineTo(w * 0.76, h * 0.75);
    g.lineTo(w * 0.64, h * 0.75);
    g.closePath();
    g.fill();
    g.fillRect(w * 0.665, h * 0.45, w * 0.07, h * 0.02);
    for (let i = 0; i < 9; i += 1) {
      const x = (i / 9) * w;
      const top = h * (0.62 + (i % 3) * 0.05);
      g.fillStyle = i % 2 ? '#8fa0b8' : '#a3b2c6';
      g.fillRect(x, top, w / 9 + 1, h - top);
      g.fillStyle = '#5f6f88';
      g.fillRect(x + w / 9 - 0.35 * (w / 9), top - h * 0.05, w * 0.012, h * 0.05);
      g.fillStyle = '#ffe6a0';
      for (let j = 0; j < 3; j += 1) g.fillRect(x + w * 0.02 + j * w * 0.03, top + h * 0.08, w * 0.012, h * 0.04);
    }
  }, 256, 160);
  const pane = put(new THREE.PlaneGeometry(26, 16), new THREE.MeshBasicMaterial({ map: view }), 0, 17, D - 0.3);
  pane.rotation.y = Math.PI;
  const white = flat("#ffffff");
  for (const [x, y, w, h] of [[0, 9, 27, 0.8], [0, 25, 27, 0.8], [-13.2, 17, 0.8, 16.8], [13.2, 17, 0.8, 16.8], [0, 17, 0.5, 16], [0, 17, 26, 0.4]]) put(new THREE.BoxGeometry(w, h, 0.4), white, x, y, D - 0.45);

  // Two giant tables to drive under.
  const wood = flat('#c98b52');
  const woodDark = flat('#a86c3a');
  for (const [cx, cz, w, d] of [[0, -12, 18, 12], [8, 10, 18, 13]]) {
    put(new THREE.BoxGeometry(w, 1.2, d), wood, cx, 12, cz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new THREE.CylinderGeometry(0.75, 0.6, 11.4, 12), woodDark, cx + sx * (w / 2 - 1.2), 5.7, cz + sz * (d / 2 - 1.2));
    // A tablecloth edge peeking over.
    const cloth = put(new THREE.BoxGeometry(w + 0.4, 1.4, d + 0.4), flat('#e8564e'), cx, 11.8, cz);
    cloth.scale.y = 0.8;
  }
  // A whole wheel of cheese in the middle of the floor, with a wedge cut out.
  const wheel = put(new THREE.CylinderGeometry(5, 5, 3.2, 32, 1, false, 0.5, Math.PI * 2 - 1), flat('#ffd04a'), 0, 1.6, -0.5);
  wheel.rotation.y = 0.4;
  put(new THREE.CylinderGeometry(5.05, 5.05, 0.3, 32, 1, false, 0.5, Math.PI * 2 - 1), flat('#f0b030'), 0, 3.25, -0.5).rotation.y = 0.4;
  // The stove against the east wall, its oven door glowing warm.
  put(new THREE.BoxGeometry(5, 10, 14), flat('#3a3f5a'), W - 2.6, 5, 0);
  put(new THREE.BoxGeometry(0.3, 4.5, 8), flat('#ff9a3c', { emissive: '#ff7a1a', emissiveIntensity: 0.8 }), W - 5.15, 4, 0);
  for (const z of [-4, 4]) put(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 20), flat('#24283a'), W - 2.6, 10.2, z);
  const pot = put(new THREE.CylinderGeometry(2.6, 2.3, 4, 24), flat('#c8783e'), W - 2.6, 12.4, -4);
  pot.castShadow = false;
  put(new THREE.BoxGeometry(4, 0.4, 0.5), flat('#8a4a24'), W - 2.6 - 3.6, 13.6, -4);
  // A tall stack of plates, a flour sack, a giant teacup and baguettes against the walls.
  for (let i = 0; i < 9; i += 1) put(new THREE.CylinderGeometry(3.2, 2.6, 0.45, 28), flat(i % 2 ? '#ffffff' : '#e8f0ff'), -W + 5, 0.25 + i * 0.5, D - 5);
  const sack = put(new THREE.SphereGeometry(3.4, 16, 12), flat('#efe6d2'), -W + 5, 3, -D + 5);
  sack.scale.set(1, 1.3, 0.9);
  put(new THREE.CylinderGeometry(1.4, 1.6, 2, 12), flat('#efe6d2'), -W + 5, 7.2, -D + 5);
  put(new THREE.CylinderGeometry(3, 2.2, 3.6, 24, 1, true), flat('#9fd0ff', { side: THREE.DoubleSide }), 16, 1.8, -D + 4);
  const handle = put(new THREE.TorusGeometry(1.2, 0.3, 8, 18), flat('#9fd0ff'), 19.2, 2, -D + 4);
  handle.rotation.y = Math.PI / 2;
  for (const [x, a] of [[-14, 0.25], [-11, 0.18], [-8, 0.3]]) {
    const loaf = put(new THREE.CapsuleGeometry(0.9, 13, 6, 12), flat('#d99a4e'), x, 6.6, D - 1.6);
    loaf.rotation.z = a;
  }
  // Big copper pans hanging on the south wall.
  for (const [x, r] of [[-20, 2.2], [-14, 1.7], [-9, 2.6]]) {
    const pan = put(new THREE.CylinderGeometry(r, r, 0.4, 24), flat('#d07a40'), x, 16, -D + 0.6);
    pan.rotation.x = Math.PI / 2;
    put(new THREE.BoxGeometry(0.5, 4, 0.3), flat('#8a4a24'), x, 16 + r + 1.8, -D + 0.6);
  }
  room.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
  inside.add(mergeInside(room));
  // Warm sparkles of light round the room.
  const lights = makeGlow(8, { twinkle: 0.2, speed: 1.5, strength: 0.6 });
  [[W - 5.2, 4, -3], [W - 5.2, 4, 3], [-6, 17, D - 1], [6, 17, D - 1], [0, 28, 0], [-20, 28, -8], [20, 28, 8], [0, 3.6, -0.5]].forEach(([x, y, z], i) => {
    lights.position.setXYZ(i, K.x + x, K.y + y, K.z + z);
    lights.color.setXYZ(i, 1, 0.75, 0.45);
    lights.size.setX(i, i < 2 ? 6 : 4);
    lights.phase.setX(i, i * 0.2);
  });
  inside.add(lights.points);

  // ---- the path round the floor ----
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(K.x + x, K.y, K.z + z)), true, 'catmullrom', 0.5);
  curve.arcLengthDivisions = 400;
  const length = curve.getLength();
  const UP = new THREE.Vector3(0, 1, 0);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };
  const frame = (s, out = f) => {
    const u = (((s % length) + length) % length) / length;
    curve.getPointAt(u, out.position);
    curve.getTangentAt(u, out.forward);
    out.right.crossVectors(out.forward, UP).normalize();
    return out;
  };
  // A runner rug along the way, so she can see the three lanes.
  {
    const rug = texture((g, w, h) => {
      g.fillStyle = '#5a7fd6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 3, h);
      g.fillRect(w - 3, 0, 3, h);
      g.fillStyle = '#8fb0ff';
      for (const x of [w / 3, (2 * w) / 3]) for (let y = 0; y < h; y += 16) g.fillRect(x - 1, y, 2, 8);
    }, 64, 64, [1, Math.round(length / 3)]);
    const steps = 200;
    const positions = [];
    const uvs = [];
    const index = [];
    for (let i = 0; i <= steps; i += 1) {
      frame((i / steps) * length);
      for (const side of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, side * LANE * 1.65);
        positions.push(p.x, p.y + 0.02, p.z);
        uvs.push(side < 0 ? 0 : 1, i / steps);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    inside.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: rug, side: THREE.DoubleSide })));
  }

  // ---- the cart, with Chef Pip at the front ----
  const cart = makeCart();
  const driver = makeChefPip();
  driver.position.set(0, 0.6, 1.25);
  driver.scale.setScalar(0.85);
  cart.add(driver);
  inside.add(cart);

  // ---- cheese stars to gather ----
  const starGeo = starShape();
  const starMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#d08a10', emissiveIntensity: 0.5, shininess: 90, specular: '#fff6c9' });
  const stars = [];
  for (let i = 0; i < MAX_STARS; i += 1) {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.visible = false;
    inside.add(mesh);
    stars.push({ mesh, s: 0, lane: 0, live: false, used: false });
  }
  const starGlow = makeGlow(MAX_STARS, { twinkle: 0.4, speed: 3, strength: 0 });
  stars.forEach((star, i) => {
    starGlow.color.setXYZ(i, 1, 0.85, 0.4);
    starGlow.size.setX(i, 0);
    starGlow.phase.setX(i, i * 0.13);
  });
  inside.add(starGlow.points);
  const setStar = (star, i, on) => {
    star.live = on;
    star.mesh.visible = on;
    starGlow.size.setX(i, on ? 2.2 : 0);
    starGlow.size.needsUpdate = true;
  };

  // ---- tomatoes and corks that come rolling along ----
  const tomatoGeo = new THREE.SphereGeometry(0.75, 16, 12);
  const tomatoMat = new THREE.MeshLambertMaterial({ color: '#e8463c' });
  const leafMat = new THREE.MeshLambertMaterial({ color: '#4aa34a' });
  const corkGeo = new THREE.CylinderGeometry(0.5, 0.42, 1.1, 14);
  const corkMat = new THREE.MeshLambertMaterial({ color: '#c99a62' });
  const rollers = [];
  for (let i = 0; i < MAX_ROLLERS; i += 1) {
    const group = new THREE.Group();
    const tomato = i % 2 === 0;
    const body = new THREE.Mesh(tomato ? tomatoGeo : corkGeo, tomato ? tomatoMat : corkMat);
    if (!tomato) body.rotation.z = Math.PI / 2;
    group.add(body);
    if (tomato) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.25, 5), leafMat);
      leaf.position.y = 0.75;
      leaf.rotation.x = Math.PI;
      group.add(leaf);
    }
    group.visible = false;
    inside.add(group);
    rollers.push({ group, body, tomato, s: 0, home: 0, lane: 0, used: false, state: 'wait', since: 0, spin: 0 });
  }

  const keeper = levelKeeper('omft.kitchen', LEVELS, { goldAt: 0.72, silverAt: 0.38, unit: 'cheese stars' });
  const state = { s: START, speed: 0, lane: 0, travelled: 0, points: 0, possible: 1, done: false, wobble: 0, auto: false, caught: 0 };

  const laneX = (lane) => lane * LANE;
  function layOut(level) {
    // Stars come in runs along one lane, then the run moves over a lane.
    const order = [1, 0, -1, 1, -1, 0, 1, -1];
    let s = START + 10;
    let run = 0;
    let which = 0;
    let perLap = 0;
    const last = length + START - 6;
    stars.forEach((star, i) => {
      star.used = s < last;
      if (star.used) {
        star.s = s % length;
        star.lane = order[which % order.length];
        frame(star.s);
        star.mesh.position.copy(f.position).addScaledVector(f.right, laneX(star.lane));
        star.mesh.position.y += 1.3;
        starGlow.position.setXYZ(i, star.mesh.position.x, star.mesh.position.y, star.mesh.position.z);
        perLap += 1;
        run += 1;
        if (run >= level.run) {
          run = 0;
          which += 1;
          s += level.spacing * 1.8;
        } else {
          s += level.spacing;
        }
      }
      setStar(star, i, star.used);
    });
    starGlow.position.needsUpdate = true;
    // Rollers wait in a lane next to a run of stars, and roll toward the cart as it comes.
    rollers.forEach((roller, i) => {
      roller.used = i < level.rollers;
      roller.group.visible = false;
      roller.state = 'wait';
      if (!roller.used) return;
      roller.home = (START + 22 + ((i + 0.5) / level.rollers) * (length - 30)) % length;
      const near = stars.filter((star) => star.used).reduce((best, star) => (Math.abs(star.s - roller.home) < Math.abs(best.s - roller.home) ? star : best), stars[0]);
      roller.lane = near.lane === 0 ? (i % 2 ? 1 : -1) : 0;
    });
    return perLap * level.laps;
  }

  const wrap = (gap) => (gap > length / 2 ? gap - length : gap < -length / 2 ? gap + length : gap);
  const seat = new THREE.Vector3();
  const SEATS = [[-0.42, 0.25], [0.42, 0.25], [-0.42, -0.75], [0.42, -0.75]];

  function placeCart() {
    frame(state.s);
    cart.position.copy(f.position).addScaledVector(f.right, laneX(state.lane));
    cart.rotation.set(0, Math.atan2(f.forward.x, f.forward.z) + Math.sin(state.wobble * 18) * state.wobble * 0.8 - state.laneSpeed * 0.08, 0);
  }
  state.laneSpeed = 0;
  placeCart();

  return {
    id: 'kitchen',
    name: 'Little Chef Kitchen Adventure',
    icon: '🧀',
    gate,
    exit: { x: gate.x + 1.6, z: gate.z, yaw: Math.PI / 2 },
    teleports: true,
    seconds: 120, // a safety net; the ride really ends after its laps
    hint: 'Steer left and right to gather the golden cheese stars. Tomatoes just bounce off!',
    score: () => `🧀 ${state.points}`,
    summary: () => (state.points === 1 ? 'You gathered 1 cheese star!' : `You gathered ${state.points} cheese stars!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.points, state.possible),

    // Chef Pip on his barrel, for the autograph book.
    pip: { x: greeter.position.x + 1.2, z: greeter.position.z },
    greetPip() {
      pipHappy = 2;
    },
    idle(time, riding, dt) {
      marker.idle(time, riding);
      pipHappy = Math.max(0, pipHappy - (dt || 0.016));
      greeter.rotation.y = Math.PI / 2 - 0.4 + Math.sin(time * (pipHappy ? 9 : 1.3)) * (pipHappy ? 0.5 : 0.25);
      greeter.position.y = 0.9 + Math.abs(Math.sin(time * (pipHappy ? 10 : 2.6))) * (pipHappy ? 0.35 : 0.08);
    },

    begin({ people, audio }) {
      const level = keeper.level();
      people.forEach((person) => person.sit(true));
      inside.visible = true;
      Object.assign(state, { s: START, speed: 0, lane: 0, laneSpeed: 0, travelled: 0, points: 0, done: false, wobble: 0, caught: 0 });
      starGlow.setStrength(1);
      state.possible = layOut(level);
      placeCart();
      if (audio.giggle) audio.giggle();
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = keeper.level();
      const total = length * level.laps;
      const left = total - state.travelled;
      let want = level.speed;
      if (state.travelled < 4) want = Math.min(want, 1.5 + state.travelled * 1.5);
      if (left < 8) want = Math.max(0.6, left * 0.8);
      state.speed += (want - state.speed) * Math.min(1, dt * 1.5);
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;
      const here = state.s % length;

      // Steering: hold left or right to move over a lane, let go to come back to the middle.
      let steer = move.x;
      if (state.auto) {
        let nearest = Infinity;
        steer = 0;
        for (const star of stars) {
          const gap = star.used && star.live ? wrap(star.s - here) : -99;
          if (gap > -0.6 && gap < nearest) {
            nearest = gap;
            steer = star.lane;
          }
        }
      }
      const before = state.lane;
      state.lane += (Math.max(-1, Math.min(1, steer)) - state.lane) * Math.min(1, dt * 6);
      state.laneSpeed = (state.lane - before) / Math.max(dt, 0.001);
      state.wobble = Math.max(0, state.wobble - dt);
      placeCart();
      if (tap) {
        // A honk of the cart's little horn, and a sprinkle of cheese crumbs.
        audio.toot();
        burst(cart.position.x, cart.position.y + 1.8, cart.position.z, 12, { speed: 2.5, size: 0.28, span: 0.6, color: new THREE.Color('#ffd04a') });
      }

      stars.forEach((star, i) => {
        if (!star.used) return;
        const gap = wrap(star.s - here);
        if (star.live) {
          star.mesh.rotation.y = t * 2.5 + i;
          if (Math.abs(gap) < 1.3 && Math.abs(laneX(star.lane) - laneX(state.lane)) < 1.1) {
            setStar(star, i, false);
            state.caught += 1;
            state.points += 1;
            audio.chime(state.caught - 1);
            burst(star.mesh.position.x, star.mesh.position.y, star.mesh.position.z, 20, { speed: 3, size: 0.32, span: 0.8, color: new THREE.Color('#ffd24a') });
          }
        } else if (gap < -15 && gap > -22 && left > 25) {
          setStar(star, i, true); // back again for the next lap
        }
      });

      rollers.forEach((roller) => {
        if (!roller.used) return;
        const gap = wrap(roller.home - here);
        if (roller.state === 'wait' && gap > 10 && gap < 24) {
          roller.state = 'roll';
          roller.s = roller.home;
          roller.group.visible = true;
        }
        if (roller.state === 'roll') {
          roller.s -= dt * 2.2; // rolling gently toward the cart
          frame(roller.s);
          roller.group.position.copy(f.position).addScaledVector(f.right, laneX(roller.lane));
          roller.group.position.y += roller.tomato ? 0.75 : 0.5;
          roller.group.rotation.y = Math.atan2(f.forward.x, f.forward.z);
          roller.body.rotation.x -= dt * 3;
          const near = wrap(roller.s - here);
          if (Math.abs(near) < 1.6 && Math.abs(laneX(roller.lane) - laneX(state.lane)) < 1.3) {
            // Boing! It bounces away with a squeak, and the cart gives a happy wiggle.
            roller.state = 'bounce';
            roller.since = t;
            roller.side = laneX(roller.lane) >= laneX(state.lane) ? 1 : -1;
            state.wobble = 0.5;
            audio.boing();
            audio.giggle();
          } else if (near < -6) {
            roller.state = 'gone';
            roller.group.visible = false;
          }
        } else if (roller.state === 'bounce') {
          const k = (t - roller.since) / 0.9;
          frame(roller.s);
          roller.group.position.copy(f.position).addScaledVector(f.right, laneX(roller.lane) + roller.side * k * 5);
          roller.group.position.y += 0.75 + Math.sin(Math.min(1, k) * Math.PI) * 3;
          roller.body.rotation.z += dt * 10;
          if (k >= 1) {
            roller.state = 'gone';
            roller.group.visible = false;
          }
        }
        // Ready to roll again next lap.
        if (roller.state === 'gone' && gap < -8 && left > 30) roller.state = 'wait';
      });

      people.forEach((person, i) => {
        const [side, back] = SEATS[i % SEATS.length];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, back).applyAxisAngle(UP, cart.rotation.y).add(cart.position);
        person.root.position.copy(seat);
        person.heading = cart.rotation.y;
        person.root.rotation.set(0, cart.rotation.y, 0);
      });
    },

    // Behind and just above the cart, low down like a mouse.
    view(t, ctx, position, look) {
      frame(state.s - 6.5);
      position.copy(f.position).addScaledVector(f.right, laneX(state.lane) * 0.6);
      position.y += 3.2;
      frame(state.s + 5);
      look.copy(f.position).addScaledVector(f.right, laneX(state.lane) * 0.4);
      look.y += 1.3;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      inside.visible = false;
      starGlow.setStrength(0);
      stars.forEach((star, i) => setStar(star, i, false));
      rollers.forEach((roller) => {
        roller.state = 'wait';
        roller.group.visible = false;
      });
      state.s = START;
      state.lane = 0;
      placeCart();
    },
  };
}
