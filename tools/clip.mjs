// Renders the hub preview with the game's own drawing code, without a browser.
//
//   node tools/clip.mjs stills 2 6.4 8.7     -> clips/still-2.00.png ...
//   node tools/clip.mjs video                -> clips/hub-preview.mp4 (10 s, 30 fps)
//
// The scene is bundled with the same esbuild settings as the game, then drawn
// on a Node canvas. Frames are piped straight into ffmpeg.

import { build } from 'esbuild';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const WIDTH = 1440;
const HEIGHT = 1080;
const FPS = 30;
const OUT = 'clips';

await mkdir(OUT, { recursive: true });
const bundled = path.resolve(OUT, 'preview-bundle.mjs');
await build({
  entryPoints: ['src/world/parks/mk/hub-preview.js'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundled,
  loader: { '.svg': 'text' },
  logLevel: 'warning',
});
const { createHubPreview, PREVIEW_SECONDS } = await import(pathToFileURL(bundled).href);

const platform = {
  createCanvas: (w, h) => createCanvas(w, h),
  loadSvg: (svg) => loadImage(Buffer.from(svg)),
};

// Show the 1024 x 768 safe area of the 1200 x 800 frame, as a 4:3 iPad does.
const pixelScale = Math.min(WIDTH / 1024, HEIGHT / 768);
const view = {
  width: WIDTH,
  height: HEIGHT,
  pixelScale,
  offsetX: (WIDTH - 1200 * pixelScale) / 2,
  offsetY: (HEIGHT - 800 * pixelScale) / 2,
};

const started = Date.now();
const scene = await createHubPreview(platform, { pixelScale });
const stats = scene.assets.stats();
console.log(`sprites: ${stats.count}, ${(stats.bytes / 1048576).toFixed(1)} MB, baked in ${Date.now() - started} ms`);

const canvas = createCanvas(WIDTH, HEIGHT);
const g = canvas.getContext('2d');
const [mode, ...args] = process.argv.slice(2);

if (mode === 'stills') {
  for (const value of args) {
    const seconds = Number(value);
    scene.seek(seconds);
    scene.render(g, view);
    const file = path.join(OUT, `still-${seconds.toFixed(2)}.jpg`);
    await writeFile(file, await canvas.encode('jpeg', 90));
    console.log(file);
  }
} else if (mode === 'video') {
  const temp = path.join(OUT, 'hub-preview.partial.mp4');
  const final = path.join(OUT, 'hub-preview.mp4');
  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${WIDTH}x${HEIGHT}`, '-r', String(FPS), '-i', 'pipe:0',
      '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      temp,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((resolve, reject) => {
    ffmpeg.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
  });
  scene.seek(0);
  const frames = Math.round(PREVIEW_SECONDS * FPS);
  let slowest = 0;
  for (let i = 0; i < frames; i += 1) {
    const before = performance.now();
    scene.render(g, view);
    slowest = Math.max(slowest, performance.now() - before);
    const pixels = Buffer.from(g.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
    if (!ffmpeg.stdin.write(pixels)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    scene.update(1 / FPS);
  }
  ffmpeg.stdin.end();
  await done;
  await rename(temp, final);
  console.log(`${final}  (${frames} frames, slowest frame ${slowest.toFixed(1)} ms in Node)`);
} else {
  console.log('usage: node tools/clip.mjs stills <seconds...> | video');
}
