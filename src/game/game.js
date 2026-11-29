// The game: a hero you steer through the park with the family following,
// a camera that stays behind, golden Star Keys to find, and fireworks over
// the castle when they are all found.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createAudio } from './audio.js';
import { cropToSquare, faceStore, pickPhoto } from './faces.js';
import { createInput } from './input.js';
import { makePerson } from './people.js';
import { loadSlot } from './slots.js';
import { clamp, lerp, turnToward } from './util.js';
import { BOUNDS, CASTLE, PLAZA, buildWorld } from './world.js';

const MODELS = './models';
const FAMILY = [
  { id: 'marella', name: 'Marella', file: 'hero.glb', height: 1.25, color: '#8fd6f2' },
  { id: 'mama', name: 'Mama', file: 'mama.glb', height: 1.7, color: '#d9566b' },
  { id: 'papa', name: 'Papa', file: 'papa.glb', height: 1.85, color: '#3f9aa0' },
  { id: 'naenae', name: 'Nae Nae', file: 'naenae.glb', height: 0.9, color: '#f58fc0' },
];
const KEY_SPOTS = [
  [0, 22], [-5.6, 9], [5.6, -4], [-16, 31], [17, 26], [-19, 2],
  [20, 6], [-7, -24], [7.5, -29], [-24, -24], [25, -18], [0, -37],
];
const WALK_SPEED = 4.2;

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 0.42 : 0.18;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, -Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  geometry.center();
  return geometry;
}

