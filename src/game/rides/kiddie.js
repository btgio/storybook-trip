// Storybook Kiddie Coaster: a caterpillar train on a small loop of track
// with one hill. Stars float beside the rails; lean the stick toward a star
// as the train passes to grab it. The wand throws hands in the air.
//
// See carousel.js for what a ride must provide, and track.js for the rails.

import * as THREE from 'three';
import { mergeInside } from '../bake.js';
import { makeGlow } from '../glow.js';
import { rideMarker, starGeometry } from '../shapes.js';
import { aimAlong, buildTrack } from './track.js';

// Round the loop: [x, height, z]. Starts in the station, climbs the lift
// hill, swoops down and comes back.
const LOOP = [
  [60, 1.0, -101], [60, 1.0, -111], [60.5, 3.6, -119], [62, 7.0, -126], [68, 8.0, -130],
  [75, 7.0, -127], [78.5, 3.2, -118], [78, 2.0, -110], [76, 4.4, -103], [70.5, 3.4, -98],
  [65, 1.6, -96.5], [61.5, 1.0, -97.5],
];
const LAPS = 2;
const CARS = 3;
const GAP = 2.3; // metres between cars

function makeCar(index) {
  const car = new THREE.Group();
  const green = new THREE.MeshLambertMaterial({ color: index % 2 ? '#8fd66a' : '#5fbf5a' });
  const dark = new THREE.MeshLambertMaterial({ color: '#3f8f45' });
  const seat = new THREE.MeshLambertMaterial({ color: '#ffd978' });
  // A round tub with a seat inside.
  const tub = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), green);
  tub.scale.set(0.95, 0.95, 1.12);
  tub.position.y = 0.95;
  tub.material.side = THREE.DoubleSide;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), seat);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.y = 1.12;
  floor.position.y = 0.62;
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.07, 8, 28), seat);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.y = 1.12;
  stripe.position.y = 1.2;
  car.add(tub, floor, stripe);
  for (const side of [-1, 1]) {
    for (const z of [0.55, -0.55]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.5, 0.2, z);
      car.add(wheel);
    }
  }
  if (index === 0) {
    // The caterpillar's head leads the way.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 16), green);
    head.position.set(0, 1.05, 1.5);
    car.add(head);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      eye.position.set(side * 0.28, 1.3, 2.05);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#3b2f2a' }));
      pupil.position.set(side * 0.28, 1.3, 2.2);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), dark);
      stalk.position.set(side * 0.3, 1.95, 1.5);
      stalk.rotation.z = -side * 0.35;
      const bobble = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), seat);
      bobble.position.set(side * 0.4, 2.24, 1.5);
      car.add(eye, pupil, stalk, bobble);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: '#3b2f2a' }));
    smile.position.set(0, 0.98, 2.16);
    smile.rotation.z = Math.PI;
    car.add(smile);
  }
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return mergeInside(car);
}

