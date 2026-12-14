// A black-and-white steamboat moored at the lake's north-east shore, with
// Mickey at the wheel as he first appeared in "Steamboat Willie" (1928), which
// is in the public domain in the United States. He is drawn only from that
// film: black and white, small black oval eyes, a long nose, no gloves and no
// big shoes. Nothing here uses a later version of him (no white gloves, no red
// shorts, no colour). See docs/DECISIONS.md D-049.
//
// The boat bobs, its paddle wheel turns, and smoke puffs from its stacks. Say
// hello and he waves, whistles a tune and blows the steam whistle.

import * as THREE from 'three';
import { mergeInside } from './bake.js';
import { LAKE } from './layout.js';

const WHITE = '#ecebe4';
const PALE = '#c9c8c0';
const GREY = '#7c7c80';
const BLACK = '#1e1e22';

const paint = (() => {
  const made = new Map();
  return (color) => {
    if (!made.has(color)) made.set(color, new THREE.MeshLambertMaterial({ color }));
    return made.get(color);
  };
})();
function part(group, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, paint(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
const ballOf = (group, color, sx, sy, sz, x, y, z) => {
  const mesh = part(group, new THREE.SphereGeometry(0.5, 14, 10), color, x, y, z);
  mesh.scale.set(sx, sy, sz);
  return mesh;
};

// Mickey as in 1928, about 1.3 m tall, facing +z. His head and his waving arm move on their own.
function makeMickey() {
  const mouse = new THREE.Group();
  const body = new THREE.Group();
  ballOf(body, BLACK, 0.5, 0.56, 0.42, 0, 0.66, 0); // body
  ballOf(body, GREY, 0.56, 0.3, 0.48, 0, 0.46, 0); // shorts
  for (const side of [-1, 1]) {
    ballOf(body, WHITE, 0.08, 0.1, 0.05, side * 0.1, 0.5, 0.23); // two buttons
    const leg = part(body, new THREE.CylinderGeometry(0.035, 0.035, 0.36, 6), BLACK, side * 0.12, 0.2, 0);
    leg.rotation.z = side * 0.08;
    ballOf(body, GREY, 0.16, 0.1, 0.26, side * 0.13, 0.04, 0.06); // plain small shoes
  }
  // The arm on the wheel.
  const left = part(body, new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), BLACK, -0.26, 0.74, 0.16);
  left.rotation.set(1.1, 0, 0.3);
  ballOf(body, BLACK, 0.1, 0.1, 0.1, -0.22, 0.66, 0.36); // a plain black hand: no glove
  // A long thin tail.
  const tail = part(body, new THREE.CylinderGeometry(0.015, 0.02, 0.7, 5), BLACK, 0, 0.5, -0.4);
  tail.rotation.x = -1.0;
  mouse.add(mergeInside(body, [], true));

  const head = new THREE.Group();
  head.position.y = 1.04;
  ballOf(head, BLACK, 0.46, 0.44, 0.44, 0, 0, 0);
  ballOf(head, PALE, 0.34, 0.3, 0.2, 0, -0.04, 0.16); // the pale face
  const snout = ballOf(head, PALE, 0.2, 0.17, 0.36, 0, -0.06, 0.32); // a long nose...
  snout.rotation.x = 0.2;
  ballOf(head, BLACK, 0.1, 0.08, 0.08, 0, -0.04, 0.5); // ...with a black tip
  for (const side of [-1, 1]) {
    ballOf(head, BLACK, 0.06, 0.12, 0.04, side * 0.07, 0.06, 0.25); // small black oval eyes
    const ear = part(head, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), BLACK, side * 0.22, 0.24, -0.02);
    ear.rotation.x = Math.PI / 2;
  }
  const face = mergeInside(head, [], true);
  mouse.add(face);

  const limb = new THREE.Group(); // the arm that waves
  part(limb, new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), BLACK, 0, 0.2, 0);
  ballOf(limb, BLACK, 0.1, 0.1, 0.1, 0, 0.43, 0);
  const arm = mergeInside(limb, [], true);
  arm.position.set(0.25, 0.82, 0.02);
  mouse.add(arm);
  mouse.userData = { head: face, arm };
  return mouse;
}

