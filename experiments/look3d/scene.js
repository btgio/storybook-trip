// 3D look test: the castle hub as a real 3D world with a third-person camera.
// Everything is built in code from simple shapes: no model files, no downloads.
// The whole scene is a pure function of time, so it can be rendered frame by
// frame into a clip or run live in a browser.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PAL = {
  coral: '#e86f5c', coralLight: '#f49c88', coralDeep: '#c9503f',
  teal: '#3f9aa0', tealLight: '#74c2c0', tealDeep: '#2f7b85',
  gold: '#f2b84b', goldLight: '#ffd978',
  pink: '#f29ca6', pinkLight: '#f9c9cd',
  plum: '#5b4b6b', plumDeep: '#463a55',
  cream: '#fffaf0', wall: '#f7e8d2', wallShade: '#e6cfae',
  wood: '#9a6a43', woodDeep: '#7c5233',
  skin: '#edbb93', hairDark: '#3a2a22', hairBrown: '#6b4530',
};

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

// ---- the lay of the land -------------------------------------------------

const CASTLE = { x: 0, z: -31 };
const PLAZA = { x: 0, z: -17, r: 7.5 };
const WORLD = 180;

export const pathX = (z) => 3.2 * Math.sin(z * 0.085) * smooth(-22, -4, z);

function heightAt(x, z) {
  const hills =
    1.25 * Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.045 + 0.4) +
    0.7 * Math.sin(x * 0.12 + z * 0.1) +
    0.3 * Math.sin(x * 0.31 - z * 0.27) +
    1.1;
  const dPath = Math.abs(x - pathX(z));
  const pathFlat = z > -24 ? smooth(2.6, 11, dPath) : 1;
  const castleFlat = smooth(17, 30, Math.hypot(x - CASTLE.x, z - CASTLE.z));
  const plazaFlat = smooth(PLAZA.r, PLAZA.r + 9, Math.hypot(x - PLAZA.x, z - PLAZA.z));
  const rim = 7 * smooth(48, 86, Math.hypot(x, z));
  return hills * Math.min(pathFlat, castleFlat, plazaFlat) * 0.95 + rim;
}

const onPath = (x, z, margin) =>
  (z > -24 && Math.abs(x - pathX(z)) < 2.3 + margin) ||
  Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + margin ||
  Math.hypot(x - CASTLE.x, z - CASTLE.z) < 15 + margin;

// ---- painted textures ----------------------------------------------------

function canvasTexture(size, paint, repeat) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  return texture;
}

function groundTexture() {
  const random = seeded(5);
  return canvasTexture(2048, (g, S) => {
    const px = (x) => ((x + WORLD / 2) / WORLD) * S;
    const pz = (z) => ((z + WORLD / 2) / WORLD) * S;
    const m = S / WORLD;
    g.fillStyle = '#6fb96b';
    g.fillRect(0, 0, S, S);
    const greens = ['#84cb78', '#5fa961', '#93d385', '#68b468', '#7cc271', '#58a05c'];
    for (let i = 0; i < 1500; i += 1) {
      const x = random() * S;
      const y = random() * S;
      const r = 14 + random() * 70;
      const blot = g.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, random.pick(greens));
      blot.addColorStop(1, 'rgba(110,185,107,0)');
      g.globalAlpha = 0.34;
      g.fillStyle = blot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalAlpha = 0.5;
    g.lineCap = 'round';
    for (let i = 0; i < 26000; i += 1) {
      const x = random() * S;
      const y = random() * S;
      g.strokeStyle = random() < 0.5 ? '#9bd98a' : '#4f9858';
      g.lineWidth = 0.8 + random();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + random.range(-2, 2), y - 2 - random() * 5);
      g.stroke();
    }
    g.globalAlpha = 1;

    // the path and the castle plaza
    const trace = () => {
      g.beginPath();
      for (let z = 80; z >= -24; z -= 0.5) g.lineTo(px(pathX(z)), pz(z));
      g.lineTo(px(PLAZA.x), pz(PLAZA.z));
    };
    const plaza = (r) => {
      g.beginPath();
      g.arc(px(PLAZA.x), pz(PLAZA.z), r * m, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.rect(px(-4.2), pz(CASTLE.z + 4), 8.4 * m, (PLAZA.z - CASTLE.z - 4) * m);
      g.fill();
    };
    g.lineJoin = 'round';
    g.shadowColor = '#4f8f52';
    g.shadowBlur = 14;
    g.strokeStyle = '#d9c18d';
    g.fillStyle = '#d9c18d';
    g.lineWidth = 5.2 * m;
    trace();
    g.stroke();
    plaza(PLAZA.r + 0.3);
    g.shadowBlur = 0;
    g.strokeStyle = '#f3e2b8';
    g.fillStyle = '#f3e2b8';
    g.lineWidth = 4.5 * m;
    trace();
    g.stroke();
    plaza(PLAZA.r);
    // warm mottling and pebbles on the path
    for (let i = 0; i < 2600; i += 1) {
      const z = random.range(-24, 80);
      const x = pathX(z) + random.range(-2.1, 2.1);
      g.globalAlpha = 0.35;
      g.fillStyle = random() < 0.5 ? '#e4cc98' : '#fbf0d2';
      g.beginPath();
      g.ellipse(px(x), pz(z), 1.5 + random() * 3.5, 1 + random() * 2, random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 900; i += 1) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * PLAZA.r;
      g.globalAlpha = 0.35;
      g.fillStyle = random() < 0.5 ? '#e4cc98' : '#fbf0d2';
      g.beginPath();
      g.ellipse(px(PLAZA.x + Math.cos(a) * r), pz(PLAZA.z + Math.sin(a) * r), 2 + random() * 4, 1.5 + random() * 2, random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // a ring of coral paving around the plaza
    g.globalAlpha = 0.8;
    g.strokeStyle = PAL.coralLight;
    g.lineWidth = 0.35 * m;
    g.beginPath();
    g.arc(px(PLAZA.x), pz(PLAZA.z), (PLAZA.r - 1.2) * m, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  });
}

const stoneTexture = () =>
  canvasTexture(512, (g, S) => {
    const random = seeded(9);
    g.fillStyle = PAL.wall;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i += 1) {
      g.globalAlpha = 0.25;
      g.fillStyle = random() < 0.5 ? PAL.wallShade : '#fff6e6';
      const w = 30 + random() * 50;
      g.beginPath();
      g.roundRect(random() * S, random() * S, w, 14 + random() * 12, 6);
      g.fill();
    }
    g.globalAlpha = 1;
  }, [3, 2]);

const barkTexture = () =>
  canvasTexture(256, (g, S) => {
    const random = seeded(4);
    g.fillStyle = '#9b6b45';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i += 1) {
      g.globalAlpha = 0.35;
      g.strokeStyle = random() < 0.5 ? '#7c5233' : '#b98558';
      g.lineWidth = 1 + random() * 3;
      const x = random() * S;
      g.beginPath();
      g.moveTo(x, random() * S);
      g.bezierCurveTo(x + 8, random() * S, x - 8, random() * S, x + random.range(-6, 6), random() * S);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, [2, 1]);

const stripeTexture = (a, b) =>
  canvasTexture(128, (g, S) => {
    for (let i = 0; i < 8; i += 1) {
      g.fillStyle = i % 2 === 0 ? a : b;
      g.fillRect((i * S) / 8, 0, S / 8, S);
    }
  });

// ---- small builders ------------------------------------------------------

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function mesh(geometry, material, { cast = true, receive = true } = {}) {
  return meshBase(geometry, material, { cast, receive });
}

function meshBase(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Darkens the lower part of a geometry through vertex colors, for soft form.
function shade(geometry, low = 0.7, high = 1.08) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const k = lerp(low, high, (pos.getY(i) - min.y) / Math.max(0.0001, max.y - min.y));
    colors[i * 3] = k;
    colors[i * 3 + 1] = k;
    colors[i * 3 + 2] = k;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function hatRoof(radius, height) {
  const points = [];
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    points.push(new THREE.Vector2(radius * (1 - t) ** 1.45 + 0.02, t * height));
  }
  return new THREE.LatheGeometry(points, 28);
}

function archShape(w, h) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(-w / 2, h - w / 2);
  shape.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  shape.lineTo(w / 2, 0);
  shape.closePath();
  return shape;
}

function heartShape(s) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -s * 0.9);
  shape.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.9, s * 0.9, 0, s * 0.3);
  shape.bezierCurveTo(s * 0.9, s * 0.9, s * 1.4, -s * 0.1, 0, -s * 0.9);
  return shape;
}

