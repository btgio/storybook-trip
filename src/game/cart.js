// Cousin's Cart: a treat cart on the hub. Walk up and Cousin hands over a
// treat. There are eight to collect.

import * as THREE from 'three';
import { mergeInside } from './bake.js';

export const TREATS = ['🍦', '🥨', '🍿', '🍭', '🧁', '🍩', '🍎', '🍪'];
// On the south-east edge of the hub, its counter facing guests arriving up
// Main Street. Cousin stands behind it; the hero stops in front.
export const CART = { x: 7.4, z: -16.8, yaw: -0.93 };
export const COUSIN_SPOT = { x: 8.6, z: -17.7, yaw: -0.93 };
export const CART_STOP = { x: 5.6, z: -15.4 };

export function buildCart(scene, colliders) {
  const cart = new THREE.Group();
  const cream = new THREE.MeshLambertMaterial({ color: '#fff3dc' });
  const red = new THREE.MeshLambertMaterial({ color: '#e8607a' });
  const wood = new THREE.MeshLambertMaterial({ color: '#8a5a3a' });
  const gold = new THREE.MeshLambertMaterial({ color: '#f5c542' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.2), cream);
  body.position.y = 1.05;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 1.3), red);
  trim.position.y = 1.55;
  cart.add(body, trim);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20), wood);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.6, 0.5, side * 0.68);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 10), gold);
    hub.rotation.x = Math.PI / 2;
    hub.position.copy(wheel.position);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), wood);
    post.position.set(side * 1.1, 2.8, -0.5);
    cart.add(wheel, hub, post);
  }
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 6), wood);
  leg.position.set(0.9, 0.3, 0);
  cart.add(leg);
  // Striped awning: slats of two colours.
  for (let i = 0; i < 8; i += 1) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 1.9), i % 2 ? cream : red);
    slat.position.set(-1.19 + i * 0.34, 4.05, -0.3);
    cart.add(slat);
  }
  // Treats on the counter.
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 10), new THREE.MeshLambertMaterial({ color: '#e0a85a' }));
  cone.rotation.x = Math.PI;
  cone.position.set(-0.7, 1.82, 0.2);
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshLambertMaterial({ color: '#ff9ec4' }));
  scoop.position.set(-0.7, 2.06, 0.2);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 12), new THREE.MeshLambertMaterial({ color: '#a9dcf5' }));
  jar.position.set(0.1, 1.84, -0.1);
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshLambertMaterial({ color: '#e8475c' }));
  apple.position.set(0.7, 1.78, 0.15);
  cart.add(cone, scoop, jar, apple);
  cart.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  cart.position.set(CART.x, 0, CART.z);
  cart.rotation.y = CART.yaw;
  mergeInside(cart);
  scene.add(cart);
  colliders.push({ x: CART.x, z: CART.z, r: 1.5 });
  colliders.push({ x: COUSIN_SPOT.x, z: COUSIN_SPOT.z, r: 0.6 });
  return cart;
}

// A big floating treat that pops up over the hero for a moment.
export function makeTreatPopup(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  sprite.renderOrder = 11;
  sprite.visible = false;
  scene.add(sprite);
  let left = 0;
  return {
    show(emoji, x, z) {
      g.clearRect(0, 0, 192, 192);
      g.font = '150px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(emoji, 96, 104);
      texture.needsUpdate = true;
      sprite.position.set(x, 3, z);
      sprite.visible = true;
      left = 2.6;
    },
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      const age = 2.6 - left;
      const size = Math.min(1, age * 5) * (left < 0.4 ? left / 0.4 : 1) * 1.9;
      sprite.scale.set(size, size, 1);
      sprite.position.y = 3 + age * 0.5;
      if (left <= 0) sprite.visible = false;
    },
  };
}
