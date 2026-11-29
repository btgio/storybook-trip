// Finding the person in a photo, so a head can be cut out of its background.
//
// This uses a small on-device model (MediaPipe Selfie Segmentation, Apache 2.0)
// whose files ship with the game in vendor/selfie/. It runs entirely on this
// iPad: the photo is never sent anywhere. If the model cannot load or is too
// slow, this returns null and the game cuts the head out with a plain outline.

const BASE = './vendor/selfie/';
let script = null;

function loadScript() {
  if (!script) {
    script = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = `${BASE}selfie_segmentation.js`;
      tag.onload = () => (window.SelfieSegmentation ? resolve() : reject(new Error('cutout model did not start')));
      tag.onerror = () => reject(new Error('cutout model did not load'));
      document.head.appendChild(tag);
    }).catch((error) => {
      script = null;
      throw error;
    });
  }
  return script;
}

async function run(source) {
  await loadScript();
  const scale = Math.min(1, 512 / Math.max(source.width, source.height));
  const input = document.createElement('canvas');
  input.width = Math.max(1, Math.round(source.width * scale));
  input.height = Math.max(1, Math.round(source.height * scale));
  input.getContext('2d').drawImage(source, 0, 0, input.width, input.height);

  const model = new window.SelfieSegmentation({ locateFile: (file) => BASE + file });
  model.setOptions({ modelSelection: 0, selfieMode: false });
  let mask = null;
  model.onResults((results) => {
    // The result is only valid inside this call, so copy it now.
    const out = document.createElement('canvas');
    out.width = input.width;
    out.height = input.height;
    out.getContext('2d').drawImage(results.segmentationMask, 0, 0, out.width, out.height);
    mask = out;
  });
  try {
    await model.initialize();
    await model.send({ image: input });
  } finally {
    try {
      await model.close();
    } catch {
      /* already closed */
    }
  }
  if (!mask) throw new Error('no result');

  // The model's edge is soft and grey. Firm it up so the cut is clean.
  const g = mask.getContext('2d');
  const data = g.getImageData(0, 0, mask.width, mask.height);
  const px = data.data;
  let kept = 0;
  for (let i = 0; i < px.length; i += 4) {
    // Depending on the browser the answer is in the alpha or the red channel.
    const raw = px[i + 3] < 255 ? px[i + 3] : px[i];
    const u = Math.min(1, Math.max(0, (raw / 255 - 0.35) / 0.3));
    const a = u * u * (3 - 2 * u);
    px[i] = 255;
    px[i + 1] = 255;
    px[i + 2] = 255;
    px[i + 3] = Math.round(a * 255);
    kept += a;
  }
  g.putImageData(data, 0, 0);
  const share = kept / (px.length / 4);
  // Nobody found, or the whole picture kept: no use as a cutout.
  if (share < 0.06 || share > 0.97) throw new Error('no person found');
  return mask;
}

// Returns a canvas the same shape as `source` whose see-through parts are the
// background, or null if that could not be worked out in time.
export async function personMask(source, timeout = 15000) {
  let timer = 0;
  try {
    return await Promise.race([
      run(source),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('too slow')), timeout);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
