// Milestone 0 entry point: a storybook title card that proves the pipeline.
// It shows the build number and whether the game is ready to play offline.
// The real stage, scene manager and title screen replace this file's
// drawing code; the wiring to pwa.js stays.

import { tokens } from './design/tokens.js';
import { initPWA } from './platform/pwa.js';

const build = __BUILD__;
const { color, font, type, radius, frame } = tokens;

const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');
const view = { width: 0, height: 0, dpr: 1, scale: 1, offsetX: 0, offsetY: 0 };
const state = { offlineReady: false, updateWaiting: false, supported: true };

function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
  // Fit the safe area; anything wider just shows more paper.
  view.scale = Math.min(view.width / frame.safeWidth, view.height / frame.safeHeight);
  view.offsetX = (view.width - frame.width * view.scale) / 2;
  view.offsetY = (view.height - frame.height * view.scale) / 2;
}

function roundedRect(x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function star(cx, cy, size, turn) {
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const reach = i % 2 === 0 ? size : size * 0.45;
    const angle = turn + (i * Math.PI) / 5;
    g.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
  }
  g.closePath();
}

const STARS = [
  { x: 190, y: 170, size: 22, speed: 0.5 },
  { x: 1010, y: 150, size: 30, speed: -0.35 },
  { x: 1060, y: 610, size: 18, speed: 0.6 },
  { x: 150, y: 600, size: 26, speed: -0.45 },
  { x: 600, y: 96, size: 14, speed: 0.8 },
];

function draw(seconds) {
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  g.fillStyle = color.paper;
  g.fillRect(0, 0, view.width, view.height);

  g.translate(view.offsetX, view.offsetY);
  g.scale(view.scale, view.scale);

  // Cut-paper stars that bob gently.
  for (const s of STARS) {
    const bob = Math.sin(seconds * 1.4 + s.x) * 6;
    g.fillStyle = color.gold;
    g.shadowColor = color.shadow;
    g.shadowBlur = 10;
    g.shadowOffsetY = 5;
    star(s.x, s.y + bob, s.size, seconds * s.speed);
    g.fill();
  }

  // The page.
  const card = { x: 250, y: 190, w: 700, h: 420 };
  g.shadowColor = color.shadow;
  g.shadowBlur = 28;
  g.shadowOffsetY = 14;
  g.fillStyle = color.page;
  roundedRect(card.x, card.y, card.w, card.h, radius.card);
  g.fill();
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;

  g.strokeStyle = color.paperDeep;
  g.lineWidth = 4;
  g.setLineDash([14, 12]);
  roundedRect(card.x + 22, card.y + 22, card.w - 44, card.h - 44, radius.card - 12);
  g.stroke();
  g.setLineDash([]);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color.ink;
  g.font = `700 ${type.title}px ${font.display}`;
  g.fillText('Our Magical', 600, 318);
  g.fillStyle = color.berry;
  g.fillText('Family Trip', 600, 394);

  g.fillStyle = color.inkSoft;
  g.font = `500 ${type.subtitle}px ${font.display}`;
  g.fillText('The storybook is being made…', 600, 474);

  const ready = state.offlineReady ? 'Ready offline ✓' : state.supported ? 'Getting ready…' : 'Open from the Home Screen icon';
  g.fillStyle = state.offlineReady ? color.leaf : color.inkSoft;
  g.font = `600 ${type.small}px ${font.display}`;
  g.fillText(ready, 600, 540);

  g.fillStyle = color.inkSoft;
  g.font = `500 ${type.small}px ${font.display}`;
  g.fillText(`build ${build.number} · ${build.channel} · ${build.date}`, 600, 676);
}

let running = true;
function frameLoop(now) {
  if (running) draw(now / 1000);
  requestAnimationFrame(frameLoop);
}

document.addEventListener('visibilitychange', () => {
  running = document.visibilityState === 'visible';
});
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frameLoop);

initPWA({
  // The title card is always a safe place to take an update.
  canApplyNow: () => true,
  onChange: (status) => Object.assign(state, status),
});
