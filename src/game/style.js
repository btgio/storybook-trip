// The park's look, beyond the models themselves:
//   - a soft rim of light on the edges of everything, warm by day and cool
//     by night, which lifts shapes off their background;
//   - trees and palms that sway in the wind;
//   - fine detail on the ground (flagstones on paths, blades in the grass)
//     that stays sharp right under the camera.
// Each is a small addition to the materials' own shaders, so nothing is
// drawn twice and the cost is a few extra sums per pixel.

import * as THREE from 'three';
import { seeded } from './util.js';

export const styleUniforms = {
  uTime: { value: 0 },
  uRim: { value: new THREE.Color('#fff0d2') },
  uRimStrength: { value: 0.3 },
};

const RIM_PARS = 'uniform vec3 uRim;\nuniform float uRimStrength;\n';
const RIM_CODE = `
  float rimAmount = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
  outgoingLight += uRim * uRimStrength * rimAmount * rimAmount * rimAmount;
`;
const SWAY_PARS = 'uniform float uTime;\n';
const SWAY_CODE = `
  float swayHeight = max(0.0, transformed.y - 1.0);
  float swayPhase = uTime * 1.5 + transformed.x * 0.31 + transformed.z * 0.27;
  transformed.x += sin(swayPhase) * 0.028 * swayHeight;
  transformed.z += cos(swayPhase * 0.83) * 0.02 * swayHeight;
`;

// Adds the rim (and, for materials marked `userData.sway`, the wind) to one material.
export function styleMaterial(material) {
  if (!material || material.userData.styled) return;
  material.userData.styled = true;
  const sway = Boolean(material.userData.sway);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (before) before.call(material, shader, renderer);
    Object.assign(shader.uniforms, styleUniforms);
    shader.fragmentShader = RIM_PARS + shader.fragmentShader.replace('#include <opaque_fragment>', `${RIM_CODE}\n#include <opaque_fragment>`);
    if (sway) shader.vertexShader = SWAY_PARS + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY_CODE}`);
  };
  const key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${key}|style${sway ? '+sway' : ''}`;
  material.needsUpdate = true;
}

// Styles every solid thing in the scene. Flat ground, water, glows and
// see-through things are left alone.
export function styleScene(scene) {
  let count = 0;
  scene.traverse((o) => {
    if (!o.isMesh || o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'CircleGeometry' || o.geometry.type === 'RingGeometry') return;
    for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!material || material.userData.styled || material.userData.noStyle || material.transparent) continue;
      if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial)) continue;
      styleMaterial(material);
      count += 1;
    }
  });
  return count;
}

// A small repeating picture: red holds flagstones, green holds grass blades.
function detailTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  const random = seeded(11);
  // Flagstones (red): rows of rounded stones with grout between, each a slightly different shade.
  g.fillStyle = 'rgb(176,0,0)';
  g.fillRect(0, 0, S, S);
  const rows = 6;
  const rowHeight = S / rows;
  for (let r = 0; r < rows; r += 1) {
    let x = r % 2 ? -rowHeight * 0.6 : 0;
    while (x < S) {
      const w = rowHeight * random.range(1.1, 1.9);
      const shade = Math.round(random.range(222, 255));
      g.fillStyle = `rgb(${shade},0,0)`;
      for (const wrap of [0, S]) {
        g.beginPath();
        g.roundRect(x + 2.5 - wrap, r * rowHeight + 2.5, w - 5, rowHeight - 5, 7);
        g.fill();
      }
      x += w;
    }
  }
  // Grass (green): short blades of lighter and darker green, drawn additively over the red.
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = 'rgb(0,208,0)';
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over';
  const image = g.getImageData(0, 0, S, S);
  const px = image.data;
  const blade = (x, y, length, tone) => {
    for (let i = 0; i < length; i += 1) {
      const at = ((((Math.round(y - i) % S) + S) % S) * S + ((Math.round(x + i * 0.25) % S) + S) % S) * 4;
      px[at + 1] = tone;
    }
  };
  for (let i = 0; i < 5200; i += 1) blade(random() * S, random() * S, 3 + random() * 6, random() < 0.5 ? 255 : 168 + random() * 30);
  g.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

// Gives the painted ground its close-up detail. `tile` is how many metres one repeat covers.
export function addGroundDetail(material, tile = 3.2) {
  const detail = { value: detailTexture() };
  material.userData.noStyle = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetail = detail;
    shader.vertexShader = `varying vec2 vDetailUv;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n  vDetailUv = (modelMatrix * vec4(position, 1.0)).xz / ${tile.toFixed(2)};`);
    shader.fragmentShader = `uniform sampler2D uDetail;\nvarying vec2 vDetailUv;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  {
    vec4 detailTexel = texture2D(uDetail, vDetailUv);
    // Paving is sandy (more red than green); grass is the other way round.
    float paved = smoothstep(0.02, 0.14, diffuseColor.r - diffuseColor.g);
    float shade = mix(detailTexel.g, detailTexel.r, paved);
    diffuseColor.rgb *= mix(1.0, shade / 0.87, 0.7);
  }`,
    );
  };
  material.customProgramCacheKey = () => 'ground-detail';
  material.needsUpdate = true;
}
