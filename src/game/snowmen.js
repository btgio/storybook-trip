// Find Cousin Snowman! Cousin has dressed up as a snowman and is hiding in
// eight places across the three parks, each time inside a little heap of
// snow with only his head peeking out. Walk up, press the button, and he
// pops out with a silly bounce and a line. If a grown-up has given Cousin a
// photo, the snowman wears Cousin's real head.
//
// He is a plain snowman (three snowballs, a carrot nose, stick arms, a hat
// and a red scarf): this game's own, not any film's.

import * as THREE from 'three';
import { headTexture, makeHeadCard } from './faces.js';
import { ANIMAL, EPCOT, ICE, MONORAIL } from './layout.js';

const SAVE = 'omft.snowmen';

// Where he hides: [id, x, z, which way he faces, the line he says, extras].
const SPOTS = [
  { id: 'cart', x: 11, z: -20.3, turn: -2.2, say: 'I was guarding the snacks! You found me!' },
  { id: 'elephants', x: 29.5, z: -106.5, turn: 0.6, say: 'The elephants never forget me. And neither do you!' },
  { id: 'mine', x: -19.6, z: -119.2, turn: 1.4, say: 'I only came for the sparkly gems!' },
  { id: 'monorail', x: MONORAIL.park.x + 4.7, z: MONORAIL.park.z - 0.4, y: 0.3, turn: Math.PI, say: 'All aboard! Next stop: warm hugs!' },
  { id: 'fountain', x: EPCOT.plaza.x + 6.8, z: EPCOT.plaza.z - 3, turn: 2.2, say: 'You found me! Ready for warm hugs!' },
  { id: 'ice', x: ICE.from.x - 2.6, z: ICE.from.z - 3.6, turn: -1.2, shades: true, say: 'Brrr-illiant! This is my kind of weather.' },
  { id: 'africa', x: ANIMAL.lands.africa.x + 4.4, z: ANIMAL.lands.africa.z + 9.5, turn: -2.6, say: "Shhh, don't tell the giraffes!" },
  { id: 'dino', x: ANIMAL.lands.dino.x + 7.9, z: ANIMAL.lands.dino.z + 12.4, turn: -0.8, say: 'A fossil? No! A snowman!' },
];
const AGAIN = ['Warm hugs!', 'You are the best finder in the whole world!', 'Hee hee! Found me again!', 'Brrr! I mean... hello!'];

function buildSnowman(shades) {
  const snowman = new THREE.Group();
  const snow = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const coal = new THREE.MeshLambertMaterial({ color: '#2f2f38' });
  const stick = new THREE.MeshLambertMaterial({ color: '#7a5234' });
  const red = new THREE.MeshLambertMaterial({ color: '#e8475c' });
  const add = (parent, mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  add(snowman, new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), snow), 0, 0.55, 0);
  add(snowman, new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), snow), 0, 1.28, 0);
  for (const y of [1.1, 1.3, 1.5]) add(snowman, new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), coal), 0, y, y === 1.3 ? 0.46 : 0.42);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = add(snowman, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 5), stick), side * 0.72, 1.5, 0);
    arm.rotation.z = -side * 1.0;
    arms.push({ arm, side });
  }
  const scarf = add(snowman, new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 16), red), 0, 1.58, 0);
  scarf.rotation.x = Math.PI / 2;
  add(snowman, new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.07), red), 0.2, 1.35, 0.3);
  // The head: a snowball with a face, swapped for Cousin's photo head when there is one.
  const head = new THREE.Group();
  head.position.y = 1.82;
  snowman.add(head);
  const face = new THREE.Group();
  head.add(face);
  add(face, new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), snow), 0, 0, 0);
  const nose = add(face, new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8), new THREE.MeshLambertMaterial({ color: '#ff8f3c' })), 0, 0, 0.45);
  nose.rotation.x = Math.PI / 2;
  for (const x of [-0.12, 0.12]) add(face, new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), coal), x, 0.1, 0.28);
  if (shades) {
    for (const x of [-0.13, 0.13]) add(face, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.05), coal), x, 0.1, 0.31);
    add(face, new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.04), coal), 0, 0.13, 0.3);
  }
  // A top hat.
  add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 14), coal), 0, 0.27, 0);
  add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 14), coal), 0, 0.46, 0);
  add(head, new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 14), red), 0, 0.33, 0);
  const card = makeHeadCard(0.95);
  card.position.set(0, 0.02, 0);
  card.visible = false;
  head.add(card);
  return { snowman, head, face, card, arms };
}

