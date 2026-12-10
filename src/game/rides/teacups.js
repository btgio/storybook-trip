// Spinning Teacups: the family sits in a big cup on a turning table.
// An arrow says which way to spin; push the stick that way to fill the
// teapot. Each time it fills it pours, the arrow flips, and the table speeds up.
//
// See carousel.js for what a ride must provide.

import { levelKeeper } from './levels.js';
import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { RIDE_PADS } from '../layout.js';
import { rideMarker } from '../shapes.js';

const CUPS = 6;
const TABLE = 8.2; // radius of the turning table
const RING = 5.4; // how far the cups sit from the middle
const PASTELS = ['#f7b7d2', '#a9dcf5', '#ffe08a', '#b9e6c9', '#c9b8f2', '#ffc4a3'];
const SEAT_ANGLES = [0.78, 2.36, 3.93, 5.5]; // where the four riders sit round the cup

function makeCup(tone) {
  const cup = new THREE.Group();
  const china = new THREE.MeshLambertMaterial({ color: '#fffaf0', side: THREE.DoubleSide });
  const paint = new THREE.MeshLambertMaterial({ color: tone, side: THREE.DoubleSide });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.7, 0.14, 28), china);
  saucer.position.y = 0.07;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.15, 1.3, 28, 1, true), paint);
  wall.position.y = 0.79;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), china);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.16;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.07, 8, 32), china);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.44;
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 6, 32), china);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.11, 8, 18, Math.PI), china);
  handle.position.set(1.52, 0.85, 0);
  handle.rotation.z = -Math.PI / 2;
  // A little wheel in the middle, like the real thing.
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), china);
  stalk.position.y = 0.55;
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 18), new THREE.MeshLambertMaterial({ color: '#f5c542' }));
  wheel.position.y = 0.97;
  cup.add(saucer, wall, floor, rim, band, handle, stalk, wheel);
  cup.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(cup);
}

function arrowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 26;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(128, -40, 130, Math.PI * 0.2, Math.PI * 0.74);
  g.stroke();
  // Arrow head on the right-hand end.
  g.beginPath();
  g.moveTo(252, 20);
  g.lineTo(196, 30);
  g.lineTo(236, 78);
  g.closePath();
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping; // so it can be mirrored for "spin left"
  return texture;
}

