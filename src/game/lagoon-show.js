// Epcot's lagoon show: from a spot on the promenade she can start a night show
// over the water. A great glowing globe of the Earth rises from the little
// island in the middle and turns, rings of fountains dance round it in
// changing colours, and fireworks fill the sky. Tapping the wand sends up more.
// It lasts about forty seconds, then the globe sinks back and the sky goes back
// to how it was. The game sets the night, the fireworks, the music and the
// camera; this file builds the globe and the fountains and moves them.

import * as THREE from 'three';
import { EPCOT, roundLagoon } from './layout.js';

export const SHOW_SECONDS = 40;

function earthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#1f5fd0';
  g.fillRect(0, 0, 512, 256);
  // Rough round continents, in our own simple shapes.
  const land = [
    [90, 80, 60, 40], [120, 150, 35, 55], [250, 70, 45, 30], [270, 150, 40, 55], [360, 80, 90, 40], [420, 175, 35, 22], [250, 230, 160, 18],
  ];
  g.fillStyle = '#5fd06a';
  for (const [x, y, rx, ry] of land) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (let i = 0; i < 26; i += 1) {
    g.beginPath();
    g.ellipse((i * 97) % 512, (i * 53) % 256, 26, 7, 0, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createLagoonShow({ scene, sparkles }) {
  const map = earthTexture();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(4.6, 40, 28), new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.9 }));
  globe.position.set(EPCOT.x, -6, EPCOT.z);
  globe.visible = false;
  scene.add(globe);
  // A gold ring of lights round its middle.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.18, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffd24a' }));
  ring.rotation.x = Math.PI / 2;
  globe.add(ring);

  // Where the fountains spring from: two rings round the island.
  const jets = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 ? 9 : 13.5;
    jets.push({ x: EPCOT.x + Math.cos(a) * r, z: EPCOT.z + Math.sin(a) * r, a, i });
  }
  const tones = ['#7fd0ff', '#ff8ad8', '#ffe66d', '#8affc8', '#b89aff', '#ffffff'].map((hex) => new THREE.Color(hex));

  const state = { on: false, since: 0, time: 0, emit: 0 };
  return {
    // Where the button to start it appears: on the promenade, by the way in.
    stop: (() => {
      const spot = roundLagoon(345, EPCOT.ring - 1.5);
      return { x: spot.x, z: spot.z };
    })(),
    active: () => state.on,
    start(time) {
      state.on = true;
      state.since = time;
      globe.visible = true;
      globe.position.y = -6;
    },
    stopNow() {
      state.on = false;
      globe.visible = false;
    },
    // A burst of extra fountains, for a tap of the wand.
    splash() {
      for (const jet of jets) {
        for (let k = 0; k < 3; k += 1) sparkles.emit(jet.x, 0.4, jet.z, { vx: (Math.random() - 0.5) * 2, vy: 14 + Math.random() * 4, vz: (Math.random() - 0.5) * 2, color: tones[(jet.i + k) % tones.length], span: 1.6, size: 0.42, drag: 0.4, gravity: 9 });
      }
    },
    update(dt, time) {
      if (!state.on) return;
      const t = time - state.since;
      // The globe rises, turns, and sinks again at the end.
      const rise = Math.min(1, t / 5) * Math.min(1, Math.max(0, (SHOW_SECONDS - t) / 4));
      globe.position.y = -6 + rise * 12.5;
      globe.rotation.y += dt * 0.35;
      ring.material.color.setHSL((t * 0.08) % 1, 0.9, 0.65);
      // Fountains in waves: the colour and the pattern change every few seconds.
      state.emit -= dt;
      if (state.emit <= 0 && t > 2 && t < SHOW_SECONDS - 2) {
        state.emit = 0.08;
        const phase = Math.floor(t / 5);
        const tone = tones[phase % tones.length];
        for (const jet of jets) {
          const on = phase % 3 === 0 ? true : phase % 3 === 1 ? jet.i % 2 === Math.floor(t * 2) % 2 : Math.sin(jet.a * 2 + t * 3) > 0;
          if (!on) continue;
          const height = phase % 2 ? 9 : 12;
          sparkles.emit(jet.x, 0.4, jet.z, { vx: Math.cos(jet.a + t) * 0.8, vy: height + Math.random() * 2, vz: Math.sin(jet.a + t) * 0.8, color: tone, span: 1.3, size: 0.36, drag: 0.4, gravity: 9 });
        }
      }
      if (t > SHOW_SECONDS) {
        state.on = false;
        globe.visible = false;
      }
    },
  };
}