// ---- world pieces --------------------------------------------------------

function makeGround() {
  const geometry = new THREE.PlaneGeometry(WORLD, WORLD, 180, 180);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geometry.computeVertexNormals();
  return mesh(geometry, lambert('#ffffff', { map: groundTexture() }), { cast: false });
}

function makeGrass(random) {
  const blades = [];
  for (let i = 0; i < 5; i += 1) {
    const h = 0.22 + (i % 3) * 0.08;
    const blade = new THREE.ConeGeometry(0.03, h, 3);
    blade.translate(0, h / 2, 0);
    blade.rotateZ(random.range(-0.45, 0.45));
    blade.rotateY(random() * Math.PI * 2);
    blade.translate(random.range(-0.07, 0.07), 0, random.range(-0.07, 0.07));
    blades.push(blade);
  }
  const geometry = shade(mergeGeometries(blades), 0.62, 1.15);
  const count = 20000;
  const grass = new THREE.InstancedMesh(geometry, lambert('#ffffff', { vertexColors: true }), count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tones = ['#63b060', '#7cc56f', '#58a45a', '#8fd17d', '#6dba66'];
  let placed = 0;
  while (placed < count) {
    const x = random.range(-46, 46);
    const z = random.range(-34, 48);
    if (onPath(x, z, 0.1)) continue;
    dummy.position.set(x, heightAt(x, z) - 0.02, z);
    dummy.rotation.y = random() * Math.PI * 2;
    const s = random.range(0.55, 1.15);
    dummy.scale.set(s, s * random.range(0.8, 1.3), s);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    grass.setColorAt(placed, color.set(random.pick(tones)));
    placed += 1;
  }
  grass.receiveShadow = true;
  return grass;
}

function makeFlowers(random) {
  const group = new THREE.Group();
  const count = 900;
  const stem = new THREE.CylinderGeometry(0.012, 0.016, 0.34, 5);
  stem.translate(0, 0.17, 0);
  const petals = [];
  for (let i = 0; i < 5; i += 1) {
    const petal = new THREE.SphereGeometry(0.055, 8, 6);
    petal.scale(1, 0.45, 1);
    const a = (i / 5) * Math.PI * 2;
    petal.translate(Math.cos(a) * 0.06, 0.36, Math.sin(a) * 0.06);
    petals.push(petal);
  }
  const heart = new THREE.SphereGeometry(0.04, 8, 6);
  heart.translate(0, 0.375, 0);
  const stems = new THREE.InstancedMesh(stem, lambert('#4f9858'), count);
  const heads = new THREE.InstancedMesh(mergeGeometries(petals), lambert('#ffffff'), count);
  const hearts = new THREE.InstancedMesh(heart, lambert(PAL.gold), count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tones = [PAL.coral, PAL.goldLight, PAL.cream, PAL.pink, '#c9a2e8'];
  let placed = 0;
  while (placed < count) {
    // most flowers hug the path edges, where the family walks
    const z = random.range(-22, 40);
    const side = random() < 0.5 ? -1 : 1;
    const near = random() < 0.7;
    const x = near ? pathX(z) + side * random.range(2.6, 5.2) : random.range(-30, 30);
    if (onPath(x, z, 0.25)) continue;
    dummy.position.set(x, heightAt(x, z), z);
    dummy.rotation.y = random() * 6.28;
    const s = random.range(0.55, 1.0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    stems.setMatrixAt(placed, dummy.matrix);
    heads.setMatrixAt(placed, dummy.matrix);
    hearts.setMatrixAt(placed, dummy.matrix);
    heads.setColorAt(placed, color.set(random.pick(tones)));
    placed += 1;
  }
  group.add(stems, heads, hearts);
  return group;
}

function makeTree(random, kind, bark) {
  const tree = new THREE.Group();
  const tones = {
    green: ['#4f9e62', '#66b46d', '#82c97a'],
    blossom: ['#e58a97', '#f2a3ae', '#f9c9cd'],
    teal: ['#3a8f8c', '#57aaa2', '#7cc5b8'],
    lime: ['#7fb85a', '#9bcd6a', '#b8dd82'],
  }[kind];
  const height = random.range(2.2, 3.4);
  const trunk = new THREE.CylinderGeometry(0.16, 0.3, height, 9, 4);
  trunk.translate(0, height / 2, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i += 1) tp.setX(i, tp.getX(i) + Math.sin(tp.getY(i) * 1.1) * 0.12);
  tree.add(mesh(trunk, lambert('#ffffff', { map: bark })));

  const puffs = [
    [0, 0.2, 0, 1.55], [-1.1, -0.25, 0.3, 1.05], [1.15, -0.2, -0.2, 1.1],
    [0.2, -0.3, 1.05, 0.95], [-0.2, -0.25, -1.1, 1.0], [0.5, 0.95, 0.2, 0.95], [-0.6, 0.8, -0.3, 0.85],
  ];
  const byTone = [[], [], []];
  puffs.forEach(([x, y, z, r], i) => {
    const puff = new THREE.IcosahedronGeometry(r * random.range(0.9, 1.1), 3);
    puff.scale(1, 0.86, 1);
    puff.translate(x, height + 0.9 + y, z);
    byTone[i === 0 ? 1 : i < 5 ? 0 : 2].push(puff);
  });
  byTone.forEach((list, i) => {
    if (!list.length) return;
    tree.add(mesh(shade(mergeGeometries(list), 0.74, 1.1), lambert(tones[i], { vertexColors: true })));
  });
  return tree;
}

function makeBush(random) {
  const parts = [];
  for (let i = 0; i < 5; i += 1) {
    const r = random.range(0.45, 0.8);
    const puff = new THREE.IcosahedronGeometry(r, 2);
    puff.scale(1, 0.75, 1);
    puff.translate(random.range(-0.8, 0.8), r * 0.55, random.range(-0.5, 0.5));
    parts.push(puff);
  }
  return mesh(shade(mergeGeometries(parts), 0.7, 1.1), lambert(random.pick(['#4f9e62', '#5fae68', '#448f5c']), { vertexColors: true }));
}

function makeCastle(stone) {
  const castle = new THREE.Group();
  const wallMat = lambert('#ffffff', { map: stone });
  const shadeMat = lambert(PAL.wallShade);
  const plum = lambert(PAL.plumDeep);
  const gold = lambert(PAL.goldLight);
  const flags = [];

  const windowAt = (x, y, z, w = 0.8, h = 1.4) => {
    const frame = mesh(new THREE.ShapeGeometry(archShape(w + 0.3, h + 0.25), 12), shadeMat, { cast: false });
    frame.position.set(x, y - 0.1, z);
    const glass = mesh(new THREE.ShapeGeometry(archShape(w, h), 12), plum, { cast: false });
    glass.position.set(x, y, z + 0.02);
    castle.add(frame, glass);
  };

  const tower = (x, z, r, h, tone, roofH, flag) => {
    const [main, deep] = tone === 'coral' ? [PAL.coral, PAL.coralDeep] : [PAL.teal, PAL.tealDeep];
    const body = mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 28), wallMat);
    body.position.set(x, h / 2, z);
    const band = mesh(new THREE.TorusGeometry(r * 1.02, 0.12, 8, 28), lambert(PAL.coralLight));
    band.rotation.x = Math.PI / 2;
    band.position.set(x, h - 0.7, z);
    const roof = mesh(shade(hatRoof(r * 1.38, roofH), 0.82, 1.12), lambert(main, { vertexColors: true, side: THREE.DoubleSide }));
    roof.position.set(x, h, z);
    castle.add(body, band, roof);
    const beads = 26;
    for (let i = 0; i < beads; i += 1) {
      const a = (i / beads) * Math.PI * 2;
      const bead = mesh(new THREE.SphereGeometry(r * 0.15, 10, 8), lambert(deep));
      bead.position.set(x + Math.cos(a) * r * 1.34, h + 0.02, z + Math.sin(a) * r * 1.34);
      castle.add(bead);
    }
    const ball = mesh(new THREE.SphereGeometry(0.22, 12, 10), gold);
    ball.position.set(x, h + roofH + 0.1, z);
    castle.add(ball);
    if (flag) {
      const pole = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 6), plum);
      pole.position.set(x, h + roofH + 1.1, z);
      const cloth = new THREE.PlaneGeometry(1.5, 0.75, 10, 1);
      cloth.translate(0.75, 0, 0);
      const cp = cloth.attributes.position;
      for (let i = 0; i < cp.count; i += 1) cp.setY(i, cp.getY(i) * (1 - cp.getX(i) / 1.6));
      const pennant = mesh(cloth, lambert(flag, { side: THREE.DoubleSide }), { receive: false });
      pennant.position.set(x, h + roofH + 1.65, z);
      pennant.userData.rest = Float32Array.from(cp.array);
      castle.add(pole, pennant);
      flags.push(pennant);
    }
  };

  // five uneven towers
  tower(-11.2, 1.8, 1.5, 5.2, 'coral', 3.4);
  tower(11.0, 1.8, 1.5, 5.8, 'coral', 3.6);
  tower(-6.6, 0.4, 2.4, 7.4, 'teal', 5.0, PAL.goldLight);
  tower(6.4, 0.2, 2.0, 11.6, 'teal', 5.6, PAL.goldLight);
  tower(0, -0.6, 3.6, 10.2, 'coral', 7.0, PAL.coral);
  windowAt(-6.6, 4.0, 0.4 + 2.5, 0.9, 1.5);
  windowAt(6.4, 5.0, 0.2 + 2.1, 0.8, 1.4);
  windowAt(6.4, 8.2, 0.2 + 2.06, 0.8, 1.4);
  windowAt(-11.2, 2.9, 1.8 + 1.56, 0.6, 1.0);
  windowAt(11.0, 3.3, 1.8 + 1.56, 0.6, 1.0);

  // the round flower window on the keep
  const rose = new THREE.Group();
  rose.add(mesh(new THREE.CircleGeometry(1.25, 28), shadeMat, { cast: false }));
  const glass = mesh(new THREE.CircleGeometry(1.0, 28), plum, { cast: false });
  glass.position.z = 0.02;
  rose.add(glass);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const petal = mesh(new THREE.CircleGeometry(0.3, 14), lambert(PAL.wall), { cast: false });
    petal.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.04);
    rose.add(petal);
  }
  const heartDot = mesh(new THREE.CircleGeometry(0.24, 14), gold, { cast: false });
  heartDot.position.z = 0.06;
  rose.add(heartDot);
  rose.position.set(0, 7.2, -0.6 + 3.72);
  castle.add(rose);

  // the front wall with rounded battlements
  const wall = mesh(new THREE.BoxGeometry(23, 4.4, 2.2), wallMat);
  wall.position.set(0, 2.2, 3.6);
  castle.add(wall);
  for (let i = 0; i < 13; i += 1) {
    const tooth = mesh(new THREE.CapsuleGeometry(0.42, 0.5, 4, 10), wallMat);
    tooth.scale.set(1, 1, 2.2);
    tooth.position.set(-10.2 + i * 1.7, 4.75, 3.6);
    castle.add(tooth);
  }
  windowAt(-5.4, 1.5, 4.72, 0.75, 1.3);
  windowAt(5.4, 1.5, 4.72, 0.75, 1.3);

  // the gate
  const frame = mesh(new THREE.ExtrudeGeometry(archShape(4.0, 4.0), { depth: 0.3, bevelEnabled: false, curveSegments: 16 }), shadeMat);
  frame.position.set(0, 0, 4.62);
  const door = mesh(new THREE.ExtrudeGeometry(archShape(3.2, 3.5), { depth: 0.2, bevelEnabled: false, curveSegments: 16 }), lambert(PAL.wood));
  door.position.set(0, 0, 4.84);
  const split = mesh(new THREE.BoxGeometry(0.1, 3.4, 0.06), lambert(PAL.woodDeep), { cast: false });
  split.position.set(0, 1.7, 5.06);
  castle.add(frame, door, split);
  for (const side of [-1, 1]) {
    const knob = mesh(new THREE.SphereGeometry(0.13, 10, 8), gold);
    knob.position.set(side * 0.35, 1.6, 5.1);
    castle.add(knob);
  }
  const heart = mesh(new THREE.ExtrudeGeometry(heartShape(0.5), { depth: 0.16, bevelEnabled: false }), lambert(PAL.coral));
  heart.position.set(0, 4.7, 4.75);
  castle.add(heart);

  // bunting across the wall
  const tones = [PAL.coral, PAL.goldLight, PAL.teal, PAL.pink];
  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.28, 0);
  flagShape.lineTo(0.28, 0);
  flagShape.lineTo(0, -0.62);
  flagShape.closePath();
  const pennantGeo = new THREE.ShapeGeometry(flagShape);
  for (const [x0, x1] of [[-10, -2.6], [2.6, 10]]) {
    for (let i = 0; i < 9; i += 1) {
      const t = (i + 0.5) / 9;
      const flag = mesh(pennantGeo, lambert(tones[i % 4], { side: THREE.DoubleSide, emissive: tones[i % 4], emissiveIntensity: 0.35 }), { receive: false });
      flag.position.set(lerp(x0, x1, t), 3.9 - 4 * t * (1 - t) * 0.9, 4.76);
      castle.add(flag);
    }
  }

  castle.position.set(CASTLE.x, 0, CASTLE.z);
  castle.scale.setScalar(1.08);
  return { castle, flags };
}

