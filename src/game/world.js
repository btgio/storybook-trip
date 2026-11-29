// The park: a street of shops leading to a castle, built from public-domain
// model packs (KayKit by Kay Lousberg, CC0) plus a little painted ground.
//
// The castle is a model slot. With no models/castle.glb it is a plain box.

import * as THREE from 'three';
import { castShadows, fitToHeight, loadSlot } from './slots.js';
import { lerp, seeded, smooth } from './util.js';

export const CASTLE = { x: 0, z: -52, height: 34 };
export const PLAZA = { x: 0, z: -24, r: 10.5 };
export const STREET = 3.9;
export const BOUNDS = { x: 62, zMin: -44, zMax: 60 };
const VIEW = 160;

function groundTexture() {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(5);
  const px = (x) => ((x + VIEW / 2) / VIEW) * S;
  const pz = (z) => ((z + VIEW / 2) / VIEW) * S;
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

  const street = (width, color) => {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineCap = 'round';
    g.lineWidth = width * m;
    g.beginPath();
    g.moveTo(px(0), pz(70));
    g.lineTo(px(0), pz(CASTLE.z + 14));
    g.stroke();
    g.beginPath();
    g.arc(px(PLAZA.x), pz(PLAZA.z), (PLAZA.r + (width - STREET * 2) / 2) * m, 0, Math.PI * 2);
    g.fill();
  };
  street(STREET * 2 + 1, '#d3b783');
  street(STREET * 2, '#ecd6a6');
  for (let i = 0; i < 2400; i += 1) {
    const onPlaza = random() < 0.3;
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * PLAZA.r;
    const x = onPlaza ? PLAZA.x + Math.cos(a) * r : random.range(-STREET + 0.3, STREET - 0.3);
    const z = onPlaza ? PLAZA.z + Math.sin(a) * r : random.range(CASTLE.z + 14, 70);
    g.globalAlpha = 0.3;
    g.fillStyle = random() < 0.5 ? '#d3b783' : '#fff3d6';
    g.beginPath();
    g.ellipse(px(x), pz(z), 2 + random() * 5, 1.5 + random() * 3, random() * 3, 0, Math.PI * 2);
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
  const animated = { balloons: [], flags: [] };

  scene.add(makeSky());
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: '#8fcb5c' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  const painted = new THREE.Mesh(new THREE.PlaneGeometry(VIEW, VIEW), new THREE.MeshLambertMaterial({ map: groundTexture() }));
  painted.rotation.x = -Math.PI / 2;
  painted.receiveShadow = true;
  scene.add(grass, painted);

  // ---- loading pack pieces ----
  const cache = new Map();
  const piece = async (folder, name, { cast = true } = {}) => {
    const url = `${base}/kit/${folder}/${name}.gltf`;
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
    const gltf = await cache.get(url);
    return castShadows(gltf.scene.clone(true), { cast });
  };
  const put = async (folder, name, x, z, scale, turn = 0, y = 0, options) => {
    const object = await piece(folder, name, options);
    object.position.set(x, y, z);
    object.scale.setScalar(scale);
    object.rotation.y = turn;
    scene.add(object);
    return object;
  };
  const solid = (x, z, r) => colliders.push({ x, z, r });

  // ---- the castle slot ----
  const castleFile = await loadSlot(loader, `${base}/castle.glb`);
  const castle = new THREE.Group();
  castle.position.set(CASTLE.x, 0, CASTLE.z);
  let castleRadius = 12.5;
  if (castleFile) {
    const model = castShadows(castleFile.scene);
    const fitted = fitToHeight(model, CASTLE.height);
    castleRadius = Math.max(8, fitted.radius * 0.9);
    castle.add(model);
  } else {
    castle.add(placeholderCastle());
  }
  scene.add(castle);
  solid(CASTLE.x, CASTLE.z, castleRadius);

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
  await put('hex', 'building_market_red', -15.5, -22, 4, 0.7);
  await put('hex', 'building_market_yellow', 15.5, -22, 4, -0.7);
  solid(-15.5, -22, 3.6);
  solid(15.5, -22, 3.6);
  await put('hex', 'building_well_blue', PLAZA.x, PLAZA.z, 4.4);
  solid(PLAZA.x, PLAZA.z, 1.8);
  await put('hex', 'tent', -17, 12, 4.4, 0.4);
  await put('hex', 'tent', 18, -6, 4.4, -0.5);
  solid(-17, 12, 2);
  solid(18, -6, 2);

  // ---- street furniture, bunting, balloons ----
  const tones = ['#e86f5c', '#ffd978', '#3f9aa0', '#f29ca6', '#fffaf0'];
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.22, 0);
  flagShape.lineTo(0.22, 0);
  flagShape.lineTo(0, -0.5);
  flagShape.closePath();
  const flagGeo = new THREE.ShapeGeometry(flagShape);
  const flagMats = tones.map((tone) => new THREE.MeshLambertMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.4, side: THREE.DoubleSide }));
  const bunting = (z, width, y) => {
    const points = [];
    for (let i = 0; i <= 24; i += 1) {
      const t = i / 24;
      points.push(new THREE.Vector3(lerp(-width / 2, width / 2, t), y - 4 * t * (1 - t) * 0.9, z));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#5b4b6b' })));
    for (let i = 0; i < 17; i += 1) {
      const t = (i + 0.5) / 17;
      const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]);
      flag.position.set(lerp(-width / 2, width / 2, t), y - 4 * t * (1 - t) * 0.9, z);
      flag.userData.phase = i * 0.9 + z;
      scene.add(flag);
      animated.flags.push(flag);
    }
  };
  for (let z = 35; z >= -15; z -= 10) {
    for (const side of [-1, 1]) {
      await put('city', 'streetlight', side * (STREET + 0.9), z, 4.6, side > 0 ? Math.PI : 0);
      solid(side * (STREET + 0.9), z, 0.35);
      await put('city', 'bush', side * (STREET + 1.0), z + 3.3, 3.2);
      await put('city', 'bush', side * (STREET + 1.0), z - 3.3, 3.2);
    }
    bunting(z, (STREET + 0.9) * 2, 4.25);
  }
  for (const [x, z, turn] of [[-(STREET + 1.2), 30, Math.PI / 2], [STREET + 1.2, 20, -Math.PI / 2], [-(STREET + 1.2), 0, Math.PI / 2], [STREET + 1.2, -10, -Math.PI / 2]]) {
    await put('city', 'bench', x, z, 4.6, turn);
    solid(x, z, 0.9);
  }
  const balloonMats = ['#ffd978', '#e86f5c', '#74c2c0', '#f29ca6'].map((tone) => new THREE.MeshPhongMaterial({ color: tone, shininess: 70, specular: '#777777' }));
  const balloonGeo = new THREE.SphereGeometry(0.36, 18, 14);
  const stringMat = new THREE.LineBasicMaterial({ color: '#5b4b6b' });
  const balloonBunch = (x, z) => {
    const bunch = new THREE.Group();
    [[0, 3.5, 0], [-0.4, 3.05, 0.1], [0.42, 3.15, -0.1], [0.05, 2.8, 0.38]].forEach(([bx, by, bz], i) => {
      const balloon = new THREE.Mesh(balloonGeo, balloonMats[i]);
      balloon.scale.y = 1.18;
      balloon.position.set(bx, by, bz);
      balloon.castShadow = true;
      const string = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(bx, by - 0.42, bz), new THREE.Vector3(0, 1.1, 0)]), stringMat);
      bunch.add(balloon, string);
    });
    bunch.position.set(x, 0, z);
    scene.add(bunch);
    animated.balloons.push(bunch);
  };
  balloonBunch(-(STREET + 1.1), 24.5);
  balloonBunch(STREET + 1.1, 14.5);
  balloonBunch(-(STREET + 1.1), 4.5);
  balloonBunch(STREET + 1.1, -5.5);
  balloonBunch(-12.5, -19.5);
  balloonBunch(12.5, -19.5);

  // ---- nature ----
  const blocked = (x, z, margin = 0) =>
    (z > CASTLE.z + 10 && Math.abs(x) < STREET + margin) ||
    Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin ||
    colliders.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + margin);

  let trees = 0;
  while (trees < 70) {
    const x = random.range(-BOUNDS.x - 6, BOUNDS.x + 6);
    const z = random.range(BOUNDS.zMin - 26, BOUNDS.zMax + 8);
    const street = z > -36 && z < 50 && Math.abs(x) < 17;
    if (street || blocked(x, z, 3)) continue;
    const scale = random.range(5, 8);
    await put('hex', random.pick(['tree_single_A', 'tree_single_B', 'tree_single_A']), x, z, scale, random() * 6.28);
    solid(x, z, 0.5);
    trees += 1;
  }
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(74, 92);
    await put('hex', random.pick(['trees_A_large', 'trees_B_large', 'trees_A_medium', 'trees_B_medium']), Math.cos(a) * r, Math.sin(a) * r + 4, random.range(6, 9), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + random.range(-0.12, 0.12);
    const r = random.range(104, 132);
    await put('hex', random.pick(['hills_A_trees', 'hills_B_trees', 'hills_C_trees', 'hills_A', 'hills_B']), Math.cos(a) * r, Math.sin(a) * r, random.range(13, 19), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(178, 232);
    await put('hex', random.pick(['mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass_trees', 'mountain_A_grass', 'mountain_B']), Math.cos(a) * r, Math.sin(a) * r, random.range(26, 40), random() * 6.28, 0, { cast: false });
  }
  for (let i = 0; i < 22; i += 1) {
    const x = random.range(-50, 50);
    const z = random.range(-34, 54);
    if (Math.abs(x) < 18 || blocked(x, z, 1.5)) continue;
    const scale = random.range(2.4, 4.5);
    await put('hex', `rock_single_${random.pick(['A', 'B', 'C', 'D', 'E'])}`, x, z, scale, random() * 6.28);
    solid(x, z, scale * 0.22);
  }
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + random.range(-0.2, 0.2);
    const r = random.range(90, 210);
    const cloud = await put('hex', random() < 0.6 ? 'cloud_big' : 'cloud_small', Math.cos(a) * r, Math.sin(a) * r, random.range(7, 13), random() * 6.28, random.range(46, 78), { cast: false });
    cloud.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.fog = false;
        o.material.emissive = new THREE.Color('#ffffff');
        o.material.emissiveIntensity = 0.25;
        o.receiveShadow = false;
      }
    });
    cloud.userData.drift = random.range(0.4, 1.2);
    clouds.push(cloud);
  }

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

  function update(time, dt) {
    animated.balloons.forEach((bunch, i) => {
      bunch.rotation.z = Math.sin(time * 1.6 + i) * 0.06;
      bunch.rotation.x = Math.cos(time * 1.3 + i * 2) * 0.05;
    });
    for (const flag of animated.flags) flag.rotation.x = Math.sin(time * 3 + flag.userData.phase) * 0.35;
    for (const cloud of clouds) {
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > 260) cloud.position.x = -260;
    }
  }

  return { colliders, update, usesRealCastle: Boolean(castleFile), blocked };
}
