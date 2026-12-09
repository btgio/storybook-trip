// Pirate Lagoon: the star cannon on the pirate ship's deck. Balloons drift
// over the lake; aim with the stick and tap the wand to fire a star at them.
// Nothing is harmed (they are balloons, and the cannon fires stars) and it
// cannot be failed: every game ends with a medal.
//
// Three levels, like the coaster: a medal opens the next level, and gold on
// all three earns a bonus. It follows the ride contract in carousel.js, plus
// levels(), pick() and reward().

import * as THREE from 'three';
import { makeGlow } from '../glow.js';
import { PIER, SHIP, onShip } from '../layout.js';
import { rideMarker, starGeometry } from '../shapes.js';

const LEVELS = [
  { name: 'Harbour Party', icon: '🎈', seconds: 50, total: 16, atOnce: 5, size: 1.35, drift: 0.7, gold: 0 },
  { name: 'Windy Day', icon: '💨', seconds: 55, total: 24, atOnce: 6, size: 1.1, drift: 1.7, gold: 5 },
  { name: 'Lantern Night', icon: '🌙', seconds: 60, total: 30, atOnce: 7, size: 0.95, drift: 2.3, gold: 4, night: true },
];
const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const MEDAL_COINS = [0, 5, 10, 20];
const TONES = ['#ff5fa2', '#35c4e8', '#b05cff', '#58c98a', '#ff7a3d', '#ff4d6d'];
const POOL = 8;
const SHOTS = 6;