export function createKiddie({ scene, world }) {
  const track = buildTrack(scene, LOOP, { rail: '#e8475c' });
  const gate = { x: 56.6, z: -106.5 };
  const marker = rideMarker(scene, gate);
  const f = { position: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3() };

  // Keep walkers from strolling through the low parts of the track.
  for (let s = 0; s < track.length; s += 2.4) {
    track.frame(s, f);
    if (f.position.y < 3.2) world.colliders.push({ x: f.position.x, z: f.position.z, r: 1.1 });
  }
  // A little station platform with golden posts (no roof, so the camera never clips it).
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 9), new THREE.MeshLambertMaterial({ color: '#fff3dc' }));
  platform.position.set(58.2, 0.25, -106);
  platform.receiveShadow = true;
  scene.add(platform);
  for (const z of [-102, -110]) {
    for (const x of [57.2, 61.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 8), new THREE.MeshLambertMaterial({ color: '#f5c542' }));
      pole.position.set(x, 2.2, z);
      scene.add(pole);
    }
  }

  const cars = [];
  for (let i = 0; i < CARS; i += 1) {
    const car = makeCar(i);
    scene.add(car);
    cars.push(car);
  }

  // Stars beside the track, alternating sides.
  const starMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.7, shininess: 90, specular: '#fff6c9' });
  const starGeo = starGeometry();
  const stars = [];
  const STATION = 5; // where the front car waits, metres along the track
  for (let s = STATION + 14, i = 0; s < track.length + STATION - 8; s += 7.5, i += 1) {
    const side = i % 3 === 2 ? (i % 2 ? 1 : -1) : i % 2 ? -1 : 1;
    track.frame(s, f);
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.scale.setScalar(1.5);
    mesh.position.copy(f.position).addScaledVector(f.right, side * 1.7);
    mesh.position.y += 1.5;
    mesh.visible = false;
    scene.add(mesh);
    stars.push({ mesh, s: s % track.length, side, live: false });
  }
  const starGlow = makeGlow(stars.length, { twinkle: 0.4, speed: 3, strength: 0 });
  stars.forEach((star, i) => {
    starGlow.position.setXYZ(i, star.mesh.position.x, star.mesh.position.y, star.mesh.position.z);
    starGlow.color.setXYZ(i, 1, 0.8, 0.3);
    starGlow.size.setX(i, 0);
    starGlow.phase.setX(i, i * 0.19);
  });
  scene.add(starGlow.points);
  const setStar = (star, i, on) => {
    star.live = on;
    star.mesh.visible = on;
    starGlow.size.setX(i, on ? 3 : 0);
    starGlow.size.needsUpdate = true;
  };

  let highest = 0;
  for (const [, y] of LOOP) highest = Math.max(highest, y);
  const state = { s: STATION, speed: 0, lean: 0, caught: 0, travelled: 0, done: false, clack: 0, wasHigh: false };

  function place(lean) {
    cars.forEach((car, i) => {
      track.frame(state.s - i * GAP, f);
      aimAlong(car, f, i === 0 ? lean * 0.3 : lean * 0.3 * (1 - i * 0.25));
    });
  }
  place(0);

  const seat = new THREE.Vector3();
  // [which car, how far to the side]: the girls in front, the grown-ups behind.
  const SEATS = [[0, 0.4], [1, 0.42], [1, -0.42], [0, -0.4]];

  return {
    id: 'kiddie',
    name: 'Storybook Kiddie Coaster',
    icon: '🐛',
    gate,
    exit: { x: gate.x - 1.6, z: gate.z, yaw: Math.PI / 2 },
    seconds: 120, // a safety net; the ride really ends after its laps
    hint: 'Lean left and right to grab the stars!',
    score: () => `⭐ ${state.caught}`,
    summary: () => (state.caught === 1 ? 'You grabbed 1 star!' : `You grabbed ${state.caught} stars!`),
    finished: () => state.done,

    idle(time, riding) {
      marker.idle(time, riding);
    },

    begin({ people }) {
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: STATION, speed: 0, lean: 0, caught: 0, travelled: 0, done: false, wasHigh: false });
      starGlow.setStrength(0.9);
      stars.forEach((star, i) => setStar(star, i, true));
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      track.frame(state.s, f);
      const total = track.length * LAPS;
      const left = total - state.travelled;
      // Fast in the dips, slow at the top, and a steady pull up the lift hill.
      const climbing = f.forward.y > 0.12;
      let want = 4.6 + (highest - f.position.y) * 1.25;
      if (climbing) want = Math.min(want, 4.2);
      if (left < 12) want = Math.max(0.6, left * 0.7); // glide back into the station
      state.speed += (want - state.speed) * Math.min(1, dt * (want > state.speed ? 1.6 : 2.4));
      const step = Math.min(state.speed * dt, Math.max(0, left));
      state.s += step;
      state.travelled += step;
      if (left <= 0.05) state.done = true;

      // Click-clack up the hill, and a whoosh over the top.
      if (climbing && state.speed > 1) {
        state.clack -= dt;
        if (state.clack <= 0) {
          state.clack = 0.22;
          audio.clack();
        }
      }
      const high = f.position.y > highest - 0.6;
      if (state.wasHigh && !high) audio.whoosh();
      state.wasHigh = high;

      state.lean += (move.x - state.lean) * Math.min(1, dt * 7);
      place(state.lean);
      if (tap) burst(cars[0].position.x, cars[0].position.y + 2.4, cars[0].position.z, 16, { speed: 3, size: 0.3, span: 0.8 });

      const here = state.s % track.length;
      stars.forEach((star, i) => {
        let gap = star.s - here;
        if (gap > track.length / 2) gap -= track.length;
        if (gap < -track.length / 2) gap += track.length;
        if (star.live) {
          star.mesh.rotation.y += dt * 3;
          if (Math.abs(gap) < 1.3 && state.lean * star.side > 0.35) {
            setStar(star, i, false);
            state.caught += 1;
            audio.chime(state.caught - 1);
            burst(star.mesh.position.x, star.mesh.position.y, star.mesh.position.z, 24, { speed: 3.5, size: 0.36, span: 0.9 });
          }
        } else if (gap < -20 && gap > -26 && left > 30) {
          setStar(star, i, true); // back again for the next lap
        }
      });

      people.forEach((person, i) => {
        const [which, side] = SEATS[i % SEATS.length];
        const car = cars[which];
        const s = person.height / 2.2;
        seat.set(side, 1.0 - 0.42 * s, -0.05).applyQuaternion(car.quaternion).add(car.position);
        person.root.position.copy(seat);
        person.heading = Math.atan2(f.forward.x, f.forward.z);
        person.root.rotation.y = person.heading;
      });
    },

    // Behind and above the train, looking down the track ahead.
    view(t, ctx, position, look) {
      track.frame(state.s - 10, f);
      position.copy(f.position);
      position.y += 4.6;
      track.frame(state.s + 3.5, f);
      look.copy(f.position);
      look.y += 1.6;
    },

    end({ people }) {
      people.forEach((person) => person.sit(false));
      starGlow.setStrength(0);
      stars.forEach((star, i) => setStar(star, i, false));
      state.s = STATION;
      place(0);
    },
  };
}
