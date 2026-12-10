// Flying Elephants: round, pastel elephants circle a striped tower. Push the
// stick up to climb and pull it down to dip, and steer through the stars.
// Tap the wand to make the elephant trumpet.
//
// The elephants are this game's own design, made from simple shapes.
// See carousel.js for what a ride must provide.

import { levelKeeper } from './levels.js';
import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { LANDS } from '../layout.js';
import { rideMarker, starGeometry } from '../shapes.js';

const COUNT = 8; // elephants
const RADIUS = 7.2; // metres from the tower to an elephant
const LOW = 1.7;
const HIGH = 8.2;
const PASTELS = ['#f7b7d2', '#b9e6c9', '#c9b8f2', '#ffe08a', '#a9dcf5', '#ffc4a3', '#d8f0a8', '#f2b8e8'];

function makeElephant(tone) {
  const group = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: tone });
  const dark = new THREE.MeshLambertMaterial({ color: new THREE.Color(tone).multiplyScalar(0.8) });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), skin);
  body.scale.set(1, 0.92, 1.25);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 22, 16), skin);
  head.position.set(0, 0.5, 1.45);
  group.add(body, head);
  // Trunk: a curl of shrinking beads.
  const trunk = new THREE.Group();
  trunk.position.set(0, 0.36, 2.05);
  for (let i = 0; i < 7; i += 1) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.24 - i * 0.022, 12, 10), skin);
    const a = i * 0.34;
    bead.position.set(0, -Math.sin(a) * 0.55 + (i > 4 ? (i - 4) * 0.16 : 0), Math.sin(a * 0.9) * 0.5 + i * 0.03);
    trunk.add(bead);
  }
  group.add(trunk);
  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12), dark);
    ears.push(ear);
    ear.scale.set(0.16, 1, 0.85);
    ear.position.set(side * 0.72, 0.62, 1.2);
    ear.rotation.y = side * 0.5;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#3b2f2a' }));
    eye.position.set(side * 0.34, 0.72, 2.03);
    group.add(ear, eye);
    for (const z of [0.7, -0.7]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.7, 12), skin);
      leg.position.set(side * 0.6, -1.0, z);
      group.add(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 8), dark);
  tail.position.set(0, 0.1, -1.55);
  tail.rotation.x = -2.2;
  // A saddle blanket with a gold rim, where the riders sit.
  const blanket = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), new THREE.MeshLambertMaterial({ color: '#e8607a', side: THREE.DoubleSide }));
  blanket.scale.set(1, 0.92, 1.1);
  blanket.position.y = 0.02;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.085, 0.07, 8, 32), new THREE.MeshPhongMaterial({ color: '#f5c542', emissive: '#a86a00', emissiveIntensity: 0.35 }));
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.1, 1);
  rim.position.y = 0.5;
  group.add(tail, blanket, rim);
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  group.userData.trunk = trunk;
  group.userData.ears = ears;
  // One mesh per colour, except the ears and trunk, which move.
  mergeInside(trunk);
  mergeInside(group, [trunk, ...ears]);
  return group;
}

