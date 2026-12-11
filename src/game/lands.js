// Dressing the lands around the hub. Each land is a clearing with a few
// buildings and its own flavour. All original arrangements: pack pieces plus
// simple shapes made here.

import * as THREE from 'three';
import { mergeInside } from './bake.js';
import { CHESTS, LAKE, LANDS, PIER, RIVER, SHIP, onShip } from './layout.js';

// tools = { scene, put, solid, random, gold, shared, bulbs, bulbTones,
//           lampSpots, animated, lightString, balloonBunch, chests }
export async function dressLands(tools) {
  const { scene, put, solid, random, gold, shared, bulbs, bulbTones, lampSpots, animated, lightString, balloonBunch, batch, chests } = tools;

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

  // A palm tree of about this height, leaning whichever way it likes.
  const palm = async (x, z, height) => {
    const kind = random.pick([1, 2, 3]);
    await put('pirate', `PalmTree_${kind}`, x, z, height / (kind === 1 ? 3.6 : 2.7), random() * 6.28, 0, { skin: await tools.swaySkin('pirate', 'PalmTree_1') });
    solid(x, z, 0.4);
  };

  // ---------------------------------------------------------------- Adventureland
  // Palms, a bazaar, a lookout tower and torches.
  {
    const land = LANDS.adventure;
    await around(land, 'building_market_red', 2.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_market_yellow', 3.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_market_green', 4.3, land.r - 1.5, 4.2, 3.4);
    await around(land, 'building_tower_B_green', 1.35, land.r + 2.5, 6.4, 3.6);
    await around(land, 'tent', 5.2, land.r - 1, 4.6, 2);
    await around(land, 'building_well_green', 0, 0, 4.2, 1.8, { face: false });
    await pile(land.x + 5, land.z + 7.5);
    await pile(land.x - 7.5, land.z - 4);
    // A cannon, an anchor and barrels by the way to the lagoon.
    await put('pirate', 'Prop_Cannon', land.x - 15.9, land.z - 4.2, 2.4, -1.9, 1.13);
    solid(land.x - 15.9, land.z - 4.2, 1.3);
    await put('pirate', 'Prop_Barrel', land.x - 17.8, land.z - 2.4, 2.2, 0.4);
    await put('pirate', 'Prop_Barrel', land.x - 18.9, land.z - 3.7, 2.2, 1.9);
    solid(land.x - 18.3, land.z - 3, 1.5);
    for (const a of [0.2, 1.8, 2.8, 3.8, 4.8, 5.7]) lantern(land.x + Math.cos(a) * (land.r - 0.6), land.z + Math.sin(a) * (land.r - 0.6), '#ffb45a');
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2 + random.range(-0.1, 0.1);
      const d = land.r + random.range(3, 11);
      const x = land.x + Math.cos(a) * d;
      const z = land.z + Math.sin(a) * d;
      if (tools.onWalkway(x, z, 3) || tools.blocked(x, z, 0.8)) continue;
      await palm(x, z, random.range(6, 9));
    }

    // The Jungle River (rides/jungle.js builds the water, the boat and the dinosaurs):
    // palms round the outside of the loop, and an explorers' camp on the island.
    const reach = RIVER.points.map(([x, z]) => Math.hypot(x - RIVER.x, z - RIVER.z));
    for (let i = 0; i < 20; i += 1) {
      const a = (i / 20) * Math.PI * 2 + random.range(-0.1, 0.1);
      const turn = (((a / (Math.PI * 2)) % 1) + 1) % 1; // 0 to 1 round the loop
      if (turn > 0.8 && turn < 0.94) continue; // the dock and the way in from Adventureland
      const at = turn * reach.length;
      const from = Math.floor(at) % reach.length;
      const radius = reach[from] + (reach[(from + 1) % reach.length] - reach[from]) * (at - Math.floor(at));
      const d = radius + RIVER.half + random.range(4.4, 7.5);
      await palm(RIVER.x + Math.cos(a) * d, RIVER.z + Math.sin(a) * d, random.range(6.5, 9.5));
    }
    for (const [dx, dz, h] of [[-3.2, -1.5, 8.5], [2.6, -3, 7], [3.4, 2.4, 9], [-1.6, 3.6, 7.5], [-4.6, 2.2, 6.5]]) await palm(RIVER.x + dx, RIVER.z + dz, h);
    await put('hex', 'tent', RIVER.x + 0.2, RIVER.z + 0.2, 4.2, 0.9);
    solid(RIVER.x + 0.2, RIVER.z + 0.2, 1.8);
    await pile(RIVER.x - 2.2, RIVER.z - 4.6);
    lantern(RIVER.x + 2.6, RIVER.z + 0.2, '#ffb45a');
    for (const [dx, dz, size] of [[5.6, -0.6, 3.4], [-5.8, -2.6, 2.8], [0.6, 5.8, 3]]) {
      await put('hex', random.pick(['rock_single_A', 'rock_single_C', 'rock_single_D']), RIVER.x + dx, RIVER.z + dz, size, random() * 6.28);
      solid(RIVER.x + dx, RIVER.z + dz, 0.8);
    }
  }

  // ---------------------------------------------------------------- Frontierland
  // Red rock buttes, a windmill, a smithy and a saloon-style tavern.
  {
    const land = LANDS.frontier;
    const redRock = shared.get('hex').clone();
    redRock.color = new THREE.Color('#ff9460');
    for (const [a, d, s] of [[3.5, 30, 15], [2.7, 27, 12], [3.95, 36, 11], [3.1, 44, 19]] /* the third stands well back from the lake, clear of the star cannon's view */) {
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
    const SHIPS = ['Spaceship_FinnTheFrog', 'Spaceship_BarbaraTheBee', 'Spaceship_RaeTheRedPanda', 'Spaceship_FernandoTheFlamingo'];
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
      const ship = await put('space', SHIPS[i % SHIPS.length], 0, 0, 0.3, 0, 0, { live: true });
      ship.position.set(Math.cos(a) * 5.4, 0.2, -Math.sin(a) * 5.4);
      ship.rotation.y = a + Math.PI; // nose first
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
    // The space port: a big dome, round and long houses with dishes on top, sun panels.
    // The pack's buildings are gunmetal grey; this park's are bright, so they get a paler coat.
    const pale = shared.get('space').clone();
    pale.color.setScalar(1.7);
    // `spots` are the solid parts, in the building's own measurements: [x, z, radius].
    const port = async (name, angle, distance, scale, spots = []) => {
      const object = await around(land, name, angle, distance, scale, 0, { folder: 'space', options: { skin: pale } });
      const c = Math.cos(object.rotation.y);
      const n = Math.sin(object.rotation.y);
      for (const [lx, lz, r] of spots) solid(object.position.x + (lx * c + lz * n) * scale, object.position.z + (-lx * n + lz * c) * scale, r * scale);
      return object.position;
    };
    const glowAt = (x, y, z, size) => lampSpots.push({ x, y, z, size, tone: [0.4, 0.75, 1] });
    const LONG = [[0, -0.2, 2.2], [0, -4, 2.2]];
    {
      const dome = await port('Base_Large', 1.15, land.r + 6.5, 1.5, [[0, 0, 4.3]]);
      glowAt(dome.x, 4, dome.z, 15);
      const round = await port('House_Cylinder', 0.25, land.r + 5, 1.7, [[0, 0, 2.9]]);
      await port('Roof_Antenna', 0.25, land.r + 5, 1.7);
      glowAt(round.x, 4, round.z, 11);
      const long = await port('House_Long', 2.15, land.r + 3.5, 1.6, LONG);
      await port('Roof_Radar', 2.15, land.r + 3.5, 1.6);
      glowAt(long.x, 4, long.z, 11);
      const hall = await port('Building_L', 5.2, land.r + 8, 1.6, [...LONG, [3.8, -4, 2.2]]);
      glowAt(hall.x, 4, hall.z, 12);
      await port('SolarPanel_Structure', 1.75, land.r + 3, 1.3, [[0, 0, 2]]);
      await port('SolarPanel_Structure', 2.78, land.r + 2.5, 1.3, [[0, 0, 2]]);
    }
    // A star ship parked in the square, and a little rover.
    {
      const x = land.x + 6.1;
      const z = land.z + 8.5;
      await put('space', 'Spaceship_RaeTheRedPanda', x, z, 0.75, 2.5, 0.33);
      solid(x, z, 2.5);
      glowAt(x, 2, z, 9);
      await put('rover', 'Rover_Round', land.x - 9, land.z - 6.3, 0.55, 0.9, 0.1);
      solid(land.x - 9, land.z - 6.3, 1.7);
    }
    // Little planets turning slowly overhead.
    for (const [name, x, y, z, scale, speed] of [['Planet_1', 46, 12.5, -13, 1.25, 0.12], ['Planet_5', 65, 15, -27, 1, -0.09], ['Planet_9', 55, 11, -39, 0.8, 0.16]]) {
      const planet = await put('space', name, x, z, scale, 0, y, { live: true, cast: false });
      planet.rotation.z = 0.3;
      animated.spinners.push({ object: planet, axis: 'y', speed });
      glowAt(x, y, z, scale * 9);
    }
    // Glowing space trees round the square.
    for (const a of [0.72, 1.62, 3.55, 4.25, 5.6]) {
      const x = land.x + Math.cos(a) * (land.r - 0.4);
      const z = land.z + Math.sin(a) * (land.r - 0.4);
      await put('space', 'Tree_Light_1', x, z, 1.3, random() * 6.28);
      solid(x, z, 0.4);
      glowAt(x, 3.6, z, 5);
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

  // ---------------------------------------------------------------- the pirate lagoon
  // A ship moored in the lake, a stepped pier out to it, and palms on the shore.
  {
    const ship = await put('pirate', 'Ship_Large', 0, 0, SHIP.scale, 0, 0, { live: true });
    const mooring = new THREE.Group();
    mooring.position.set(SHIP.x, 0, SHIP.z);
    mooring.rotation.y = SHIP.turn;
    mooring.add(ship);
    scene.add(mooring);
    animated.rockers.push({ object: ship, axis: 'x', amount: 0.012, speed: 0.8 });
    const pierScale = PIER.step / 2.184;
    for (let i = 0; i < PIER.tops.length; i += 1) {
      await put('pirate', 'Dock', PIER.from - i * PIER.step + 0.092 * pierScale, PIER.z, pierScale, 0, PIER.tops[i] - 1.013 * pierScale);
    }
    // The gangplank from the end of the pier onto the main deck.
    const endX = PIER.from - (PIER.tops.length - 0.5) * PIER.step;
    const deckX = SHIP.x + 2.55 * SHIP.scale;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(endX - deckX + 0.9, 0.12, 1.6), new THREE.MeshLambertMaterial({ color: '#7d5234' }));
    plank.position.set((endX + deckX) / 2, 1.2, PIER.z);
    plank.rotation.z = -0.04;
    plank.castShadow = true;
    plank.receiveShadow = true;
    scene.add(plank);
    batch.add(plank);
    // Barrels and an anchor where the pier meets the shore.
    await put('pirate', 'Prop_Barrel', PIER.from + 3.4, PIER.z - 2.6, 2.1, 0.5);
    await put('pirate', 'Prop_Barrel', PIER.from + 4.5, PIER.z - 3.5, 2.1, 2.2);
    solid(PIER.from + 3.9, PIER.z - 3, 1.4);
    await put('pirate', 'Prop_Anchor', PIER.from + 3.6, PIER.z + 3.2, 3.2, 0.8, 0.02);
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + random.range(-0.12, 0.12);
      const d = LAKE.r + random.range(2.6, 6.5);
      const x = LAKE.x + Math.cos(a) * d;
      const z = LAKE.z + Math.sin(a) * d;
      if (tools.onPath(x, z, 3) || tools.blocked(x, z, 0.8) || Math.hypot(x - PIER.from, z - PIER.z) < 6) continue;
      if (Math.cos(a) < -0.45) continue; // the west shore stays open: the star cannon fires that way
      await palm(x, z, random.range(5.5, 8));
    }
    lampSpots.push({ x: SHIP.x, y: 4, z: SHIP.z, size: 16, tone: [1, 0.75, 0.4] });
    const lamp = onShip(0.4, 0);
    bulbs.push({ x: lamp.x, y: 12.9, z: lamp.z, tone: bulbTones[0] });
  }

  // ---------------------------------------------------------------- treasure chests
  for (const [x, z, y, turn] of CHESTS) {
    const closed = await put('pirate', 'Prop_Chest_Closed', x, z, 1.35, turn, y, { live: true });
    const open = await put('pirate', 'Prop_Chest_Gold', x, z, 1.35, turn, y, { live: true });
    open.visible = false;
    solid(x, z, 0.85);
    chests.push({ x, y, z, closed, open, done: false, pop: 0 });
  }
}
