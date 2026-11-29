// 3D look test, park entrance: a street of shops leading to a tall fairy-tale
// castle, assembled from public-domain model packs (KayKit by Kay Lousberg,
// CC0). The castle is an original arrangement of pack towers and walls; it is
// not a copy of any real or film castle.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const CLIP_SECONDS = 10;

const smooth = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

function seeded(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

const WORLD = 320;
const CASTLE = { x: 0, z: -52 };
const PLAZA = { x: 0, z: -24, r: 10.5 };
const STREET = 3.9; // half the width of the street
const pathX = () => 0;

function groundTexture(grass, grassLight, grassDark, road, roadEdge) {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(5);
  const VIEW = 160; // the texture covers the middle 160 m; the rest is plain grass
  const px = (x) => ((x + VIEW / 2) / VIEW) * S;
  const pz = (z) => ((z + VIEW / 2) / VIEW) * S;
  const m = S / VIEW;
  g.fillStyle = grass;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i += 1) {
    const x = random() * S;
    const y = random() * S;
    const r = 30 + random() * 110;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, random() < 0.5 ? grassLight : grassDark);
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.22;
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fade the painted area into plain grass at its edge
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.36, S / 2, S / 2, S * 0.5);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, grass);
  g.globalAlpha = 1;
  g.fillStyle = edge;
  g.fillRect(0, 0, S, S);

  const trace = () => {
    g.beginPath();
    for (let z = 70; z >= -24; z -= 0.5) g.lineTo(px(pathX(z)), pz(z));
    g.lineTo(px(CASTLE.x), pz(CASTLE.z + 10));
  };
  const plaza = (r) => {
    g.beginPath();
    g.arc(px(PLAZA.x), pz(PLAZA.z), r * m, 0, Math.PI * 2);
    g.fill();
  };
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = roadEdge;
  g.fillStyle = roadEdge;
  g.lineWidth = (STREET * 2 + 1) * m;
  trace();
  g.stroke();
  plaza(PLAZA.r + 0.5);
  g.strokeStyle = road;
  g.fillStyle = road;
  g.lineWidth = STREET * 2 * m;
  trace();
  g.stroke();
  plaza(PLAZA.r);
  for (let i = 0; i < 1800; i += 1) {
    const z = random.range(-24, 70);
    const x = pathX(z) + random.range(-STREET + 0.3, STREET - 0.3);
    g.globalAlpha = 0.3;
    g.fillStyle = random() < 0.5 ? roadEdge : '#fff3d6';
    g.beginPath();
    g.ellipse(px(x), pz(z), 2 + random() * 5, 1.5 + random() * 3, random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, view: VIEW };
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(600, 32, 20);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#3f9be6');
  const mid = new THREE.Color('#8fd0f5');
  const low = new THREE.Color('#e6f6ff');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const h = pos.getY(i) / 600;
    if (h > 0.22) c.copy(mid).lerp(top, smooth(0.22, 0.85, h));
    else c.copy(low).lerp(mid, smooth(-0.02, 0.22, h));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

function makeFlowers(random, blocked) {
  const group = new THREE.Group();
  const count = 1100;
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.3, 5);
  stem.translate(0, 0.15, 0);
  const head = new THREE.SphereGeometry(0.085, 8, 6);
  head.scale(1, 0.5, 1);
  head.translate(0, 0.32, 0);
  const stems = new THREE.InstancedMesh(stem, new THREE.MeshLambertMaterial({ color: '#4c9a45' }), count);
  const heads = new THREE.InstancedMesh(head, new THREE.MeshLambertMaterial({ color: '#ffffff' }), count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tones = ['#ff7a6b', '#ffd84d', '#ffffff', '#ff9ec4', '#b79cf2'];
  let placed = 0;
  while (placed < count) {
    const z = random.range(-13, 40);
    const side = random() < 0.5 ? -1 : 1;
    const ring = random() < 0.3;
    const a = random() * Math.PI * 2;
    const x = ring ? PLAZA.x + Math.cos(a) * random.range(1.6, 3.4) : side * random.range(STREET + 0.25, STREET + 1.5);
    const zz = ring ? PLAZA.z + Math.sin(a) * random.range(1.6, 3.4) : z;
    if (!ring && blocked(x, zz, 0.2)) continue;
    dummy.position.set(x, 0, zz);
    const s = random.range(0.6, 1.1);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    stems.setMatrixAt(placed, dummy.matrix);
    heads.setMatrixAt(placed, dummy.matrix);
    heads.setColorAt(placed, color.set(random.pick(tones)));
    placed += 1;
  }
  group.add(stems, heads);
  return group;
}

async function photoBadge(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2);
  g.fillStyle = '#f2b84b';
  g.fill();
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 16, 0, Math.PI * 2);
  g.fillStyle = '#fffaf0';
  g.fill();
  g.save();
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 22, 0, Math.PI * 2);
  g.clip();
  const side = Math.min(image.naturalWidth, image.naturalHeight) * 0.86;
  g.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 22, 22, S - 44, S - 44);
  g.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, fog: false, toneMapped: false }));
  sprite.scale.set(0.62, 0.62, 1);
  return sprite;
}