export function createFlyers({ scene, world }) {
  const center = { x: LANDS.circus.x, z: LANDS.circus.z };
  const gate = { x: center.x - 9.6, z: center.z + 4.2 };
  const marker = rideMarker(scene, gate);

  // ---- the tower and arms ----
  const ride = new THREE.Group();
  ride.position.set(center.x, 0, center.z);
  const stripes = document.createElement('canvas');
  stripes.width = 128;
  stripes.height = 16;
  {
    const g = stripes.getContext('2d');
    for (let i = 0; i < 8; i += 1) {
      g.fillStyle = i % 2 ? '#fff3dc' : '#58b8e8';
      g.fillRect(i * 16, 0, 16, 16);
    }
  }
  const striped = new THREE.CanvasTexture(stripes);
  striped.colorSpace = THREE.SRGBColorSpace;
  const gold = new THREE.MeshPhongMaterial({ color: '#f5c542', emissive: '#a86a00', emissiveIntensity: 0.35, shininess: 90 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.8, 28), new THREE.MeshLambertMaterial({ color: '#fff3dc' }));
  base.position.y = 0.4;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 6.4, 20), new THREE.MeshLambertMaterial({ map: striped }));
  pole.position.y = 4;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.6, 20), new THREE.MeshLambertMaterial({ color: '#e8607a' }));
  crown.position.y = 8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), gold);
  ball.position.y = 9;
  ride.add(base, pole, crown, ball);
  ride.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(ride);
  world.colliders.push({ x: center.x, z: center.z, r: 3.1 });

  const armMat = new THREE.MeshLambertMaterial({ color: '#b9c6d6' });
  const armGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 6);
  armGeo.rotateX(Math.PI / 2); // lie along z so lookAt can aim it
  armGeo.translate(0, 0, 0.5);
  const hub = new THREE.Vector3(center.x, 5.6, center.z);
  const flyers = [];
  for (let i = 0; i < COUNT; i += 1) {
    const elephant = makeElephant(PASTELS[i % PASTELS.length]);
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.copy(hub);
    scene.add(elephant, arm);
    flyers.push({ elephant, arm, height: 3.4, speedY: 0, phase: i * 1.7 });
  }

  // ---- stars to fly through ----
  const STARS = 9;
  const starMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.7, shininess: 90, specular: '#fff6c9' });
  const starGeo = starGeometry();
  const starGlow = makeGlow(STARS, { twinkle: 0.4, speed: 3, strength: 0 });
  const stars = [];
  for (let i = 0; i < STARS; i += 1) {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.scale.setScalar(1.5);
    mesh.visible = false;
    scene.add(mesh);
    starGlow.color.setXYZ(i, 1, 0.8, 0.3);
    starGlow.phase.setX(i, i * 0.13);
    stars.push({ mesh, angle: (i / STARS) * Math.PI * 2, height: 4, live: false });
  }
  scene.add(starGlow.points);

  const state = { angle: 0, speed: 0.22, target: 0.22, caught: 0, chances: 0, lap: 0, trumpet: 0, lastSign: 0 };
  const keeper = levelKeeper('omft.flyers', [
    { name: 'Lazy Clouds', icon: '☁️', speed: 0.78, tall: 1.5, wave: 2.5, seconds: 42 },
    { name: 'Breezy Loops', icon: '💨', speed: 1.02, tall: 1.3, wave: 2.9, seconds: 42 },
    { name: 'Moonlight Swoops', icon: '🌙', speed: 1.25, tall: 1.15, wave: 3.2, seconds: 45, night: true },
  ], { goldAt: 0.65, silverAt: 0.3, goldenNote: 'Gold on every level! The elephants trumpet for you.' });
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const at = new THREE.Vector3();
  // Stars sit on a gentle wave that changes each time round, so there is a line to follow.
  const starHeight = (angle, lap) => (LOW + HIGH) / 2 + Math.sin(angle * 2 + lap * 1.9) * keeper.level().wave + Math.sin(angle * 3 + lap) * 0.6;
  const placeStar = (star, i) => {
    star.height = starHeight(star.angle, state.lap);
    star.live = true;
    star.passed = false;
    star.ahead = false; // set once it has come round in front of her
    star.mesh.visible = true;
    star.mesh.position.set(center.x + Math.cos(star.angle) * RADIUS, star.height, center.z - Math.sin(star.angle) * RADIUS);
    starGlow.position.setXYZ(i, star.mesh.position.x, star.height, star.mesh.position.z);
    starGlow.size.setX(i, 3);
    starGlow.position.needsUpdate = true;
    starGlow.size.needsUpdate = true;
  };
  const hideStar = (star, i) => {
    star.live = false;
    star.mesh.visible = false;
    starGlow.size.setX(i, 0);
    starGlow.size.needsUpdate = true;
  };

  // Where each rider sits: [which elephant, how far to the side]. The hero's
  // elephant is number 0; the grown-ups ride the one just ahead, in view.
  const SEATS = [[0, -0.5], [1, -0.58], [1, 0.58], [0, 0.5]];

  function moveFlyers(dt, time, riding, steer) {
    state.speed += (state.target - state.speed) * Math.min(1, dt * 0.8);
    state.angle += state.speed * dt;
    flyers.forEach((flyer, i) => {
      const angle = state.angle + (i / COUNT) * Math.PI * 2;
      let want;
      if (riding && i === 0) {
        // The player's elephant: the stick sets how fast it climbs or dips.
        flyer.speedY += (steer * 5.2 - flyer.speedY) * Math.min(1, dt * 5);
        flyer.height = Math.min(HIGH, Math.max(LOW, flyer.height + flyer.speedY * dt));
      } else {
        // The others drift up and down on their own (the grown-ups copy the hero, a beat late and a little lower).
        want = riding && i === 1 ? Math.max(LOW, flyers[0].height - 0.9) : 4.4 + Math.sin(time * 0.7 + flyer.phase) * 1.6;
        const before = flyer.height;
        flyer.height += (want - flyer.height) * Math.min(1, dt * 1.6);
        flyer.speedY = (flyer.height - before) / Math.max(dt, 0.001);
      }
      const x = center.x + Math.cos(angle) * RADIUS;
      const z = center.z - Math.sin(angle) * RADIUS;
      flyer.elephant.position.set(x, flyer.height, z);
      flyer.elephant.rotation.set(-Math.max(-0.4, Math.min(0.4, flyer.speedY * 0.09)), angle + Math.PI, 0, 'YXZ');
      flyer.angle = angle;
      flyer.arm.lookAt(x, flyer.height, z);
      flyer.arm.scale.z = Math.hypot(RADIUS - 1.1, flyer.height - hub.y);
      // Ears flap a little; the trunk lifts on a trumpet.
      const flap = Math.sin(time * 5 + flyer.phase) * 0.12;
      flyer.elephant.userData.ears[0].rotation.y = -0.5 - flap;
      flyer.elephant.userData.ears[1].rotation.y = 0.5 + flap;
      flyer.elephant.userData.trunk.rotation.x = i === 0 ? -state.trumpet * 1.1 : 0;
    });
  }

  return {
    id: 'flyers',
    name: 'Flying Elephants',
    icon: '🐘',
    gate,
    exit: { x: gate.x - 1.5, z: gate.z, yaw: Math.PI / 2 },
    get seconds() {
      return keeper.level().seconds;
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(state.caught, state.chances),
    hint: 'Push up to fly high, pull down to dip. Catch the stars!',
    score: () => `⭐ ${state.caught}`,
    summary: () => (state.caught === 1 ? 'You caught 1 star!' : `You caught ${state.caught} stars!`),

    idle(time, riding, dt) {
      marker.idle(time, riding);
      if (!riding) moveFlyers(dt, time, false, 0);
    },

    begin({ people, night }) {
      people.forEach((person) => person.sit(true));
      state.caught = 0;
      state.chances = 0;
      state.lap = 0;
      state.target = keeper.level().speed;
      if (keeper.level().night && night) night(true);
      flyers[0].height = 3;
      flyers[0].speedY = 0;
      starGlow.setStrength(0.9);
      stars.forEach((star, i) => placeStar(star, i));
    },

    update(dt, t, { people, move, tap, audio, burst, time }) {
      if (t > this.seconds - 5) state.target = 0.2;
      state.trumpet = Math.max(0, state.trumpet - dt * 1.6);
      if (tap) {
        state.trumpet = 1;
        audio.toot();
        burst(flyers[0].elephant.position.x, flyers[0].height + 1.2, flyers[0].elephant.position.z, 16, { speed: 3, size: 0.3, span: 0.8 });
      }
      moveFlyers(dt, time, true, move.y);
      const me = flyers[0];
      stars.forEach((star, i) => {
        const gap = wrap(star.angle - me.angle);
        if (star.live) star.mesh.rotation.y += dt * 3;
        if (gap > 0.3) star.ahead = true;
        if (star.live && !star.passed) {
          if (!star.ahead) {
            // Just put back behind her: it does not count until it comes round again.
          } else if (gap < -0.2) {
            star.passed = true; // she flew past this one
            state.chances += 1;
          } else if (Math.abs(gap) < 0.17 && Math.abs(star.height - me.height) < keeper.level().tall) {
            hideStar(star, i);
            star.passed = true;
            state.caught += 1;
            state.chances += 1;
            audio.chime(state.caught - 1);
            burst(star.mesh.position.x, star.height, star.mesh.position.z, 24, { speed: 3.5, size: 0.36, span: 0.9 });
          }
        } else if (gap < -2.2 && gap > -2.6) {
          // Well behind her now: put it back, on the next lap's wave.
          placeStar(star, i);
        }
      });
      const sign = wrap(me.angle);
      if (sign > 0 && state.lastSign < 0) state.lap += 1;
      state.lastSign = sign;
      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const flyer = flyers[which];
        const s = person.height / 2.2;
        at.set(side, 0.95 - 0.42 * s, -0.1).applyEuler(flyer.elephant.rotation).add(flyer.elephant.position);
        person.root.position.copy(at);
        person.heading = flyer.angle + Math.PI;
        person.root.rotation.y = person.heading;
      });
    },

    // Behind and a little above her elephant, looking ahead at the stars to come.
    view(t, ctx, position, look) {
      const me = flyers[0];
      const behind = me.angle - 0.62;
      position.set(center.x + Math.cos(behind) * (RADIUS + 3.4), me.height + 2.6, center.z - Math.sin(behind) * (RADIUS + 3.4));
      const ahead = me.angle + 0.5;
      look.set(center.x + Math.cos(ahead) * (RADIUS - 0.6), me.height + 0.6, center.z - Math.sin(ahead) * (RADIUS - 0.6));
    },

    end({ people, night }) {
      if (keeper.level().night && night) night(false);
      people.forEach((person) => person.sit(false));
      state.target = 0.22;
      starGlow.setStrength(0);
      stars.forEach((star, i) => hideStar(star, i));
    },
  };
}
