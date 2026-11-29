// Browser entry for the 3D look test. A face photo, if one is supplied, is
// handed in at render time and never stored with the code.

import { CLIP_SECONDS, createScene } from './scene.js';

const canvas = document.getElementById('stage');
window.__clipSeconds = CLIP_SECONDS;
window.__ready = createScene(canvas, { papaFace: window.__PAPA_FACE || null }).then((scene) => {
  window.__scene = scene;
  if (window.__LIVE) {
    const start = performance.now();
    const loop = (now) => {
      scene.render(((now - start) / 1000) % CLIP_SECONDS);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  return true;
});
