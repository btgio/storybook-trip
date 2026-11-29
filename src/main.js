// Entry point: shows a loading card, starts the 3D game, and keeps the
// offline and update status in the corner.

import { createGame } from './game/game.js';
import { initPWA } from './platform/pwa.js';

const build = __BUILD__;
const canvas = document.getElementById('stage');
const ui = document.getElementById('ui');

const loading = document.createElement('div');
loading.className = 'loading';
loading.innerHTML = `
  <div class="card">
    <h1>Our Magical<br><span>Family Trip</span></h1>
    <p class="step">Getting ready…</p>
  </div>`;
ui.appendChild(loading);
const step = loading.querySelector('.step');

const corner = document.createElement('div');
corner.className = 'corner';
ui.appendChild(corner);
const status = { offlineReady: false, supported: true };
const showCorner = () => {
  const offline = status.offlineReady ? 'Ready offline ✓' : status.supported ? 'Saving for offline…' : '';
  corner.textContent = `${offline}  build ${build.number}`.trim();
};
showCorner();

initPWA({
  // An update may take over while the loading card or the title screen is up, never mid-play.
  canApplyNow: () => !window.__game || !window.__game.isPlaying(),
  onChange: (next) => {
    Object.assign(status, next);
    showCorner();
  },
});

createGame({
  canvas,
  ui,
  onProgress: (text) => {
    step.textContent = text;
  },
})
  .then((game) => {
    window.__game = game;
    loading.classList.add('gone');
    setTimeout(() => loading.remove(), 700);
  })
  .catch((error) => {
    step.textContent = 'Something went wrong starting the game. Close it and open it again.';
    console.error(error);
  });