export function createLagoon({ scene }) {
  // She boards from the pier; the cannon is on the main deck, pointing west over the water.
  const gate = { x: PIER.from - PIER.step * 2, z: PIER.z, y: 1.2 };
  const marker = rideMarker(scene, gate);
  marker.group.position.y = gate.y;
  const deckY = 1.0 * SHIP.scale;
  const spot = onShip(0.5, -1.75);
  const muzzle = new THREE.Vector3(spot.x - 0.9, deckY + 1.25, spot.z);

  // A toy cannon in party colours.
  const cannon = new THREE.Group();
  {
    const blue = new THREE.MeshLambertMaterial({ color: '#3f7fe0' });
    const goldMat = new THREE.MeshLambertMaterial({ color: '#ffc93c' });
    const red = new THREE.MeshLambertMaterial({ color: '#e8475c' });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.7, 14), blue);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = -0.45;
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.09, 8, 18), goldMat);
    mouth.rotation.y = Math.PI / 2;
    mouth.position.x = -1.3;
    const band = mouth.clone();
    band.position.x = -0.3;
    band.scale.setScalar(1.2);
    const pivot = new THREE.Group();
    pivot.add(barrel, mouth, band);
    pivot.position.y = 1.0;
    cannon.userData.pivot = pivot;
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 16), red);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0.1, 0.5, side * 0.5);
      cannon.add(wheel);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.8), goldMat);
    base.position.set(0.1, 0.62, 0);
    cannon.add(base, pivot);
    cannon.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    cannon.position.set(spot.x, deckY, spot.z);
    scene.add(cannon);
  }

  // Balloons, the stars she fires, and a ring that shows where the cannon points.
  const ballGeo = new THREE.SphereGeometry(1, 18, 14);
  const stringGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5);
  const stringMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const balloons = [];
  const glow = makeGlow(POOL, { twinkle: 0.2, speed: 2, strength: 0 });
  for (let i = 0; i < POOL; i += 1) {
    const mesh = new THREE.Mesh(ballGeo, new THREE.MeshPhongMaterial({ color: TONES[i % TONES.length], emissive: TONES[i % TONES.length], emissiveIntensity: 0.25, shininess: 80 }));
    const string = new THREE.Mesh(stringGeo, stringMat);
    string.position.y = -1.6;
    mesh.add(string);
    mesh.visible = false;
    scene.add(mesh);
    balloons.push({ mesh, live: false, gold: false, x: 0, y: 0, z: 0, vz: 0, bob: i * 1.3, size: 1, born: 0 });
    glow.size.setX(i, 0);
  }
  scene.add(glow.points);
  const shots = [];
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffe066' });
  const starGeo = starGeometry();
  for (let i = 0; i < SHOTS; i += 1) {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.scale.setScalar(0.55);
    mesh.visible = false;
    scene.add(mesh);
    shots.push({ mesh, live: false, velocity: new THREE.Vector3(), age: 0 });
  }
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
  reticle.renderOrder = 10;
  reticle.visible = false;
  scene.add(reticle);

  const saved = (() => {
    try {
      const data = JSON.parse(localStorage.getItem('omft.lagoon'));
      if (data && Array.isArray(data.best)) return { open: Math.min(LEVELS.length, Math.max(1, data.open || 1)), best: LEVELS.map((_, i) => data.best[i] || 0), bonus: Boolean(data.bonus) };
    } catch {
      // start fresh
    }
    return { open: 1, best: LEVELS.map(() => 0), bonus: false };
  })();

  const state = { level: 0, yaw: 0, pitch: 0.22, points: 0, possible: 1, spawned: 0, clock: 0, cool: 0, nextSpawn: 0, done: false, auto: false, popped: 0 };
  const aim = new THREE.Vector3();
  const v = new THREE.Vector3();
  const setAim = () => aim.set(-Math.cos(state.pitch) * Math.cos(state.yaw), Math.sin(state.pitch), -Math.cos(state.pitch) * Math.sin(state.yaw));
  const medalFor = () => (state.points >= state.possible * 0.8 ? 3 : state.points >= state.possible * 0.45 ? 2 : 1);
  const possibleFor = (level) => {
    let sum = 0;
    for (let i = 0; i < level.total; i += 1) sum += level.gold && i % level.gold === level.gold - 1 ? 3 : 1;
    return sum;
  };

  function spawn(level) {
    const balloon = balloons.find((b) => !b.live);
    if (!balloon) return;
    const index = state.spawned;
    state.spawned += 1;
    balloon.live = true;
    balloon.gold = Boolean(level.gold) && index % level.gold === level.gold - 1;
    balloon.size = level.size * (balloon.gold ? 0.85 : 1);
    // Out over the water and beyond, spread left to right, drifting sideways.
    const side = index % 2 ? 1 : -1;
    balloon.x = muzzle.x - 11 - Math.random() * 13;
    balloon.z = muzzle.z + side * (2 + Math.random() * 11);
    balloon.y = 3.2 + Math.random() * 6;
    balloon.vz = -side * level.drift * (0.6 + Math.random() * 0.6);
    balloon.born = state.clock;
    balloon.mesh.material.color.set(balloon.gold ? '#ffd24a' : TONES[index % TONES.length]);
    balloon.mesh.material.emissive.copy(balloon.mesh.material.color);
    balloon.mesh.visible = true;
    balloon.mesh.scale.setScalar(0.01);
  }

  return {
    id: 'lagoon',
    name: 'Pirate Lagoon',
    icon: '🏴‍☠️',
    gate,
    exit: { x: PIER.from + 3.2, z: PIER.z, yaw: -Math.PI / 2 }, // back on shore, looking at the ship
    seconds: 80, // a safety net; the level's own clock ends the game
    hint: 'Aim with the stick. Tap the wand to fire a star!',
    score: () => `🎈 ${state.points}`,
    summary: () => `You popped ${state.popped} balloon${state.popped === 1 ? '' : 's'}!`,
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },
    levels: () => LEVELS.map((level, i) => ({ name: level.name, icon: level.icon, medal: saved.best[i], locked: i >= saved.open })),
    pick(index) {
      state.level = Math.max(0, Math.min(saved.open - 1, index));
    },
    reward() {
      const medal = medalFor();
      const better = medal > saved.best[state.level];
      if (better) saved.best[state.level] = medal;
      let opened = null;
      if (state.level + 1 >= saved.open && saved.open < LEVELS.length) {
        saved.open += 1;
        opened = LEVELS[saved.open - 1].name;
      }
      const golden = !saved.bonus && saved.best.every((m) => m === 3);
      if (golden) saved.bonus = true;
      localStorage.setItem('omft.lagoon', JSON.stringify(saved));
      return { medal, medalName: MEDALS[medal], coins: MEDAL_COINS[medal] + (golden ? 50 : 0), better, opened, golden, goldenNote: 'Gold on every level! Captain Rusty salutes his best gunner.', level: LEVELS[state.level].name, points: state.points, possible: state.possible, canGoHigher: medal < 3, higherNote: medal === 1 ? 'Pop more balloons for silver.' : 'Nearly all of them wins gold.' };
    },

    idle(time, riding) {
      marker.idle(time, riding);
    },

    begin({ people, night }) {
      const level = LEVELS[state.level];
      Object.assign(state, { yaw: 0, pitch: 0.22, points: 0, popped: 0, spawned: 0, clock: 0, cool: 0, nextSpawn: 0.6, done: false, possible: possibleFor(level) });
      // Marella at the cannon, the family along the deck behind her.
      const places = [onShip(0.5, -0.7), onShip(-1.4, 0.5), onShip(2.3, 0.5), onShip(0.5, 1.1)];
      people.forEach((person, i) => {
        person.sit(false);
        person.root.position.set(places[i].x, deckY, places[i].z);
        person.root.rotation.y = -Math.PI / 2;
      });
      glow.setStrength(level.night ? 1 : 0);
      reticle.visible = true;
      if (level.night && night) night(true);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = LEVELS[state.level];
      state.clock += dt;
      state.cool -= dt;
      const left = level.seconds - state.clock;
      // Aim.
      let fire = tap;
      if (state.auto) {
        // For the automated check only: point at the nearest balloon and fire.
        let best = null;
        for (const b of balloons) if (b.live && state.clock - b.born > 0.4 && (!best || b.x > best.x)) best = b;
        if (best) {
          v.set(best.x - muzzle.x, best.y - muzzle.y, best.z + best.vz * 0.3 - muzzle.z).normalize();
          state.pitch = Math.asin(v.y);
          state.yaw = Math.atan2(-v.z, -v.x);
          fire = true;
        }
      } else {
        state.yaw = Math.max(-1.0, Math.min(1.0, state.yaw + move.x * dt * 1.25));
        state.pitch = Math.max(0.02, Math.min(0.75, state.pitch + move.y * dt * 0.9));
      }
      setAim();
      cannon.rotation.y = state.yaw;
      cannon.userData.pivot.rotation.z = -state.pitch;
      // Fire.
      if (fire && state.cool <= 0 && left > 0) {
        const shot = shots.find((s) => !s.live);
        if (shot) {
          state.cool = 0.22;
          shot.live = true;
          shot.age = 0;
          shot.mesh.visible = true;
          shot.mesh.position.copy(muzzle).addScaledVector(aim, 1.2);
          // A little help: a star that is nearly on a balloon bends to it.
          shot.velocity.copy(aim);
          let closest = 0.985;
          for (const b of balloons) {
            if (!b.live) continue;
            v.set(b.x - muzzle.x, b.y - muzzle.y, b.z - muzzle.z);
            const far = v.length();
            v.multiplyScalar(1 / far);
            if (v.dot(aim) > closest) {
              closest = v.dot(aim);
              shot.velocity.set(b.x - muzzle.x, b.y - muzzle.y, b.z + b.vz * (far / 44) - muzzle.z).normalize();
            }
          }
          shot.velocity.multiplyScalar(44);
          audio.whoosh();
          burst(muzzle.x + aim.x * 1.2, muzzle.y + aim.y * 1.2, muzzle.z + aim.z * 1.2, 6, { speed: 2, size: 0.26, span: 0.35 });
        }
      }
      // Balloons come in a steady stream until the level's share has been sent out.
      state.nextSpawn -= dt;
      const live = balloons.reduce((n, b) => n + (b.live ? 1 : 0), 0);
      if (state.spawned < level.total && live < level.atOnce && state.nextSpawn <= 0 && left > 4) {
        spawn(level);
        state.nextSpawn = Math.max(0.5, (level.seconds - 8) / level.total - 0.3);
      }
      balloons.forEach((b, i) => {
        if (!b.live) {
          glow.size.setX(i, 0);
          return;
        }
        b.z += b.vz * dt;
        if (Math.abs(b.z - muzzle.z) > 14) b.vz = -b.vz;
        const grow = Math.min(1, (state.clock - b.born) * 3);
        b.mesh.scale.setScalar(b.size * grow);
        b.mesh.scale.y = b.size * grow * 1.15;
        b.mesh.position.set(b.x, b.y + Math.sin(t * 1.8 + b.bob) * 0.35, b.z);
        glow.position.setXYZ(i, b.x, b.mesh.position.y, b.z);
        glow.color.setXYZ(i, b.mesh.material.color.r, b.mesh.material.color.g, b.mesh.material.color.b);
        glow.size.setX(i, b.size * 3.4);
      });
      glow.position.needsUpdate = true;
      glow.color.needsUpdate = true;
      glow.size.needsUpdate = true;
      // Stars fly straight; one that touches a balloon pops it.
      for (const shot of shots) {
        if (!shot.live) continue;
        const steps = Math.max(1, Math.ceil((44 * dt) / 1.0));
        for (let s = 0; s < steps && shot.live; s += 1) {
          shot.mesh.position.addScaledVector(shot.velocity, dt / steps);
          for (const b of balloons) {
            if (!b.live || shot.mesh.position.distanceTo(b.mesh.position) > b.size * 1.1 + 0.75) continue;
            b.live = false;
            b.mesh.visible = false;
            shot.live = false;
            state.points += b.gold ? 3 : 1;
            state.popped += 1;
            audio.boing();
            audio.chime(state.popped % 8);
            burst(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, b.gold ? 46 : 26, { speed: 6, size: 0.45, span: 0.9, color: b.mesh.material.color.clone() });
            if (state.popped % 4 === 0) people[1 + (state.popped / 4) % 3 | 0].cheer();
            break;
          }
        }
        shot.age += dt;
        shot.mesh.rotation.z += dt * 12;
        if (shot.age > 0.9) shot.live = false;
        shot.mesh.visible = shot.live;
      }
      if (left <= 0 || (state.spawned >= level.total && live === 0 && state.clock > 2)) state.done = true;
    },

    // The camera sits behind her shoulder and turns with the cannon.
    view(t, ctx, position, look) {
      setAim();
      position.set(muzzle.x + 3.4 - aim.x * 0.6, deckY + 3.0, muzzle.z - aim.z * 0.6 + Math.sin(state.yaw) * 1.0);
      look.copy(muzzle).addScaledVector(aim, 22);
      look.y += 0.6;
      reticle.position.copy(muzzle).addScaledVector(aim, 9);
      reticle.lookAt(position);
    },

    end({ night }) {
      for (const b of balloons) {
        b.live = false;
        b.mesh.visible = false;
      }
      for (const shot of shots) {
        shot.live = false;
        shot.mesh.visible = false;
      }
      glow.setStrength(0);
      reticle.visible = false;
      cannon.rotation.y = 0;
      cannon.userData.pivot.rotation.z = 0;
      if (LEVELS[state.level].night && night) night(false);
    },
  };
}