function makeLantern() {
  const lantern = new THREE.Group();
  const plum = lambert(PAL.plum);
  const post = mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.6, 8), plum);
  post.position.y = 1.3;
  const foot = mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.2, 10), lambert(PAL.plumDeep));
  foot.position.y = 0.1;
  const glass = mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), new THREE.MeshLambertMaterial({ color: '#fff1bf', emissive: '#ffd27a', emissiveIntensity: 0.55 }));
  glass.position.y = 2.86;
  const cap = mesh(new THREE.ConeGeometry(0.42, 0.34, 4), lambert(PAL.plumDeep));
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 3.29;
  const base = mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), lambert(PAL.plumDeep));
  base.position.y = 2.58;
  lantern.add(post, foot, glass, cap, base);
  return lantern;
}

function makeBunting(width) {
  const group = new THREE.Group();
  const tones = [PAL.coral, PAL.goldLight, PAL.teal, PAL.pink, PAL.cream];
  const shape = new THREE.Shape();
  shape.moveTo(-0.15, 0);
  shape.lineTo(0.15, 0);
  shape.lineTo(0, -0.34);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const count = 15;
  const points = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    points.push(new THREE.Vector3(lerp(-width / 2, width / 2, t), -4 * t * (1 - t) * 0.8, 0));
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: PAL.plum }));
  group.add(line);
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const tone = tones[i % tones.length];
    const flag = mesh(geo, lambert(tone, { side: THREE.DoubleSide, emissive: tone, emissiveIntensity: 0.45 }), { receive: false });
    flag.position.set(lerp(-width / 2, width / 2, t), -4 * t * (1 - t) * 0.8, 0);
    flag.userData.phase = i * 0.9;
    group.add(flag);
  }
  return group;
}

