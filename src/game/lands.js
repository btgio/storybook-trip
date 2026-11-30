// Dressing the lands around the hub. Each land is a clearing with a few
// buildings and its own flavour. All original arrangements: pack pieces plus
// simple shapes made here.

import * as THREE from 'three';
import { mergeInside } from './bake.js';
import { LANDS } from './layout.js';

// tools = { scene, put, solid, random, gold, shared, bulbs, bulbTones,
//           lampSpots, animated, lightString, balloonBunch }
export async function dressLands(tools) {
  const { scene, put, solid, random, gold, shared, bulbs, bulbTones, lampSpots, animated, lightString, balloonBunch, batch } = tools;

  // Put a piece at an angle and distance from a land's middle, facing the middle.
  const around = async (land, name, angle, distance, scale, radius, { folder = 'hex', face = true, options } = {}) => {
    const x = land.x + Math.cos(angle) * distance;
    const z = land.z + Math.sin(angle) * distance;
    const object = await put(folder, name, x, z, scale, face ? Math.atan2(land.x - x, land.z - z) : random() * 6.28, 0, options);
    if (radius) solid(x, z, radius);
    return object;
  };
  const pile = async (x, z) => {
    await put('hex', 'crate_A_big', x, z, 3.2, random() * 6.28);
    await put('hex', 'barrel', x + 1.1, z + 0.3, 3.2, random() * 6.28);
    await put('hex', 'sack', x + 0.2, z + 1.1, 3.2, random() * 6.28);
    solid(x + 0.4, z + 0.4, 1.3);
  };
  // A torch or lantern post that glows at night.
  const postMat = new THREE.MeshLambertMaterial({ color: '#6b4a34' });
  const lantern = (x, z, tone = '#ffcf7a', height = 2.6) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, height, 6), postMat);
    post.position.set(x, height / 2, z);
    post.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: tone }));
    lamp.position.set(x, height + 0.15, z);
    scene.add(post, lamp);
    batch.add(post, lamp);
    solid(x, z, 0.3);
    lampSpots.push({ x, y: height + 0.15, z, size: 4.5 });
  };

  // ---------------------------------------------------------------- Adventureland
  // Palms, a bazaar, a lookout tower and torches.
  {
    const land = LANDS.adventure;
    const trunkMat = new THREE.MeshLambertMaterial({ color: '#b98a5a' });
    const leafMat = new THREE.MeshLambertMaterial({ color: '#3fa34d', side: THREE.DoubleSide });
    const leafGeo = new THREE.ConeGeometry(0.42, 3.2, 4, 1);
    leafGeo.translate(0, 1.6, 0);
    const palm = (x, z, height) => {
      const tree = new THREE.Group();
      const lean = random.range(-0.14, 0.14);
      let px = 0;
      for (let i = 0; i < 4; i += 1) {
        const part = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.02, 0.26 - i * 0.02, height / 4 + 0.05, 7), trunkMat);
        px += Math.sin(lean * i) * (height / 4);
        part.position.set(px, (height / 4) * (i + 0.5), 0);
        part.rotation.z = -lean * i;
        part.castShadow = true;
        tree.add(part);
      }
      for (let i = 0; i < 7; i += 1) {
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(px, height, 0);
        leaf.rotation.set(0, (i / 7) * Math.PI * 2, 1.15 + random.range(-0.15, 0.25), 'YXZ');
        leaf.scale.set(1, 1, 0.25);
        leaf.castShadow = true;
        tree.add(leaf);
      }
      tree.position.set(x, 0, z);
      tree.rotation.y = random() * 6.28;
      scene.add(tree);
      batch.add(tree);
      solid(x, z, 0.4);
    };
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + random.range(-0.1, 0.1);
      const d = land.r + random.range(1.5, 7);
      const x = land.x + Math.cos(a) * d;
      const z = land.z + Math.sin(a) * d;
      if (tools.onWalkway(x, z, 1.2)) continue;
      palm(x, z, random.range(5, 8));
    }
    await around(land, 'building_market_red', 2.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_market_yellow', 3.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_market_green', 4.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_tower_B_green', 1.35, land.r + 2.5, 6.4, 3.6);
    await around(land, 'tent', 5.2, land.r - 1, 4.6, 2);
    await around(land, 'building_well_green', 0, 0, 4.2, 1.8, { face: false });
    await pile(land.x + 5, land.z + 7.5);
    await pile(land.x - 7.5, land.z - 4);
    for (const a of [0.2, 1.8, 2.8, 3.8, 4.8, 5.7]) lantern(land.x + Math.cos(a) * (land.r - 0.6), land.z + Math.sin(a) * (land.r - 0.6), '#ffb45a');
  }

  // ---------------------------------------------------------------- Frontierland
  // Red rock buttes, a windmill, a smithy and a saloon-style tavern.
  {
    const land = LANDS.frontier;
    const redRock = shared.get('hex').clone();
    redRock.color = new THREE.Color('#ff9460');
    for (const [a, d, s] of [[3.5, 30, 15], [2.7, 27, 12], [4.2, 26, 11], [3.1, 44, 19]]) {
      await around(land, 'mountain_B', a, d, s, s * 0.6, { face: false, options: { skin: redRock, cast: false } });
    }
    try {
      const mill = await around(land, 'building_windmill_blue', 4.6, land.r + 3, 8.5, 4.5, { options: { live: true } });
      const fan = mill.getObjectByName('building_windmill_top_fan_blue');
      if (fan) animated.spinners.push({ object: fan, axis: 'z', speed: 0.7 });
    } catch {
      /* fine without it */
    }
    await around(land, 'building_blacksmith_red', 2.2, land.r + 0.5, 6.4, 4.2);
    await around(land, 'building_tavern_red', 3.2, land.r + 0.5, 6.2, 4.4);
    await around(land, 'building_home_B_yellow', 3.95, land.r + 0.5, 6.4, 4.2);
    await pile(land.x + 3, land.z + 8.5);
    await pile(land.x - 3.5, land.z - 8);
    for (let i = 0; i < 9; i += 1) {
      const a = random() * 6.28;
      const d = land.r + random.range(3, 12);
      const x = land.x + Math.cos(a) * d;
      const z = land.z + Math.sin(a) * d;
      if (tools.onWalkway(x, z, 1.5) || tools.blocked(x, z, 1)) continue;
      const s = random.range(3, 6);
      await put('hex', `rock_single_${random.pick(['A', 'B', 'C', 'D', 'E'])}`, x, z, s, random() * 6.28, 0, { skin: redRock });
      solid(x, z, s * 0.22);
    }
    for (const a of [0.9, 1.6, 5.3, 6.0]) lantern(land.x + Math.cos(a) * (land.r - 0.6), land.z + Math.sin(a) * (land.r - 0.6), '#ffc070');
  }

  // ---------------------------------------------------------------- Liberty Square
  // A steepled hall, tidy brick houses, flags and lanterns.
  {
    const land = LANDS.liberty;
    await around(land, 'building_church_blue', 3.9, land.r + 2.5, 7.5, 5);
    await around(land, 'building_home_A_red', 2.7, land.r + 1, 6.6, 4.2);
    await around(land, 'building_home_A_blue', 5.0, land.r + 1, 6.6, 4.2);
    await around(land, 'building_home_B_red', 1.75, land.r + 1.5, 6.2, 4.2);
    for (const [a, name] of [[0.9, 'flag_red'], [2.2, 'flag_blue'], [3.3, 'flag_red'], [4.5, 'flag_blue']]) {
      await around(land, name, a, land.r - 0.8, 4.2, 0.3, { face: false });
    }
    await put('city', 'bench', land.x - 2.5, land.z + 3, 4.4, 2.4);
    await put('city', 'bench', land.x + 3, land.z - 2.5, 4.4, -0.8);
    solid(land.x - 2.5, land.z + 3, 0.9);
    solid(land.x + 3, land.z - 2.5, 0.9);
    for (const a of [0.3, 1.3, 3.0, 5.6]) lantern(land.x + Math.cos(a) * (land.r - 0.5), land.z + Math.sin(a) * (land.r - 0.5), '#fff0b8', 3);
  }

  // ---------------------------------------------------------------- Fantasyland
  // Storybook towers, a little stage, tents, and fairy lights from the carousel roof.
  {
    const land = LANDS.fantasy;
    await around(land, 'building_tower_B_red', 3.6, land.r + 2, 6.2, 3.6);
    await around(land, 'building_tower_B_yellow', 4.71, land.r + 3.5, 7, 3.8);
    await around(land, 'building_tower_B_blue', 5.8, land.r + 2, 6.2, 3.6);
    await around(land, 'building_stage_A', 2.35, land.r + 0.5, 5.2, 4);
    await around(land, 'building_home_B_blue', 1.2, land.r + 2.5, 6.4, 4.2);
    await around(land, 'tent', 0.35, land.r + 0.5, 5, 2.2);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const x = land.x + Math.cos(a) * (land.r - 1);
      const z = land.z + Math.sin(a) * (land.r - 1);
      if (tools.onPath(x, z, 1.2)) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 6), postMat);
      pole.position.set(x, 2.3, z);
      pole.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gold);
      cap.position.set(x, 4.65, z);
      scene.add(pole, cap);
      batch.add(pole, cap);
      solid(x, z, 0.3);
      lightString(land.x + Math.cos(a) * 5.9, land.z + Math.sin(a) * 5.9, x, z, 4.7, 14, 0.5);
    }
    balloonBunch(land.x - 9, land.z + 11);
    balloonBunch(land.x + 11, land.z + 8);
  }

  // ---------------------------------------------------------------- the circus corner of Fantasyland
  {
    const land = LANDS.circus;
    for (const [a, s] of [[4.0, 6.5], [4.9, 7.5], [5.8, 6.5], [0.6, 6]]) await around(land, 'tent', a, land.r + 1.5, s, s * 0.42);
    for (const [a, name] of [[1.4, 'flag_yellow'], [2.4, 'flag_red'], [3.3, 'flag_green'], [5.35, 'flag_blue']]) {
      await around(land, name, a, land.r - 0.6, 4.4, 0.3, { face: false });
    }
    balloonBunch(land.x - 8, land.z + 7);
    balloonBunch(land.x + 8.5, land.z - 2);
    for (const a of [0.1, 1.9, 2.9, 4.45]) lantern(land.x + Math.cos(a) * (land.r - 0.5), land.z + Math.sin(a) * (land.r - 0.5), '#ff9ec4', 3);
  }

  // ---------------------------------------------------------------- Tomorrowland
  // White domes, glowing rings and a rocket tower with little ships circling it.
  {
    const land = LANDS.tomorrow;
    const white = new THREE.MeshPhongMaterial({ color: '#f4f7fb', shininess: 60, specular: '#9fb6d0' });
    const steel = new THREE.MeshPhongMaterial({ color: '#b9c6d6', shininess: 80, specular: '#ffffff' });
    const cyan = new THREE.MeshBasicMaterial({ color: '#58e0ff' });
    const violet = new THREE.MeshBasicMaterial({ color: '#b48cff' });
    // Rocket tower
    const tower = new THREE.Group();
    tower.position.set(land.x + 9, 0, land.z - 9);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.2, 28), steel);
    base.position.y = 0.6;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 13, 20), white);
    shaft.position.y = 7.7;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 20), new THREE.MeshPhongMaterial({ color: '#ff6b5e', shininess: 70 }));
    nose.position.y = 15.8;
    tower.add(base, shaft, nose);
    const bands = [];
    for (let i = 0; i < 3; i += 1) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.25, 0.12, 8, 28), i % 2 ? violet : cyan);
      bands.push(band);
      band.rotation.x = Math.PI / 2;
      band.position.y = 4 + i * 3.6;
      tower.add(band);
      for (let k = 0; k < 10; k += 1) {
        const a = (k / 10) * Math.PI * 2;
        bulbs.push({ x: tower.position.x + Math.cos(a) * (1.5 + i * 0.25), y: 4 + i * 3.6, z: tower.position.z + Math.sin(a) * (1.5 + i * 0.25), tone: bulbTones[i % 2 ? 4 : 2] });
      }
    }
    const arms = new THREE.Group();
    arms.position.y = 6.2;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.4, 6), steel);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(Math.cos(a) * 2.7, 0, -Math.sin(a) * 2.7);
      arm.rotation.y = a;
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.3, 6, 12), white);
      hull.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 12), i % 2 ? violet : cyan);
      tip.rotation.x = -Math.PI / 2;
      tip.position.z = -1.35;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.6), steel);
      fin.position.z = 0.7;
      ship.add(hull, tip, fin);
      ship.position.set(Math.cos(a) * 5.4, 0, -Math.sin(a) * 5.4);
      ship.rotation.y = a;
      arms.add(arm, ship);
    }
    tower.add(arms);
    tower.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(tower);
    mergeInside(arms);
    batch.add(base, shaft, nose, ...bands);
    solid(tower.position.x, tower.position.z, 4);
    animated.spinners.push({ object: arms, axis: 'y', speed: 0.5 });
    lampSpots.push({ x: tower.position.x, y: 9, z: tower.position.z, size: 16, tone: [0.45, 0.8, 1] });
    // Domes
    for (const [a, d, r] of [[1.2, land.r + 4, 5.5], [0.2, land.r + 5, 4.5], [5.0, land.r + 9, 6.5], [2.2, land.r + 3, 3.6]]) {
      const x = land.x + Math.cos(a) * d;
      const z = land.z + Math.sin(a) * d;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), white);
      dome.position.set(x, 0, z);
      dome.castShadow = true;
      dome.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, 0.1, 6, 40), cyan);
      band.rotation.x = Math.PI / 2;
      band.position.set(x, r * 0.18, z);
      const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, r * 0.7, 6), steel);
      spike.position.set(x, r + r * 0.3, z);
      scene.add(dome, band, spike);
      batch.add(dome, band, spike);
      solid(x, z, r + 0.2);
      lampSpots.push({ x, y: r * 0.6, z, size: r * 2.2, tone: [0.4, 0.75, 1] });
    }
    // Glowing ring gates along the way in
    for (const x of [30, 36, 42]) {
      const gate = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.14, 8, 40, Math.PI), x % 12 === 0 ? violet : cyan);
      gate.position.set(x, 0, land.z);
      gate.rotation.y = Math.PI / 2;
      scene.add(gate);
      batch.add(gate);
      for (const side of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.5, 10), steel);
        foot.position.set(x, 0.25, land.z + side * 3.6);
        scene.add(foot);
        batch.add(foot);
        solid(x, land.z + side * 3.6, 0.45);
      }
      for (let k = 1; k < 12; k += 1) {
        const a = (k / 12) * Math.PI;
        bulbs.push({ x, y: Math.sin(a) * 3.6, z: land.z + Math.cos(a) * 3.6, tone: bulbTones[x % 12 === 0 ? 4 : 2] });
      }
    }
  }
}
