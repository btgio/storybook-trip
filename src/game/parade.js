// The Storybook Parade: floats and marching dinosaurs that roll down Main
// Street from the castle to the gate, with music, lights and stars to catch.
// The centrepieces are public-domain models (Quaternius); the float bases
// are built here.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { makeGlow } from './glow.js';

const FROM = -13; // where Main Street meets the square by the castle
const TO = 61; // the park gate
const SPEED = 1.9; // metres a second: a stroll, so she can walk alongside
const GAP = 10.5; // between one unit and the next
const BULB_TONES = [[1, 0.85, 0.4], [1, 0.45, 0.7], [0.45, 0.85, 1], [0.7, 0.55, 1]];

// A wheeled float base with a scalloped skirt, a rim of lights and balloons.
function makeBase(tone, trim) {
  const group = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 6.2), new THREE.MeshLambertMaterial({ color: tone }));
  deck.position.y = 0.85;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.62, 6.35), new THREE.MeshLambertMaterial({ color: trim }));
  skirt.position.y = 0.36;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 6.4), new THREE.MeshLambertMaterial({ color: '#fff6dc' }));
  rim.position.y = 1.12;
  group.add(deck, skirt, rim);
  const scallop = new THREE.CircleGeometry(0.34, 12, Math.PI, Math.PI);
  const white = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      const drop = new THREE.Mesh(scallop, white);
      drop.position.set(side * 1.885, 0.68, -2.8 + i * 0.7);
      drop.rotation.y = side * Math.PI / 2;
      group.add(drop);
    }
  }
  // A rim of fairy lights.
  const spots = [];
  for (let i = 0; i < 10; i += 1) spots.push([-1.85, -2.9 + i * 0.645], [1.85, -2.9 + i * 0.645]);
  for (let i = 0; i < 5; i += 1) spots.push([-1.5 + i * 0.75, 3.15], [-1.5 + i * 0.75, -3.15]);
  const glow = makeGlow(spots.length, { twinkle: 0.7, speed: 5, strength: 1.2, solid: true });
  spots.forEach(([x, z], i) => {
    const t = BULB_TONES[i % BULB_TONES.length];
    glow.position.setXYZ(i, x, 1.24, z);
    glow.color.setXYZ(i, t[0], t[1], t[2]);
    glow.size.setX(i, 0.34);
    glow.phase.setX(i, (i * 0.37) % 1);
  });
  group.add(glow.points);
  // Balloons on the back corners.
  const ball = new THREE.SphereGeometry(0.42, 14, 10);
  const string = new THREE.CylinderGeometry(0.015, 0.015, 1.6, 4);
  const stringMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const tones = ['#ff5fa2', '#35c4e8', '#ffb300', '#b05cff', '#58c98a'];
  group.userData.balloons = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const balloon = new THREE.Mesh(ball, new THREE.MeshPhongMaterial({ color: tones[(i + (side > 0 ? 2 : 0)) % tones.length], shininess: 70 }));
      balloon.scale.y = 1.2;
      balloon.position.set(side * (1.45 + i * 0.12), 3.2 + i * 0.5, -2.7 - i * 0.2);
      const line = new THREE.Mesh(string, stringMat);
      line.position.set(balloon.position.x, balloon.position.y - 1.1, balloon.position.z);
      group.add(balloon, line);
      group.userData.balloons.push(balloon);
    }
  }
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}