// ---- dressing the pack characters ----------------------------------------

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

// Repaints a pack texture: `cloth` replaces the greens of the original outfit,
// `hair` replaces the darker browns (used on the head only).
function repaint(map, { cloth, hair, skin }) {
  const image = map.image;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d');
  g.drawImage(image, 0, 0);
  const data = g.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const [h, sat, l] = toHsl(px[i], px[i + 1], px[i + 2]);
    let out = null;
    const [lo, hi] = cloth && cloth.from ? cloth.from : [60, 195];
    if (cloth && sat > 0.22 && h > lo && h < hi) out = fromHsl(cloth.h, cloth.s, Math.min(0.95, cloth.base + l * cloth.gain));
    else if (skin && sat > 0.22 && h > 4 && h < 38 && l < 0.58) out = fromHsl(24, 0.62, Math.min(0.86, 0.58 + l * 0.42));
    else if (hair && sat > 0.22 && h > 4 && h < 38 && l < 0.58) out = fromHsl(hair.h, hair.s, Math.min(0.9, l * hair.gain));
    if (out) {
      px[i] = out[0];
      px[i + 1] = out[1];
      px[i + 2] = out[2];
    }
  }
  g.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  return texture;
}

// A bell-shaped skirt. `pattern` paints it: 'snow' scatters snowflakes on ice blue.
function makeSkirt(height, { top, hem, pattern, length = 0.3, flare = 0.3 }) {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const fade = g.createLinearGradient(0, 0, 0, S);
  fade.addColorStop(0, hem);
  fade.addColorStop(0.16, hem);
  fade.addColorStop(0.3, top);
  fade.addColorStop(1, top);
  g.fillStyle = fade;
  g.fillRect(0, 0, S, S);
  if (pattern === 'snow') {
    const random = seeded(12);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    for (let i = 0; i < 26; i += 1) {
      const x = random() * S;
      const y = 60 + random() * (S - 80);
      const r = 5 + random() * 7;
      g.lineWidth = 1.6;
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * Math.PI;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.stroke();
      }
    }
  } else if (pattern === 'dots') {
    const random = seeded(4);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i += 1) {
      g.beginPath();
      g.arc(random() * S, 60 + random() * (S - 70), 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  const waist = height * 0.15;
  const points = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    points.push(new THREE.Vector2(waist + (height * flare - waist) * (t ** 0.7), -t * height * length));
  }
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(points, 32), new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }));
  skirt.castShadow = true;
  return skirt;
}

function makeTiara(height) {
  const tiara = new THREE.Group();
  const gold = new THREE.MeshPhongMaterial({ color: '#f2c14e', shininess: 90, specular: '#fff3c0' });
  const band = new THREE.Mesh(new THREE.TorusGeometry(height * 0.13, height * 0.012, 8, 24, Math.PI), gold);
  band.rotation.x = -Math.PI / 2 + 0.5;
  tiara.add(band);
  for (const [x, s] of [[0, 1], [-0.055, 0.7], [0.055, 0.7]]) {
    const point = new THREE.Mesh(new THREE.ConeGeometry(height * 0.022 * s, height * 0.075 * s, 4), gold);
    point.position.set(height * x, height * 0.045 * s, height * 0.12);
    tiara.add(point);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(height * 0.02), new THREE.MeshPhongMaterial({ color: '#8fe3ff', shininess: 120, emissive: '#3fb8e6', emissiveIntensity: 0.5 }));
  gem.position.set(0, height * 0.02, height * 0.135);
  tiara.add(gem);
  return tiara;
}