export async function createGame({ canvas, ui, onProgress = () => {} }) {
  const audio = createAudio();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#d9f0fb', 70, 300);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1200);

  scene.add(new THREE.HemisphereLight('#eaf6ff', '#9fcf7a', 1.9));
  const sun = new THREE.DirectionalLight('#fff3da', 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 200 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const sunOffset = new THREE.Vector3(34, 46, 14);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A tall, narrow screen needs a wider view to keep the family in frame.
    camera.fov = camera.aspect < 1 ? 68 : 50;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- world ----
  const loader = new GLTFLoader();
  onProgress('Building the park…');
  const world = await buildWorld(scene, loader, MODELS);

  // ---- family ----
  onProgress('Waking the family…');
  const people = [];
  for (const member of FAMILY) {
    const gltf = await loadSlot(loader, `${MODELS}/${member.file}`);
    const person = await makePerson({ ...member, gltf });
    person.name = member.name;
    person.setFace(await faceStore.get(member.id));
    scene.add(person.root);
    people.push(person);
  }
  const hero = people[0];
  const start = { x: 0, z: 44 };
  people.forEach((person, i) => {
    person.root.position.set(start.x + (i % 2 ? 0.9 : -0.9) * (i > 0 ? 1 : 0), 0, start.z + i * 1.5);
    person.root.rotation.y = Math.PI;
    person.heading = Math.PI;
  });
  const trail = [];
  for (let i = 0; i < 60; i += 1) trail.push({ x: start.x, z: start.z + i * 0.2 });

  // ---- Star Keys ----
  const found = new Set(JSON.parse(localStorage.getItem('omft.keys') || '[]'));
  const keyGeo = starGeometry();
  const keyMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.55, shininess: 90, specular: '#fff6c9' });
  const keys = KEY_SPOTS.map(([x, z], index) => {
    const mesh = new THREE.Mesh(keyGeo, keyMat);
    mesh.position.set(x, 1.15, z);
    mesh.castShadow = true;
    mesh.visible = !found.has(index);
    scene.add(mesh);
    return { index, mesh, x, z, pop: 0 };
  });

  // ---- fireworks ----
  const bursts = [];
  let showUntil = 0;
  let nextBurst = 0;
  function launch(time) {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const velocity = [];
    const origin = new THREE.Vector3(CASTLE.x + (Math.random() - 0.5) * 50, 34 + Math.random() * 18, CASTLE.z + (Math.random() - 0.5) * 16);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const speed = 9 + Math.random() * 4;
      velocity.push(new THREE.Vector3(Math.sin(b) * Math.cos(a) * speed, Math.cos(b) * speed, Math.sin(b) * Math.sin(a) * speed));
      positions.set([origin.x, origin.y, origin.z], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const color = new THREE.Color().setHSL(Math.random(), 0.9, 0.65);
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    points.frustumCulled = false;
    scene.add(points);
    bursts.push({ points, velocity, born: time });
    audio.boom();
  }

  // ---- HUD ----
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="pill keys"><span class="star">★</span><span class="count"></span></div>
    <div class="buttons">
      <button class="round mute" aria-label="Sound"></button>
      <button class="round gear" aria-label="Family faces">⚙</button>
    </div>
    <div class="toast"></div>`;
  ui.appendChild(hud);
  const countEl = hud.querySelector('.count');
  const toastEl = hud.querySelector('.toast');
  const muteEl = hud.querySelector('.mute');
  const showCount = () => {
    countEl.textContent = `${found.size} / ${keys.length}`;
  };
  const showMute = () => {
    muteEl.textContent = audio.isMuted() ? '\u{1F507}' : '\u{1F50A}';
  };
  showCount();
  showMute();
  let toastTimer = 0;
  const toast = (text, seconds = 3) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), seconds * 1000);
  };
  muteEl.addEventListener('click', () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    showMute();
  });

  // ---- family faces panel (for a grown-up) ----
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="sheet">
      <h2>Family faces</h2>
      <p>Pick a photo for each person. Photos stay on this iPad and are never sent anywhere.</p>
      <div class="rows"></div>
      <div class="foot">
        <button class="wide reset">Hide the Star Keys again</button>
        <button class="wide close">Done</button>
      </div>
    </div>`;
  ui.appendChild(panel);
  const rows = panel.querySelector('.rows');
  for (const person of people) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span class="who"></span><button class="wide choose">Choose photo</button><button class="wide remove">Use drawn face</button>`;
    row.querySelector('.who').textContent = person.name;
    row.querySelector('.choose').addEventListener('click', async () => {
      const file = await pickPhoto();
      if (!file) return;
      try {
        const blob = await cropToSquare(file);
        await faceStore.set(person.id, blob);
        await person.setFace(blob);
        toast(`${person.name} has a new face!`);
      } catch {
        toast('That photo could not be used. Try another one.');
      }
    });
    row.querySelector('.remove').addEventListener('click', async () => {
      await faceStore.remove(person.id);
      await person.setFace(null);
    });
    rows.appendChild(row);
  }
  hud.querySelector('.gear').addEventListener('click', () => panel.classList.add('open'));
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));
  panel.querySelector('.reset').addEventListener('click', () => {
    found.clear();
    localStorage.setItem('omft.keys', '[]');
    keys.forEach((key) => {
      key.mesh.visible = true;
      key.mesh.scale.setScalar(1);
      key.pop = 0;
    });
    showCount();
    panel.classList.remove('open');
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---- input ----
  const input = createInput(canvas, ui);
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // ---- the loop ----
  const view = { yaw: Math.PI, distance: 10.5, height: 5.6 };
  const look = new THREE.Vector3();
  let time = 0;
  let greeted = false;

  function pushOut(position, radius) {
    for (const c of world.colliders) {
      const dx = position.x - c.x;
      const dz = position.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 0.0001) {
        position.x = c.x + (dx / d) * min;
        position.z = c.z + (dz / d) * min;
      }
    }
    position.x = clamp(position.x, -BOUNDS.x, BOUNDS.x);
    position.z = clamp(position.z, BOUNDS.zMin, BOUNDS.zMax);
  }

  function update(dt) {
    time += dt;
    const move = input.read();
    const strength = Math.min(1, Math.hypot(move.x, move.y));
    const forward = { x: Math.sin(view.yaw), z: Math.cos(view.yaw) };
    const right = { x: -Math.cos(view.yaw), z: Math.sin(view.yaw) };
    const vx = (right.x * move.x + forward.x * move.y) * WALK_SPEED;
    const vz = (right.z * move.x + forward.z * move.y) * WALK_SPEED;
    const speed = Math.hypot(vx, vz);

    const hp = hero.root.position;
    if (strength > 0.08) {
      hp.x += vx * dt;
      hp.z += vz * dt;
      pushOut(hp, 0.45);
      hero.heading = turnToward(hero.heading, Math.atan2(vx, vz), dt * 12);
      // Pushing sideways swings the camera round, so she can steer anywhere.
      // Walking toward the camera does not turn it, so her face stays in view.
      view.yaw -= move.x * 1.25 * dt;
      const last = trail[0];
      if (Math.hypot(hp.x - last.x, hp.z - last.z) > 0.2) {
        trail.unshift({ x: hp.x, z: hp.z });
        trail.length = Math.min(trail.length, 80);
      }
    }
    hero.root.rotation.y = hero.heading;
    hero.update(dt, strength > 0.08 ? speed : 0);

    // The others follow in a line along her trail.
    for (let i = 1; i < people.length; i += 1) {
      const follower = people[i];
      // Two walk either side and one tucks in behind, so the hero is never hidden.
      const [back, side] = [[5, -1.05], [5, 1.05], [9, 0]][i - 1];
      const spot = trail[Math.min(trail.length - 1, back)];
      const fp = follower.root.position;
      const dx = spot.x + Math.cos(hero.heading) * side - fp.x;
      const dz = spot.z - Math.sin(hero.heading) * side - fp.z;
      const gap = Math.hypot(dx, dz);
      let followerSpeed = 0;
      if (gap > 0.25) {
        followerSpeed = Math.min(WALK_SPEED * 1.25, gap * 4);
        fp.x += (dx / gap) * followerSpeed * dt;
        fp.z += (dz / gap) * followerSpeed * dt;
        follower.heading = turnToward(follower.heading, Math.atan2(dx, dz), dt * 10);
      }
      follower.root.rotation.y = follower.heading;
      follower.update(dt, followerSpeed);
    }

    // Star Keys
    for (const key of keys) {
      if (!key.mesh.visible) continue;
      key.mesh.rotation.y = time * 2 + key.index;
      key.mesh.position.y = 1.15 + Math.sin(time * 2.4 + key.index) * 0.14;
      if (key.pop > 0) {
        key.pop += dt * 3;
        key.mesh.scale.setScalar(1 + key.pop * 1.6);
        key.mesh.position.y += key.pop * 1.4;
        if (key.pop >= 1) key.mesh.visible = false;
      } else if (Math.hypot(hp.x - key.x, hp.z - key.z) < 1.5) {
        key.pop = 0.001;
        found.add(key.index);
        localStorage.setItem('omft.keys', JSON.stringify([...found]));
        audio.chime(found.size - 1);
        showCount();
        if (found.size === keys.length) {
          audio.fanfare();
          toast('You found every Star Key! Look at the castle!', 6);
          showUntil = time + 24;
        } else {
          toast(`Star Key ${found.size} of ${keys.length}!`, 2);
        }
      }
    }

    // Fireworks
    if (time < showUntil && time > nextBurst) {
      launch(time);
      nextBurst = time + 0.5 + Math.random() * 0.7;
    }
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const burst = bursts[i];
      const age = time - burst.born;
      const positions = burst.points.geometry.attributes.position;
      burst.velocity.forEach((v, j) => {
        v.multiplyScalar(1 - dt * 1.4);
        v.y -= dt * 3.2;
        positions.setXYZ(j, positions.getX(j) + v.x * dt, positions.getY(j) + v.y * dt, positions.getZ(j) + v.z * dt);
      });
      positions.needsUpdate = true;
      burst.points.material.opacity = clamp(1.6 - age * 0.8, 0, 1);
      if (age > 2.1) {
        scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        bursts.splice(i, 1);
      }
    }

    if (!greeted && time > 1.2) {
      greeted = true;
      toast(move.gamepad ? 'Use the stick to walk. Find the golden Star Keys!' : 'Touch and drag to walk. Find the golden Star Keys!', 5);
    }

    world.update(time, dt);

    // Camera: behind and above, looking a little ahead.
    const cx = hp.x - forward.x * view.distance;
    const cz = hp.z - forward.z * view.distance;
    camera.position.x = lerp(camera.position.x, cx, Math.min(1, dt * 6));
    camera.position.z = lerp(camera.position.z, cz, Math.min(1, dt * 6));
    camera.position.y = view.height;
    look.set(hp.x + forward.x * 3, 1.2, hp.z + forward.z * 3);
    camera.lookAt(look);

    sun.target.position.set(hp.x, 0, hp.z);
    sun.position.copy(sun.target.position).add(sunOffset);
  }

  // Start the camera in place, facing the castle down the street.
  camera.position.set(start.x, view.height, start.z + view.distance);
  camera.lookAt(PLAZA.x, 1.2, start.z - 3);

  let last = performance.now();
  let running = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (running) {
      update(dt);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    running = document.visibilityState === 'visible';
    last = performance.now();
  });
  requestAnimationFrame(frame);

  return {
    usesRealCastle: world.usesRealCastle,
    usesRealHero: hero.isModel,
    // for tests
    debug: { hero, keys, found, view, people, renderer },
  };
}
