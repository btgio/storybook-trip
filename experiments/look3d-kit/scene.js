// 3D look test, take two: the same castle walk, assembled from artist-made
// public-domain model packs (KayKit by Kay Lousberg, CC0) instead of shapes
// built in code. Characters are rigged and use the pack's own walk animation.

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
const CASTLE = { x: 0, z: -40 };
const PLAZA = { x: 0, z: -22, r: 9 };
const pathX = (z) => 3 * Math.sin(z * 0.08) * smooth(-24, -6, z);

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
    g.lineTo(px(CASTLE.x), pz(CASTLE.z + 6));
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
  g.lineWidth = 5.6 * m;
  trace();
  g.stroke();
  plaza(PLAZA.r + 0.5);
  g.strokeStyle = road;
  g.fillStyle = road;
  g.lineWidth = 4.6 * m;
  trace();
  g.stroke();
  plaza(PLAZA.r);
  for (let i = 0; i < 1800; i += 1) {
    const z = random.range(-24, 70);
    const x = pathX(z) + random.range(-2.1, 2.1);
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
  const count = 700;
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
    const z = random.range(-20, 36);
    const side = random() < 0.5 ? -1 : 1;
    const x = pathX(z) + side * random.range(2.7, 6.5);
    if (blocked(x, z, 0.5)) continue;
    dummy.position.set(x, 0, z);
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
  await building('red/building_castle_red', CASTLE.x, CASTLE.z, 6.2, options.castleTurn ?? 0, 13);
  await building('red/building_tower_A_red', -17, -35, 5.4, 0, 5);
  await building('red/building_tower_B_red', 17, -35, 5.4, 0, 5);

  const face = (x, z) => Math.atan2(pathX(z) - x, 0.001) + 0; // face the path
  await building('red/building_home_A_red', -13, 17, 7, face(-13, 17), 5);
  await building('yellow/building_home_B_yellow', -14, 4, 7, face(-14, 4), 5);
  await building('blue/building_tavern_blue', -15, -9, 6.4, face(-15, -9), 6);
  await building('blue/building_home_B_blue', 13, 20, 7, face(13, 20), 5);
  await building('green/building_home_A_green', 14, -3, 7, face(14, -3), 5);
  await building('yellow/building_windmill_yellow', 19, -17, 7, face(19, -17) + 0.4, 6);
  await building('green/building_church_green', -22, -24, 6.6, face(-22, -24) - 0.5, 6);
  await building('red/building_market_red', pathX(9) + 8.2, 9, 3.6, face(pathX(9) + 8.2, 9), 4.5);
  await building('blue/building_market_blue', pathX(-6) - 8.2, -6, 3.6, face(pathX(-6) - 8.2, -6), 4.5);
  await building('yellow/building_well_yellow', 6.2, -19, 4.2, 0, 2.5);
  await put('decoration/props/tent', -7.5, 27, 4.2, 0.5);
  await put('decoration/props/tent', 8, 30, 4.2, -0.6);
  solid.push({ x: -7.5, z: 27, r: 3 }, { x: 8, z: 30, r: 3 });

  // flags along the path, barrels and crates by the stalls
  const flagNames = ['flag_red', 'flag_yellow', 'flag_blue', 'flag_green'];
  let flagIndex = 0;
  for (let z = 26; z >= -14; z -= 8) {
    for (const side of [-1, 1]) {
      await put(`decoration/props/${flagNames[flagIndex % 4]}`, pathX(z) + side * 3.1, z, 4.2, side > 0 ? 0 : Math.PI);
      flagIndex += 1;
    }
  }
  const clutter = [
    ['barrel', pathX(9) + 5.4, 11.5], ['barrel', pathX(9) + 5.9, 12.3], ['crate_A_big', pathX(9) + 5.6, 6.4],
    ['crate_B_small', pathX(9) + 5.2, 7.5], ['sack', pathX(-6) - 5.6, -4], ['barrel', pathX(-6) - 5.4, -8.6],
    ['crate_A_small', pathX(-6) - 5.9, -3.2], ['wheelbarrow', -5.2, 13],
  ];
  for (const [name, x, z] of clutter) await put(`decoration/props/${name}`, x, z, 3.2, random() * 6.28);

  // ---- nature ----
  const blocked = (x, z, margin = 0) =>
    (z > -26 && Math.abs(x - pathX(z)) < 2.6 + margin) ||
    Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin ||
    solid.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + margin);

  let trees = 0;
  while (trees < 80) {
    const x = random.range(-70, 70);
    const z = random.range(-70, 64);
    const fromPath = x - pathX(z);
    const corridor = z > -26 && fromPath > -6.5 && fromPath < (z > 32 ? 6.5 : 13);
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
    const x = random.range(-40, 40);
    const z = random.range(-30, 44);
    if (blocked(x, z, 1.5)) continue;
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
  const person = async (file, height, clipName, speed) => {
    const gltf = await load(`${options.charBase}/${file}.glb`);
    const model = SkeletonUtils.clone(gltf.scene);
    model.traverse((o) => {
      if (HIDE.test(o.name)) o.visible = false;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        o.frustumCulled = false;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const natural = box.max.y - box.min.y;
    const holder = new THREE.Group();
    model.scale.setScalar(height / natural);
    holder.add(model);
    scene.add(holder);
    const mixer = new THREE.AnimationMixer(model);
    const clip = THREE.AnimationClip.findByName(gltf.animations, clipName) || gltf.animations[0];
    mixer.clipAction(clip).play();
    const entry = { holder, mixer, speed, height, clip };
    people.push(entry);
    return entry;
  };
  const marella = await person('Mage', 1.4, 'Walking_A', 1.25);
  const mama = await person('Rogue', 1.8, 'Walking_A', 1.0);
  const papa = await person('Barbarian', 1.95, 'Walking_A', 0.95);
  const naenae = await person('Rogue_Hooded', 0.98, 'Running_A', 1.0);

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
    const lead = 24 - 1.35 * t;
    place(marella, lead, 0.1);
    place(mama, lead + 1.3, 1.35);
    place(naenae, lead + 0.75, 2.35);
    place(papa, lead + 1.9, -1.3);
    for (const p of people) p.mixer.setTime(t * p.speed + p.height);

    if (badge) {
      badge.position.set(papa.holder.position.x, papa.height + 0.55 + Math.sin(t * 2.4) * 0.05, papa.holder.position.z);
      badge.material.opacity = 1 - smooth(4.4, 5.6, t);
      badge.visible = badge.material.opacity > 0.01;
    }

    const u = ease(Math.min(1, Math.max(0, (t - 1.8) / 7.0)));
    const angle = lerp(3.32, 0.14, u);
    const radius = lerp(5.4, 11.5, u);
    const height = lerp(1.6, 5.6, u);
    const mx = marella.holder.position.x;
    const mz = marella.holder.position.z;
    const focusZ = lerp(mz + 1.2, mz, u);
    camera.position.set(mx + Math.sin(angle) * radius, height, focusZ + Math.cos(angle) * radius);
    const ahead = smooth(0.5, 1, u);
    target.set(lerp(mx, 0, ahead * 0.7), lerp(1.25, 3.2, ahead), lerp(lerp(focusZ, mz + 0.6, u), mz - 14, ahead));
    camera.lookAt(target);

    sun.target.position.set(mx, 0, mz - 8);
    sun.position.copy(sun.target.position).add(sunOffset);
    renderer.render(scene, camera);
  }

  return { render, renderer, scene, camera };
}