// Minnie, also as she was in 1928: black and white, a pale face, a long nose,
// small black eyes with lashes, a little hat with a flower, a short frilly
// skirt with pantaloons underneath, plain black hands and plain shoes.
function makeMinnie() {
  const mouse = new THREE.Group();
  const body = new THREE.Group();
  ballOf(body, BLACK, 0.44, 0.5, 0.38, 0, 0.7, 0); // body
  const skirt = part(body, new THREE.CylinderGeometry(0.16, 0.36, 0.32, 14), WHITE, 0, 0.5, 0); // a short frilly skirt
  skirt.scale.z = 0.9;
  part(body, new THREE.TorusGeometry(0.35, 0.04, 6, 16), GREY, 0, 0.35, 0).rotation.x = Math.PI / 2; // its frill
  for (const side of [-1, 1]) {
    part(body, new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8), WHITE, side * 0.11, 0.3, 0); // pantaloons
    const leg = part(body, new THREE.CylinderGeometry(0.033, 0.033, 0.28, 6), BLACK, side * 0.11, 0.14, 0);
    leg.rotation.z = side * 0.06;
    ballOf(body, GREY, 0.14, 0.09, 0.22, side * 0.12, 0.03, 0.05); // plain shoes
  }
  const left = part(body, new THREE.CylinderGeometry(0.028, 0.028, 0.38, 6), BLACK, -0.24, 0.72, 0.05);
  left.rotation.z = -0.5;
  ballOf(body, BLACK, 0.09, 0.09, 0.09, -0.36, 0.56, 0.06);
  const tail = part(body, new THREE.CylinderGeometry(0.014, 0.018, 0.6, 5), BLACK, 0, 0.5, -0.36);
  tail.rotation.x = -1.1;
  mouse.add(mergeInside(body, [], true));

  const head = new THREE.Group();
  head.position.y = 1.06;
  ballOf(head, BLACK, 0.42, 0.4, 0.4, 0, 0, 0);
  ballOf(head, PALE, 0.31, 0.27, 0.18, 0, -0.04, 0.15);
  const snout = ballOf(head, PALE, 0.18, 0.15, 0.32, 0, -0.06, 0.29);
  snout.rotation.x = 0.2;
  ballOf(head, BLACK, 0.09, 0.07, 0.07, 0, -0.04, 0.45);
  for (const side of [-1, 1]) {
    ballOf(head, BLACK, 0.055, 0.11, 0.04, side * 0.065, 0.06, 0.23);
    const lash = part(head, new THREE.BoxGeometry(0.07, 0.012, 0.012), BLACK, side * 0.1, 0.13, 0.22); // eyelashes
    lash.rotation.z = side * 0.5;
    const ear = part(head, new THREE.CylinderGeometry(0.155, 0.155, 0.04, 20), BLACK, side * 0.2, 0.22, -0.02);
    ear.rotation.x = Math.PI / 2;
  }
  // A little hat with a flower standing up on top.
  part(head, new THREE.CylinderGeometry(0.13, 0.15, 0.1, 12), GREY, 0, 0.22, 0.04);
  part(head, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), BLACK, 0, 0.36, 0.04);
  ballOf(head, WHITE, 0.1, 0.07, 0.1, 0, 0.48, 0.04);
  const face = mergeInside(head, [], true);
  mouse.add(face);
  const limb = new THREE.Group();
  part(limb, new THREE.CylinderGeometry(0.028, 0.028, 0.38, 6), BLACK, 0, 0.18, 0);
  ballOf(limb, BLACK, 0.09, 0.09, 0.09, 0, 0.39, 0);
  const arm = mergeInside(limb, [], true);
  arm.position.set(0.23, 0.82, 0.02);
  mouse.add(arm);
  mouse.userData = { head: face, arm };
  return mouse;
}