function makeCart() {
  const cart = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(2.2, 0.95, 1.2), lambert(PAL.teal));
  body.position.y = 0.95;
  const stripe = mesh(new THREE.BoxGeometry(2.22, 0.16, 1.22), lambert(PAL.tealLight));
  stripe.position.y = 0.85;
  const counter = mesh(new THREE.BoxGeometry(2.5, 0.12, 1.45), lambert(PAL.wood));
  counter.position.y = 1.48;
  cart.add(body, stripe, counter);
  for (const x of [-1.05, 1.05]) {
    for (const z of [-0.6, 0.6]) {
      const pole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), lambert(PAL.wood));
      pole.position.set(x, 2.15, z);
      cart.add(pole);
    }
  }
  const awning = mesh(new THREE.BoxGeometry(2.9, 0.14, 1.9), lambert('#ffffff', { map: stripeTexture(PAL.coral, PAL.cream) }));
  awning.position.y = 2.86;
  cart.add(awning);
  for (let i = 0; i < 9; i += 1) {
    const scallop = mesh(new THREE.SphereGeometry(0.17, 12, 8), lambert(i % 2 === 0 ? PAL.coral : PAL.cream));
    scallop.scale.set(1, 0.9, 0.5);
    scallop.position.set(-1.28 + i * 0.32, 2.76, 0.95);
    cart.add(scallop);
  }
  for (const x of [-0.75, 0.75]) {
    const wheel = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), lambert(PAL.plumDeep));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.42, 0.68);
    const hub = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 12), lambert(PAL.gold));
    hub.rotation.x = Math.PI / 2;
    hub.position.set(x, 0.42, 0.7);
    cart.add(wheel, hub);
  }
  const balloons = new THREE.Group();
  [[0, 3.6, 0, PAL.goldLight], [-0.38, 3.2, 0.1, PAL.coral], [0.4, 3.3, -0.1, PAL.tealLight]].forEach(([x, y, z, tone]) => {
    const balloon = mesh(new THREE.SphereGeometry(0.34, 18, 14), new THREE.MeshPhongMaterial({ color: tone, shininess: 60, specular: '#666666' }));
    balloon.scale.y = 1.18;
    balloon.position.set(x, y, z);
    const string = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y - 0.4, z), new THREE.Vector3(0, 1.5, 0)]),
      new THREE.LineBasicMaterial({ color: PAL.plum }),
    );
    balloons.add(balloon, string);
  });
  balloons.position.set(1.25, 0, 0.5);
  cart.add(balloons);
  cart.userData.balloons = balloons;
  return cart;
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(420, 32, 20);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color('#58aee6');
  const mid = new THREE.Color('#a6d9f2');
  const low = new THREE.Color('#fdf2dc');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const h = pos.getY(i) / 420;
    if (h > 0.25) c.copy(mid).lerp(top, smooth(0.25, 0.9, h));
    else c.copy(low).lerp(mid, smooth(-0.02, 0.25, h));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

