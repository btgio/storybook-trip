// Jungle River: a little launch that sails a loop of river south-west of
// Adventureland. Steer left and right to float over the water lilies, and
// wave the wand at the baby dinosaurs on the banks to say hello.
//
// Three levels; every ride earns a medal. The river is shallow enough to
// wade in when no ride is running. The dinosaurs are public-domain models
// (Quaternius); everything else is built here.
// See carousel.js for what a ride must provide.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { RIVER } from '../layout.js';
import { rideMarker } from '../shapes.js';
import { levelKeeper } from './levels.js';

const LEVELS = [
  { name: 'Lazy River', icon: '🌴', laps: 2, speed: 3.2, spacing: 7, weave: 0.55 },
  { name: 'Lily Rapids', icon: '🌊', laps: 3, speed: 4.2, spacing: 5.6, weave: 1.25 },
  { name: 'Firefly Night', icon: '🌙', laps: 3, speed: 4.8, spacing: 4.8, weave: 1.9, night: true },
];
const MAX_LILIES = 20;
const REACH = 1.5; // how far the boat can steer either side of midstream
// The friends on the banks: model, height, coat, and which bank (1 = outer).
const ANIMALS = [
  { file: 'Triceratops', height: 1.7, bank: 1, coat: { Purple: '#b98cff', LightBrown: '#fff0d8', Brown: '#8a63d6' } },
  { file: 'Parasaurolophus', height: 2.5, bank: -1, coat: { Green: '#5fd0a8', LightGreen: '#c9f5d6', LightYellow: '#fff3b0', Red: '#ff8f7a' } },
  { file: 'Stegosaurus', height: 1.9, bank: 1, coat: { DarkBrown: '#ff9f5a', LightBrown: '#ffe9c4', Brown: '#ffc24a' } },
  { file: 'Triceratops', height: 1.4, bank: -1, coat: { Purple: '#ff8fb8', LightBrown: '#fff0e4', Brown: '#e0679a' } },
  { file: 'Parasaurolophus', height: 2.2, bank: 1, coat: { Green: '#6ab8ff', LightGreen: '#d6ecff', LightYellow: '#fff3b0', Red: '#ffd24a' } },
  { file: 'Stegosaurus', height: 1.6, bank: -1, coat: { DarkBrown: '#7fd66a', LightBrown: '#f0ffd8', Brown: '#b9ec7a' } },
];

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
  g.fillStyle = '#35b4dc';
  g.fillRect(0, 0, 128, 128);
  const random = seeded(5);
  g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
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

function makeBoat() {
  const boat = new THREE.Group();
  const outline = (grow, backwards = false) => {
    const shape = new THREE.Shape();
    const points = [[-1.15, -2.6], [1.15, -2.6], [1.3, 0.4], [0.85, 2.1], [0, 3.1], [-0.85, 2.1], [-1.3, 0.4]];
    if (backwards) points.reverse(); // a hole must wind the other way to its outline, or its walls face inside out
    points.forEach(([x, z], i) => {
      if (i === 0) shape.moveTo(x * grow, -z * grow);
      else shape.lineTo(x * grow, -z * grow);
    });
    shape.closePath();
    return shape;
  };
  // The hull: a wall round the outside, a floor inside, and a cream rim on top.
  const wall = outline(1);
  wall.holes.push(outline(0.86, true));
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.95, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: '#e2574c' }));
  hull.rotation.x = -Math.PI / 2;
  hull.position.y = -0.15;
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.1, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: '#fff3dc' }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.8;
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(outline(0.9)), new THREE.MeshLambertMaterial({ color: '#c79a66' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.3;
  boat.add(hull, rim, floor);
  // Two bench seats.
  const wood = new THREE.MeshLambertMaterial({ color: '#a86a3e' });
  for (const z of [0.55, -1.15]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.5), wood);
    bench.position.set(0, 0.52, z - 0.35);
    boat.add(bench);
  }
  // A lantern and a pennant on the bow (nothing tall at the stern, where it would hide the family).
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), wood);
  pole.position.set(0, 1.8, 2.6);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe08a' }));
  lamp.position.set(0, 2.9, 2.6);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 3), new THREE.MeshLambertMaterial({ color: '#ffd24a', side: THREE.DoubleSide }));
  flag.scale.z = 0.08;
  flag.rotation.z = Math.PI / 2;
  flag.position.set(-0.45, 2.3, 2.6);
  // A ring of bright bumpers along each side.
  const tones = ['#35c4e8', '#ffd24a', '#58c98a'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 8, 14), new THREE.MeshLambertMaterial({ color: tones[i] }));
      bumper.rotation.y = Math.PI / 2;
      bumper.position.set(side * 1.3, 0.5, -1.7 + i * 1.3);
      boat.add(bumper);
    }
  }
  boat.add(pole, lamp, flag);
  boat.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(boat);
}