export function createSteamboat({ scene, colliders }) {
  // Moored bow-in to the north-east shore, clear of the pier and the star cannon's line of fire.
  const out = new THREE.Vector2(11, -12.2).normalize();
  const middle = { x: LAKE.x + out.x * 11, z: LAKE.z + out.y * 11 };
  const turn = Math.atan2(out.x, out.y);
  const boat = new THREE.Group();
  boat.position.set(middle.x, 0, middle.z);
  boat.rotation.y = turn;
  scene.add(boat);

  // ---- the hull, cabin, upper deck, pilot house and stacks (one still piece) ----
  const still = new THREE.Group();
  part(still, new THREE.BoxGeometry(2.6, 0.9, 4.8), WHITE, 0, 0.2, -0.3);
  const bow = part(still, new THREE.BoxGeometry(1.84, 0.9, 1.84), WHITE, 0, 0.2, 2.1);
  bow.rotation.y = Math.PI / 4;
  part(still, new THREE.BoxGeometry(2.7, 0.14, 4.9), BLACK, 0, 0.66, -0.3); // the rub rail
  part(still, new THREE.BoxGeometry(2.4, 0.08, 4.6), PALE, 0, 0.7, -0.3); // the main deck
  part(still, new THREE.BoxGeometry(2.1, 1.1, 3.2), WHITE, 0, 1.3, -0.7); // the cabin
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) part(still, new THREE.BoxGeometry(0.04, 0.38, 0.4), BLACK, side * 1.06, 1.38, -1.9 + i * 0.8);
  }
  part(still, new THREE.BoxGeometry(2.5, 0.1, 3.8), PALE, 0, 1.9, -0.5); // the upper deck
  for (const side of [-1, 1]) part(still, new THREE.BoxGeometry(0.06, 0.3, 3.8), BLACK, side * 1.22, 2.08, -0.5); // its rails
  // The pilot house: four posts and a roof, open at the front.
  // (tall enough that his ears clear the roof)
  for (const [x, z] of [[-0.72, 0], [0.72, 0], [-0.72, 1.35], [0.72, 1.35]]) part(still, new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), BLACK, x, 2.95, z);
  part(still, new THREE.BoxGeometry(1.7, 0.1, 1.6), BLACK, 0, 3.97, 0.68);
  part(still, new THREE.BoxGeometry(1.5, 0.7, 0.06), WHITE, 0, 2.3, 0.02); // its back wall, low
  // Two tall stacks with crowned tops.
  for (const side of [-1, 1]) {
    part(still, new THREE.CylinderGeometry(0.18, 0.2, 2.5, 12), BLACK, side * 0.5, 3.15, -1.15);
    part(still, new THREE.CylinderGeometry(0.3, 0.18, 0.3, 12), BLACK, side * 0.5, 4.5, -1.15);
  }
  // The housing over the paddle wheel at the stern.
  part(still, new THREE.BoxGeometry(2.5, 0.14, 1.5), BLACK, 0, 1.48, -3.45);
  still.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  boat.add(mergeInside(still, [], true));

  // ---- the moving parts: the paddle wheel, the ship's wheel, and Mickey ----
  const blades = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const blade = part(blades, new THREE.BoxGeometry(2.2, 0.06, 0.5), i % 2 ? WHITE : GREY, 0, 0, 0);
    blade.rotation.x = (i / 8) * Math.PI;
  }
  for (const side of [-1, 1]) {
    const rim = part(blades, new THREE.TorusGeometry(0.62, 0.05, 6, 20), BLACK, side * 1.05, 0, 0);
    rim.rotation.y = Math.PI / 2;
  }
  const paddle = mergeInside(blades, [], true); // each moving part is drawn as one piece
  paddle.position.set(0, 0.55, -3.45);
  boat.add(paddle);
  const spokes = new THREE.Group();
  part(spokes, new THREE.TorusGeometry(0.34, 0.035, 6, 20), BLACK, 0, 0, 0);
  for (let i = 0; i < 4; i += 1) part(spokes, new THREE.BoxGeometry(0.03, 0.8, 0.03), BLACK, 0, 0, 0).rotation.z = (i / 4) * Math.PI;
  const wheel = mergeInside(spokes, [], true);
  wheel.position.set(0, 2.55, 1.2);
  boat.add(wheel);
  const mickey = makeMickey();
  mickey.position.set(0, 1.95, 0.45);
  boat.add(mickey);
  // Minnie waves from the bow, on the main deck.
  const minnie = makeMinnie();
  minnie.position.set(0.35, 0.74, 1.75);
  minnie.rotation.y = 0.3;
  boat.add(minnie);

  // ---- smoke from the stacks ----
  const PUFFS = 12;
  const puffs = [];
  for (let i = 0; i < PUFFS; i += 1) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshLambertMaterial({ color: '#e4e4e0', transparent: true, opacity: 0, depthWrite: false }));
    puff.visible = false;
    boat.add(puff);
    puffs.push({ mesh: puff, age: 99, side: i % 2 ? 1 : -1 });
  }
  let next = 0;
  const puffOut = (big) => {
    const puff = puffs[next];
    next = (next + 1) % PUFFS;
    puff.age = 0;
    puff.big = big;
    puff.mesh.visible = true;
    puff.mesh.position.set(puff.side * 0.5, 4.7, -1.15);
  };

  // Keep walkers off the boat when they wade in.
  for (const along of [-2.6, -0.6, 1.4]) colliders.push({ x: middle.x + out.x * along, z: middle.z + out.y * along, r: 1.45 });

  const shore = { x: LAKE.x + out.x * 16.6, z: LAKE.z + out.y * 16.6 };
  const state = { greet: 0, puff: 0, look: 0 };
  return {
    // Where the button to meet him appears.
    stop: shore,
    greet(audio) {
      state.greet = 3.2;
      audio.steamWhistle();
      setTimeout(() => audio.whistle(), 1400);
      for (let i = 0; i < 6; i += 1) setTimeout(() => puffOut(true), i * 160);
    },
    update(dt, time, camera) {
      // Nothing to do when she is far away (or in another park).
      const near = boat.position.distanceToSquared(camera.position) < 110 * 110;
      boat.visible = near;
      if (!near) return;
      boat.position.y = Math.sin(time * 1.3) * 0.05;
      boat.rotation.z = Math.sin(time * 0.9) * 0.015;
      paddle.rotation.x -= dt * 0.6;
      state.greet = Math.max(0, state.greet - dt);
      const happy = state.greet > 0;
      // He sways in time as he whistles, and turns the wheel a little now and then.
      const { head, arm } = mickey.userData;
      head.rotation.z = Math.sin(time * (happy ? 7 : 2.2)) * (happy ? 0.22 : 0.08);
      head.rotation.y = happy ? 0.35 : Math.sin(time * 0.4) * 0.2;
      mickey.rotation.y = happy ? Math.sin(time * 3) * 0.12 : 0;
      arm.rotation.set(happy ? 0 : 1.9, 0, happy ? -0.4 + Math.sin(time * 12) * 0.4 : 0); // waving, or a hand on the wheel
      // Minnie sways along, and waves back when they say hello.
      minnie.userData.head.rotation.z = Math.sin(time * (happy ? 7 : 1.8) + 1) * (happy ? 0.2 : 0.07);
      minnie.userData.arm.rotation.set(0, 0, -0.5 + Math.sin(time * (happy ? 11 : 1.5)) * (happy ? 0.45 : 0.1));
      minnie.position.y = 0.74 + (happy ? Math.abs(Math.sin(time * 7)) * 0.08 : 0);
      wheel.rotation.z = Math.sin(time * 0.5) * 0.4;
      state.puff -= dt;
      if (state.puff <= 0) {
        state.puff = happy ? 0.25 : 1.6;
        puffOut(false);
      }
      for (const puff of puffs) {
        if (puff.age > 3.5) {
          puff.mesh.visible = false;
          continue;
        }
        puff.age += dt;
        const k = puff.age / 3.5;
        puff.mesh.position.y += dt * (puff.big ? 1.6 : 1.0);
        puff.mesh.position.z -= dt * 0.5; // drifting back on the breeze
        puff.mesh.scale.setScalar((puff.big ? 1.4 : 0.9) * (0.6 + k * 1.8));
        puff.mesh.material.opacity = 0.75 * (1 - k);
      }
    },
  };
}
