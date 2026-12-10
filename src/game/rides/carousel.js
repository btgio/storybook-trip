// The Starlight Carousel: the first ride. Golden stars hang just outside the
// horses; tap the wand as one goes by to catch it.
//
// A ride is a plain object the game can run without knowing what it is:
//   id, name, icon     what it is called, and its picture on the board button
//   gate { x, z }      where the hero stands to get on
//   exit { x, z, yaw } where the hero steps off and which way she faces; pick a
//                      direction that leaves the camera (10 m behind her) in the open
//   seconds            how long the ride lasts (or the longest it may last, if it has finished())
//   finished()         optional: true when the ride is over, for rides that end after laps rather than time
//   begin(ctx)         everyone gets on
//   hint               one line telling the player what to do
//   update(dt, t, ctx) called every frame; t is seconds since begin. Puts each
//                      rider where they belong and runs the ride's little game.
//   score()            what to show in the counter while riding, e.g. "⭐ 4"
//   summary()          one line for the end, e.g. "You caught 9 stars!"
//   view(t, ctx, position, look)  where the camera should be and look
//   idle(time, riding, dt)  called every frame, riding or not (riding = this ride is running)
//   end(ctx)           everyone gets off; the game puts them back at the gate
// ctx = { people, hero, audio, time, burst(x, y, z, count, options),
//         move { x, y } the stick, tap: true on a frame when the wand was pressed }
// Every ride must give the player something to do, and can never be failed.

import { levelKeeper } from './levels.js';
import * as THREE from 'three';
import { makeGlow } from '../glow.js';
import { rideMarker, starGeometry } from '../shapes.js';

// Which horse each family member rides, in family order (hero, Mama, Papa,
// Nae Nae): four horses in a row, the two girls in the middle.
const HORSES = [0, 7, 2, 1];