function makeCloud(random) {
  const parts = [];
  const n = 4 + Math.floor(random() * 3);
  for (let i = 0; i < n; i += 1) {
    const r = random.range(5, 9);
    const puff = new THREE.IcosahedronGeometry(r, 2);
    puff.scale(1.3, 0.72, 1);
    puff.translate((i - n / 2) * 7 + random.range(-2, 2), random.range(-1, 2), random.range(-3, 3));
    parts.push(puff);
  }
  return new THREE.Mesh(
    shade(mergeGeometries(parts), 0.86, 1.02),
    new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.42, vertexColors: true, fog: false }),
  );
}

// ---- the family ----------------------------------------------------------

async function faceTexture(url, crop) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  g.drawImage(image, (crop.cx - crop.rx) * w, (crop.cy - crop.ry) * h, crop.rx * 2 * w, crop.ry * 2 * h, 0, 0, S, S);
  // sample the skin tone from the cheeks and forehead before masking
  const sample = g.getImageData(S * 0.3, S * 0.3, S * 0.4, S * 0.35).data;
  const pixels = [];
  for (let i = 0; i < sample.length; i += 16) {
    pixels.push([sample[i], sample[i + 1], sample[i + 2], sample[i] * 0.3 + sample[i + 1] * 0.59 + sample[i + 2] * 0.11]);
  }
  pixels.sort((p, q) => q[3] - p[3]);
  const bright = pixels.slice(Math.floor(pixels.length * 0.1), Math.floor(pixels.length * 0.5));
  const sum = bright.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]);
  const n = bright.length * 255;
  const skin = new THREE.Color().setRGB(sum[0] / n, sum[1] / n, sum[2] / n, THREE.SRGBColorSpace);
  // feather the edge so the photo melts into the head
  const mask = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = mask;
  g.fillRect(0, 0, S, S);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, skin };
}