export async function createParade(scene, loader, base) {
  const load = async (path) => {
    try {
      return await loader.loadAsync(`${base}/kit/${path}.glb`);
    } catch {
      return null;
    }
  };
  const [shipFile, rocketFile, chestFile, gemFile, planetFile, stegoFile, paraFile] = await Promise.all(
    ['pirate/Ship_Small', 'space/Spaceship_FinnTheFrog', 'pirate/Prop_Chest_Gold', 'pirate/Gem_Pink', 'space/Planet_1', 'dino/Stegosaurus', 'dino/Parasaurolophus'].map(load),
  );
  const prop = (file, scale, x, y, z, turn = 0) => {
    if (!file) return new THREE.Group();
    const object = file.scene.clone(true);
    object.scale.setScalar(scale);
    object.position.set(x, y, z);
    object.rotation.y = turn;
    object.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    return object;
  };
  const mixers = [];
  // A dinosaur who walks in the parade, repainted in a party colour.
  const walker = (file, height, colors) => {
    const group = new THREE.Group();
    if (!file) return group;
    const model = SkeletonUtils.clone(file.scene);
    const names = [...new Set(file.parser.json.materials.map((m) => m.name))];
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
      const paint = (material) => new THREE.MeshLambertMaterial({ color: colors[names.indexOf(material.name) % colors.length] || colors[0] });
      o.material = Array.isArray(o.material) ? o.material.map(paint) : paint(o.material);
    });
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(height / (box.max.y - box.min.y));
    const mixer = new THREE.AnimationMixer(model);
    const walk = file.animations.find((c) => /walk/i.test(c.name));
    if (walk) mixer.clipAction(walk).play();
    mixers.push(mixer);
    group.add(model);
    return group;
  };

  const units = [];
  // `wide` is how much road the unit takes up: she is nudged aside rather than walked through.
  const AWAY = 1e6;
  const add = (object, spin = null, wide = 2.2) => {
    object.visible = false;
    scene.add(object);
    const blocks = [{ x: AWAY, z: 0, r: wide }, { x: AWAY, z: 0, r: wide }];
    units.push({ object, spin, blocks, z: 0, done: true, bob: Math.random() * 6 });
  };

  // 1. The leader: a tall dinosaur in party colours.
  add(walker(paraFile, 3.1, ['#ff8fc0', '#ffd0e4', '#fff3c4', '#b05cff']), null, 1.1);
  // 2. The pirate float.
  {
    const float = makeBase('#3f9ad0', '#ffd24a');
    float.add(prop(shipFile, 1.15, 0.2, 1.1, 0.2, Math.PI / 2));
    float.add(prop(chestFile, 0.8, 0, 1.1, 2.4, 0));
    add(float);
  }
  // 3. Two little stegosauruses side by side.
  {
    const pair = new THREE.Group();
    const left = walker(stegoFile, 1.9, ['#7fd6c2', '#fff0cf', '#ffb45a']);
    const right = walker(stegoFile, 1.9, ['#c9a2f5', '#fff0cf', '#ff9ec4']);
    left.position.x = -1.5;
    right.position.set(1.5, 0, -1.2);
    pair.add(left, right);
    add(pair, null, 2.4);
  }
  // 4. The star-ship float, with a planet that turns.
  {
    const float = makeBase('#7a5cd6', '#ff9ecb');
    const rocket = prop(rocketFile, 0.4, 0, 2.6, 0.4, 0);
    rocket.rotation.x = -0.35;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.5, 10), new THREE.MeshLambertMaterial({ color: '#e9e4f7' }));
    stand.position.set(0, 1.85, 0.2);
    const planet = prop(planetFile, 0.55, 0, 2.5, -2.1, 0);
    float.add(rocket, stand, planet);
    add(float, planet);
  }
  // 5. The treasure float: a heap of gold and gems that turn in the light.
  {
    const float = makeBase('#e85d8f', '#fff6dc');
    float.add(prop(chestFile, 1.7, 0, 1.1, 0, 0));
    const gems = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      gems.add(prop(gemFile, 1.5, Math.cos(a) * 1.25, 0.2 * (i % 2), Math.sin(a) * 1.25, a));
    }
    gems.position.set(0, 3.9, 0);
    float.add(gems);
    add(float, gems);
  }

  const state = { on: false, caught: 0, tossTimer: 0, time: 0 };

  return {
    units,
    blocks: () => units.flatMap((unit) => unit.blocks),
    isOn: () => state.on,
    // Tests only: roll everything forward by this many seconds.
    advance(seconds) {
      for (const unit of units) unit.z += SPEED * seconds;
    },
    caught: () => state.caught,
    start() {
      if (state.on) return false;
      Object.assign(state, { on: true, caught: 0, tossTimer: 1, time: 0 });
      units.forEach((unit, i) => {
        unit.z = FROM - i * GAP;
        unit.done = false;
        unit.object.visible = false;
        unit.object.scale.setScalar(1);
      });
      return true;
    },
    // `hero` is { x, z }. Returns what happened this frame so the game can
    // react: { ended, toss: { x, y, z } | null }.
    update(dt, hero, wand) {
      if (!state.on) return null;
      state.time += dt;
      let left = 0;
      let nearest = null;
      let nearestGap = 9;
      for (const unit of units) {
        if (unit.done) continue;
        unit.z += SPEED * dt;
        const object = unit.object;
        // They grow out of a puff of sparkles by the castle and shrink away at the gate.
        const grow = Math.min(1, Math.max(0, (unit.z - FROM) / 3));
        const shrink = Math.min(1, Math.max(0, (TO - unit.z) / 3));
        object.visible = grow > 0;
        object.scale.setScalar(Math.max(0.001, Math.min(grow, shrink)));
        object.position.set(0, Math.abs(Math.sin(state.time * 3 + unit.bob)) * 0.05, unit.z);
        if (unit.spin) unit.spin.rotation.y += dt * 1.2;
        if (object.userData.balloons) object.userData.balloons.forEach((b, i) => (b.position.x += Math.sin(state.time * 2 + i) * 0.002));
        const solid = object.visible && unit.z < TO - 2;
        unit.blocks[0].x = solid ? 0 : AWAY;
        unit.blocks[1].x = solid ? 0 : AWAY;
        unit.blocks[0].z = unit.z + 1.5;
        unit.blocks[1].z = unit.z - 1.5;
        if (unit.z >= TO) {
          unit.done = true;
          object.visible = false;
          continue;
        }
        left += 1;
        const gap = Math.hypot(hero.x, hero.z - unit.z);
        if (object.visible && gap < nearestGap) {
          nearestGap = gap;
          nearest = unit;
        }
      }
      for (const mixer of mixers) mixer.update(dt);
      // Floats toss a star to her every so often while she is close; the wand brings one at once.
      let toss = null;
      state.tossTimer -= dt;
      if (nearest && (state.tossTimer <= 0 || wand)) {
        state.tossTimer = 1.3;
        state.caught += 1;
        toss = { x: 0, y: 2.4, z: nearest.z };
      }
      if (left === 0) {
        state.on = false;
        return { ended: true, toss };
      }
      return { ended: false, toss };
    },
  };
}
