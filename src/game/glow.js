// Soft glowing points: stars, twinkles, lamp halos, fairy lights, sparkles
// and fireworks all use this one small shader. Each point has its own colour,
// size (in metres) and twinkle phase.

import * as THREE from 'three';

// Shared by every glow material. `scale` turns metres into screen pixels and
// is set by the game whenever the screen size changes.
export const glowUniforms = { time: { value: 0 }, scale: { value: 800 } };

const vertex = /* glsl */ `
  attribute vec3 tint;
  attribute float size;
  attribute float phase;
  uniform float time;
  uniform float scale;
  uniform float twinkle;
  uniform float speed;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float wave = 0.5 + 0.5 * sin(time * speed + phase * 6.2832);
    vColor = tint * mix(1.0, wave * wave, twinkle);
    gl_PointSize = min(size * scale / max(0.1, -mv.z), 256.0);
  }`;

const fragment = /* glsl */ `
  uniform float strength;
  uniform float star;
  uniform float solid;
  varying vec3 vColor;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    float soft = pow(max(0.0, 1.0 - d), 2.2);
    // Optional four-point sparkle: bright thin rays along the axes.
    float rays = max(0.0, 1.0 - d) * (0.012 / (abs(p.x * p.y) + 0.012));
    float a = mix(soft, min(1.0, soft * 0.6 + rays * 0.8), star);
    // Glow adds light to what is behind it. Solid paints over it, so it also
    // shows up against a bright daytime street.
    gl_FragColor = mix(vec4(vColor * a * strength, 1.0), vec4(vColor, min(1.0, a * 1.6) * strength), solid);
  }`;

// Makes a set of glowing points. `count` is the most it will ever show.
// Returns { points, position, color, size, phase, material, setStrength }.
export function makeGlow(count, { twinkle = 0, speed = 2, star = 0, strength = 1, solid = false } = {}) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const size = new THREE.BufferAttribute(new Float32Array(count), 1);
  const phase = new THREE.BufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute('position', position);
  geometry.setAttribute('tint', color);
  geometry.setAttribute('size', size);
  geometry.setAttribute('phase', phase);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: glowUniforms.time,
      scale: glowUniforms.scale,
      twinkle: { value: twinkle },
      speed: { value: speed },
      star: { value: star },
      strength: { value: strength },
      solid: { value: solid ? 1 : 0 },
    },
    vertexShader: vertex,
    fragmentShader: fragment,
    blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  const setStrength = (value) => {
    material.uniforms.strength.value = value;
    points.visible = value > 0.003;
  };
  setStrength(strength);
  return { points, position, color, size, phase, material, setStrength };
}

// A pool of short-lived sparkles that drift and fade. Used for the trail
// behind the hero, the burst when a Star Key is found, and fireworks.
export function makeSparkles(count, options = {}) {
  const glow = makeGlow(count, { star: 1, ...options });
  const solid = Boolean(options.solid);
  const live = [];
  for (let i = 0; i < count; i += 1) live.push({ life: 0, span: 1, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, drag: 0, gravity: 0, size: 0.3 });
  let next = 0;
  glow.size.array.fill(0);

  function emit(x, y, z, { vx = 0, vy = 0, vz = 0, color, span = 1, size = 0.35, drag = 1.5, gravity = 1.2 }) {
    const p = live[next];
    const i = next;
    next = (next + 1) % count;
    Object.assign(p, { life: span, span, vx, vy, vz, r: color.r, g: color.g, b: color.b, drag, gravity, size });
    glow.position.setXYZ(i, x, y, z);
    glow.phase.setX(i, Math.random());
  }

  function update(dt) {
    let any = false;
    for (let i = 0; i < count; i += 1) {
      const p = live[i];
      if (p.life <= 0) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) {
        glow.size.setX(i, 0);
        continue;
      }
      const slow = Math.max(0, 1 - p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow - p.gravity * dt;
      p.vz *= slow;
      glow.position.setXYZ(i, glow.position.getX(i) + p.vx * dt, glow.position.getY(i) + p.vy * dt, glow.position.getZ(i) + p.vz * dt);
      const fade = Math.min(1, (p.life / p.span) * 2.2);
      if (solid) {
        // Solid sparkles shrink away; glowing ones dim.
        glow.color.setXYZ(i, p.r, p.g, p.b);
        glow.size.setX(i, p.size * fade);
      } else {
        glow.color.setXYZ(i, p.r * fade, p.g * fade, p.b * fade);
        glow.size.setX(i, p.size * (0.6 + 0.4 * fade));
      }
    }
    glow.points.visible = any;
    if (any) {
      glow.position.needsUpdate = true;
      glow.color.needsUpdate = true;
      glow.size.needsUpdate = true;
    }
  }

  return { points: glow.points, emit, update };
}
