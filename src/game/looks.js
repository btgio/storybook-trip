// The finishing of each frame: a soft glow around bright things, a gentle
// darkening toward the corners, and a little extra colour. Falls back to
// plain drawing if the iPad cannot do it.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.3 }, colour: { value: 1.14 }, warmth: { value: 0.03 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float vignette;
    uniform float colour;
    uniform float warmth;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float light = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(light), c.rgb, colour);
      c.rgb *= vec3(1.0 + warmth, 1.0, 1.0 - warmth);
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.85);
      c.rgb *= 1.0 - smoothstep(0.38, 0.86, length(d)) * vignette;
      gl_FragColor = c;
    }`,
};

export function createLooks(renderer, scene, camera) {
  let composer = null;
  let bloom = null;
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.32, 0.7, 1.0);
    composer.addPass(bloom);
    composer.addPass(new ShaderPass(Grade));
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
  }
  let light = false; // the lighter setting: plain drawing, no glow pass
  return {
    get fancy() {
      return Boolean(composer) && !light;
    },
    setLight(on) {
      light = on;
    },
    setSize(width, height, pixelRatio) {
      if (!composer) return;
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
    },
    // Lights glow more after dark.
    setNight(k) {
      if (!bloom) return;
      bloom.strength = 0.3 + k * 0.06;
      bloom.threshold = 1.0 + k * 0.25; // only the brightest lights glow at night, so it stays crisp
    },
    render() {
      if (composer && !light) composer.render();
      else renderer.render(scene, camera);
    },
  };
}