export function createCarousel({ scene, world }) {
  const c = world.carousel;
  const gate = { x: c.x + 8.2, z: c.z + 0.6 };
  const at = new THREE.Vector3();

  const marker = rideMarker(scene, gate);

  // The stars to catch: fixed in place just outside the platform, so the
  // horses carry the family past them one after another.
  const STARS = 6;
  const REACH = 0.42; // how close (in angle) a star must be to the hero to be caught
  const starMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.7, shininess: 90, specular: '#fff6c9' });
  const starGeo = starGeometry();
  const starGlow = makeGlow(STARS, { twinkle: 0.4, speed: 3, strength: 0 });
  const stars = [];
  for (let i = 0; i < STARS; i += 1) {
    const angle = (i / STARS) * Math.PI * 2 + 0.3;
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.position.set(c.x + Math.cos(angle) * 5.1, 2.7, c.z - Math.sin(angle) * 5.1);
    mesh.visible = false;
    scene.add(mesh);
    starGlow.position.setXYZ(i, mesh.position.x, mesh.position.y, mesh.position.z);
    starGlow.color.setXYZ(i, 1, 0.8, 0.3);
    starGlow.size.setX(i, 0);
    starGlow.phase.setX(i, i * 0.17);
    stars.push({ mesh, angle, back: 0 });
  }
  scene.add(starGlow.points);
  let caught = 0;
  let chances = 0; // how many times a star came within reach
  let rest = 0; // on the harder levels a wave at nothing makes the wand rest a moment, so timing matters
  const keeper = levelKeeper('omft.carousel', [
    { name: 'Gentle Gallop', icon: '🎠', speed: 1.0, reach: 0.42, seconds: 32 },
    { name: 'Quick Trot', icon: '💨', speed: 1.35, reach: 0.36, seconds: 34, rest: 0.5 },
    { name: 'Starlight Whirl', icon: '🌙', speed: 1.7, reach: 0.3, seconds: 36, night: true, rest: 0.8 },
  ], { goldAt: 0.65, silverAt: 0.3, goldenNote: 'Gold on every level! You are the star catcher.' });
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  return {
    id: 'carousel',
    name: 'Starlight Carousel',
    icon: '🎠',
    gate,
    exit: { x: gate.x + 1.5, z: gate.z, yaw: Math.PI },
    get seconds() {
      return keeper.level().seconds;
    },
    levels: keeper.levels,
    pick: keeper.pick,
    reward: () => keeper.reward(caught, chances),
    get hint() {
      return keeper.level().rest ? 'Tap the wand just as a star comes close. Not too early!' : 'Tap the wand when a star comes close!';
    },
    score: () => `⭐ ${caught}`,
    summary: () => (caught === 1 ? 'You caught 1 star!' : `You caught ${caught} stars!`),

    // Called every frame, riding or not, so the marker can pulse.
    idle(time, riding) {
      marker.idle(time, riding);
    },

    begin({ people, night }) {
      people.forEach((person, i) => {
        person.sit(true);
        c.seats[HORSES[i % HORSES.length]].userData.pole.visible = false;
      });
      c.setSpeed(keeper.level().speed);
      if (keeper.level().night && night) night(true);
      caught = 0;
      chances = 0;
      rest = 0;
      starGlow.setStrength(0.9);
      stars.forEach((star, i) => {
        star.back = 0;
        star.mesh.visible = true;
        starGlow.size.setX(i, 2.6);
      });
      starGlow.size.needsUpdate = true;
    },

    update(dt, t, { people, tap, audio, burst }) {
      if (t > this.seconds - 5) c.setSpeed(0.25);
      // The star game.
      const hero = c.ring.rotation.y + c.seats[HORSES[0]].rotation.y;
      let best = null;
      stars.forEach((star, i) => {
        if (!star.mesh.visible) {
          star.back -= dt;
          if (star.back <= 0 && Math.abs(wrap(star.angle - hero)) > 1.2) {
            star.mesh.visible = true;
            starGlow.size.setX(i, 2.6);
            starGlow.size.needsUpdate = true;
          }
          return;
        }
        const gap = Math.abs(wrap(star.angle - hero));
        const near = gap < keeper.level().reach;
        if (near && !star.wasNear) chances += 1;
        star.wasNear = near;
        // A star in reach grows and spins faster: "now!"
        star.mesh.scale.setScalar(near ? 1.9 : 1.2);
        star.mesh.rotation.y += dt * (near ? 9 : 2);
        if (near && (!best || gap < best.gap)) best = { star, i, gap };
      });
      rest = Math.max(0, rest - dt);
      if (tap && !best && rest <= 0) rest = keeper.level().rest || 0;
      else if (tap && best && rest <= 0) {
        const { star, i } = best;
        star.mesh.visible = false;
        star.back = 2.4;
        starGlow.size.setX(i, 0);
        starGlow.size.needsUpdate = true;
        caught += 1;
        audio.chime(caught - 1);
        burst(star.mesh.position.x, star.mesh.position.y, star.mesh.position.z, 26, { speed: 3.5, size: 0.36, span: 0.9 });
      }
      people.forEach((person, i) => {
        const seat = c.seats[HORSES[i % HORSES.length]];
        seat.userData.horse.getWorldPosition(at);
        const s = person.height / 2.2; // the pack characters are 2.2 units tall
        person.root.position.set(at.x, at.y + 0.3 - 0.42 * s, at.z);
        person.heading = c.ring.rotation.y + seat.rotation.y + Math.PI; // nose along the way round
        person.root.rotation.y = person.heading;
      });
    },

    // The camera rides along just outside the carousel, so the park spins by behind the family.
    view(t, ctx, position, look) {
      // Aim at the middle of the four horses (half a horse-gap ahead of the hero).
      const middle = c.ring.rotation.y + c.seats[HORSES[0]].rotation.y + Math.PI / 8;
      position.set(c.x + Math.cos(middle) * 12, 3.6, c.z - Math.sin(middle) * 12);
      look.set(c.x + Math.cos(middle) * 2.6, 2.7, c.z - Math.sin(middle) * 2.6);
    },

    end({ people, night }) {
      if (keeper.level().night && night) night(false);
      people.forEach((person, i) => {
        person.sit(false);
        c.seats[HORSES[i % HORSES.length]].userData.pole.visible = true;
      });
      c.setSpeed(0.45);
      starGlow.setStrength(0);
      stars.forEach((star) => {
        star.mesh.visible = false;
      });
    },
  };
}