function makeBow(height, tone) {
  const bow = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: tone });
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.ConeGeometry(height * 0.07, height * 0.12, 8), mat);
    loop.rotation.z = side * Math.PI / 2;
    loop.position.x = side * height * 0.06;
    bow.add(loop);
  }
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(height * 0.035, 10, 8), mat));
  return bow;
}

export async function createScene(canvas, options = {}) {
  const random = seeded(77);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(options.pixelRatio || 1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#d9f0fb', 70, 300);
  const camera = new THREE.PerspectiveCamera(46, canvas.width / canvas.height, 0.3, 1200);

  scene.add(new THREE.HemisphereLight('#eaf6ff', '#9fcf7a', 1.9));
  const sun = new THREE.DirectionalLight('#fff3da', 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  scene.add(makeSky());

  // ---- loading ----
  const loader = new GLTFLoader();
  const cache = new Map();
  const load = (url) => {
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
    return cache.get(url);
  };
  const hex = async (name, { cast = true } = {}) => {
    const gltf = await load(`${options.hexBase}/${name}.gltf`);
    const object = gltf.scene.clone(true);
    object.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = cast;
        o.receiveShadow = true;
      }
    });
    return object;
  };
  const put = async (name, x, z, scale, turn = 0, y = 0, opts) => {
    const object = await hex(name, opts);
    object.position.set(x, y, z);
    object.scale.setScalar(scale);
    object.rotation.y = turn;
    scene.add(object);
    return object;
  };

  // ---- ground ----
  const COLORS = options.colors || { grass: '#8fcb5c', light: '#a6da6c', dark: '#7dbb52', road: '#ecd6a6', edge: '#d3b783' };
  const paint = groundTexture(COLORS.grass, COLORS.light, COLORS.dark, COLORS.road, COLORS.edge);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 3, WORLD * 3), new THREE.MeshLambertMaterial({ color: COLORS.grass }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.02;
  base.receiveShadow = true;
  const painted = new THREE.Mesh(new THREE.PlaneGeometry(paint.view, paint.view), new THREE.MeshLambertMaterial({ map: paint.texture }));
  painted.rotation.x = -Math.PI / 2;
  painted.receiveShadow = true;
  scene.add(base, painted);

  // ---- the village and the castle ----
  const solid = [];
  const building = async (name, x, z, scale, turn, radius) => {
    solid.push({ x, z, r: radius });
    return put(`buildings/${name}`, x, z, scale, turn);
  };
  // The castle: an original arrangement of pack towers around a tall keep.
  await building('blue/building_castle_blue', CASTLE.x, CASTLE.z, 9, 0, 16);
  await building('blue/building_tower_B_blue', -13, CASTLE.z + 4, 7.2, 0, 5);
  await building('blue/building_tower_B_blue', 13, CASTLE.z + 4, 7.2, 0, 5);
  await building('blue/building_tower_A_blue', -22, CASTLE.z + 8, 6, 0, 4);
  await building('blue/building_tower_A_blue', 22, CASTLE.z + 8, 6, 0, 4);
  await building('blue/building_tower_A_blue', -8, CASTLE.z - 9, 10, 0, 5);
  await building('blue/building_tower_A_blue', 8, CASTLE.z - 9, 10, 0, 5);
  await building('neutral/wall_straight_gate', 0, CASTLE.z + 14, 6.4, 0, 3);
  for (const x of [-12.8, 12.8, -25.6, 25.6]) await building('neutral/wall_straight', x, CASTLE.z + 14, 6.4, 0, 3);
  solid.push({ x: -19, z: CASTLE.z + 14, r: 8 }, { x: 19, z: CASTLE.z + 14, r: 8 });

  // The street: colourful shops on both sides, facing in.
  const shops = [
    ['red/building_home_B_red', 6.8], ['yellow/building_tavern_yellow', 6.2], ['blue/building_home_A_blue', 7.4],
    ['green/building_blacksmith_green', 6.6], ['yellow/building_home_B_yellow', 6.8], ['red/building_tavern_red', 6.2],
    ['green/building_home_A_green', 7.4], ['blue/building_blacksmith_blue', 6.6], ['red/building_home_A_red', 7.4],
    ['green/building_home_B_green', 6.8],
  ];
  let shopIndex = 0;
  for (let z = 30; z >= -10; z -= 10) {
    for (const side of [-1, 1]) {
      const [name, scale] = shops[shopIndex % shops.length];
      await building(name, side * 10.6, z, scale, side > 0 ? -Math.PI / 2 : Math.PI / 2, 5.2);
      shopIndex += 1;
    }
  }
  await building('red/building_market_red', -15.5, -22, 4, 0.7, 4.5);
  await building('yellow/building_market_yellow', 15.5, -22, 4, -0.7, 4.5);
  await building('blue/building_well_blue', PLAZA.x, PLAZA.z, 4.4, 0, 1.6);

  // Street furniture, bunting and balloons.
  const city = async (name, x, z, scale, turn = 0) => {
    const gltf = await load(`${options.cityBase}/${name}.gltf`);
    const object = gltf.scene.clone(true);
    object.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    object.position.set(x, 0, z);
    object.scale.setScalar(scale);
    object.rotation.y = turn;
    scene.add(object);
    return object;
  };
  const tones = ['#e86f5c', '#ffd978', '#3f9aa0', '#f29ca6', '#fffaf0'];
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.22, 0);
  flagShape.lineTo(0.22, 0);
  flagShape.lineTo(0, -0.5);
  flagShape.closePath();
  const flagGeo = new THREE.ShapeGeometry(flagShape);
  const bunting = (z, width, y) => {
    const points = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      points.push(new THREE.Vector3(lerp(-width / 2, width / 2, t), y - 4 * t * (1 - t) * 0.9, z));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#5b4b6b' })));
    const count = 17;
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const tone = tones[i % tones.length];
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.4, side: THREE.DoubleSide }));
      flag.position.set(lerp(-width / 2, width / 2, t), y - 4 * t * (1 - t) * 0.9, z);
      flag.castShadow = true;
      scene.add(flag);
    }
  };
  for (let z = 25; z >= -15; z -= 10) {
    for (const side of [-1, 1]) {
      await city('streetlight', side * (STREET + 0.9), z, 4.6, side > 0 ? Math.PI : 0);
      await city('bush', side * (STREET + 1.0), z + 3.3, 3.2);
      await city('bush', side * (STREET + 1.0), z - 3.3, 3.2);
    }
    bunting(z, (STREET + 0.9) * 2, 4.25);
  }
  for (const [x, z, turn] of [[-(STREET + 1.2), 20, Math.PI / 2], [STREET + 1.2, 10, -Math.PI / 2], [-(STREET + 1.2), 0, Math.PI / 2], [STREET + 1.2, -10, -Math.PI / 2]]) {
    await city('bench', x, z, 4.6, turn);
  }
  const balloons = [];
  const balloonBunch = (x, z) => {
    const bunch = new THREE.Group();
    [[0, 3.5, 0, '#ffd978'], [-0.4, 3.05, 0.1, '#e86f5c'], [0.42, 3.15, -0.1, '#74c2c0'], [0.05, 2.8, 0.38, '#f29ca6']].forEach(([bx, by, bz, tone]) => {
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), new THREE.MeshPhongMaterial({ color: tone, shininess: 70, specular: '#777777' }));
      balloon.scale.y = 1.18;
      balloon.position.set(bx, by, bz);
      balloon.castShadow = true;
      const string = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, by - 0.42, bz), new THREE.Vector3(0, 1.1, 0)]),
        new THREE.LineBasicMaterial({ color: '#5b4b6b' }),
      );
      bunch.add(balloon, string);
    });
    bunch.position.set(x, 0, z);
    scene.add(bunch);
    balloons.push(bunch);
  };
  balloonBunch(-(STREET + 1.1), 14.5);
  balloonBunch(STREET + 1.1, 4.5);
  balloonBunch(-(STREET + 1.1), -5.5);
  balloonBunch(-12.5, -19.5);
  balloonBunch(12.5, -19.5);

  // ---- nature ----
  const blocked = (x, z, margin = 0) =>
    (z > CASTLE.z + 10 && Math.abs(x) < STREET + margin) ||
    Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin ||
    solid.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + margin);

  let trees = 0;
  while (trees < 80) {
    const x = random.range(-70, 70);
    const z = random.range(-70, 64);
    const corridor = z > -36 && z < 44 && Math.abs(x) < 17;
    if (corridor || blocked(x, z, 3)) continue;
    await put(`decoration/nature/${random.pick(['tree_single_A', 'tree_single_B', 'tree_single_A'])}`, x, z, random.range(5, 8), random() * 6.28);
    trees += 1;
  }
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(52, 78);
    await put(`decoration/nature/${random.pick(['trees_A_large', 'trees_B_large', 'trees_A_medium', 'trees_B_medium'])}`, Math.cos(a) * r, Math.sin(a) * r - 4, random.range(6, 9), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + random.range(-0.12, 0.12);
    const r = random.range(100, 130);
    await put(`decoration/nature/${random.pick(['hills_A_trees', 'hills_B_trees', 'hills_C_trees', 'hills_A', 'hills_B'])}`, Math.cos(a) * r, Math.sin(a) * r - 6, random.range(13, 19), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(175, 230);
    await put(`decoration/nature/${random.pick(['mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass_trees', 'mountain_A_grass', 'mountain_B'])}`, Math.cos(a) * r, Math.sin(a) * r - 8, random.range(26, 40), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 26; i += 1) {
    const x = random.range(-46, 46);
    const z = random.range(-30, 50);
    if (Math.abs(x) < 18 || blocked(x, z, 1.5)) continue;
    await put(`decoration/nature/rock_single_${random.pick(['A', 'B', 'C', 'D', 'E'])}`, x, z, random.range(2.4, 4.5), random() * 6.28);
  }
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + random.range(-0.2, 0.2);
    const r = random.range(90, 210);
    const cloud = await put(`decoration/nature/${random() < 0.6 ? 'cloud_big' : 'cloud_small'}`, Math.cos(a) * r, Math.sin(a) * r, random.range(7, 13), random() * 6.28, random.range(46, 78), { cast: false });
    cloud.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.fog = false;
        o.material.emissive = new THREE.Color('#ffffff');
        o.material.emissiveIntensity = 0.25;
        o.receiveShadow = false;
      }
    });
    clouds.push(cloud);
  }
  scene.add(makeFlowers(random, blocked));

  // ---- the family: rigged, animated pack characters ----
  const HIDE = /sword|shield|axe|staff|wand|crossbow|knife|dagger|spellbook|mug|quiver|arrow|throwable|smokebomb|1h_|2h_/i;
  const people = [];
  const person = async (file, height, clipName, speed, look = {}) => {
    const gltf = await load(`${options.charBase}/${file}.glb`);
    const model = SkeletonUtils.clone(gltf.scene);
    const bones = {};
    model.traverse((o) => {
      if (HIDE.test(o.name) || (look.hide && look.hide.test(o.name))) o.visible = false;
      if (o.isBone && (o.name === 'hips' || o.name === 'head')) bones[o.name] = o;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        o.frustumCulled = false;
        if (look.cloth || look.hair) {
          const isHead = /_Head$/.test(o.name);
          o.material = o.material.clone();
          const isArm = /_Arm/.test(o.name);
          o.material.map = repaint(o.material.map, { cloth: look.cloth, hair: isHead ? look.hair : null, skin: isArm && look.bareArms });
        }
      }
    });
    // Measure the body itself, not hidden hats, capes or weapons.
    const box = new THREE.Box3();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.isMesh && /_(Head|Body|LegLeft|LegRight)$/.test(o.name)) {
        o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    const natural = box.max.y - box.min.y;
    const holder = new THREE.Group();
    model.scale.setScalar(height / natural);
    holder.add(model);
    scene.add(holder);
    const mixer = new THREE.AnimationMixer(model);
    const clip = THREE.AnimationClip.findByName(gltf.animations, clipName) || gltf.animations[0];
    mixer.clipAction(clip).play();
    const extras = [];
    if (look.skirt) {
      const skirt = makeSkirt(height, look.skirt);
      holder.add(skirt);
      extras.push({ object: skirt, bone: 'hips', up: height * 0.05, forward: 0 });
    }
    if (look.tiara) {
      const tiara = makeTiara(height);
      holder.add(tiara);
      extras.push({ object: tiara, bone: 'head', up: height * (look.tiaraUp ?? 0.4), forward: height * 0.04 });
    }
    if (look.bow) {
      const bow = makeBow(height, look.bow);
      holder.add(bow);
      extras.push({ object: bow, bone: 'head', up: height * (look.bowUp ?? 0.4), forward: 0, side: height * 0.1 });
    }
    const entry = { holder, mixer, speed, height, clip, bones, extras };
    people.push(entry);
    return entry;
  };
  const ICE = { h: 197, s: 0.78, base: 0.5, gain: 0.5 };
  const ROSE = { h: 350, s: 0.62, base: 0.34, gain: 0.55 };
  const PINK = { h: 328, s: 0.78, base: 0.52, gain: 0.42 };
  const TEAL = { h: 186, s: 0.55, base: 0.2, gain: 0.6 };
  const marella = await person('Rogue', 1.2, 'Walking_A', 1.25, {
    hide: /Cape/, cloth: ICE, hair: { h: 28, s: 0.5, gain: 0.95 }, bareArms: true,
    skirt: { top: '#8fd6f2', hem: '#ffffff', pattern: 'snow', length: 0.27, flare: 0.3 }, tiara: true,
  });
  const mama = await person('Rogue', 1.72, 'Walking_A', 1.0, {
    hide: /Cape/, cloth: ROSE, hair: { h: 22, s: 0.4, gain: 0.5 }, bareArms: true,
    skirt: { top: '#d9566b', hem: '#fff3ea', pattern: 'dots', length: 0.3, flare: 0.27 },
  });
  const papa = await person('Mage', 1.88, 'Walking_A', 0.95, { hide: /Hat|Cape/, cloth: { h: 190, s: 0.6, base: 0.26, gain: 0.7, from: [215, 320] } });
  const naenae = await person('Rogue', 0.86, 'Running_A', 1.0, {
    hide: /Cape/, cloth: PINK, hair: { h: 32, s: 0.55, gain: 1.1 }, bareArms: true,
    skirt: { top: '#f58fc0', hem: '#ffffff', pattern: 'dots', length: 0.2, flare: 0.3 }, bow: '#ff6fae',
  });

  let badge = null;
  if (options.papaFace) {
    badge = await photoBadge(options.papaFace);
    scene.add(badge);
  }

  const facing = (z) => Math.PI + Math.atan2(-(pathX(z - 0.5) - pathX(z + 0.5)), 1);
  const place = (who, z, offsetX) => {
    who.holder.position.set(pathX(z) + offsetX, 0, z);
    who.holder.rotation.y = facing(z);
  };

  const target = new THREE.Vector3();
  const sunOffset = new THREE.Vector3(34, 46, 14);

  function render(t) {
    const lead = 27 - 1.35 * t;
    place(marella, lead, 0.1);
    place(mama, lead + 1.3, 1.35);
    place(naenae, lead + 0.75, 2.35);
    place(papa, lead + 1.9, -1.3);
    const at = new THREE.Vector3();
    for (const p of people) {
      p.mixer.setTime(t * p.speed + p.height);
      if (!p.extras.length) continue;
      p.holder.updateMatrixWorld(true);
      for (const extra of p.extras) {
        p.bones[extra.bone].getWorldPosition(at);
        p.holder.worldToLocal(at);
        extra.object.position.set(at.x + (extra.side || 0), at.y + extra.up, at.z + extra.forward);
      }
    }

    if (badge) {
      badge.position.set(papa.holder.position.x, papa.height + 0.55 + Math.sin(t * 2.4) * 0.05, papa.holder.position.z);
      badge.material.opacity = 1 - smooth(4.4, 5.6, t);
      badge.visible = badge.material.opacity > 0.01;
    }

    const u = ease(Math.min(1, Math.max(0, (t - 1.8) / 7.0)));
    const angle = lerp(3.32, 0.14, u);
    const radius = lerp(5.4, 13.5, u);
    const height = lerp(1.6, 6.8, u);
    const mx = marella.holder.position.x;
    const mz = marella.holder.position.z;
    const focusZ = lerp(mz + 1.2, mz, u);
    camera.position.set(mx + Math.sin(angle) * radius, height, focusZ + Math.cos(angle) * radius);
    const ahead = smooth(0.5, 1, u);
    target.set(lerp(mx, 0, ahead), lerp(1.25, 4.6, ahead), lerp(lerp(focusZ, mz + 0.6, u), mz - 20, ahead));
    balloons.forEach((bunch, i) => {
      bunch.rotation.z = Math.sin(t * 1.6 + i) * 0.06;
      bunch.rotation.x = Math.cos(t * 1.3 + i * 2) * 0.05;
    });
    camera.lookAt(target);

    sun.target.position.set(mx, 0, mz - 8);
    sun.position.copy(sun.target.position).add(sunOffset);
    renderer.render(scene, camera);
  }

  return { render, renderer, scene, camera };
}