export function createTeacups({ scene, world }) {
  const center = { x: RIDE_PADS[0][0], z: RIDE_PADS[0][1] };
  const toPath = { x: -0.868, z: 0.496 }; // from the table toward the path
  const gate = { x: center.x + toPath.x * (TABLE + 2.2), z: center.z + toPath.z * (TABLE + 2.2) };
  const marker = rideMarker(scene, gate);
  world.colliders.push({ x: center.x, z: center.z, r: TABLE + 0.3 });

  // ---- the table, the teapot and the cups ----
  const base = new THREE.Mesh(new THREE.CylinderGeometry(TABLE + 0.3, TABLE + 0.5, 0.3, 48), new THREE.MeshLambertMaterial({ color: '#e8607a' }));
  base.position.set(center.x, 0.15, center.z);
  base.receiveShadow = true;
  scene.add(base);
  const table = new THREE.Group();
  table.position.set(center.x, 0.3, center.z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(TABLE, TABLE, 0.12, 48), new THREE.MeshLambertMaterial({ color: '#fff3dc' }));
  top.position.y = 0.06;
  top.receiveShadow = true;
  table.add(top);
  // Painted swirl so the turning shows.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshLambertMaterial({ color: PASTELS[i % PASTELS.length] }));
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(Math.cos(a) * (TABLE - 0.8), 0.125, Math.sin(a) * (TABLE - 0.8));
    table.add(dot);
  }
  mergeInside(table);

  const teapot = new THREE.Group();
  const potMat = new THREE.MeshPhongMaterial({ color: '#fffaf0', emissive: '#ffb84d', emissiveIntensity: 0, shininess: 70 });
  const trim = new THREE.MeshLambertMaterial({ color: '#e8607a' });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 18), potMat);
  pot.scale.y = 0.88;
  pot.position.y = 1.7;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 20), trim);
  foot.position.y = 0.5;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), trim);
  lid.position.y = 2.62;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshLambertMaterial({ color: '#f5c542' }));
  knob.position.y = 3.3;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.5, 12), potMat);
  spout.position.set(1.45, 2.0, 0);
  spout.rotation.z = -0.9;
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 8, 18, Math.PI), potMat);
  grip.position.set(-1.2, 1.75, 0);
  grip.rotation.z = Math.PI / 2;
  teapot.add(pot, foot, lid, knob, spout, grip);
  teapot.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  mergeInside(teapot);
  teapot.position.y = 0.12;
  table.add(teapot);

  const cups = [];
  for (let i = 0; i < CUPS; i += 1) {
    const a = (i / CUPS) * Math.PI * 2;
    const cup = makeCup(PASTELS[i % PASTELS.length]);
    cup.position.set(Math.sin(a) * RING, 0.12, Math.cos(a) * RING);
    table.add(cup);
    cups.push({ cup, spin: (i % 2 ? -1 : 1) * (0.5 + i * 0.12) });
  }
  scene.add(table);

  // The arrow that says which way to spin, floating over the family's cup.
  const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTexture(), color: '#ff5fa2', depthTest: false, transparent: true }));
  arrow.scale.set(3.2, 1.6, 1);
  arrow.renderOrder = 10;
  arrow.visible = false;
  scene.add(arrow);

  const state = { turn: 0.25, target: 0.25, want: 1, meter: 0, filled: 0, pour: 0, spin: 0, flipped: false };
  // `flip` is how likely the arrow is to change its mind halfway through a pot.
  const keeper = levelKeeper('omft.teacups', [
    { name: 'Tea Party', icon: '🫖', rate: 0.55, flip: 0, seconds: 42 },
    { name: 'Dizzy Tea', icon: '💫', rate: 0.6, flip: 0.5, seconds: 42 },
    { name: 'Midnight Tea', icon: '🌙', rate: 0.68, flip: 0.85, seconds: 45, night: true },
  ], { goldAt: 0.55, silverAt: 0.28, unit: 'teapots', goldenNote: 'Gold on every level! The best tea party in the kingdom.' });
  const mine = cups[0];
  const spot = new THREE.Vector3();

  function turnAll(dt, riding, steer) {
    state.turn += (state.target - state.turn) * Math.min(1, dt * 0.8);
    table.rotation.y += state.turn * dt;
    cups.forEach((entry, i) => {
      if (riding && i === 0) {
        state.spin += ((Math.abs(steer) > 0.15 ? steer * 5.5 : 0.4 * state.want) - state.spin) * Math.min(1, dt * 4);
        entry.cup.rotation.y += state.spin * dt;
      } else {
        entry.cup.rotation.y += entry.spin * dt;
      }
    });
    state.pour = Math.max(0, state.pour - dt * 1.3);
    teapot.rotation.z = -Math.sin(state.pour * Math.PI) * 0.7;
    teapot.rotation.y -= state.turn * dt * 2; // the teapot turns the other way, for fun
    potMat.emissiveIntensity = riding ? state.meter * 0.9 : 0;
    const swell = 1 + (riding ? state.meter * 0.12 : 0);
    teapot.scale.setScalar(swell);
  }

  return {
    id: 'teacups',
    name: 'Spinning Teacups',
    icon: '🫖',
    gate,
    exit: { x: gate.x + toPath.x * 1.4, z: gate.z + toPath.z * 1.4, yaw: Math.atan2(-toPath.x, -toPath.z) },
    get seconds() {
      return keeper.level().seconds;
    },
    levels: keeper.levels,
    pick: keeper.pick,
    // A perfect ride fills one pot every 1/rate seconds, with a moment lost at each change of arrow.
    reward: () => keeper.reward(state.filled, (keeper.level().seconds - 5) * keeper.level().rate * 0.85),
    get hint() {
      return keeper.level().flip ? 'Spin the way the arrow points. Watch out: it can change its mind!' : 'Spin the way the arrow points to fill the teapot!';
    },
    score: () => `${state.want > 0 ? '➡️' : '⬅️'} 🫖 ${state.filled}`,
    summary: () => (state.filled === 1 ? 'You filled 1 teapot!' : `You filled ${state.filled} teapots!`),

    idle(time, riding, dt) {
      marker.idle(time, riding);
      if (!riding) turnAll(dt, false, 0);
    },

    begin({ people, night }) {
      people.forEach((person) => person.sit(true));
      Object.assign(state, { target: 0.4, want: 1, meter: 0, filled: 0, pour: 0, spin: 0, flipped: false });
      if (keeper.level().night && night) night(true);
      arrow.visible = true;
    },

    update(dt, t, { people, move, tap, audio, burst, time }) {
      if (t > this.seconds - 5) state.target = 0.15;
      turnAll(dt, true, move.x);
      // Spinning the right way fills the teapot.
      if (Math.sign(move.x) === state.want && Math.abs(move.x) > 0.3) state.meter += dt * keeper.level().rate * Math.abs(move.x);
      // On the harder levels the arrow may swing round once, halfway through a pot.
      if (!state.flipped && state.meter >= 0.5) {
        state.flipped = true;
        if (Math.random() < keeper.level().flip) {
          state.want = -state.want;
          audio.boing();
        }
      }
      if (state.meter >= 1) {
        state.meter = 0;
        state.flipped = false;
        state.filled += 1;
        state.pour = 1;
        state.want = -state.want;
        state.target = Math.min(0.75, 0.4 + state.filled * 0.04);
        audio.chime(state.filled - 1);
        teapot.getWorldPosition(spot);
        burst(spot.x, 3.4, spot.z, 40, { speed: 4.5, size: 0.4, span: 1.1, up: 2.5 });
      }
      mine.cup.getWorldPosition(spot);
      if (tap) burst(spot.x, 2.6, spot.z, 18, { speed: 3, size: 0.32, span: 0.8 });
      const yaw = table.rotation.y + mine.cup.rotation.y;
      people.forEach((person, i) => {
        const a = SEAT_ANGLES[i % SEAT_ANGLES.length] + yaw;
        const s = person.height / 2.2;
        person.root.position.set(spot.x + Math.sin(a) * 0.68, spot.y + 0.62 - 0.42 * s, spot.z + Math.cos(a) * 0.68);
        person.heading = a + Math.PI; // facing the middle of the cup
        person.root.rotation.y = person.heading;
      });
      // The arrow bobs over the cup and points the way to spin.
      arrow.position.set(spot.x, 3.9 + Math.sin(time * 4) * 0.12, spot.z);
      arrow.scale.set(3.2 * (1 + state.meter * 0.25), 1.6 * (1 + state.meter * 0.25), 1);
      arrow.material.map.repeat.x = state.want;
      arrow.material.map.offset.x = state.want > 0 ? 0 : 1;
      arrow.material.rotation = Math.sin(time * 6) * 0.08 * state.want;
    },

    // Above and outside the family's cup, looking in.
    view(t, ctx, position, look) {
      mine.cup.getWorldPosition(spot);
      const out = Math.atan2(spot.x - center.x, spot.z - center.z);
      position.set(spot.x + Math.sin(out) * 7.2, 5.6, spot.z + Math.cos(out) * 7.2);
      look.set(spot.x, 1.9, spot.z);
    },

    end({ people, night }) {
      if (keeper.level().night && night) night(false);
      people.forEach((person) => person.sit(false));
      state.target = 0.25;
      state.meter = 0;
      arrow.visible = false;
    },
  };
}
