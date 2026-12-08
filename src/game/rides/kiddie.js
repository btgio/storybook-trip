// Storybook Kiddie Coaster: a caterpillar train on a small loop of track
// with one hill. Stars float beside the rails; lean the stick toward a star
// as the train passes to grab it. From level 2, balloons hang over the track
// to pop with the wand.
//
// It has three levels, each faster than the last. Every ride earns a medal
// (bronze at the very least, so it can never be failed), a medal opens the
// next level, and gold on all three turns the train golden.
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
const CARS = 3;
// `run` is how many stars sit on one side before they swap; `swap` is the
// longer gap that gives her time to lean the other way.
const LEVELS = [
  { name: 'Sunny Loop', icon: '☀️', laps: 2, base: 4.6, gain: 1.25, climb: 4.2, spacing: 7.5, run: 1, swap: 7.5, balloons: 0 },
  { name: 'Zoomy Loop', icon: '💨', laps: 2, base: 6.0, gain: 1.4, climb: 5.2, spacing: 6, run: 2, swap: 8.5, balloons: 4 },
  { name: 'Starlight Dash', icon: '🌙', laps: 3, base: 7.0, gain: 1.55, climb: 6.2, spacing: 5, run: 3, swap: 9.5, balloons: 6, night: true },
];
const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const MEDAL_COINS = [0, 5, 10, 20];
const MAX_STARS = 24;
const MAX_BALLOONS = 6;
const BALLOON_TONES = ['#ff5fa2', '#35c4e8', '#ffb300', '#b05cff', '#58c98a', '#ff7a3d'];
// The train's paint: shared, so winning every gold can turn it golden.
const PAINT = {
  light: new THREE.MeshLambertMaterial({ color: '#8fd66a', side: THREE.DoubleSide }),
  body: new THREE.MeshLambertMaterial({ color: '#5fbf5a', side: THREE.DoubleSide }),
  dark: new THREE.MeshLambertMaterial({ color: '#3f8f45' }),
  seat: new THREE.MeshLambertMaterial({ color: '#ffd978' }),
};
function paintTrain(golden) {
  PAINT.light.color.set(golden ? '#ffe27a' : '#8fd66a');
  PAINT.body.color.set(golden ? '#f5c542' : '#5fbf5a');
  PAINT.dark.color.set(golden ? '#c98a12' : '#3f8f45');
  PAINT.seat.color.set(golden ? '#fff6dc' : '#ffd978');
}
const GAP = 2.3; // metres between cars

