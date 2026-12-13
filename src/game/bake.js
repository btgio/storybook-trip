// Baking: joining many small still objects into a few big ones.
//
// An iPad draws one big mesh far faster than hundreds of small ones, so
// everything in the park that never moves is merged, by material and by
// patch of ground (so patches out of view are still skipped).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const normalMatrix = new THREE.Matrix3();
const v = new THREE.Vector3();

// Plain painted things (one flat colour, nothing see-through or glowing) do not each need
// a material of their own: their colour is written into the mesh itself and they all share
// one of these two materials, so any number of colours is still one thing to draw.
const shared = {
  smooth: new THREE.MeshLambertMaterial({ vertexColors: true }),
  flat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
};
const isPlain = (m) =>
  m.isMeshLambertMaterial &&
  !m.map &&
  !m.emissiveMap &&
  !m.alphaMap &&
  !m.transparent &&
  m.opacity === 1 &&
  !m.alphaTest &&
  m.side === THREE.FrontSide &&
  !m.vertexColors &&
  !m.userData.sway &&
  !m.userData.keep &&
  (m.emissiveIntensity === 0 || m.emissive.getHex() === 0);
// What a mesh is grouped under, and the colour to write into it (null: it keeps its own material).
function folded(material, fold) {
  if (!fold || !isPlain(material)) return { key: material.uuid, material, color: null };
  const kind = material.flatShading ? 'flat' : 'smooth';
  return { key: kind, material: shared[kind], color: material.color };
}

// A copy of a mesh's geometry with only position, normal and uv (and its colour, if given), moved by `matrix`.
function plainCopy(geometry, matrix, color = null) {
  const source = geometry.index ? geometry : geometry;
  const pos = source.attributes.position;
  const nor = source.attributes.normal;
  const uv = source.attributes.uv;
  const count = pos.count;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  normalMatrix.getNormalMatrix(matrix);
  for (let i = 0; i < count; i += 1) {
    v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    position[i * 3] = v.x;
    position[i * 3 + 1] = v.y;
    position[i * 3 + 2] = v.z;
    if (nor) {
      v.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
      normal[i * 3] = v.x;
      normal[i * 3 + 1] = v.y;
      normal[i * 3 + 2] = v.z;
    }
    if (uv) {
      uvs[i * 2] = uv.getX(i);
      uvs[i * 2 + 1] = uv.getY(i);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (color) {
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  // Always indexed, so everything can be merged together.
  const index = [];
  if (source.index) for (let i = 0; i < source.index.count; i += 1) index.push(source.index.getX(i));
  else for (let i = 0; i < count; i += 1) index.push(i);
  out.setIndex(index);
  if (!nor) out.computeVertexNormals();
  return out;
}

const mergeable = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.visible;

function build(groups) {
  const meshes = [];
  for (const group of groups.values()) {
    const geometry = group.parts.length === 1 ? group.parts[0] : mergeGeometries(group.parts, false);
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, group.material);
    mesh.castShadow = group.cast;
    mesh.receiveShadow = group.receive;
    meshes.push(mesh);
  }
  return meshes;
}

// Collects still objects, then merges them all at once.
export function createBatch(cell = 80) {
  const waiting = [];
  return {
    add(...objects) {
      waiting.push(...objects);
    },
    // Merge everything added so far into `scene`. Returns how many meshes went in and came out.
    build(scene) {
      const groups = new Map();
      let before = 0;
      const taken = [];
      for (const object of waiting) {
        object.updateWorldMatrix(true, true);
        object.traverse((o) => {
          if (!mergeable(o)) return;
          const e = o.matrixWorld.elements;
          const as = folded(o.material, true);
          const key = `${as.key}|${o.castShadow}|${o.receiveShadow}|${Math.floor(e[12] / cell)}|${Math.floor(e[14] / cell)}`;
          if (!groups.has(key)) groups.set(key, { material: as.material, cast: o.castShadow, receive: o.receiveShadow, parts: [] });
          groups.get(key).parts.push(plainCopy(o.geometry, o.matrixWorld, as.color));
          taken.push(o);
          before += 1;
        });
      }
      for (const o of taken) o.removeFromParent();
      waiting.length = 0;
      const made = build(groups);
      for (const mesh of made) scene.add(mesh);
      return { before, after: made.length };
    },
  };
}

// Merges the meshes inside one moving thing (a carousel horse, an elephant)
// into one mesh per material, so it still moves as a whole. Objects listed in
// `keep` (and anything inside them) are left alone so they can move on their own.
// With `fold`, plain painted parts of any colour become one mesh (do not use it for
// something whose materials are repainted later, like the coaster's golden train).
export function mergeInside(root, keep = [], fold = false) {
  root.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const local = new THREE.Matrix4();
  const groups = new Map();
  const taken = [];
  const kept = (o) => {
    for (let p = o; p && p !== root; p = p.parent) if (keep.includes(p)) return true;
    return false;
  };
  root.traverse((o) => {
    if (!mergeable(o) || kept(o)) return;
    const as = folded(o.material, fold);
    const key = `${as.key}|${o.castShadow}|${o.receiveShadow}`;
    if (!groups.has(key)) groups.set(key, { material: as.material, cast: o.castShadow, receive: o.receiveShadow, parts: [] });
    groups.get(key).parts.push(plainCopy(o.geometry, local.multiplyMatrices(inverse, o.matrixWorld), as.color));
    taken.push(o);
  });
  for (const o of taken) o.removeFromParent();
  for (const mesh of build(groups)) root.add(mesh);
  return root;
}