export function createJungle({ scene, world, loader, models }) {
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
  const sand = ribbon(frame, length, RIVER.half + 1.5, 0.035, new THREE.MeshLambertMaterial({ color: '#ecd9a0' }));
  const waterMap = rippleTexture();
  const water = ribbon(frame, length, RIVER.half, 0.075, new THREE.MeshPhongMaterial({ map: waterMap, shininess: 50, specular: '#2f5a6a', transparent: true, opacity: 0.93 }) /* a soft shine: a mirror-bright one glares into the camera, which rides low here */);
  scene.add(sand, water);

  // Wading: how deep the river is at a point (it is a paddle, never a swim).
  const samples = [];
  for (let s = 0; s < length; s += 1) {
    frame(s, f);
    samples.push([f.position.x, f.position.z]);
  }
  if (world.waters) {
    world.waters.push((x, z) => {
      if (Math.hypot(x - RIVER.x, z - RIVER.z) > 22) return 0;
      let nearest = Infinity;
      for (const [px, pz] of samples) nearest = Math.min(nearest, Math.hypot(x - px, z - pz));
      const within = RIVER.half - 0.3 - nearest;
      return within <= 0 ? 0 : Math.min(1, within / 1.2) * 0.4;
    });
  }

  // ---- the dock and gate, on the bank nearest Adventureland ----
  let home = 0;
  {
    let best = Infinity;
    for (let s = 0; s < length; s += 0.5) {
      frame(s, f);
      const d = Math.hypot(f.position.x + 58, f.position.z - 5);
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
  const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshLambertMaterial({ color: '#58b85a' }), reedSpots.length * 3);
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
  const padMat = new THREE.MeshLambertMaterial({ color: '#4cc46a', side: THREE.DoubleSide });
  const petalGeo = new THREE.OctahedronGeometry(0.3, 0);
  const petalMats = ['#ff8fc0', '#ffffff', '#ffd24a'].map((color) => new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.35, shininess: 60, flatShading: true }));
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
    lilyGlow.color.setXYZ(i, 1, 0.75, 0.85);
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

  // ---- the baby dinosaurs on the banks ----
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
  // The models arrive a moment after the park opens; until then the banks are simply empty.
  (async () => {
    const files = {};
    for (const animal of animals) {
      try {
        files[animal.kind.file] = files[animal.kind.file] || (await loader.loadAsync(`${models}/kit/dino/${animal.kind.file}.glb`));
      } catch {
        continue;
      }
      const gltf = files[animal.kind.file];
      const model = SkeletonUtils.clone(gltf.scene);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false;
        const paint = (material) => new THREE.MeshLambertMaterial({ color: animal.kind.coat[material.name] || '#ffffff' });
        o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
      });
      const box = new THREE.Box3().setFromObject(model);
      model.scale.setScalar(animal.kind.height / (box.max.y - box.min.y));
      animal.root.add(model);
      animal.model = model;
      animal.mixer = new THREE.AnimationMixer(model);
      const idle = gltf.animations.find((c) => /idle/i.test(c.name));
      if (idle) animal.mixer.clipAction(idle).play();
      animal.mixer.update(animals.indexOf(animal) * 0.7); // so they do not all breathe in step
    }
  })();

  const keeper = levelKeeper('omft.jungle', LEVELS, { goldAt: 0.75, silverAt: 0.4, unit: 'lilies and hellos', goldenNote: 'Gold on every level!' });
  const state = { s: home, across: 0, speed: 0, steer: 0, points: 0, possible: 1, travelled: 0, done: false, auto: false, caught: 0, flow: 0 };
  const moor = outer * 1.2; // tied up beside the dock

  function placeBoat(t, across, steer) {
    frame(state.s, f);
    boat.position.set(f.position.x + f.right.x * across, 0.12 + Math.sin(t * 2.1) * 0.04, f.position.z + f.right.z * across);
    boat.rotation.set(Math.sin(t * 1.3) * 0.02, Math.atan2(f.forward.x, f.forward.z) - steer * 0.22, -steer * 0.07 + Math.sin(t * 1.7) * 0.02);
  }
  placeBoat(0, moor, 0);

  // Lays the lilies out for a level and wakes every dinosaur. Returns the points one whole ride holds.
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
  const pink = new THREE.Color('#ff7fa8');

  return {
    id: 'jungle',
    name: 'Jungle River',
    icon: '🛶',
    gate,
    exit: { x: gate.x + out.x * 1.6, z: gate.z + out.z * 1.6, yaw: Math.atan2(-out.x, -out.z) },
    seconds: 150, // a safety net; the ride really ends after its laps
    hint: 'Steer over the water lilies, and wave your wand to say hello to the dinosaurs!',
    score: () => `🌸 ${state.points}`,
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
      // The dinosaurs are only drawn (and only breathe) when she is near enough to see them.
      const her = ctx && ctx.people && ctx.people[0] ? ctx.people[0].root.position : null;
      const near = isRiding || !her || Math.hypot(her.x - RIVER.x, her.z - RIVER.z) < 75;
      // The river flows, the boat bobs at its mooring, and the dinosaurs breathe.
      state.flow += dt * 0.12;
      waterMap.offset.y = -state.flow;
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
        seat.set(side, 0.68 - 0.42 * s, along).applyQuaternion(boat.quaternion).add(boat.position);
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