// A person stands with feet at the origin and faces -z (toward the castle).
function makePerson(cfg) {
  const mesh = (geometry, material, options = {}) => meshBase(geometry, material, { receive: false, ...options });
  const person = new THREE.Group();
  const body = new THREE.Group();
  person.add(body);
  const s = cfg.height / 1.7;
  const R = cfg.headR;
  const skinMat = lambert(cfg.skin || PAL.skin, cfg.face ? { emissive: cfg.skin, emissiveIntensity: 0.3 } : {});
  const topMat = lambert(cfg.top);
  const legLen = 0.66 * s;
  const hipY = legLen + 0.07 * s;
  const torsoLen = 0.6 * s;
  const shoulderY = hipY + torsoLen - 0.09 * s;
  const joints = { legs: [], arms: [] };

  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105 * s, hipY, 0);
    const leg = mesh(new THREE.CapsuleGeometry(0.068 * s, legLen - 0.16 * s, 6, 12), lambert(cfg.legs || cfg.skin || PAL.skin));
    leg.position.y = -legLen / 2 + 0.02;
    const shoe = mesh(new THREE.SphereGeometry(0.09 * s, 14, 10), lambert(cfg.shoes));
    shoe.scale.set(1, 0.62, 1.6);
    shoe.position.set(0, -legLen + 0.01 * s, -0.045 * s);
    hip.add(leg, shoe);
    body.add(hip);
    joints.legs.push(hip);
  }

  if (cfg.dress) {
    const top = hipY + torsoLen;
    const hem = hipY - 0.26 * s;
    const profile = [
      [0.001, top], [0.085 * s, top], [0.175 * s, top - 0.08 * s], [0.16 * s, top - 0.3 * s],
      [0.3 * s, lerp(top, hem, 0.75)], [0.37 * s, hem], [0.34 * s, hem - 0.015], [0.001, hem + 0.02],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    topMat.side = THREE.DoubleSide;
    body.add(mesh(new THREE.LatheGeometry(profile, 28), topMat));
    const trim = mesh(new THREE.TorusGeometry(0.365 * s, 0.022 * s, 8, 28), lambert(cfg.trim));
    trim.rotation.x = Math.PI / 2;
    trim.position.y = hem + 0.01;
    body.add(trim);
  } else {
    const torso = mesh(new THREE.CapsuleGeometry(0.17 * s, torsoLen - 0.3 * s, 8, 18), topMat);
    torso.scale.set(1.12, 1, 0.8);
    torso.position.y = hipY + torsoLen / 2 + 0.01;
    const hips = mesh(new THREE.SphereGeometry(0.18 * s, 16, 12), lambert(cfg.legs));
    hips.scale.set(1.1, 0.7, 0.82);
    hips.position.y = hipY + 0.04 * s;
    body.add(torso, hips);
  }

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (cfg.dress ? 0.19 : 0.215) * s, shoulderY, 0);
    const armLen = 0.5 * s;
    const sleeve = mesh(new THREE.SphereGeometry(0.075 * s, 12, 10), topMat);
    const arm = mesh(new THREE.CapsuleGeometry(0.05 * s, armLen - 0.1 * s, 6, 10), skinMat);
    arm.position.y = -armLen / 2;
    const hand = mesh(new THREE.SphereGeometry(0.062 * s, 12, 10), skinMat);
    hand.position.y = -armLen;
    shoulder.add(sleeve, arm, hand);
    shoulder.userData.side = side;
    body.add(shoulder);
    joints.arms.push(shoulder);
  }

  // head
  const head = new THREE.Group();
  head.position.y = hipY + torsoLen + R * 0.82;
  const skull = mesh(new THREE.SphereGeometry(R, 32, 24), skinMat);
  skull.scale.set(1, cfg.face ? 1.1 : 1.02, 0.98);
  head.add(skull);
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(R * 0.2, 10, 8), skinMat);
    ear.position.set(side * R * 0.97, -R * 0.02, 0);
    head.add(ear);
  }
  const hairMat = lambert(cfg.hair);
  const cap = mesh(new THREE.SphereGeometry(R * 1.07, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
  cap.scale.set(1, cfg.face ? 1.1 : 1.02, 1);
  cap.rotation.x = cfg.style === 'short' ? 0.5 : 0.42;
  head.add(cap);

  if (cfg.face) {
    const span = 1.02;
    const tall = 1.12;
    const patch = new THREE.SphereGeometry(R * 1.015, 32, 32, Math.PI * 1.5 - span, span * 2, Math.PI / 2 - tall, tall * 2);
    const faceMesh = new THREE.Mesh(patch, new THREE.MeshLambertMaterial({ map: cfg.face, emissive: '#ffffff', emissiveMap: cfg.face, emissiveIntensity: 0.42, transparent: true, depthWrite: false }));
    faceMesh.scale.set(1, 1.1, 0.98);
    faceMesh.position.y = -R * 0.04;
    faceMesh.renderOrder = 2;
    head.add(faceMesh);
  } else {
    const ink = lambert('#3b2f2a');
    for (const side of [-1, 1]) {
      const eye = mesh(new THREE.SphereGeometry(R * 0.115, 12, 10), ink, { cast: false });
      eye.scale.set(1, 1.2, 0.6);
      eye.position.set(side * R * 0.36, R * 0.06, -R * 0.9);
      const glint = mesh(new THREE.SphereGeometry(R * 0.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), { cast: false });
      glint.position.set(side * R * 0.36 + R * 0.04, R * 0.12, -R * 0.97);
      const cheek = mesh(new THREE.SphereGeometry(R * 0.19, 12, 10), lambert('#f4a7a7'), { cast: false });
      cheek.scale.set(1, 0.7, 0.3);
      cheek.position.set(side * R * 0.58, -R * 0.2, -R * 0.78);
      head.add(eye, glint, cheek);
    }
    const arc = Math.PI * 0.62;
    const smile = mesh(new THREE.TorusGeometry(R * 0.26, R * 0.035, 8, 18, arc), ink, { cast: false });
    smile.rotation.z = Math.PI + (Math.PI - arc) / 2;
    smile.position.set(0, -R * 0.1, -R * 0.93);
    head.add(smile);
  }

  if (cfg.style === 'long') {
    const drape = mesh(new THREE.SphereGeometry(R * 1.1, 24, 18), hairMat);
    drape.scale.set(1.04, 1.5, 0.8);
    drape.position.set(0, -R * 0.55, R * 0.42);
    head.add(drape);
  }
  if (cfg.style === 'pigtails') {
    for (const side of [-1, 1]) {
      const tail = mesh(new THREE.SphereGeometry(R * 0.42, 16, 12), hairMat);
      tail.scale.set(0.9, 1.2, 0.9);
      tail.position.set(side * R * 1.2, -R * 0.2, R * 0.1);
      const tie = mesh(new THREE.SphereGeometry(R * 0.15, 10, 8), lambert(PAL.coral));
      tie.position.set(side * R * 0.98, R * 0.08, R * 0.08);
      // a souvenir kitty-ear headband
      const ear = mesh(new THREE.ConeGeometry(R * 0.26, R * 0.46, 4), lambert(PAL.pink));
      ear.position.set(side * R * 0.5, R * 1.08, -R * 0.05);
      ear.rotation.z = -side * 0.3;
      head.add(tail, tie, ear);
    }
    const band = mesh(new THREE.TorusGeometry(R * 1.05, R * 0.06, 8, 24, Math.PI), lambert(PAL.pink));
    band.position.set(0, R * 0.12, -R * 0.05);
    head.add(band);
  }
  if (cfg.style === 'tuft') {
    const tuft = mesh(new THREE.ConeGeometry(R * 0.2, R * 0.5, 8), hairMat);
    tuft.position.set(0, R * 1.12, 0);
    head.add(tuft);
    for (const side of [-1, 1]) {
      const bow = mesh(new THREE.ConeGeometry(R * 0.24, R * 0.4, 8), lambert(PAL.coral));
      bow.rotation.z = side * Math.PI / 2;
      bow.position.set(R * 0.5 + side * R * 0.2, R * 0.95, -R * 0.1);
      head.add(bow);
    }
  }
  body.add(head);

  person.userData = { body, head, joints, s, cfg };
  return person;
}

function posePerson(person, phase, { walk = 1, push = false, time = 0 } = {}) {
  const { body, head, joints, s } = person.userData;
  const swing = Math.sin(phase);
  body.position.y = Math.abs(swing) * 0.045 * s * walk;
  body.rotation.z = Math.sin(phase) * 0.035 * walk;
  joints.legs[0].rotation.x = swing * 0.62 * walk;
  joints.legs[1].rotation.x = -swing * 0.62 * walk;
  joints.arms.forEach((arm, i) => {
    const sign = i === 0 ? -1 : 1;
    if (push) {
      arm.rotation.x = 1.12;
      arm.rotation.z = arm.userData.side * 0.1;
    } else {
      arm.rotation.x = sign * swing * 0.55 * walk;
      arm.rotation.z = arm.userData.side * 0.16;
    }
  });
  head.rotation.z = Math.sin(phase + 0.6) * 0.05 * walk;
  head.rotation.y = Math.sin(time * 0.7 + s * 5) * 0.18;
}

function makeStroller(baby) {
  const stroller = new THREE.Group();
  const plum = lambert(PAL.plum);
  const bowl = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    bowl.push(new THREE.Vector2(0.3 * Math.sin(t * Math.PI * 0.5) + 0.02, 0.28 * (1 - Math.cos(t * Math.PI * 0.5))));
  }
  const basket = mesh(new THREE.LatheGeometry(bowl, 24), lambert(PAL.tealLight, { side: THREE.DoubleSide }));
  basket.scale.set(1, 1.15, 1.45);
  basket.position.y = 0.42;
  const rim = mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 24), lambert(PAL.teal));
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.45, 1);
  rim.position.y = 0.74;
  const canopy = mesh(new THREE.SphereGeometry(0.36, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), lambert(PAL.coral, { side: THREE.DoubleSide }));
  canopy.rotation.x = 0.95;
  canopy.position.set(0, 0.74, 0.2);
  stroller.add(basket, rim, canopy);
  const wheels = [];
  for (const x of [-0.27, 0.27]) {
    for (const z of [-0.3, 0.32]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18), lambert(PAL.plumDeep));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.14, z);
      const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), lambert(PAL.cream));
      hub.rotation.z = Math.PI / 2;
      hub.position.set(x, 0.14, z);
      const strut = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), plum);
      strut.position.set(x * 0.85, 0.3, z * 0.9);
      stroller.add(wheel, hub, strut);
      wheels.push(wheel);
    }
  }
  for (const x of [-0.24, 0.24]) {
    const rod = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6), plum);
    rod.rotation.x = -0.75;
    rod.position.set(x, 0.92, 0.62);
    stroller.add(rod);
  }
  const bar = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 8), lambert(PAL.plumDeep));
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.19, 0.88);
  stroller.add(bar);

  baby.position.set(0, 0.2, -0.08);
  stroller.add(baby);
  stroller.userData = { wheels, baby };
  return stroller;
}

