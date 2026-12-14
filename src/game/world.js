// The park: Main Street leading to the hub and the castle, with the lands
// around it (see layout.js), built from public-domain model packs (KayKit by
// Kay Lousberg, CC0) plus a little painted ground.
//
// The castle is a model slot. With no models/castle.glb the game builds its
// own storybook castle: an original arrangement of pack towers and walls in
// ivory stone with blue roofs, gold finials and pennants. (It is not a copy
// of any real or film castle.) If even that cannot load, a plain box is used.
//
// The park has a day look and a night look; setNight(0..1) blends them.

import * as THREE from 'three';
import { createBatch, mergeInside } from './bake.js';
import { fromHsl, toHsl } from './dress.js';
import { glowUniforms, makeGlow } from './glow.js';
import { dressLands } from './lands.js';
import { buildAnimal } from './animal.js';
import { buildEpcot } from './epcot.js';
import { buildSets } from './sets.js';
import { addGroundDetail } from './style.js';
import { ARCHES, BOUNDS, CASTLE, CENTER, COMING_SOON, LAKE, LANDS, PATHS, PLAZA, STREET, alongPath, onPath, onWalkway } from './layout.js';
import { nameArch, soonSign } from './shapes.js';
import { castShadows, fitToHeight, loadSlot } from './slots.js';
import { clamp, lerp, seeded, smooth } from './util.js';

export { BOUNDS, CASTLE, PLAZA, STREET };
const VIEW = 270; // metres of painted ground, centred on the park

function groundTexture() {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(5);
  const px = (x) => ((x - CENTER.x + VIEW / 2) / VIEW) * S;
  const pz = (z) => ((z - CENTER.z + VIEW / 2) / VIEW) * S;
  const m = S / VIEW;
  const grass = '#8fcb5c';
  g.fillStyle = grass;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i += 1) {
    const x = random() * S;
    const y = random() * S;
    const r = 30 + random() * 110;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, random() < 0.5 ? '#a6da6c' : '#7dbb52');
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.22;
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.36, S / 2, S / 2, S * 0.5);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, grass);
  g.globalAlpha = 1;
  g.fillStyle = edge;
  g.fillRect(0, 0, S, S);

  // Every path and clearing, first a darker edge and then the paving.
  const pave = (extra, color) => {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [points, width] of PATHS) {
      g.lineWidth = (width + extra) * m;
      g.beginPath();
      points.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
      g.stroke();
    }
    for (const spot of [PLAZA, ...Object.values(LANDS)]) {
      g.beginPath();
      g.arc(px(spot.x), pz(spot.z), (spot.r + extra / 2) * m, 0, Math.PI * 2);
      g.fill();
    }
  };
  pave(1, '#d3b783');
  pave(0, '#ecd6a6');
  // A sandy shore round the lake.
  g.fillStyle = '#ecd6a6';
  g.beginPath();
  g.arc(px(LAKE.x), pz(LAKE.z), (LAKE.r + 2.2) * m, 0, Math.PI * 2);
  g.fill();
  // Pebbles scattered on the paving.
  for (let i = 0; i < 9000; i += 1) {
    const x = random.range(BOUNDS.xMin, BOUNDS.xMax);
    const z = random.range(BOUNDS.zMin, 70);
    if (!onWalkway(x, z, -0.3) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2.5) continue;
    g.globalAlpha = 0.3;
    g.fillStyle = random() < 0.5 ? '#d3b783' : '#fff3d6';
    g.beginPath();
    g.ellipse(px(x), pz(z), 1.5 + random() * 3.5, 1 + random() * 2.2, random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 0.8;
  g.strokeStyle = '#f49c88';
  g.lineWidth = 0.35 * m;
  g.beginPath();
  g.arc(px(PLAZA.x), pz(PLAZA.z), (PLAZA.r - 1.4) * m, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(600, 32, 20);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#2f7fe0');
  const mid = new THREE.Color('#7cc4f5');
  const low = new THREE.Color('#f4f1e4'); // a warm haze at the horizon
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const h = pos.getY(i) / 600;
    if (h > 0.2) c.copy(mid).lerp(top, smooth(0.2, 0.8, h));
    else c.copy(low).lerp(mid, smooth(-0.02, 0.2, h));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

function makeNightSky() {
  const geometry = new THREE.SphereGeometry(590, 32, 20);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#0a1038');
  const mid = new THREE.Color('#2a2670');
  const low = new THREE.Color('#8a4f9a');
  const glow = new THREE.Color('#f29a8a');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const h = pos.getY(i) / 590;
    if (h > 0.2) c.copy(mid).lerp(top, smooth(0.2, 0.75, h));
    else if (h > 0.04) c.copy(low).lerp(mid, smooth(0.04, 0.2, h));
    else c.copy(glow).lerp(low, smooth(-0.04, 0.04, h));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  dome.renderOrder = -2;
  return dome;
}

// The pack's stone is grey. For the castle it is repainted a warm ivory so it
// reads as a storybook castle; roofs, wood and banners keep their colours.
function ivoryTexture(map) {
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
    if (sat < 0.2 && l > 0.12) out = fromHsl(22, 0.36, clamp(0.62 + l * 0.42, 0, 0.97));
    else if (h > 190 && h < 250 && sat > 0.3) out = fromHsl(222, Math.min(1, sat * 1.1), clamp(l * 0.95, 0, 1));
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
  texture.wrapS = map.wrapS;
  texture.wrapT = map.wrapT;
  texture.magFilter = map.magFilter;
  texture.minFilter = map.minFilter;
  return texture;
}

function stripedTexture(a, b, stripes) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const g = canvas.getContext('2d');
  for (let i = 0; i < stripes * 2; i += 1) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect((i * 256) / (stripes * 2), 0, 256 / (stripes * 2) + 1, 16);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function placeholderCastle() {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(18, 22, 18), new THREE.MeshLambertMaterial({ color: '#f7e8d2' }));
  box.position.y = 11;
  const door = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6, 0.4), new THREE.MeshLambertMaterial({ color: '#9a6a43' }));
  door.position.set(0, 3, 9.1);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 8), new THREE.MeshLambertMaterial({ color: '#5b4b6b' }));
  pole.position.y = 25;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshLambertMaterial({ color: '#e86f5c', side: THREE.DoubleSide }));
  flag.position.set(1.7, 27, 0);
  group.add(box, door, pole, flag);
  castShadows(group);
  return group;
}