function makeCar(index) {
  const car = new THREE.Group();
  const green = index % 2 ? PAINT.light : PAINT.body;
  const { dark, seat } = PAINT;
  // A round tub with a seat inside.
  const tub = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), green);
  tub.scale.set(0.95, 0.95, 1.12);
  tub.position.y = 0.95;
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

  // Stars beside the track and balloons over it. Both are pools, laid out
  // afresh for whichever level is being ridden.
  const starMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.7, shininess: 90, specular: '#fff6c9' });
  const starGeo = starGeometry();
  const STATION = 5; // where the front car waits, metres along the track
  const stars = [];
  for (let i = 0; i < MAX_STARS; i += 1) {
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.scale.setScalar(1.5);
    mesh.visible = false;
    scene.add(mesh);
    stars.push({ mesh, s: 0, side: 1, live: false, used: false });
  }
  const starGlow = makeGlow(MAX_STARS, { twinkle: 0.4, speed: 3, strength: 0 });
  stars.forEach((star, i) => {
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
  const balloonGeo = new THREE.SphereGeometry(0.85, 18, 14);
  const stringGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.3, 5);
  const stringMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const balloons = [];
  for (let i = 0; i < MAX_BALLOONS; i += 1) {
    const tone = BALLOON_TONES[i % BALLOON_TONES.length];
    const mesh = new THREE.Mesh(balloonGeo, new THREE.MeshPhongMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.25, shininess: 80 }));
    mesh.scale.y = 1.15;
    const string = new THREE.Mesh(stringGeo, stringMat);
    string.position.y = -1.3;
    mesh.add(string);
    mesh.visible = false;
    scene.add(mesh);
    balloons.push({ mesh, s: 0, y: 0, live: false, used: false, tone: new THREE.Color(tone) });
  }
  // Lay the stars and balloons out for a level. Returns how many points a lap holds.
  function layOut(level) {
    let count = 0;
    let onSide = 0;
    let side = 1;
    let s = STATION + 14;
    const last = track.length + STATION - 8;
    stars.forEach((star, i) => {
      star.used = s < last;
      if (star.used) {
        track.frame(s, f);
        star.s = s % track.length;
        star.side = side;
        star.mesh.position.copy(f.position).addScaledVector(f.right, side * 1.7);
        star.mesh.position.y += 1.5;
        starGlow.position.setXYZ(i, star.mesh.position.x, star.mesh.position.y, star.mesh.position.z);
        count += 1;
        onSide += 1;
        if (onSide >= level.run) {
          onSide = 0;
          side = -side;
          s += level.swap;
        } else {
          s += level.spacing;
        }
      }
      setStar(star, i, star.used);
    });
    starGlow.position.needsUpdate = true;
    balloons.forEach((balloon, i) => {
      balloon.used = i < level.balloons;
      if (balloon.used) {
        const at = STATION + 20 + ((i + 0.5) / level.balloons) * (track.length - 30);
        track.frame(at, f);
        balloon.s = at % track.length;
        balloon.y = f.position.y + 3.5;
        balloon.mesh.position.set(f.position.x, balloon.y, f.position.z);
        count += 2;
      }
      balloon.live = balloon.used;
      balloon.mesh.visible = balloon.used;
    });
    return count;
  }

  // What she has earned so far: how many levels are open, and her best medal on each.
  const saved = (() => {
    try {
      const data = JSON.parse(localStorage.getItem('omft.coaster'));
      if (data && Array.isArray(data.best)) return { open: Math.min(LEVELS.length, Math.max(1, data.open || 1)), best: LEVELS.map((_, i) => data.best[i] || 0) };
    } catch {
      // start fresh
    }
    return { open: 1, best: LEVELS.map(() => 0) };
  })();
  const allGold = () => saved.best.every((medal) => medal === 3);
  paintTrain(allGold());

  let highest = 0;
  for (const [, y] of LOOP) highest = Math.max(highest, y);
  const state = { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, possible: 1, level: 0, travelled: 0, done: false, clack: 0, wasHigh: false };
  const medalFor = () => (state.points >= state.possible * 0.8 ? 3 : state.points >= state.possible * 0.45 ? 2 : 1);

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
    seconds: 170, // a safety net; the ride really ends after its laps
    get hint() {
      return LEVELS[state.level].balloons ? 'Lean to grab stars, and pop balloons with your wand!' : 'Lean left and right to grab the stars!';
    },
    score: () => `⭐ ${state.points}`,
    summary: () => (state.points === 1 ? 'You scored 1 point!' : `You scored ${state.points} points!`),
    finished: () => state.done,
    auto(on) {
      state.auto = on; // tests only
    },

    // The levels to choose from when boarding, and which one to ride.
    levels: () => LEVELS.map((level, i) => ({ name: level.name, icon: level.icon, medal: saved.best[i], locked: i >= saved.open })),
    pick(index) {
      state.level = Math.max(0, Math.min(saved.open - 1, index));
    },
    // Called once as the ride ends: the medal, and what it has opened.
    reward() {
      const medal = medalFor();
      const wasGolden = allGold();
      const better = medal > saved.best[state.level];
      if (better) saved.best[state.level] = medal;
      let opened = null;
      if (state.level + 1 >= saved.open && saved.open < LEVELS.length) {
        saved.open += 1;
        opened = LEVELS[saved.open - 1].name;
      }
      localStorage.setItem('omft.coaster', JSON.stringify(saved));
      const golden = !wasGolden && allGold();
      if (golden) paintTrain(true);
      return { medal, medalName: MEDALS[medal], coins: MEDAL_COINS[medal] + (golden ? 50 : 0), better, opened, golden, level: LEVELS[state.level].name, points: state.points, possible: state.possible, canGoHigher: medal < 3 };
    },

    idle(time, riding) {
      marker.idle(time, riding);
    },

    begin({ people, night }) {
      const level = LEVELS[state.level];
      people.forEach((person) => person.sit(true));
      Object.assign(state, { s: STATION, speed: 0, lean: 0, caught: 0, points: 0, travelled: 0, done: false, wasHigh: false });
      starGlow.setStrength(0.9);
      state.possible = layOut(level) * level.laps;
      if (level.night && night) night(true);
    },

    update(dt, t, { people, move, tap, audio, burst }) {
      const level = LEVELS[state.level];
      track.frame(state.s, f);
      const total = track.length * level.laps;
      const left = total - state.travelled;
      // Fast in the dips, slow at the top, and a steady pull up the lift hill.
      const climbing = f.forward.y > 0.12;
      let want = level.base + (highest - f.position.y) * level.gain;
      if (climbing) want = Math.min(want, level.climb);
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

      const here = state.s % track.length;
      const wrap = (gap) => (gap > track.length / 2 ? gap - track.length : gap < -track.length / 2 ? gap + track.length : gap);
      let lean = move.x;
      let pop = tap;
      if (state.auto) {
        // For the automated check only: leans toward the next star and pops every balloon.
        let nearest = Infinity;
        for (const star of stars) {
          const gap = star.used && star.live ? wrap(star.s - here) : -99;
          if (gap > -1.3 && gap < nearest) {
            nearest = gap;
            lean = star.side;
          }
        }
        pop = true;
      }
      state.lean += (lean - state.lean) * Math.min(1, dt * 7);
      place(state.lean);
      if (tap) burst(cars[0].position.x, cars[0].position.y + 2.4, cars[0].position.z, 16, { speed: 3, size: 0.3, span: 0.8 });

      // Balloons over the track: the wand pops the one the train is passing under.
      const reach = Math.max(2.6, state.speed * 0.24);
      for (const balloon of balloons) {
        if (!balloon.used) continue;
        const gap = wrap(balloon.s - here);
        if (balloon.live) {
          balloon.mesh.position.y = balloon.y + Math.sin(t * 2 + balloon.s) * 0.18;
          if (pop && Math.abs(gap) < reach) {
            balloon.live = false;
            balloon.mesh.visible = false;
            state.points += 2;
            audio.boing();
            burst(balloon.mesh.position.x, balloon.mesh.position.y, balloon.mesh.position.z, 30, { speed: 5, size: 0.4, span: 0.8, color: balloon.tone });
          }
        } else if (gap < -20 && gap > -26 && left > 30) {
          balloon.live = true;
          balloon.mesh.visible = true;
        }
      }
      stars.forEach((star, i) => {
        if (!star.used) return;
        const gap = wrap(star.s - here);
        if (star.live) {
          star.mesh.rotation.y += dt * 3;
          if (Math.abs(gap) < 1.3 && state.lean * star.side > 0.35) {
            setStar(star, i, false);
            state.caught += 1;
            state.points += 1;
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

    end({ people, night }) {
      people.forEach((person) => person.sit(false));
      starGlow.setStrength(0);
      stars.forEach((star, i) => setStar(star, i, false));
      for (const balloon of balloons) {
        balloon.live = false;
        balloon.mesh.visible = false;
      }
      if (LEVELS[state.level].night && night) night(false);
      state.s = STATION;
      place(0);
    },
  };
}