export function createSnowmen({ scene, colliders }) {
  let found = new Set();
  try {
    found = new Set(JSON.parse(localStorage.getItem(SAVE) || '[]'));
  } catch {
    found = new Set();
  }
  const moundGeo = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const moundMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const list = SPOTS.map((spot) => {
    const built = buildSnowman(spot.shades);
    const root = new THREE.Group();
    root.position.set(spot.x, spot.y || 0, spot.z);
    root.rotation.y = spot.turn;
    root.add(built.snowman);
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.scale.set(1.15, 1.25, 1.15);
    mound.castShadow = true;
    root.add(mound);
    scene.add(root);
    colliders.push({ x: spot.x, z: spot.z, r: 0.75 });
    const out = found.has(spot.id);
    mound.visible = !out;
    built.snowman.position.y = out ? 0 : -0.75;
    return { spot, root, mound, ...built, out, pop: 0 };
  });

  const parentTurn = new THREE.Quaternion();
  const facing = new THREE.Vector3();

  return {
    total: SPOTS.length,
    count: () => found.size,
    // Cousin's photo head, when a grown-up has saved one (or none: back to the snowball face).
    async setFace(saved) {
      const texture = saved ? await headTexture(saved) : null;
      for (const item of list) {
        item.card.userData.setTexture(texture); // all eight share the one picture
        item.face.visible = !texture;
      }
    },
    // One button for each hiding place.
    stops(onFind) {
      return list.map((item) => ({
        x: item.spot.x,
        z: item.spot.z,
        y: item.spot.y || 0,
        reach: 2.6,
        label: () => (item.out ? '⛄ Warm hug!' : '⛄ Who is hiding in the snow?'),
        go: () => {
          const first = !item.out;
          if (first) {
            item.out = true;
            item.mound.visible = false;
            found.add(item.spot.id);
            localStorage.setItem(SAVE, JSON.stringify([...found]));
          }
          item.pop = 1;
          onFind(item, first, first ? item.spot.say : AGAIN[Math.floor(Math.random() * AGAIN.length)]);
        },
      }));
    },
    update(dt, time, camera) {
      for (const item of list) {
        if (item.root.position.distanceToSquared(camera.position) > 45 * 45) { // not drawn until she is fairly near
          item.root.visible = false;
          continue;
        }
        item.root.visible = true;
        const { snowman } = item;
        if (item.pop > 0) {
          // Up out of the snow with a bounce and a twirl.
          item.pop = Math.max(0, item.pop - dt * 0.9);
          const p = 1 - item.pop;
          snowman.position.y = Math.abs(Math.sin(p * Math.PI * 2.5)) * 0.8 * item.pop;
          snowman.rotation.y = p * Math.PI * 4;
        } else if (item.out) {
          snowman.position.y = Math.abs(Math.sin(time * 2.2 + item.spot.x)) * 0.06;
          snowman.rotation.y = Math.sin(time * 0.9 + item.spot.z) * 0.25;
        } else {
          // Hiding: bobbing up for a peek now and then.
          snowman.position.y = -0.75 + Math.max(0, Math.sin(time * 1.3 + item.spot.x)) * 0.3;
          snowman.rotation.y = 0;
        }
        for (const { arm, side } of item.arms) arm.rotation.z = -side * (1.0 + (item.out ? Math.sin(time * 5 + side) * 0.35 : 0));
        if (item.card.visible) {
          // The photo head always turns to the camera, and shows its back when he faces away.
          item.head.getWorldQuaternion(parentTurn).invert();
          item.card.quaternion.copy(parentTurn).multiply(camera.quaternion);
          snowman.getWorldDirection(facing);
          const toward = facing.x * (camera.position.x - item.root.position.x) + facing.z * (camera.position.z - item.root.position.z);
          const far = Math.hypot(camera.position.x - item.root.position.x, camera.position.z - item.root.position.z) || 1;
          if (toward / far < -0.3) item.card.userData.showBack(true);
          else if (toward / far > -0.1) item.card.userData.showBack(false);
        }
      }
    },
    // For tests.
    list,
    reset() {
      found.clear();
      localStorage.removeItem(SAVE);
    },
  };
}