export async function buildWorld(scene, loader, base = './models') {
  const random = seeded(77);
  const colliders = [];
  const animated = { balloons: [], flags: [], pennants: [], spinners: [], rockers: [] };
  const night = { level: 0, fades: [] }; // fades: functions called with 0..1

  // ---- sky ----
  scene.add(makeSky());
  const nightSky = makeNightSky();
  scene.add(nightSky);
  night.fades.push((k) => {
    nightSky.material.opacity = k;
    nightSky.visible = k > 0.003;
  });
  const stars = makeGlow(520, { twinkle: 0.7, speed: 1.6, star: 0.5, strength: 0 });
  for (let i = 0; i < 520; i += 1) {
    const a = random() * Math.PI * 2;
    const up = 0.06 + random() * 0.94;
    const flat = Math.sqrt(1 - up * up);
    stars.position.setXYZ(i, Math.cos(a) * flat * 560, up * 560, Math.sin(a) * flat * 560);
    const warm = random();
    stars.color.setXYZ(i, 0.9 + warm * 0.1, 0.9, 0.85 + (1 - warm) * 0.15);
    stars.size.setX(i, random() < 0.08 ? random.range(9, 14) : random.range(3.5, 7));
    stars.phase.setX(i, random());
  }
  scene.add(stars.points);
  night.fades.push((k) => stars.setStrength(k * 1.1));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(26, 40), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false, transparent: true, opacity: 0, depthWrite: false }));
  moon.position.set(-250, 250, -430);
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -1;
  const moonGlow = makeGlow(1, { strength: 0 });
  moonGlow.position.setXYZ(0, -250, 250, -430);
  moonGlow.color.setXYZ(0, 0.55, 0.55, 0.75);
  moonGlow.size.setX(0, 170);
  scene.add(moon, moonGlow.points);
  night.fades.push((k) => {
    moon.material.opacity = k;
    moon.visible = k > 0.003;
    moonGlow.setStrength(k * 0.6);
  });

  // ---- ground ----
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: '#8fcb5c' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  const painted = new THREE.Mesh(new THREE.PlaneGeometry(VIEW, VIEW), new THREE.MeshLambertMaterial({ map: groundTexture() }));
  addGroundDetail(painted.material);
  painted.rotation.x = -Math.PI / 2;
  painted.position.set(CENTER.x, 0, CENTER.z);
  painted.receiveShadow = true;
  scene.add(grass, painted);

  // ---- loading pack pieces ----
  // Every piece in a pack uses the same picture for its colours, so they all
  // share one material. That keeps the iPad's memory use low.
  const cache = new Map();
  const shared = new Map();
  // Things that never move are collected here and merged at the end (see bake.js).
  const batch = createBatch();
  // Trees and palms get their own copy of their pack's material, marked to sway in the wind (see style.js).
  const swaySkins = new Map();
  const swaySkin = async (folder, name) => {
    if (!swaySkins.has(folder)) {
      await piece(folder, name);
      const skin = shared.get(folder).clone();
      skin.userData.sway = true;
      swaySkins.set(folder, skin);
    }
    return swaySkins.get(folder);
  };
  // The newer packs come as single .glb files, and may use more than one material.
  const GLB = new Set(['space', 'pirate', 'rover']);
  const piece = async (folder, name, { cast = true, skin = null } = {}) => {
    const glb = GLB.has(folder);
    const url = `${base}/kit/${folder}/${name}.${glb ? 'glb' : 'gltf'}`;
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
    const gltf = await cache.get(url);
    const object = gltf.scene.clone(true);
    object.traverse((o) => {
      if (!o.isMesh) return;
      const key = glb && shared.has(folder) && o.material.name !== shared.get(folder).name ? `${folder}:${o.material.name}` : folder;
      if (!shared.has(key)) shared.set(key, o.material);
      o.material = skin || shared.get(key);
      o.castShadow = cast;
      o.receiveShadow = true;
    });
    return object;
  };
  const put = async (folder, name, x, z, scale, turn = 0, y = 0, options) => {
    const object = await piece(folder, name, options);
    object.position.set(x, y, z);
    object.scale.setScalar(scale);
    object.rotation.y = turn;
    scene.add(object);
    // `live` pieces move later (clouds, windmill sails), so they stay separate.
    if (!(options && options.live)) batch.add(object);
    return object;
  };
  const solid = (x, z, r) => colliders.push({ x, z, r });

  // ---- shared bits for lights and decorations ----
  const gold = new THREE.MeshPhongMaterial({ color: '#f5c542', emissive: '#a86a00', emissiveIntensity: 0.35, shininess: 90, specular: '#fff3c0' });
  const tones = ['#e86f5c', '#ffd978', '#3f9aa0', '#f29ca6', '#fffaf0'];
  const bulbTones = ['#ffd27a', '#ff8fa3', '#8fe3ff', '#fff2c4', '#c9a0ff'].map((tone) => new THREE.Color(tone));
  const bulbs = []; // { x, y, z, tone }
  const twinkleSpots = []; // { x, y, z }
  const lampSpots = []; // { x, y, z }

  // ---- the castle ----
  const castleFile = await loadSlot(loader, `${base}/castle.glb`);
  const castle = new THREE.Group();
  castle.position.set(CASTLE.x, 0, CASTLE.z);
  scene.add(castle);
  let builtCastle = false;
  if (castleFile) {
    const model = castShadows(castleFile.scene);
    const fitted = fitToHeight(model, CASTLE.height);
    castle.add(model);
    solid(CASTLE.x, CASTLE.z, Math.max(8, fitted.radius * 0.9));
    for (let i = 0; i < 90; i += 1) {
      const a = random() * Math.PI * 2;
      const r = fitted.radius * random.range(0.2, 0.9);
      twinkleSpots.push({ x: CASTLE.x + Math.cos(a) * r, y: random.range(4, CASTLE.height), z: CASTLE.z + Math.sin(a) * r });
    }
  } else {
    try {
      // Load one piece first so the shared material exists, then make the ivory skin.
      await piece('hex', 'building_castle_blue');
      const skin = shared.get('hex').clone();
      skin.map = ivoryTexture(shared.get('hex').map);
      // A little of its own light, so the shaded side still reads as pale stone.
      skin.emissive = new THREE.Color('#ffffff');
      skin.emissiveMap = skin.map;
      skin.emissiveIntensity = 0.12;
      const pennantGeo = new THREE.BufferGeometry();
      pennantGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0, -0.5, 0, 2.4, 0, 0], 3));
      pennantGeo.computeVertexNormals();
      const pennantMats = ['#e8475c', '#ffd24a', '#ff8fb8'].map((tone) => new THREE.MeshBasicMaterial({ color: tone, side: THREE.DoubleSide }));
      let towerIndex = 0;
      const tower = async (name, x, z, scale, radius, { finial = true } = {}) => {
        const object = await put('hex', name, x, CASTLE.z + z, scale, 0, 0, { skin });
        solid(x, CASTLE.z + z, radius);
        if (!finial) return object;
        const box = new THREE.Box3().setFromObject(object);
        const top = box.max.y;
        const s = scale / 7;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.09 * s, 3.4 * s, 6), gold);
        pole.position.set(x, top + 1.5 * s, CASTLE.z + z);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34 * s, 14, 10), gold);
        ball.position.set(x, top + 0.1 * s, CASTLE.z + z);
        const pennant = new THREE.Mesh(pennantGeo, pennantMats[towerIndex % pennantMats.length]);
        pennant.scale.setScalar(s);
        pennant.position.set(x, top + 2.6 * s, CASTLE.z + z);
        pennant.userData.phase = towerIndex * 1.7;
        scene.add(pole, ball, pennant);
        batch.add(pole, ball);
        animated.pennants.push(pennant);
        towerIndex += 1;
        // Twinkles up the sides of the tower, for night.
        const reach = (box.max.x - box.min.x) * 0.36;
        for (let i = 0; i < 14; i += 1) {
          const a = random.range(-0.3, Math.PI + 0.3); // mostly the side that faces the street
          twinkleSpots.push({ x: x + Math.cos(a) * reach, y: random.range(top * 0.25, top + 2 * s), z: CASTLE.z + z + Math.sin(a) * reach });
        }
        return object;
      };
      const keep = await tower('building_castle_blue', 0, 0, 9, 16);
      await tower('building_tower_B_blue', -13, 4, 7.2, 5);
      await tower('building_tower_B_blue', 13, 4, 7.2, 5);
      await tower('building_tower_A_blue', -20.4, 13, 6, 3.6);
      await tower('building_tower_A_blue', 20.4, 13, 6, 3.6);
      await tower('building_tower_A_blue', -8, -9, 10, 5);
      await tower('building_tower_A_blue', 8, -9, 10, 5);
      // Slender spires of the game's own making, so the skyline rises in steps
      // to one tall point: round ivory shafts, blue cone roofs, gold finials
      // and windows that glow.
      {
        const keepTop = new THREE.Box3().setFromObject(keep).max.y;
        const stone = new THREE.MeshLambertMaterial({ color: '#f1e4c9', emissive: '#f1e4c9', emissiveIntensity: 0.1, flatShading: true });
        const trim = new THREE.MeshLambertMaterial({ color: '#dccba6', flatShading: true });
        const roof = new THREE.MeshLambertMaterial({ color: '#3565c6', flatShading: true });
        const glass = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
        const spire = (x, z, base, radius, height, roofHeight) => {
          const cz = CASTLE.z + z;
          const parts = [];
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, height, 10), stone);
          shaft.position.set(x, base + height / 2, cz);
          const ledge = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.3, radius * 1.05, radius * 0.7, 10), trim);
          ledge.position.set(x, base + height - radius * 0.2, cz);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.42, roofHeight, 10), roof);
          cone.position.set(x, base + height + radius * 0.15 + roofHeight / 2, cz);
          const ball = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.26, 10, 8), gold);
          ball.position.set(x, base + height + radius * 0.15 + roofHeight + radius * 0.1, cz);
          parts.push(shaft, ledge, cone, ball);
          // Two little windows facing the street, lit from inside.
          for (const up of [0.55, 0.8]) {
            if (height < 5 && up < 0.7) continue;
            const pane = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.36, radius * 0.75, 0.08), glass);
            pane.position.set(x, base + height * up, cz + radius * 1.01);
            parts.push(pane);
            lampSpots.push({ x, y: base + height * up, z: cz + radius * 1.3, size: radius * 2.4, tone: [1, 0.8, 0.45] });
          }
          for (const part of parts) {
            part.castShadow = true;
            scene.add(part);
            batch.add(part);
          }
          const tip = base + height + roofHeight + radius * 0.4;
          for (let i = 0; i < 5; i += 1) twinkleSpots.push({ x: x + random.range(-radius, radius), y: random.range(base + height * 0.4, tip), z: cz + radius });
          return tip;
        };
        // The tall one, rising out of the keep.
        const tip = spire(0, -1.5, keepTop - 3.5, 1.7, 8.5, 9.5);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3, 6), gold);
        pole.position.set(0, tip + 1.3, CASTLE.z - 1.5);
        const pennant = new THREE.Mesh(pennantGeo, pennantMats[1]);
        pennant.position.set(0, tip + 2.3, CASTLE.z - 1.5);
        pennant.userData.phase = 0.6;
        scene.add(pole, pennant);
        batch.add(pole);
        animated.pennants.push(pennant);
        // Four round the keep, then pairs stepping down toward the gate.
        spire(-5.6, 2.6, keepTop * 0.52, 1.15, 8, 6);
        spire(5.6, 2.6, keepTop * 0.52, 1.15, 8, 6);
        spire(-4.2, -5.2, keepTop * 0.6, 1.0, 8.5, 6.5);
        spire(4.2, -5.2, keepTop * 0.6, 1.0, 8.5, 6.5);
        spire(-9.4, 9.6, 0, 1.35, 13.5, 6.5);
        spire(9.4, 9.6, 0, 1.35, 13.5, 6.5);
        spire(-16.6, 9, 0, 1.0, 9.5, 4.8);
        spire(16.6, 9, 0, 1.0, 9.5, 4.8);
        solid(-9.4, CASTLE.z + 9.6, 1.6);
        solid(9.4, CASTLE.z + 9.6, 1.6);
        solid(-16.6, CASTLE.z + 9, 1.3);
        solid(16.6, CASTLE.z + 9, 1.3);
      }
      await tower('wall_straight_gate', 0, 14, 6.4, 3, { finial: false });
      let wall = null;
      for (const x of [-12.8, 12.8]) wall = await tower('wall_straight', x, 14, 6.4, 3.4, { finial: false });
      // The wall is one long barrier. The ways round to Fantasyland are the side paths.
      for (const x of [-17, -8.5, -4.5, 4.5, 8.5, 17]) solid(x, CASTLE.z + 14, 3.2);
      // Fairy lights along the top edge of the wall.
      const wallBox = new THREE.Box3().setFromObject(wall);
      for (let i = 0; i <= 44; i += 1) {
        const x = lerp(-18.6, 18.6, i / 44);
        if (Math.abs(x) < 6.6) continue;
        bulbs.push({ x, y: wallBox.max.y + 0.12, z: wallBox.max.z - 0.25, tone: bulbTones[i % bulbTones.length] });
      }
      builtCastle = true;
    } catch {
      builtCastle = false;
    }
    if (!builtCastle) {
      castle.add(placeholderCastle());
      solid(CASTLE.x, CASTLE.z, 12.5);
    }
  }

  // ---- the street of shops ----
  const shops = [
    ['building_home_B_red', 6.8], ['building_tavern_yellow', 6.2], ['building_home_A_blue', 7.4],
    ['building_blacksmith_green', 6.6], ['building_home_B_yellow', 6.8], ['building_tavern_red', 6.2],
    ['building_home_A_green', 7.4], ['building_blacksmith_blue', 6.6], ['building_home_A_red', 7.4],
    ['building_home_B_green', 6.8],
  ];
  let shopIndex = 0;
  for (let z = 40; z >= -10; z -= 10) {
    for (const side of [-1, 1]) {
      const [name, scale] = shops[shopIndex % shops.length];
      await put('hex', name, side * 10.6, z, scale, side > 0 ? -Math.PI / 2 : Math.PI / 2);
      solid(side * 10.6, z, 4.6);
      shopIndex += 1;
    }
  }
  await put('hex', 'building_well_blue', PLAZA.x, PLAZA.z, 4.4);
  solid(PLAZA.x, PLAZA.z, 1.8);
  await put('hex', 'tent', -17, 12, 4.4, 0.4);
  await put('hex', 'tent', 18, -6, 4.4, -0.5);
  solid(-17, 12, 2);
  solid(18, -6, 2);

  // ---- the carousel: built here from simple shapes ----
  const carousel = new THREE.Group();
  carousel.position.set(LANDS.fantasy.x, 0, LANDS.fantasy.z); // the middle of Fantasyland, behind the castle
  {
    const cream = new THREE.MeshLambertMaterial({ color: '#fff3dc' });
    const rose = new THREE.MeshLambertMaterial({ color: '#e8607a' });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.2, 0.5, 40), cream);
    deck.position.y = 0.25;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(5.22, 5.22, 0.26, 40), rose);
    skirt.position.y = 0.15;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 4.6, 20), new THREE.MeshLambertMaterial({ map: stripedTexture('#fff3dc', '#f5c542', 8) }));
    column.position.y = 2.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 40, 1, true), new THREE.MeshLambertMaterial({ map: stripedTexture('#e8607a', '#fff3dc', 10), side: THREE.DoubleSide }));
    roof.position.y = 6.4;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.5, 40, 1, true), new THREE.MeshLambertMaterial({ map: stripedTexture('#f5c542', '#fff3dc', 20), side: THREE.DoubleSide }));
    rim.position.y = 4.95;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), gold);
    ball.position.y = 7.95;
    carousel.add(deck, skirt, column, roof, rim, ball);
    const stillParts = [deck, skirt, column, roof, rim, ball];
    const ring = new THREE.Group();
    const pony = ['#ffffff', '#ffd1e0', '#bfe9ff', '#fff0b3', '#e2ccff', '#c9f2d6'].map((tone) => new THREE.MeshLambertMaterial({ color: tone }));
    const mane = new THREE.MeshLambertMaterial({ color: '#f29ca6' });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const seat = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6), gold);
      pole.position.y = 2.7;
      const horse = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.7, 6, 12), pony[i % pony.length]);
      body.rotation.x = Math.PI / 2;
      const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 10), pony[i % pony.length]);
      neck.position.set(0, 0.42, 0.52);
      neck.rotation.x = 0.5;
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 10), pony[i % pony.length]);
      head.position.set(0, 0.72, 0.78);
      head.rotation.x = 1.9;
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.2), mane);
      hair.position.set(0, 0.56, 0.42);
      hair.rotation.x = 0.5;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 8), mane);
      tail.position.set(0, -0.05, -0.72);
      tail.rotation.x = -2.5;
      horse.add(body, neck, head, hair, tail);
      for (const [lx, lz] of [[-0.16, 0.34], [0.16, 0.34], [-0.16, -0.34], [0.16, -0.34]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), pony[i % pony.length]);
        leg.position.set(lx, -0.5, lz);
        leg.rotation.x = lz > 0 ? -0.35 : 0.35;
        horse.add(leg);
      }
      horse.position.y = 1.9;
      horse.rotation.y = Math.PI; // nose along the direction of travel
      seat.add(pole, horse);
      seat.position.set(Math.cos(a) * 3.7, 0, -Math.sin(a) * 3.7);
      seat.rotation.y = a;
      seat.userData = { horse, pole, phase: i * 1.9 };
      ring.add(seat);
    }
    carousel.add(ring);
    carousel.userData.ring = ring;
    castShadows(carousel);
    scene.add(carousel);
    batch.add(...stillParts);
    for (const seat of ring.children) mergeInside(seat.userData.horse);
    for (let i = 0; i < 30; i += 1) {
      const a = (i / 30) * Math.PI * 2;
      bulbs.push({ x: carousel.position.x + Math.cos(a) * 5.85, y: 4.72, z: carousel.position.z + Math.sin(a) * 5.85, tone: bulbTones[i % 2 ? 0 : 3] });
    }
    lampSpots.push({ x: carousel.position.x, y: 4.2, z: carousel.position.z, size: 15 });
  }
  scene.add(carousel);
  solid(carousel.position.x, carousel.position.z, 5.6);

  // ---- street furniture, bunting, fairy lights, balloons ----
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.22, 0);
  flagShape.lineTo(0.22, 0);
  flagShape.lineTo(0, -0.5);
  flagShape.closePath();
  const flagGeo = new THREE.ShapeGeometry(flagShape);
  const cord = new THREE.LineBasicMaterial({ color: '#5b4b6b' });
  const flagSpots = []; // { x, y, z, phase, tone }
  const cordPoints = []; // pairs of points: every cord in the park is one object
  const cordLine = (points) => {
    for (let i = 0; i < points.length - 1; i += 1) cordPoints.push(points[i], points[i + 1]);
  };
  const sag = (t) => 4 * t * (1 - t);
  const bunting = (z, width, y) => {
    const points = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      points.push(new THREE.Vector3(lerp(-width / 2, width / 2, t), y - sag(t) * 0.9, z));
    }
    cordLine(points);
    for (let i = 0; i < 17; i += 1) {
      const t = (i + 0.5) / 17;
      flagSpots.push({ x: lerp(-width / 2, width / 2, t), y: y - sag(t) * 0.9, z, phase: i * 0.9 + z, tone: tones[i % tones.length] });
    }
  };
  // A string of fairy lights hung between two points.
  const lightString = (ax, az, bx, bz, y, count, dip = 0.7) => {
    const points = [];
    for (let i = 0; i <= 16; i += 1) {
      const t = i / 16;
      points.push(new THREE.Vector3(lerp(ax, bx, t), y - sag(t) * dip, lerp(az, bz, t)));
    }
    cordLine(points);
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      bulbs.push({ x: lerp(ax, bx, t), y: y - sag(t) * dip - 0.08, z: lerp(az, bz, t), tone: bulbTones[(bulbs.length + i) % bulbTones.length] });
    }
  };
  const lampX = STREET + 0.9;
  let lampTop = 4.25;
  for (let z = 35; z >= -15; z -= 10) {
    for (const side of [-1, 1]) {
      const lamp = await put('city', 'streetlight', side * lampX, z, 4.6, side > 0 ? Math.PI : 0);
      solid(side * lampX, z, 0.35);
      const box = new THREE.Box3().setFromObject(lamp);
      lampTop = box.max.y;
      // The lamp head hangs over the street side of the post.
      const headX = side > 0 ? box.min.x + 0.35 : box.max.x - 0.35;
      lampSpots.push({ x: headX, y: box.max.y - 0.3, z, size: 6.5 });
      await put('city', 'bush', side * (STREET + 1.0), z + 3.3, 3.2);
      await put('city', 'bush', side * (STREET + 1.0), z - 3.3, 3.2);
      if (z > -15) lightString(side * lampX, z, side * lampX, z - 10, lampTop - 0.15, 12);
    }
    bunting(z, lampX * 2, 4.25);
  }
  for (const [x, z, turn] of [[-(STREET + 1.2), 30, Math.PI / 2], [STREET + 1.2, 20, -Math.PI / 2], [-(STREET + 1.2), 0, Math.PI / 2], [STREET + 1.2, -10, -Math.PI / 2]]) {
    await put('city', 'bench', x, z, 4.6, turn);
    solid(x, z, 0.9);
  }
  // Lights strung from the well out to the plaza's edge, like a maypole.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 6), new THREE.MeshLambertMaterial({ color: '#5b4b6b' }));
    const px = PLAZA.x + Math.cos(a) * (PLAZA.r - 0.6);
    const pz = PLAZA.z + Math.sin(a) * (PLAZA.r - 0.6);
    if (onPath(px, pz, 0.8)) continue;
    pole.position.set(px, 2.2, pz);
    pole.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gold);
    cap.position.set(px, 4.45, pz);
    scene.add(pole, cap);
    batch.add(pole, cap);
    solid(px, pz, 0.3);
    lightString(PLAZA.x, PLAZA.z, px, pz, 4.4, 14, 0.5);
  }
  const balloonMats = ['#ffd978', '#e86f5c', '#74c2c0', '#f29ca6'].map((tone) => new THREE.MeshPhongMaterial({ color: tone, shininess: 70, specular: '#777777' }));
  const balloonGeo = new THREE.SphereGeometry(0.36, 18, 14);
  const balloonBunch = (x, z) => {
    const bunch = new THREE.Group();
    const strings = []; // all four strings are drawn as one object
    [[0, 3.5, 0], [-0.4, 3.05, 0.1], [0.42, 3.15, -0.1], [0.05, 2.8, 0.38]].forEach(([bx, by, bz], i) => {
      const balloon = new THREE.Mesh(balloonGeo, balloonMats[i]);
      balloon.scale.y = 1.18;
      balloon.position.set(bx, by, bz);
      balloon.castShadow = true;
      strings.push(new THREE.Vector3(bx, by - 0.42, bz), new THREE.Vector3(0, 1.1, 0));
      bunch.add(balloon);
    });
    bunch.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(strings), cord));
    bunch.position.set(x, 0, z);
    scene.add(bunch);
    animated.balloons.push(bunch);
  };
  balloonBunch(-(STREET + 1.1), 24.5);
  balloonBunch(STREET + 1.1, 14.5);
  balloonBunch(-(STREET + 1.1), 4.5);
  balloonBunch(STREET + 1.1, -5.5);
  balloonBunch(-6.6, -34.6);
  balloonBunch(6.6, -34.6);

  // ---- the lands around the hub, and their names over the paths ----
  const blocked = (x, z, margin = 0) => onWalkway(x, z, margin) || colliders.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + margin);
  const chests = [];
  await dressLands({ scene, put, solid, random, gold, shared, bulbs, bulbTones, lampSpots, animated, lightString, balloonBunch, onWalkway, onPath, blocked, batch, chests, swaySkin });
  const sets = await buildSets({ scene, put, solid, random, lampSpots, batch, swaySkin });
  for (const [name, path, distance] of ARCHES) {
    const spot = alongPath(path, distance);
    const arch = nameArch(name, { width: spot.width + 1.6 });
    arch.position.set(spot.x, 0, spot.z);
    arch.rotation.y = spot.turn;
    scene.add(arch);
    batch.add(arch);
    for (const side of [-1, 1]) solid(spot.x + Math.cos(spot.turn) * side * (spot.width / 2 + 0.8), spot.z - Math.sin(spot.turn) * side * (spot.width / 2 + 0.8), 0.35);
  }

  for (const [name, x, z] of COMING_SOON) {
    const sign = soonSign(name);
    sign.position.set(x, 0, z);
    scene.add(sign);
    batch.add(sign);
    solid(x, z, 0.4);
  }

  // ---- nature ----
  let trees = 0;
  let tries = 0;
  while (trees < 150 && tries < 4000) {
    tries += 1;
    const x = random.range(BOUNDS.xMin - 8, BOUNDS.xMax + 8);
    const z = random.range(BOUNDS.zMin - 10, BOUNDS.zMax + 8);
    const mainStreet = z > -36 && z < 50 && Math.abs(x) < 17;
    if (mainStreet || blocked(x, z, 3.2)) continue;
    const scale = random.range(5, 8);
    const kind = random.pick(['tree_single_A', 'tree_single_B', 'tree_single_A']);
    const turn = random() * 6.28;
    trees += 1;
    // The ground kept clear for the small world's front. (The tree is still counted, and its
    // random numbers still drawn, so every other tree stays exactly where it was.)
    if (x > 34 && x < 54 && z > -108 && z < -86) continue;
    if (x > 3 && x < 23 && z > -136 && z < -119) continue; // ...and for Peter Pan's Flight
    if (x > -38 && x < -18 && z > 14 && z < 31) continue; // ...and for Pirates of the Caribbean
    if (x > 64 && x < 80 && z > -4 && z < 14) continue; // ...and for Space Ranger Spin
    if (x > -96 && x < -75 && z > -32 && z < -16) continue; // ...and for Bayou Splash
    await put('hex', kind, x, z, scale, turn, 0, { skin: await swaySkin('hex', 'tree_single_A') });
    solid(x, z, 0.5);
  }
  // Rings of woods, hills and mountains around the whole park.
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2 + random.range(-0.08, 0.08);
    const r = random.range(128, 146);
    await put('hex', random.pick(['trees_A_large', 'trees_B_large', 'trees_A_medium', 'trees_B_medium']), CENTER.x + Math.cos(a) * r, CENTER.z + Math.sin(a) * r, random.range(6, 9), random() * 6.28, 0, { cast: false, skin: await swaySkin('hex', 'tree_single_A') });
  }
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(158, 186);
    await put('hex', random.pick(['hills_A_trees', 'hills_B_trees', 'hills_C_trees', 'hills_A', 'hills_B']), CENTER.x + Math.cos(a) * r, CENTER.z + Math.sin(a) * r, random.range(14, 20), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(225, 280);
    await put('hex', random.pick(['mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass_trees', 'mountain_A_grass', 'mountain_B']), CENTER.x + Math.cos(a) * r, CENTER.z + Math.sin(a) * r, random.range(30, 46), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 40; i += 1) {
    const x = random.range(BOUNDS.xMin, BOUNDS.xMax);
    const z = random.range(BOUNDS.zMin, BOUNDS.zMax);
    if ((Math.abs(x) < 18 && z > -36) || blocked(x, z, 1.5)) continue;
    const scale = random.range(2.4, 4.5);
    await put('hex', `rock_single_${random.pick(['A', 'B', 'C', 'D', 'E'])}`, x, z, scale, random() * 6.28);
    solid(x, z, scale * 0.22);
  }
  const clouds = [];
  const cloudMat = shared.get('hex').clone();
  cloudMat.fog = false;
  cloudMat.emissive = new THREE.Color('#ffffff');
  cloudMat.emissiveIntensity = 0.25;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + random.range(-0.2, 0.2);
    const r = random.range(90, 240);
    const cloud = await put('hex', random() < 0.6 ? 'cloud_big' : 'cloud_small', CENTER.x + Math.cos(a) * r, CENTER.z + Math.sin(a) * r, random.range(7, 13), random() * 6.28, random.range(46, 78), { cast: false, skin: cloudMat, live: true });
    cloud.traverse((o) => {
      if (o.isMesh) o.receiveShadow = false;
    });
    cloud.userData.drift = random.range(0.4, 1.2);
    clouds.push(cloud);
  }
  night.fades.push((k) => {
    cloudMat.emissiveIntensity = lerp(0.25, 0.05, k);
  });

  // ---- flowers along the street and round the well ----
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
  const petals = ['#ff7a6b', '#ffd84d', '#ffffff', '#ff9ec4', '#b79cf2'];
  for (let placed = 0; placed < count; ) {
    const ring = random() < 0.25;
    const a = random() * Math.PI * 2;
    const side = random() < 0.5 ? -1 : 1;
    const x = ring ? PLAZA.x + Math.cos(a) * random.range(2.2, 3.6) : side * random.range(STREET + 0.25, STREET + 1.5);
    const z = ring ? PLAZA.z + Math.sin(a) * random.range(2.2, 3.6) : random.range(-13, 50);
    dummy.position.set(x, 0, z);
    const s = random.range(0.6, 1.1);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    stems.setMatrixAt(placed, dummy.matrix);
    heads.setMatrixAt(placed, dummy.matrix);
    heads.setColorAt(placed, color.set(random.pick(petals)));
    placed += 1;
  }
  scene.add(stems, heads);

  // ---- the lake: rippling water with glints of light, and reeds round the edge ----
  const ripple = document.createElement('canvas');
  ripple.width = 256;
  ripple.height = 256;
  {
    const g = ripple.getContext('2d');
    g.fillStyle = '#3fa9d6';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i += 1) {
      const x = random() * 256;
      const y = random() * 256;
      const w = 14 + random() * 34;
      g.strokeStyle = random() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(30,110,170,0.45)';
      g.lineWidth = 2 + random() * 2;
      g.beginPath();
      // Drawn three times across so the picture tiles without a seam.
      for (const shift of [-256, 0, 256]) {
        g.moveTo(x + shift, y);
        g.quadraticCurveTo(x + shift + w / 2, y - 5, x + shift + w, y);
      }
      g.stroke();
    }
  }
  const rippleMap = new THREE.CanvasTexture(ripple);
  rippleMap.colorSpace = THREE.SRGBColorSpace;
  rippleMap.wrapS = THREE.RepeatWrapping;
  rippleMap.wrapT = THREE.RepeatWrapping;
  rippleMap.repeat.set(5, 5);
  const waterMat = new THREE.MeshPhongMaterial({ map: rippleMap, shininess: 120, specular: '#ffffff', transparent: true, opacity: 0.93 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 56), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, 0.06, LAKE.z);
  water.receiveShadow = true;
  scene.add(water);
  // The lake is shallow enough to wade in: this is how deep it is at a point.
  // Other water (the Jungle River) adds its own depth to `pools`.
  const waters = [];
  const depthAt = (x, z) => {
    const inside = LAKE.r - 0.6 - Math.hypot(x - LAKE.x, z - LAKE.z);
    let depth = inside <= 0 ? 0 : Math.min(1, inside / 2.4) * 0.5;
    for (const pool of waters) depth = Math.max(depth, pool(x, z));
    return depth;
  };
  const glints = makeGlow(46, { twinkle: 1, speed: 3.2, star: 1, strength: 0.9 });
  for (let i = 0; i < 46; i += 1) {
    const a = random() * 6.28;
    const r = Math.sqrt(random()) * (LAKE.r - 1);
    glints.position.setXYZ(i, LAKE.x + Math.cos(a) * r, 0.12, LAKE.z + Math.sin(a) * r);
    glints.color.setXYZ(i, 1, 1, 1);
    glints.size.setX(i, random.range(0.5, 1.1));
    glints.phase.setX(i, random());
  }
  scene.add(glints.points);
  const reedMat = new THREE.MeshLambertMaterial({ color: '#4c9a45' });
  const reedGeo = new THREE.ConeGeometry(0.09, 1.5, 5);
  reedGeo.translate(0, 0.75, 0);
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, 120);
  for (let i = 0; i < 120; i += 1) {
    const a = random() * 6.28;
    const r = LAKE.r + random.range(-0.9, 0.5);
    dummy.position.set(LAKE.x + Math.cos(a) * r, 0, LAKE.z + Math.sin(a) * r);
    dummy.rotation.set(random.range(-0.12, 0.12), random() * 6.28, random.range(-0.12, 0.12));
    dummy.scale.setScalar(random.range(0.6, 1.3));
    dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix);
  }
  dummy.rotation.set(0, 0, 0);
  reeds.castShadow = true;
  scene.add(reeds);
  night.fades.push((k) => {
    waterMat.color.setScalar(lerp(1, 0.45, k));
    glints.setStrength(lerp(0.9, 0.5, k));
  });
  animated.water = rippleMap;

  // ---- meadow detail: tufts of grass and wild flowers on every lawn ----
  const tuftGeo = new THREE.BufferGeometry();
  {
    // Three thin blades fanned out from one root.
    const v = [];
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI;
      const dx = Math.cos(a) * 0.09;
      const dz = Math.sin(a) * 0.09;
      const lean = (i - 1) * 0.12;
      v.push(-dx, 0, -dz, dx, 0, dz, lean, 0.42, lean * 0.6);
    }
    tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    tuftGeo.computeVertexNormals();
  }
  const TUFTS = 5200;
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), TUFTS);
  const greens = ['#6fb548', '#7fc455', '#5fa640', '#93d063'];
  const wild = new THREE.InstancedMesh(head, new THREE.MeshLambertMaterial({ color: '#ffffff' }), 700);
  let wildCount = 0;
  for (let placed = 0, tries = 0; placed < TUFTS && tries < 60000; tries += 1) {
    const x = random.range(BOUNDS.xMin - 14, BOUNDS.xMax + 14);
    const z = random.range(BOUNDS.zMin - 12, BOUNDS.zMax + 12);
    if (onWalkway(x, z, 0.2)) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, random() * 6.28, 0);
    const s = random.range(0.7, 1.5);
    dummy.scale.set(s, s * random.range(0.8, 1.4), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);
    tufts.setColorAt(placed, color.set(random.pick(greens)));
    if (wildCount < 700 && random() < 0.16) {
      dummy.position.set(x + 0.2, -0.2, z + 0.1);
      dummy.scale.setScalar(random.range(0.8, 1.3));
      dummy.updateMatrix();
      wild.setMatrixAt(wildCount, dummy.matrix);
      wild.setColorAt(wildCount, color.set(random.pick(petals)));
      wildCount += 1;
    }
    placed += 1;
  }
  dummy.rotation.set(0, 0, 0);
  wild.count = wildCount;
  tufts.frustumCulled = false;
  wild.frustumCulled = false;
  scene.add(tufts, wild);
  night.fades.push((k) => tufts.material.color.setScalar(lerp(1, 0.42, k)));

  // ---- soft dark patches under buildings and trees, so they sit on the ground ----
  const shade = document.createElement('canvas');
  shade.width = 64;
  shade.height = 64;
  {
    const g = shade.getContext('2d');
    const fade = g.createRadialGradient(32, 32, 6, 32, 32, 32);
    fade.addColorStop(0, 'rgba(30, 40, 20, 0.55)');
    fade.addColorStop(0.6, 'rgba(30, 40, 20, 0.28)');
    fade.addColorStop(1, 'rgba(30, 40, 20, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  }
  const grounded = colliders.filter((c) => c.top === undefined && c.r >= 0.45);
  const shadeGeo = new THREE.PlaneGeometry(1, 1);
  shadeGeo.rotateX(-Math.PI / 2);
  const shades = new THREE.InstancedMesh(shadeGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, depthWrite: false, opacity: 0.8 }), grounded.length);
  grounded.forEach((c, i) => {
    dummy.position.set(c.x, 0.025 + (i % 7) * 0.0006, c.z);
    dummy.scale.setScalar(Math.max(2.4, c.r * 2.7));
    dummy.updateMatrix();
    shades.setMatrixAt(i, dummy.matrix);
  });
  shades.frustumCulled = false;
  shades.renderOrder = 1;
  scene.add(shades);

  // ---- the sun's glow in the sky ----
  const sunGlow = makeGlow(2, { strength: 0.9 });
  sunGlow.position.setXYZ(0, 300, 400, 330);
  sunGlow.position.setXYZ(1, 300, 400, 330);
  sunGlow.color.setXYZ(0, 1, 0.9, 0.6);
  sunGlow.color.setXYZ(1, 1, 0.97, 0.85);
  sunGlow.size.setX(0, 420);
  sunGlow.size.setX(1, 90);
  scene.add(sunGlow.points);
  night.fades.push((k) => sunGlow.setStrength((1 - k) * 0.9));

  // ---- bunting flags (one object, each flag fluttering) and every cord ----
  const flags = new THREE.InstancedMesh(flagGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), flagSpots.length);
  flagSpots.forEach((spot, i) => flags.setColorAt(i, color.set(spot.tone)));
  flags.frustumCulled = false;
  scene.add(flags);
  night.fades.push((k) => flags.material.color.setScalar(lerp(1, 0.5, k)));
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cordPoints), cord));

  // ---- merge everything that never moves ----
  // The second park and the monorail stops (after the water, which it adds to).
  await buildEpcot({ scene, put, solid, random, lampSpots, batch, waters, bulbs, night });
  await buildAnimal({ scene, put, solid, random, lampSpots, batch, waters });
  const baked = batch.build(scene);

  // ---- the lights that come on at night ----
  // Fairy-light bulbs: small beads by day, glowing by night.
  const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs.length);
  const bulbGlow = makeGlow(bulbs.length, { twinkle: 0.35, speed: 2.2, strength: 0 });
  bulbs.forEach((bulb, i) => {
    dummy.position.set(bulb.x, bulb.y, bulb.z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bead.setMatrixAt(i, dummy.matrix);
    bead.setColorAt(i, bulb.tone);
    bulbGlow.position.setXYZ(i, bulb.x, bulb.y, bulb.z);
    bulbGlow.color.setXYZ(i, bulb.tone.r, bulb.tone.g, bulb.tone.b);
    bulbGlow.size.setX(i, 1.25);
    bulbGlow.phase.setX(i, (i * 0.37) % 1);
  });
  scene.add(bead, bulbGlow.points);
  night.fades.push((k) => {
    bead.material.color.setScalar(lerp(0.8, 1.5, k));
    bulbGlow.setStrength(k * 0.75);
  });

  // Street lamps: a warm halo at each lamp head and a pool of light on the ground.
  const lampGlow = makeGlow(lampSpots.length, { strength: 0 });
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 128;
  poolCanvas.height = 128;
  {
    const g = poolCanvas.getContext('2d');
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255, 214, 140, 1)');
    fade.addColorStop(0.5, 'rgba(255, 190, 110, 0.4)');
    fade.addColorStop(1, 'rgba(255, 170, 90, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  }
  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(poolCanvas), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), lampSpots.length);
  lampSpots.forEach((spot, i) => {
    lampGlow.position.setXYZ(i, spot.x, spot.y, spot.z);
    const tone = spot.tone || [1, 0.78, 0.45];
    lampGlow.color.setXYZ(i, tone[0], tone[1], tone[2]);
    lampGlow.size.setX(i, spot.size);
    dummy.position.set(spot.x, 0.04 + i * 0.0004, spot.z);
    dummy.scale.set(spot.size * 1.9, 1, spot.size * 1.9);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  pools.renderOrder = 2;
  scene.add(lampGlow.points, pools);
  night.fades.push((k) => {
    lampGlow.setStrength(k * 0.5);
    pools.material.opacity = k * 0.32;
    pools.visible = k > 0.003;
  });

  // Twinkles on the castle and three coloured lights that wash its walls.
  const twinkles = makeGlow(Math.max(1, twinkleSpots.length), { twinkle: 1, speed: 2.6, star: 1, strength: 0 });
  twinkleSpots.forEach((spot, i) => {
    twinkles.position.setXYZ(i, spot.x, spot.y, spot.z);
    const tone = i % 3 === 0 ? [1, 0.85, 0.55] : i % 3 === 1 ? [0.75, 0.9, 1] : [1, 0.75, 0.9];
    twinkles.color.setXYZ(i, tone[0], tone[1], tone[2]);
    twinkles.size.setX(i, random.range(1.6, 3.2));
    twinkles.phase.setX(i, random());
  });
  scene.add(twinkles.points);
  const washes = [['#ff7ad1', -17, 5, 24], ['#6fb6ff', 17, 5, 24], ['#c79bff', 0, 16, 34]].map(([tone, x, y, z]) => {
    const light = new THREE.PointLight(tone, 0, 90, 1.1);
    light.position.set(CASTLE.x + x, y, CASTLE.z + z);
    scene.add(light);
    return light;
  });
  night.fades.push((k) => {
    twinkles.setStrength(k * 1.2);
    washes.forEach((light, i) => {
      light.intensity = k * (i === 2 ? 26 : 34);
      light.visible = k > 0.003;
    });
  });

  // Fairy dust drifting over the street at night.
  const dustCount = 110;
  const dust = makeGlow(dustCount, { twinkle: 0.8, speed: 3.1, star: 0.6, strength: 0 });
  const motes = [];
  for (let i = 0; i < dustCount; i += 1) {
    const onPlaza = i % 3 === 0;
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * (PLAZA.r + 3);
    motes.push({
      x: onPlaza ? PLAZA.x + Math.cos(a) * r : random.range(-9, 9),
      y: random.range(0.6, 5),
      z: onPlaza ? PLAZA.z + Math.sin(a) * r : random.range(-14, 48),
      phase: random() * 6.28,
      speed: random.range(0.3, 0.8),
    });
    dust.color.setXYZ(i, 1, 0.92, 0.6);
    dust.size.setX(i, random.range(0.28, 0.5));
    dust.phase.setX(i, random());
  }
  scene.add(dust.points);
  night.fades.push((k) => dust.setStrength(k));

  const spin = { speed: 0.45, target: 0.45 }; // the carousel, in turns of angle per second

  function setNight(level) {
    if (Math.abs(level - night.level) < 0.0005 && level !== 0 && level !== 1) return;
    night.level = level;
    for (const fade of night.fades) fade(level);
  }
  for (const fade of night.fades) fade(0);

  function update(time, dt) {
    glowUniforms.time.value = time;
    if (animated.water) animated.water.offset.set(time * 0.012, time * 0.02);
    animated.balloons.forEach((bunch, i) => {
      bunch.rotation.z = Math.sin(time * 1.6 + i) * 0.06;
      bunch.rotation.x = Math.cos(time * 1.3 + i * 2) * 0.05;
    });
    flagSpots.forEach((spot, i) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(Math.sin(time * 3 + spot.phase) * 0.35, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flags.setMatrixAt(i, dummy.matrix);
    });
    flags.instanceMatrix.needsUpdate = true;
    dummy.rotation.set(0, 0, 0);
    for (const pennant of animated.pennants) {
      pennant.rotation.y = Math.sin(time * 2.2 + pennant.userData.phase) * 0.45 - 0.2;
      pennant.rotation.x = Math.sin(time * 5 + pennant.userData.phase) * 0.12;
    }
    for (const spinner of animated.spinners) spinner.object.rotation[spinner.axis] += spinner.speed * dt;
    for (const rocker of animated.rockers) rocker.object.rotation[rocker.axis] = Math.sin(time * rocker.speed + (rocker.phase || 0)) * rocker.amount;
    const ring = carousel.userData.ring;
    spin.speed += (spin.target - spin.speed) * Math.min(1, dt * 0.9);
    ring.rotation.y += dt * spin.speed;
    for (const seat of ring.children) seat.userData.horse.position.y = 1.9 + Math.sin(time * 2 + seat.userData.phase) * 0.35;
    for (const cloud of clouds) {
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > 260) cloud.position.x = -260;
    }
    if (night.level > 0.01) {
      motes.forEach((mote, i) => {
        dust.position.setXYZ(
          i,
          mote.x + Math.sin(time * mote.speed + mote.phase) * 1.4,
          mote.y + Math.sin(time * mote.speed * 1.7 + mote.phase * 2) * 0.6,
          mote.z + Math.cos(time * mote.speed * 0.8 + mote.phase) * 1.4,
        );
      });
      dust.position.needsUpdate = true;
    }
  }

  return {
    colliders,
    update,
    setNight,
    blocked,
    depthAt,
    waters,
    chests,
    sets,
    usesRealCastle: Boolean(castleFile),
    castleKind: castleFile ? 'yours' : builtCastle ? 'built' : 'box',
    baked,
    carousel: {
      x: carousel.position.x,
      z: carousel.position.z,
      ring: carousel.userData.ring,
      seats: carousel.userData.ring.children,
      setSpeed: (value) => {
        spin.target = value;
      },
    },
  };
}
