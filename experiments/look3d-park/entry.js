// Browser entry for the park-entrance look test. Model files are served from
// wherever the packs live; a face photo is handed in at render time only.

import { CLIP_SECONDS, createScene } from './scene.js';

const canvas = document.getElementById('stage');
window.__clipSeconds = CLIP_SECONDS;
window.__ready = createScene(canvas, {
  papaFace: window.__PAPA_FACE || null,
  hexBase: '/assets/hex',
  charBase: '/assets/chars',
  cityBase: '/assets/city',
  ...(window.__SCENE_OPTIONS || {}),
}).then((scene) => {
  window.__scene = scene;
  return true;
});
