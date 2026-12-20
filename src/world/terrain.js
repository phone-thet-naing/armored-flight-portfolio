import * as THREE from 'three';
import { CONFIG } from '../config.js';

const W = CONFIG.world;

// Coastline radius as a function of angle (noise-like sum of sines).
export function coastRadius(theta) {
  return W.islandRadius + 18 * Math.sin(3 * theta + 1) + 10 * Math.sin(7 * theta) + 6 * Math.sin(13 * theta + 2);
}

// Ground height at (x,z). Plateau y=0, beach slopes to -6 below water.
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const c = coastRadius(Math.atan2(z, x));
  const t = THREE.MathUtils.smoothstep(r, c - 25, c + 15);
  return -6 * t;
}

// Height of the walkable/flyable floor (ground or water surface).
export function floorHeight(x, z) {
  return Math.max(terrainHeight(x, z), W.waterLevel);
}

function gridTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5a6272';
  g.fillRect(0, 0, 256, 256);
  // subtle panel noise
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.04})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 16, 16);
  }
  g.strokeStyle = 'rgba(20,26,36,0.9)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(20,26,36,0.5)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(128, 0); g.lineTo(128, 256);
  g.moveTo(0, 128); g.lineTo(256, 128);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createTerrain(scene) {
  const group = new THREE.Group();
  group.name = 'Terrain';

  // Island: polar grid mesh
  const segs = 160, rings = 70, maxR = W.islandRadius + 60;
  const positions = [], uvs = [], colors = [], indices = [];
  const sand = new THREE.Color(0xd9b98a), paving = new THREE.Color(0xffffff), wet = new THREE.Color(0x8a7458);
  for (let i = 0; i <= rings; i++) {
    const rn = i / rings;
    const r = maxR * Math.pow(rn, 0.85);
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      const y = terrainHeight(x, z);
      positions.push(x, y, z);
      uvs.push(x / 24, z / 24);
      const c = coastRadius(th);
      const tSand = THREE.MathUtils.smoothstep(r, c - 32, c - 20);
      const tWet = THREE.MathUtils.smoothstep(r, c - 5, c + 10);
      const col = paving.clone().lerp(sand, tSand).lerp(wet, tWet);
      colors.push(col.r, col.g, col.b);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + segs + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const island = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: gridTexture(), vertexColors: true, roughness: 0.85, metalness: 0.05 }),
  );
  island.receiveShadow = true;
  island.name = 'Island';
  group.add(island);

  // Water with animated vertex waves (flat shaded, low-poly look)
  const wgeo = new THREE.PlaneGeometry(3200, 3200, 220, 220);
  wgeo.rotateX(-Math.PI / 2);
  const wmat = new THREE.MeshStandardMaterial({
    color: 0x0d4558, roughness: 0.12, metalness: 0.35, flatShading: true, transparent: true, opacity: 0.94,
  });
  const waterUniforms = { uTime: { value: 0 } };
  wmat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wp = modelMatrix * vec4(position, 1.0);
       transformed.y += sin(wp.x * 0.045 + uTime * 0.9) * 0.45
                      + sin(wp.z * 0.06 + uTime * 1.3) * 0.35
                      + sin((wp.x + wp.z) * 0.11 + uTime * 1.7) * 0.18;`,
    );
  };
  const water = new THREE.Mesh(wgeo, wmat);
  water.position.y = W.waterLevel;
  water.receiveShadow = true;
  water.name = 'Water';
  group.add(water);

  scene.add(group);

  return {
    group,
    update(time, playerPos) {
      waterUniforms.uTime.value = time;
      // keep water centred near player, snapped to cell size so waves don't swim
      const cell = 3200 / 220;
      water.position.x = Math.round(playerPos.x / cell) * cell;
      water.position.z = Math.round(playerPos.z / cell) * cell;
    },
  };
}

// Glowing roads from hub to each district plus a ring road.
export function createRoads(scene, targets) {
  const group = new THREE.Group();
  group.name = 'Roads';
  for (const { to, color } of targets) {
    const dir = new THREE.Vector3(to.x, 0, to.z);
    const len = dir.length() - 30;
    const geo = new THREE.PlaneGeometry(2.2, len);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -len / 2 - 18);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
    mat.color.multiplyScalar(1.6);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.04;
    m.rotation.y = Math.atan2(-dir.x, -dir.z);
    group.add(m);
    // edge strips
    for (const off of [-6, 6]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.4, len).rotateX(-Math.PI / 2).translate(off, 0, -len / 2 - 18), mat);
      e.position.y = 0.05;
      e.rotation.y = m.rotation.y;
      group.add(e);
    }
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(109, 110.5, 160).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38e1ff, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  ring.position.y = 0.05;
  group.add(ring);
  scene.add(group);
  return group;
}
