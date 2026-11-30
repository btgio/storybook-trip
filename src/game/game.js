// The game: a title screen over the castle at night, then the hero walks the
// park with the family following, a camera that stays behind, golden Star
// Keys to find, a wand that throws sparkles, day and night, and fireworks
// over the castle when every key is found.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createAudio } from './audio.js';
import { CART_STOP, COUSIN_SPOT, TREATS, buildCart, makeTreatPopup } from './cart.js';
import { adjustFace, faceStore, pickPhoto } from './faces.js';
import { glowUniforms, makeGlow, makeSparkles } from './glow.js';
import { createInput } from './input.js';
import { LOOKS, makePerson } from './people.js';
import { createCarousel } from './rides/carousel.js';
import { createFlyers } from './rides/flyers.js';
import { createKiddie } from './rides/kiddie.js';
import { createTeacups } from './rides/teacups.js';
import { starGeometry } from './shapes.js';
import { loadSlot } from './slots.js';
import { clamp, lerp, smooth, turnToward } from './util.js';
import { BOUNDS, CASTLE, PLAZA, buildWorld } from './world.js';

const MODELS = './models';
const FAMILY = [
  { id: 'marella', name: 'Marella', file: 'hero.glb', height: 1.25, color: '#8fd6f2' },
  { id: 'mama', name: 'Mama', file: 'mama.glb', height: 1.7, color: '#d9566b' },
  { id: 'papa', name: 'Papa', file: 'papa.glb', height: 1.85, color: '#3f9aa0' },
  { id: 'naenae', name: 'Nae Nae', file: 'naenae.glb', height: 0.9, color: '#f58fc0' },
];
// Twelve Star Keys, spread over every land so there is a reason to explore.
const KEY_SPOTS = [
  [0, 20], [5.6, -4], [-7, -26], // Main Street and the hub
  [-52, -1], [-40, -12], // Adventureland
  [-82, -40], [-70, -22], // Frontierland
  [-44, -57], // Liberty Square
  [-9, -108], [44, -110], [36, -86], // Fantasyland
  [58, -20], // Tomorrowland
];
// Family who stand in the park instead of following: the grandparents wave
// by the entrance and Cousin runs the treat cart on the hub.
const OTHERS = [
  { id: 'anya', name: 'Anya', height: 1.62, color: '#b79cf2', x: -6.6, z: 42.6, yaw: Math.PI / 2 },
  { id: 'peepaw', name: 'Peepaw', height: 1.8, color: '#5fae6a', x: 6.6, z: 42.6, yaw: -Math.PI / 2 },
  { id: 'cousin', name: 'Cousin', height: 1.8, color: '#e8475c', x: COUSIN_SPOT.x, z: COUSIN_SPOT.z, yaw: COUSIN_SPOT.yaw },
];
const WALK_SPEED = 4.8;
const SPARK_TONES = ['#ff5fa2', '#ffb300', '#35c4e8', '#b05cff', '#ff7a3d'].map((tone) => new THREE.Color(tone));
const FIRE_TONES = ['#ff5a7a', '#ffd24a', '#6fd6ff', '#b98cff', '#7dffb0', '#ff9a4a', '#ffffff'].map((tone) => new THREE.Color(tone));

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

  // ---- light: one set for day, blended toward moonlight at night ----
  const hemi = new THREE.HemisphereLight('#eaf6ff', '#9fcf7a', 1.9);
  const sun = new THREE.DirectionalLight('#fff3da', 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 200 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  const lantern = new THREE.PointLight('#ffd9a0', 0, 16, 1.2); // a warm glow that walks with the family at night
  scene.add(hemi, sun, sun.target, lantern);
  const sunOffset = new THREE.Vector3(26, 44, 30);
  const DAY = { sky: new THREE.Color('#eaf6ff'), ground: new THREE.Color('#9fcf7a'), sun: new THREE.Color('#fff3da'), fog: new THREE.Color('#d9f0fb') };
  const HEAD_NIGHT = new THREE.Color('#c9c4f2');
  const NIGHT = { sky: new THREE.Color('#8f9cff'), ground: new THREE.Color('#4a3f86'), sun: new THREE.Color('#aebfff'), fog: new THREE.Color('#3a2f6e') };

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A tall, narrow screen needs a wider view to keep the family in frame.
    camera.fov = camera.aspect < 1 ? 68 : 50;
    camera.updateProjectionMatrix();
    // Lets glowing points be sized in metres.
    glowUniforms.scale.value = (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- world ----
  const loader = new GLTFLoader();
  onProgress('Building the park…');
  const world = await buildWorld(scene, loader, MODELS);

  // ---- family ----
  onProgress('Waking the family…');
  const kits = new Map();
  const loadKit = (name) => {
    if (!kits.has(name)) kits.set(name, loadSlot(loader, `${MODELS}/kit/chars/${name}.glb`));
    return kits.get(name);
  };
  const people = [];
  for (const member of FAMILY) {
    const gltf = await loadSlot(loader, `${MODELS}/${member.file}`);
    const look = LOOKS[member.id];
    const kit = gltf ? null : await loadKit(look.kit);
    const person = await makePerson({ ...member, gltf, kit, look });
    person.name = member.name;
    await person.setFace(await faceStore.get(member.id));
    scene.add(person.root);
    people.push(person);
  }
  const others = [];
  for (const member of OTHERS) {
    const look = LOOKS[member.id];
    const person = await makePerson({ ...member, kit: await loadKit(look.kit), look });
    person.name = member.name;
    await person.setFace(await faceStore.get(member.id));
    person.root.position.set(member.x, 0, member.z);
    person.root.rotation.y = member.yaw;
    person.home = member.yaw;
    person.wave = Math.random() * 3;
    scene.add(person.root);
    world.colliders.push({ x: member.x, z: member.z, r: 0.6 });
    others.push(person);
  }
  const everyone = [...people, ...others];
  buildCart(scene, world.colliders);
  const treatPopup = makeTreatPopup(scene);
  const treats = new Set(JSON.parse(localStorage.getItem('omft.treats') || '[]'));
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
  const keyMat = new THREE.MeshPhongMaterial({ color: '#ffd24a', emissive: '#f2a81d', emissiveIntensity: 0.6, shininess: 90, specular: '#fff6c9' });
  const keyGlow = makeGlow(KEY_SPOTS.length, { twinkle: 0.4, speed: 3, strength: 0.5 });
  const keys = KEY_SPOTS.map(([x, z], index) => {
    const mesh = new THREE.Mesh(keyGeo, keyMat);
    mesh.position.set(x, 1.15, z);
    mesh.castShadow = true;
    mesh.visible = !found.has(index);
    scene.add(mesh);
    keyGlow.position.setXYZ(index, x, 1.15, z);
    keyGlow.color.setXYZ(index, 1, 0.8, 0.3);
    keyGlow.size.setX(index, mesh.visible ? 3.2 : 0);
    keyGlow.phase.setX(index, index * 0.21);
    return { index, mesh, x, z, pop: 0, sparkle: 0 };
  });
  scene.add(keyGlow.points);

  // ---- sparkles and fireworks ----
  const sparkles = makeSparkles(420, { solid: true });
  const fire = makeSparkles(1800, { strength: 1.5 });
  scene.add(sparkles.points, fire.points);
  const rockets = [];
  let showUntil = 0;
  let nextRocket = 0;
  let showArmed = false;

  function burst(x, y, z, count, { speed = 3, size = 0.36, span = 0.9, up = 1.5 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.4 + Math.random() * 0.6);
      sparkles.emit(x, y, z, {
        vx: Math.sin(b) * Math.cos(a) * s,
        vy: Math.cos(b) * s + up,
        vz: Math.sin(b) * Math.sin(a) * s,
        color: SPARK_TONES[i % SPARK_TONES.length],
        span: span * (0.6 + Math.random() * 0.6),
        size: size * (0.7 + Math.random() * 0.6),
        drag: 2.2,
        gravity: 2.4,
      });
    }
  }

  function launchRocket(sound = true) {
    const x = CASTLE.x + (Math.random() - 0.5) * 64;
    const z = CASTLE.z + (Math.random() - 0.5) * 14;
    rockets.push({ x, y: 14, z, top: 44 + Math.random() * 22, speed: 52 + Math.random() * 8, tone: FIRE_TONES[Math.floor(Math.random() * FIRE_TONES.length)], sound });
    if (sound) audio.whoosh();
  }

  function explode(rocket) {
    const second = FIRE_TONES[Math.floor(Math.random() * FIRE_TONES.length)];
    const count = 110;
    const power = 13 + Math.random() * 6;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const inner = i % 3 === 0;
      const s = power * (inner ? 0.5 : 0.92 + Math.random() * 0.16);
      fire.emit(rocket.x, rocket.y, rocket.z, {
        vx: Math.sin(b) * Math.cos(a) * s,
        vy: Math.cos(b) * s,
        vz: Math.sin(b) * Math.sin(a) * s,
        color: inner ? second : rocket.tone,
        span: 1.5 + Math.random() * 0.7,
        size: inner ? 2.1 : 2.7,
        drag: 1.5,
        gravity: 2.6,
      });
    }
    if (rocket.sound) audio.boom();
  }

  // ---- HUD ----
  const hud = document.createElement('div');
  hud.className = 'hud hidden';
  hud.innerHTML = `
    <div class="pill keys"><span class="star">★</span><span class="count"></span></div>
    <div class="pill stamps"><span class="ticket">🎟</span><span class="rides"></span></div>
    <button class="board"></button>
    <div class="score"></div>
    <div class="buttons">
      <button class="round sky" aria-label="Day or night"></button>
      <button class="round mute" aria-label="Sound"></button>
      <button class="round gear" aria-label="For grown-ups">⚙</button>
    </div>
    <button class="wand" aria-label="Magic wand"><span>✨</span></button>
    <div class="toast"></div>`;
  ui.appendChild(hud);
  const countEl = hud.querySelector('.count');
  const toastEl = hud.querySelector('.toast');
  const muteEl = hud.querySelector('.mute');
  const skyEl = hud.querySelector('.sky');
  const showCount = () => {
    countEl.textContent = `${found.size} / ${keys.length}`;
  };
  const showMute = () => {
    muteEl.textContent = audio.isMuted() ? '\u{1F507}' : '\u{1F50A}';
  };
  // ---- rides ----
  const rides = [createCarousel({ scene, world }), createFlyers({ scene, world }), createTeacups({ scene, world }), createKiddie({ scene, world })];
  const stamps = JSON.parse(localStorage.getItem('omft.rides') || '{}');
  const ridesEl = hud.querySelector('.rides');
  const boardEl = hud.querySelector('.board');
  const showStamps = () => {
    const total = Object.values(stamps).reduce((sum, n) => sum + n, 0);
    ridesEl.textContent = String(total);
    hud.querySelector('.stamps').style.display = total ? '' : 'none';
  };
  const scoreEl = hud.querySelector('.score');
  const riding = { ride: null, since: 0, near: null, tap: false, shown: '' };
  showStamps();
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

  // ---- day and night ----
  const sky = { level: 1, target: 1 }; // the title screen is at night
  const showSky = () => {
    skyEl.textContent = sky.target > 0.5 ? '☀️' : '🌙';
  };
  const tint = new THREE.Color();
  function applyNight(k) {
    hemi.color.copy(tint.copy(DAY.sky).lerp(NIGHT.sky, k));
    hemi.groundColor.copy(tint.copy(DAY.ground).lerp(NIGHT.ground, k));
    hemi.intensity = lerp(1.9, 1.15, k);
    sun.color.copy(tint.copy(DAY.sun).lerp(NIGHT.sun, k));
    sun.intensity = lerp(3.0, 0.75, k);
    scene.fog.color.copy(tint.copy(DAY.fog).lerp(NIGHT.fog, k));
    lantern.intensity = k * 7;
    lantern.visible = k > 0.003;
    keyGlow.setStrength(lerp(0.45, 1.0, k));
    // Photo heads are stickers, not lit shapes; dim and cool them a touch after dark.
    tint.set('#ffffff').lerp(HEAD_NIGHT, k);
    for (const person of everyone) person.setShade(tint);
    world.setNight(k);
  }
  applyNight(sky.level);
  skyEl.addEventListener('click', () => {
    audio.unlock();
    sky.target = sky.target > 0.5 ? 0 : 1;
    showSky();
    audio.sparkle();
    toast(sky.target > 0.5 ? 'The stars come out…' : 'Good morning!', 2.2);
  });

  // ---- the wand ----
  let wandReady = 0;
  let time = 0;
  hud.querySelector('.wand').addEventListener('click', () => {
    audio.unlock();
    if (time < wandReady) return;
    if (riding.ride) {
      // On a ride the wand is the ride's button.
      wandReady = time + 0.25;
      riding.tap = true;
      hero.cheer();
      return;
    }
    wandReady = time + 0.7;
    const hp = hero.root.position;
    hero.cheer();
    audio.sparkle();
    burst(hp.x, hero.height * 0.9, hp.z, 46, { speed: 4.2, size: 0.42, span: 1.2, up: 2.4 });
    launchRocket();
  });

  // ---- grown-ups' panel: family faces ----
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
    <div class="sheet">
      <h2>For grown-ups: family faces</h2>
      <p>Pick a photo for each person, then fit the whole head inside the outline. A clear, front-on photo works best. Photos stay on this iPad and are never sent anywhere.</p>
      <div class="rows"></div>
      <div class="foot">
        <button class="wide reset">Hide the Star Keys again</button>
        <button class="wide close">Done</button>
      </div>
    </div>`;
  ui.appendChild(panel);
  const rows = panel.querySelector('.rows');
  const reason = (error) => (error && error.message ? String(error.message).slice(0, 80) : 'unknown');
  for (const person of everyone) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span class="who"></span><button class="wide choose">Choose photo</button><button class="wide remove">No photo</button>`;
    row.querySelector('.who').textContent = person.name;
    row.querySelector('.choose').addEventListener('click', async () => {
      const file = await pickPhoto();
      if (!file) return;
      let face = null;
      try {
        face = await adjustFace(file, ui, person.name);
      } catch (error) {
        toast(`That photo would not open. Try another one. (${reason(error)})`, 7);
        return;
      }
      if (!face) return;
      try {
        await person.setFace(face);
      } catch (error) {
        toast(`That photo could not be shown. (${reason(error)})`, 7);
        return;
      }
      try {
        await faceStore.set(person.id, face);
        toast(`${person.name} is in the game!`);
      } catch (error) {
        toast(`Showing it now, but it could not be saved. (${reason(error)})`, 7);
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
      keyGlow.size.setX(key.index, 3.2);
    });
    keyGlow.size.needsUpdate = true;
    showCount();
    panel.classList.remove('open');
  });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---- getting on and off rides ----
  const rideContext = { people, hero, audio, burst, move: { x: 0, y: 0 }, tap: false };
  function startRide(ride) {
    if (mode.name !== 'play' || riding.ride) return;
    audio.unlock();
    riding.ride = ride;
    riding.since = time;
    mode.name = 'ride';
    boardEl.classList.remove('show');
    people.forEach((person) => burst(person.root.position.x, person.height * 0.6, person.root.position.z, 14, { speed: 2.5, size: 0.3, span: 0.7 }));
    ride.begin(rideContext);
    audio.bell();
    audio.setTempo(1.3);
    riding.tap = false;
    riding.shown = '';
    scoreEl.classList.add('show');
    toast(`${ride.icon} ${ride.name}! ${ride.hint}`, 5);
  }
  function finishRide() {
    const ride = riding.ride;
    const summary = ride.summary();
    ride.end(rideContext);
    riding.ride = null;
    scoreEl.classList.remove('show');
    riding.near = null; // so the board button comes back if she is still by the gate
    audio.setTempo(1);
    // Everyone steps off at the ride's exit, facing the way it says.
    const { x: ex, z: ez, yaw } = ride.exit;
    people.forEach((person, i) => {
      const side = [0, -1.1, 1.1, 0][i] || 0;
      const back = [0, 0.9, 0.9, 1.8][i] || 0;
      person.root.position.set(ex - Math.sin(yaw) * back + Math.cos(yaw) * side, 0, ez - Math.cos(yaw) * back - Math.sin(yaw) * side);
      person.heading = yaw;
      person.root.rotation.y = yaw;
      person.cheer();
    });
    trail.length = 0;
    for (let i = 0; i < 60; i += 1) trail.push({ x: ex - Math.sin(yaw) * i * 0.2, z: ez - Math.cos(yaw) * i * 0.2 });
    view.yaw = yaw;
    stamps[ride.id] = (stamps[ride.id] || 0) + 1;
    localStorage.setItem('omft.rides', JSON.stringify(stamps));
    showStamps();
    audio.fanfare();
    burst(hero.root.position.x, 1.4, hero.root.position.z, 50, { speed: 4.5, size: 0.42, span: 1.2, up: 2.4 });
    toast(`${ride.icon} ${summary} You earned a stamp!`, 5);
    mode.name = 'play';
    mode.since = time;
  }
  // ---- Cousin's Cart ----
  let treatReady = 0;
  function getTreat() {
    if (mode.name !== 'play' || time < treatReady) return;
    audio.unlock();
    treatReady = time + 5;
    // A new treat each visit until all eight are collected, then any of them.
    let pick = TREATS.findIndex((_, i) => !treats.has(i));
    if (pick < 0) pick = Math.floor(Math.random() * TREATS.length);
    treats.add(pick);
    localStorage.setItem('omft.treats', JSON.stringify([...treats]));
    const hp = hero.root.position;
    treatPopup.show(TREATS[pick], hp.x, hp.z);
    audio.chime(treats.size + 2);
    burst(hp.x, 1.6, hp.z, 30, { speed: 3.5, size: 0.36, span: 1 });
    people.forEach((person) => person.cheer());
    others[2].cheer();
    toast(`Cousin gave you ${TREATS[pick]}  (${treats.size} of ${TREATS.length} treats)`, 4);
    boardEl.classList.remove('show');
    riding.near = null;
  }
  // Places where a big button appears: each ride's gate, and the cart.
  const stops = [
    ...rides.map((ride) => ({ x: ride.gate.x, z: ride.gate.z, reach: 3, label: `${ride.icon} Ride!`, go: () => startRide(ride) })),
    { x: CART_STOP.x, z: CART_STOP.z, reach: 3, label: '🍦 Get a treat!', go: getTreat, ready: () => time >= treatReady },
  ];
  boardEl.addEventListener('click', () => {
    if (riding.near) riding.near.go();
  });

  // ---- input ----
  const input = createInput(canvas, ui);
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // ---- title screen ----
  const mode = { name: 'title', since: 0 };
  const title = document.createElement('div');
  title.className = 'title';
  title.innerHTML = `
    <div class="words">
      <div class="small">Our Magical</div>
      <div class="big">Family Trip</div>
    </div>
    <button class="play">Play</button>`;
  ui.appendChild(title);
  const introFrom = { position: new THREE.Vector3(), look: new THREE.Vector3() };
  function startPlaying() {
    if (mode.name !== 'title') return;
    audio.unlock();
    audio.startMusic();
    audio.fanfare();
    mode.name = 'intro';
    mode.since = time;
    introFrom.position.copy(camera.position);
    introFrom.look.copy(look);
    sky.target = 0; // morning comes as the trip begins
    showSky();
    title.classList.add('gone');
    setTimeout(() => title.remove(), 900);
    hud.classList.remove('hidden');
  }
  title.querySelector('.play').addEventListener('click', startPlaying);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') startPlaying();
  });
  showSky();

  // ---- the loop ----
  const view = { yaw: Math.PI, distance: 10.5, height: 4.9, reach: 10.5 };
  const look = new THREE.Vector3(CASTLE.x, 15, CASTLE.z);
  const wantPosition = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const debug = { shot: null, speed: 1 }; // speed is for tests only
  let greeted = false;
  let trailTimer = 0;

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
    position.x = clamp(position.x, BOUNDS.xMin, BOUNDS.xMax);
    position.z = clamp(position.z, BOUNDS.zMin, BOUNDS.zMax);
  }

  function update(dt) {
    time += dt;
    const playing = mode.name === 'play';
    const pressed = input.read();
    const move = playing ? pressed : { x: 0, y: 0, action: false, gamepad: pressed.gamepad };
    if (mode.name === 'title' && pressed.gamepad && pressed.action) startPlaying();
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
      // A little trail of sparkles follows her feet.
      trailTimer -= dt;
      if (trailTimer <= 0) {
        trailTimer = 0.07;
        sparkles.emit(hp.x + (Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.5, hp.z + (Math.random() - 0.5) * 0.5, {
          vy: 0.7 + Math.random() * 0.6,
          color: SPARK_TONES[Math.floor(Math.random() * SPARK_TONES.length)],
          span: 0.8 + Math.random() * 0.5,
          size: 0.22 + Math.random() * 0.14,
          drag: 1,
          gravity: 0.2,
        });
      }
    }
    hero.root.rotation.y = hero.heading;
    hero.update(dt, strength > 0.08 ? speed : 0, camera);

    // The others follow in a line along her trail (not while on a ride).
    for (let i = 1; i < people.length && !riding.ride; i += 1) {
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
      follower.update(dt, followerSpeed, camera);
    }

    // Rides: a board button near a gate, and the ride itself.
    for (const ride of rides) ride.idle(time, riding.ride === ride, dt);
    if (riding.ride) {
      const ride = riding.ride;
      const t = time - riding.since;
      rideContext.move.x = pressed.x;
      rideContext.move.y = pressed.y;
      rideContext.time = time;
      rideContext.tap = riding.tap || pressed.action;
      riding.tap = false;
      if (rideContext.tap && pressed.action) hero.cheer();
      ride.update(dt, t, rideContext);
      const shown = ride.score();
      if (shown !== riding.shown) {
        riding.shown = shown;
        scoreEl.textContent = shown;
        scoreEl.classList.remove('pop');
        void scoreEl.offsetWidth; // restart the little bounce
        scoreEl.classList.add('pop');
      }
      for (let i = 1; i < people.length; i += 1) people[i].update(dt, 0, camera);
      if (t >= ride.seconds || (ride.finished && ride.finished())) finishRide();
    } else if (playing) {
      const near = stops.find((stop) => Math.hypot(hp.x - stop.x, hp.z - stop.z) < stop.reach && (!stop.ready || stop.ready())) || null;
      if (near !== riding.near) {
        riding.near = near;
        boardEl.classList.toggle('show', Boolean(near));
        if (near) boardEl.textContent = near.label;
      }
      if (near && move.action) near.go();
    }
    treatPopup.update(dt);

    // The grandparents and Cousin turn to watch her and wave when she is close.
    for (const person of others) {
      const dx = hp.x - person.root.position.x;
      const dz = hp.z - person.root.position.z;
      const close = Math.hypot(dx, dz) < 9;
      person.root.rotation.y = turnToward(person.root.rotation.y, close ? Math.atan2(dx, dz) : person.home, dt * 4);
      person.wave -= dt;
      if (close && person.wave <= 0) {
        person.wave = 3 + Math.random() * 2;
        person.cheer();
      }
      person.update(dt, 0, camera);
    }

    // Star Keys
    for (const key of keys) {
      if (!key.mesh.visible) continue;
      key.mesh.rotation.y = time * 2 + key.index;
      key.mesh.position.y = 1.15 + Math.sin(time * 2.4 + key.index) * 0.14;
      key.sparkle -= dt;
      if (key.sparkle <= 0) {
        key.sparkle = 0.35 + Math.random() * 0.4;
        sparkles.emit(key.x + (Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 1.1, key.z + (Math.random() - 0.5) * 0.9, {
          vy: 0.5, color: SPARK_TONES[1], span: 0.9, size: 0.2, drag: 0.5, gravity: -0.2,
        });
      }
      if (key.pop > 0) {
        key.pop += dt * 3;
        key.mesh.scale.setScalar(1 + key.pop * 1.6);
        key.mesh.position.y += key.pop * 1.4;
        if (key.pop >= 1) key.mesh.visible = false;
      } else if (playing && Math.hypot(hp.x - key.x, hp.z - key.z) < 1.5) {
        key.pop = 0.001;
        found.add(key.index);
        localStorage.setItem('omft.keys', JSON.stringify([...found]));
        audio.chime(found.size - 1);
        showCount();
        keyGlow.size.setX(key.index, 0);
        keyGlow.size.needsUpdate = true;
        burst(key.x, 1.3, key.z, 40, { speed: 4.5, size: 0.4, span: 1.1 });
        people.forEach((person) => person.cheer());
        if (found.size === keys.length) {
          audio.fanfare();
          toast('You found every Star Key! Watch the castle!', 7);
          sky.target = 1;
          showSky();
          showArmed = true;
        } else {
          toast(`Star Key ${found.size} of ${keys.length}!`, 2);
        }
      }
    }

    // Day and night ease into each other.
    if (sky.level !== sky.target) {
      const step = dt * (mode.name === 'intro' ? 0.4 : 0.5);
      sky.level = sky.level < sky.target ? Math.min(sky.target, sky.level + step) : Math.max(sky.target, sky.level - step);
      applyNight(sky.level);
    }
    if (showArmed && sky.level > 0.75) {
      showArmed = false;
      showUntil = time + 26;
      nextRocket = time;
    }

    // Fireworks: a big show after the last key, a gentle one now and then at night.
    const big = time < showUntil;
    if (time > nextRocket && (big || sky.level > 0.6)) {
      launchRocket(mode.name !== 'title');
      nextRocket = time + (big ? 0.35 + Math.random() * 0.5 : mode.name === 'title' ? 1.6 + Math.random() * 1.6 : 4 + Math.random() * 4);
    }
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rocket = rockets[i];
      rocket.y += rocket.speed * dt;
      rocket.speed = Math.max(20, rocket.speed - 24 * dt);
      fire.emit(rocket.x, rocket.y, rocket.z, { vy: -2, color: FIRE_TONES[1], span: 0.45, size: 1.1, drag: 0, gravity: 0 });
      if (rocket.y >= rocket.top) {
        explode(rocket);
        rockets.splice(i, 1);
      }
    }
    sparkles.update(dt);
    fire.update(dt);

    if (playing && !greeted && time - mode.since > 0.8) {
      greeted = true;
      toast(move.gamepad ? 'Use the stick to walk. Find the Star Keys and the rides!' : 'Touch and drag to walk. Find the Star Keys and the rides!', 6);
    }

    world.update(time, dt);

    // ---- camera ----
    // Play: behind and above her, looking ahead and a little up so the castle shows.
    // If a building would be in the way, the camera moves in closer and a little higher.
    let reach = view.distance;
    for (; reach > 3.5; reach -= 0.5) {
      const cx = hp.x - forward.x * reach;
      const cz = hp.z - forward.z * reach;
      if (!world.colliders.some((c) => c.r >= 2.5 && Math.hypot(cx - c.x, cz - c.z) < c.r + 0.8)) break;
    }
    view.reach += (reach - view.reach) * Math.min(1, dt * 5);
    wantPosition.set(hp.x - forward.x * view.reach, view.height + (view.distance - view.reach) * 0.3, hp.z - forward.z * view.reach);
    wantLook.set(hp.x + forward.x * 4, 2.5, hp.z + forward.z * 4);
    if (debug.shot) {
      camera.position.fromArray(debug.shot.from);
      look.fromArray(debug.shot.to);
    } else if (riding.ride) {
      riding.ride.view(time - riding.since, rideContext, wantPosition, wantLook);
      const ease = Math.min(1, dt * 3.5);
      camera.position.lerp(wantPosition, ease);
      look.lerp(wantLook, ease);
    } else if (mode.name === 'title') {
      // A slow drift in front of the castle.
      const a = Math.sin(time * 0.11) * 0.5;
      camera.position.set(Math.sin(a) * 30, 6.5 + Math.sin(time * 0.17) * 1.2, PLAZA.z + 30 + Math.cos(a) * 10);
      look.set(CASTLE.x, 17, CASTLE.z);
    } else if (mode.name === 'intro') {
      // Glide from the castle back to the family at the gate.
      const t = clamp((time - mode.since) / 4.2, 0, 1);
      const e = smooth(0, 1, t);
      camera.position.lerpVectors(introFrom.position, wantPosition, e);
      camera.position.y += Math.sin(e * Math.PI) * 9;
      look.lerpVectors(introFrom.look, wantLook, e);
      if (t >= 1) {
        mode.name = 'play';
        mode.since = time;
      }
    } else {
      camera.position.x = lerp(camera.position.x, wantPosition.x, Math.min(1, dt * 6));
      camera.position.z = lerp(camera.position.z, wantPosition.z, Math.min(1, dt * 6));
      camera.position.y = lerp(camera.position.y, wantPosition.y, Math.min(1, dt * 6));
      look.lerp(wantLook, Math.min(1, dt * 8));
    }
    camera.lookAt(look);

    sun.target.position.set(hp.x, 0, hp.z);
    sun.position.copy(sun.target.position).add(sunOffset);
    lantern.position.set(hp.x, 2.6, hp.z);
  }

  let last = performance.now();
  let running = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000) * debug.speed;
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
    if (running) audio.resume();
  });
  requestAnimationFrame(frame);

  return {
    usesRealCastle: world.usesRealCastle,
    usesRealHero: hero.isModel,
    isPlaying: () => mode.name !== 'title',
    // for tests
    debug: Object.assign(debug, {
      hero, keys, found, view, people, others, renderer, world, mode, scene, getTreat,
      start: startPlaying,
      setNight: (value) => {
        sky.target = value;
        sky.level = value;
        applyNight(value);
        showSky();
      },
      skipIntro: () => {
        startPlaying();
        mode.name = 'play';
      },
      wand: () => hud.querySelector('.wand').click(),
      rides,
      riding,
      startRide,
      rocket: () => launchRocket(false),
    }),
  };
}
