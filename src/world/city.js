import * as THREE from 'three';
import { coastRadius } from './terrain.js';
import { makeWindowTextures } from './textures.js';

// Instanced filler towers forming the cityscape. Avoids landmark keep-out zones and roads.
export function createCity(scene, { keepOut, roads }, colliders) {
  const { map, emissiveMap } = makeWindowTextures({ seed: 11, lit: 0.3, cols: 6, rows: 20 });
  map.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffd9a0, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.35 });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const max = 160;
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.castShadow = mesh.receiveShadow = true;

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  let count = 0, tries = 0;
  const placed = [];
  while (count < max && tries < 6000) {
    tries++;
    const a = rnd() * Math.PI * 2;
    const r = 40 + rnd() * 200;
    if (r > coastRadius(a) - 38) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (keepOut.some((k) => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
    // stay off roads (distance from point to segment hub→target)
    if (roads.some((t) => distToSeg(x, z, 0, 0, t.x, t.z) < 16)) continue;
    const w = 8 + rnd() * 10, d = 8 + rnd() * 10;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.z - z) < (p.d + d) / 2 + 4)) continue;
    const distFactor = 1 - r / 260;
    const h = 10 + rnd() * 35 + distFactor * 25;
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
    mesh.setMatrixAt(count, m);
    tint.setHSL(0.58 + rnd() * 0.06, 0.15, 0.55 + rnd() * 0.3);
    mesh.setColorAt(count, tint);
    placed.push({ x, z, w, d });
    colliders.push({ type: 'box', min: new THREE.Vector3(x - w / 2, 0, z - d / 2), max: new THREE.Vector3(x + w / 2, h, z + d / 2) });
    count++;
  }
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'City';
  scene.add(mesh);
  return mesh;
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