// ---- the scene -----------------------------------------------------------

export const CLIP_SECONDS = 10;

export async function createScene(canvas, options = {}) {
  const random = seeded(42);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(options.pixelRatio || 1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#d5ecf6', 55, 240);
  const camera = new THREE.PerspectiveCamera(46, canvas.width / canvas.height, 0.3, 900);

  scene.add(new THREE.HemisphereLight('#e2f3ff', '#86b873', 1.5));
  const sun = new THREE.DirectionalLight('#fff0d2', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 3;
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  scene.add(makeSky());
  scene.add(makeGround());
  scene.add(makeGrass(random));
  scene.add(makeFlowers(random));

  const bark = barkTexture();
  const kinds = ['green', 'green', 'lime', 'blossom', 'teal', 'green', 'blossom'];
  let trees = 0;
  while (trees < 96) {
    const grove = trees % 3 === 0;
    const x = grove ? random.range(-34, 34) : random.range(-62, 62);
    const z = grove ? random.range(36, 70) : random.range(-66, 56);
    const fromPath = x - pathX(z);
    const nearPath = z > -26 && fromPath > -6.5 && fromPath < (z > 34 ? 6.5 : 12);
    const nearCastle = Math.hypot(x - CASTLE.x, z - CASTLE.z) < 21;
    const inFront = Math.abs(x) < 15 && z < -8 && z > CASTLE.z;
    if (nearPath || nearCastle || inFront || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 12) continue;
    const tree = makeTree(random, random.pick(kinds), bark);
    const k = random.range(0.85, 1.45);
    tree.scale.setScalar(k);
    tree.position.set(x, heightAt(x, z) - 0.1, z);
    tree.rotation.y = random() * 6.28;
    tree.userData.sway = random() * 6.28;
    scene.add(tree);
    trees += 1;
  }
  for (let i = 0; i < 30; i += 1) {
    const z = random.range(-20, 38);
    const side = random() < 0.5 ? -1 : 1;
    if (side === 1 && z > 4 && z < 34) continue; // keep the camera's side of the path clear
    const x = pathX(z) + side * random.range(4.2, 8);
    const bush = makeBush(random);
    bush.position.set(x, heightAt(x, z) - 0.05, z);
    bush.rotation.y = random() * 6.28;
    bush.scale.setScalar(random.range(0.7, 1.2));
    scene.add(bush);
  }

  // far hills ringing the valley
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + random.range(-0.1, 0.1);
    const r = random.range(105, 150);
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), lambert(random.pick(['#8cc98a', '#9bd296', '#7dbd80'])));
    hill.scale.set(random.range(38, 64), random.range(14, 30), random.range(38, 64));
    hill.position.set(Math.cos(a) * r, -4, Math.sin(a) * r);
    scene.add(hill);
  }

  const { castle, flags } = makeCastle(stoneTexture());
  scene.add(castle);

  const buntings = [];
  for (const z of [31, 3, -5, -13]) {
    for (const side of [-1, 1]) {
      const lantern = makeLantern();
      const x = pathX(z) + side * 3.1;
      lantern.position.set(x, heightAt(x, z) - 0.03, z);
      scene.add(lantern);
    }
    if (z === 31 || z === 3 || z === -13) {
      const bunting = makeBunting(6.2);
      bunting.position.set(pathX(z), 2.62, z);
      scene.add(bunting);
      buntings.push(bunting);
    }
  }

  const cart = makeCart();
  cart.position.set(pathX(-1) + 4.3, heightAt(pathX(-1) + 4.3, -1) - 0.05, -1);
  cart.rotation.y = -Math.PI / 2 + 0.2;
  scene.add(cart);

  const clouds = [];
  for (let i = 0; i < 11; i += 1) {
    const cloud = makeCloud(random);
    const a = random() * Math.PI * 2;
    const r = random.range(150, 300);
    cloud.position.set(Math.cos(a) * r, random.range(55, 95), Math.sin(a) * r);
    cloud.rotation.y = random() * 6.28;
    cloud.userData.speed = random.range(0.6, 1.4);
    scene.add(cloud);
    clouds.push(cloud);
  }

  // the family
  let papaFace = null;
  if (options.papaFace) {
    papaFace = await faceTexture(options.papaFace, options.papaCrop || { cx: 0.485, cy: 0.5, rx: 0.3, ry: 0.375 });
  }
  const marella = makePerson({ height: 1.14, headR: 0.2, dress: true, top: PAL.goldLight, trim: PAL.coral, shoes: PAL.coral, hair: PAL.hairBrown, style: 'pigtails' });
  const mama = makePerson({ height: 1.62, headR: 0.215, dress: true, top: PAL.coral, trim: PAL.cream, shoes: PAL.plum, hair: PAL.hairDark, style: 'long' });
  const papa = makePerson({
    height: 1.78, headR: 0.245, dress: false, top: PAL.teal, legs: PAL.plum, shoes: PAL.woodDeep,
    hair: '#2a211d', style: 'short', face: papaFace && papaFace.texture, skin: papaFace ? papaFace.skin : PAL.skin,
  });
  const baby = makePerson({ height: 0.74, headR: 0.15, dress: true, top: PAL.pink, trim: PAL.cream, shoes: PAL.cream, hair: PAL.hairBrown, style: 'tuft' });
  const stroller = makeStroller(baby);
  scene.add(marella, mama, papa, stroller);

  const facing = (z) => Math.atan2(-(pathX(z - 0.5) - pathX(z + 0.5)), 1);
  const place = (object, z, offsetX = 0) => {
    object.position.set(pathX(z) + offsetX, 0, z);
    object.rotation.y = facing(z);
  };

  const target = new THREE.Vector3();
  const sunOffset = new THREE.Vector3(30, 40, 8);

  function render(t) {
    // the walk
    const lead = 22 - 1.3 * t;
    const stride = (d) => (d / 0.62) * Math.PI;
    place(marella, lead, 0.1);
    posePerson(marella, stride(1.3 * t) * 1.45, { time: t });
    place(mama, lead + 0.95, 1.2);
    posePerson(mama, stride(1.3 * t) + 1.4, { time: t });
    place(stroller, lead + 1.2, -1.15);
    place(papa, lead + 2.12, -1.15);
    posePerson(papa, stride(1.3 * t) * 0.92 + 0.5, { push: true, time: t });
    for (const wheel of stroller.userData.wheels) wheel.rotation.x = -(1.3 * t) / 0.14;
    const b = stroller.userData.baby.userData;
    b.body.position.y = Math.abs(Math.sin(t * 5)) * 0.03;
    b.joints.arms[0].rotation.set(0, 0, -(2.5 + Math.sin(t * 9) * 0.35));
    b.joints.arms[1].rotation.set(0, 0, 0.5);
    b.joints.legs[0].rotation.x = 1.3;
    b.joints.legs[1].rotation.x = 1.3;
    b.head.rotation.y = Math.sin(t * 1.6) * 0.4;

    // little motions around the world
    for (const flag of flags) {
      const pos = flag.geometry.attributes.position;
      const rest = flag.userData.rest;
      for (let i = 0; i < pos.count; i += 1) {
        const x = rest[i * 3];
        pos.setZ(i, Math.sin(x * 4.2 - t * 7) * 0.16 * x);
      }
      pos.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    }
    for (const bunting of buntings) {
      bunting.children.forEach((flag) => {
        if (flag.userData.phase !== undefined) flag.rotation.x = Math.sin(t * 3 + flag.userData.phase) * 0.35;
      });
    }
    cart.userData.balloons.rotation.z = Math.sin(t * 1.6) * 0.06;
    cart.userData.balloons.rotation.x = Math.cos(t * 1.3) * 0.05;
    scene.traverse((o) => {
      if (o.userData.sway !== undefined) o.rotation.z = Math.sin(t * 1.2 + o.userData.sway) * 0.012;
    });

    // the camera sweeps from in front of the family to behind Marella
    const u = ease(Math.min(1, Math.max(0, (t - 1.6) / 7.2)));
    const angle = lerp(3.3, 0.16, u);
    const radius = lerp(4.4, 10.5, u);
    const height = lerp(1.45, 4.4, u);
    const mx = marella.position.x;
    const mz = marella.position.z;
    const focusZ = lerp(mz + 1.9, mz, u);
    const cx = mx + Math.sin(angle) * radius;
    const cz = focusZ + Math.cos(angle) * radius;
    camera.position.set(cx, Math.max(height, heightAt(cx, cz) + 1.35), cz);
    const ahead = smooth(0.55, 1, u);
    target.set(lerp(mx - 0.35, 0, ahead * 0.7), lerp(1.25, 3.4, ahead), lerp(lerp(focusZ, mz + 0.9, u), mz - 18, ahead));
    camera.lookAt(target);

    sun.target.position.set(mx, 0, mz - 4);
    sun.position.copy(sun.target.position).add(sunOffset);
    renderer.render(scene, camera);
  }

  return { render, renderer, scene, camera };
}
