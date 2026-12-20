import * as THREE from 'three';
import { CONFIG, SECTION_COLORS } from '../config.js';
import { makeLabelSprite, makeTextTexture, makeWindowTextures } from './textures.js';

// Builds the five districts. Returns { group, landmarks, colliders, districtCenters, update }.
// Layout table: PROJECT_ARCHITECTURE.md §3.

const metal = (color, rough = 0.35, metalness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness });
const glow = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 1, metalness: 0 });
const lineGlow = (color, opacity = 1) => new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, opacity });

function shadow(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return obj;
}

export function createLandmarks(scene, portfolio) {
  const group = new THREE.Group();
  group.name = 'Landmarks';
  const landmarks = [];
  const colliders = [];
  const animators = [];

  const addLandmark = (lm) => {
    lm.color = SECTION_COLORS[lm.section];
    lm.highlight ??= () => {};
    landmarks.push(lm);
  };

  /* ---------------- 1. Central Landing Pad (About) ---------------- */
  {
    const hub = new THREE.Group();
    hub.name = 'Hub';
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 0.6, 64), metal(0x2a3140, 0.5, 0.7));
    pad.position.y = 0.3;
    hub.add(pad);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(14.6, 0.18, 8, 96), glow(CONFIG.colors.gold, 3));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.62;
    hub.add(rim);
    const inner = new THREE.Mesh(new THREE.RingGeometry(8.6, 9, 64).rotateX(-Math.PI / 2), glow(CONFIG.colors.cyan, 2));
    inner.position.y = 0.62;
    hub.add(inner);
    // landing "H"-style chevrons
    for (let i = 0; i < 6; i++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 2.4), glow(CONFIG.colors.cyan, 1.6));
      const a = (i / 6) * Math.PI * 2;
      tick.position.set(Math.cos(a) * 11.8, 0.64, Math.sin(a) * 11.8);
      tick.rotation.y = -a;
      hub.add(tick);
    }
    // pedestal + floating monument (offset to the back of the pad so the player spawns clear)
    const mon = new THREE.Group();
    mon.position.set(0, 0, -6);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, 3, 6), metal(0x3a4150, 0.4, 0.8));
    ped.position.y = 2;
    mon.add(ped);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), glow(CONFIG.colors.gold, 4));
    core.position.y = 9;
    mon.add(core);
    const coreLight = new THREE.PointLight(0xffc870, 15, 30, 2);
    coreLight.position.y = 9;
    mon.add(coreLight);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * 0.9, 0.08, 8, 80), glow(i === 1 ? CONFIG.colors.cyan : CONFIG.colors.gold, 2.5));
      r.position.y = 9;
      mon.add(r);
      rings.push(r);
    }
    const nameSprite = makeLabelSprite(
      [
        { text: portfolio.profile.name, size: 110, color: '#ffffff', glow: '#ffd166' },
        { text: portfolio.profile.title.toUpperCase(), size: 52, color: '#9fefff', weight: 500, glow: '#38e1ff' },
      ],
      { worldHeight: 5.5, width: 1024, height: 320 },
    );
    nameSprite.position.y = 15.5;
    mon.add(nameSprite);
    hub.add(mon);
    group.add(shadow(hub));
    colliders.push({ type: 'cyl', x: 0, z: -6, r: 2.8, yMin: 0, yMax: 3.5 });

    animators.push((t) => {
      core.rotation.y = t * 0.6;
      core.rotation.x = t * 0.3;
      rings[0].rotation.set(t * 0.7, t * 0.4, 0);
      rings[1].rotation.set(Math.PI / 2, t * 0.5, t * 0.3);
      rings[2].rotation.set(t * -0.35, 0, t * 0.6);
      core.position.y = rings[0].position.y = rings[1].position.y = rings[2].position.y = 9 + Math.sin(t * 1.2) * 0.4;
    });

    addLandmark({
      id: 'about', section: 'about', title: 'Command Hub', subtitle: 'About me',
      center: new THREE.Vector3(0, 8, 0), radius: 32, yMin: -5, yMax: 45,
      approach: new THREE.Vector3(0, 5, 24), face: new THREE.Vector3(0, 8, -6),
      data: portfolio.profile,
      highlight: (on) => { coreLight.intensity = on ? 25 : 15; },
    });
  }

  /* ---------------- 2. Skyscraper District (Experience) ---------------- */
  const exp = portfolio.experience.slice(0, 5);
  {
    const n = exp.length;
    const district = new THREE.Group();
    district.name = 'SkyscraperDistrict';
    exp.forEach((job, i) => {
      const off = i - (n - 1) / 2;
      const norm = n > 1 ? Math.abs(off) / ((n - 1) / 2) : 0;
      const x = off * 55;
      const z = -170 - (1 - norm) * 15;
      const h = 80 + 30 * (1 - norm);
      const tower = new THREE.Group();
      tower.position.set(x, 0, z);
      const { map, emissiveMap } = makeWindowTextures({ seed: i + 3, lit: 0.4, tint: '#bfeaff' });
      const segs = [
        { w: 22, d: 22, h: h * 0.5 },
        { w: 18, d: 18, h: h * 0.3 },
        { w: 13, d: 13, h: h * 0.2 },
      ];
      let y = 0;
      for (const s of segs) {
        const m = map.clone(); const e = emissiveMap.clone();
        m.repeat.set(s.w / 22, s.h / 40); e.repeat.copy(m.repeat);
        m.needsUpdate = e.needsUpdate = true;
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(s.w, s.h, s.d),
          new THREE.MeshStandardMaterial({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.25 }),
        );
        mesh.position.y = y + s.h / 2;
        tower.add(mesh);
        // glowing corner edges
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w + 0.1, s.h, s.d + 0.1)), lineGlow(CONFIG.colors.cyan, 0.8));
        edges.position.copy(mesh.position);
        tower.add(edges);
        colliders.push({ type: 'box', min: new THREE.Vector3(x - s.w / 2, y, z - s.d / 2), max: new THREE.Vector3(x + s.w / 2, y + s.h, z + s.d / 2) });
        y += s.h;
      }
      // spire
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.2, 18, 8), metal(0xb8c4d6, 0.3, 1));
      spire.position.y = y + 9;
      tower.add(spire);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 12), glow(0xff3344, 4));
      tip.position.y = y + 18.5;
      tower.add(tip);
      // sign band (lights up on approach)
      const signMat = glow(CONFIG.colors.cyan, 0.8);
      const band = new THREE.Mesh(new THREE.BoxGeometry(18.6, 2.2, 18.6), signMat);
      band.position.y = h * 0.5 + h * 0.3 - 3;
      tower.add(band);
      // company logo sign on the south face (facing hub)
      const logoTex = makeTextTexture(
        [
          { text: job.company, size: 92, color: '#ffffff' },
          { text: `${job.role}  ·  ${job.years}`, size: 44, color: '#9fefff', weight: 500 },
        ],
        { width: 1024, height: 300, bg: 'rgba(4,16,28,0.85)', border: '#38e1ff' },
      );
      const logoMat = new THREE.MeshStandardMaterial({ map: logoTex, emissiveMap: logoTex, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, roughness: 0.6 });
      const logo = new THREE.Mesh(new THREE.PlaneGeometry(20, 20 * 300 / 1024), logoMat);
      logo.position.set(0, h * 0.5 - 6, 11.05);
      tower.add(logo);
      const label = makeLabelSprite([{ text: job.company, size: 96 }, { text: job.years, size: 48, color: '#9fefff', weight: 500 }], { worldHeight: 7, height: 300 });
      label.position.y = y + 28;
      label.material.opacity = 0.85;
      tower.add(label);
      district.add(shadow(tower));
      tip.castShadow = false;

      animators.push((t) => { tip.material.emissiveIntensity = 2 + Math.sin(t * 3 + i) * 2; });

      addLandmark({
        id: `exp-${i}`, section: 'experience', title: job.company, subtitle: `${job.role} · ${job.years}`,
        center: new THREE.Vector3(x, h * 0.4, z), radius: 38, yMin: -5, yMax: h + 40,
        approach: new THREE.Vector3(x, h * 0.5 - 4, z + 36), face: new THREE.Vector3(x, h * 0.5 - 6, z),
        data: job,
        highlight: (on) => {
          signMat.emissiveIntensity = on ? 4 : 0.8;
          logoMat.emissiveIntensity = on ? 1.1 : 0.35;
        },
      });
    });
    group.add(district);
  }

  /* ---------------- 3. Tech Hub / Lab (Skills) ---------------- */
  {
    const C = new THREE.Vector3(175, 0, 10);
    const lab = new THREE.Group();
    lab.name = 'TechHub';
    lab.position.copy(C);
    const R = 22;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 3, R + 4, 1.2, 64), metal(0x2a3140, 0.5, 0.7));
    base.position.y = 0.6;
    lab.add(base);
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(R + 3, 0.2, 8, 96), glow(CONFIG.colors.lime, 3));
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 1.2;
    lab.add(baseRing);
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9fffd0, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }),
    );
    glass.position.y = 1.2;
    lab.add(glass);
    // geodesic frame: icosahedron edges, upper half only
    const ico = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R + 0.05, 2));
    const p = ico.attributes.position.array;
    const kept = [];
    for (let i = 0; i < p.length; i += 6) {
      if (p[i + 1] >= -0.2 && p[i + 4] >= -0.2) kept.push(...p.slice(i, i + 6));
    }
    const frameGeo = new THREE.BufferGeometry();
    frameGeo.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
    const frame = new THREE.LineSegments(frameGeo, lineGlow(CONFIG.colors.lime, 0.9));
    frame.position.y = 1.2;
    lab.add(frame);
    // reactor core inside
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 14, 24, 1, true), glow(CONFIG.colors.lime, 2.5));
    pillar.position.y = 8;
    lab.add(pillar);
    const coreLight = new THREE.PointLight(0x7dff9b, 25, 45, 2);
    coreLight.position.y = 10;
    lab.add(coreLight);
    const ringsIn = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4 + i * 1.6, 0.12, 8, 64), glow(CONFIG.colors.lime, 2));
      r.position.y = 4 + i * 4;
      r.rotation.x = Math.PI / 2;
      lab.add(r);
      ringsIn.push(r);
    }
    // orbiting skill cubes
    const names = portfolio.skills.flatMap((c) => c.items.map((s) => s.name)).slice(0, 12);
    const cubes = names.map((name, i) => {
      const tex = makeTextTexture([{ text: name, size: 104, color: '#eafff1', glow: '#7dff9b' }], { width: 512, height: 512, bg: 'rgba(6,30,18,0.9)', border: '#7dff9b' });
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.4 });
      const cube = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 4.2), mat);
      cube.castShadow = true;
      cube.userData = { a0: (i / names.length) * Math.PI * 2, r: 32 + (i % 2) * 5, y: 10 + (i % 3) * 7, spin: 0.4 + (i % 4) * 0.15 };
      lab.add(cube);
      return cube;
    });
    group.add(lab);
    shadow(base);
    colliders.push({ type: 'sphere', center: new THREE.Vector3(C.x, 1.2, C.z), r: R + 0.5 });
    colliders.push({ type: 'cyl', x: C.x, z: C.z, r: R + 4, yMin: 0, yMax: 1.3 });

    let hl = false;
    animators.push((t) => {
      ringsIn.forEach((r, i) => { r.rotation.z = t * (0.5 + i * 0.3); r.position.y = 4 + i * 4 + Math.sin(t * 1.5 + i) * 0.8; });
      cubes.forEach((c) => {
        const u = c.userData;
        const a = u.a0 + t * 0.12;
        c.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.9 + u.a0 * 3) * 1.5, Math.sin(a) * u.r);
        c.rotation.set(t * u.spin * 0.6, t * u.spin, 0);
        c.material.emissiveIntensity = hl ? 1.0 : 0.55;
      });
    });

    addLandmark({
      id: 'skills', section: 'skills', title: 'Skills Lab', subtitle: 'Tech stack & skills',
      center: new THREE.Vector3(C.x, 18, C.z), radius: 55, yMin: -5, yMax: 70,
      approach: new THREE.Vector3(C.x - 48, 20, C.z), face: new THREE.Vector3(C.x, 10, C.z),
      data: portfolio.skills,
      highlight: (on) => { hl = on; coreLight.intensity = on ? 45 : 25; },
    });
  }

  /* ---------------- 4. Project Gallery (floating sky-island) ---------------- */
  const projects = portfolio.projects.slice(0, 5);
  {
    const C = new THREE.Vector3(-185, 45, 10);
    const isl = new THREE.Group();
    isl.name = 'ProjectGallery';
    isl.position.copy(C);
    const n = projects.length;
    const halfLen = Math.max(40, n * 24);
    const topR = Math.max(40, halfLen);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(topR, topR - 2, 3, 48), metal(0x313a4a, 0.55, 0.6));
    isl.add(top);
    const rimG = new THREE.Mesh(new THREE.TorusGeometry(topR, 0.25, 8, 120), glow(CONFIG.colors.magenta, 3));
    rimG.rotation.x = Math.PI / 2;
    rimG.position.y = 1.55;
    isl.add(rimG);
    // rocky underside
    const rockGeo = new THREE.ConeGeometry(topR - 2, 34, 18, 6);
    rockGeo.rotateX(Math.PI);
    const rp = rockGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const y = rp.getY(i);
      if (y > 16.9) continue;
      const k = 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.18;
      rp.setX(i, rp.getX(i) * k);
      rp.setZ(i, rp.getZ(i) * k);
    }
    rockGeo.computeVertexNormals();
    const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x4a3d38, roughness: 0.95, flatShading: true }));
    rock.position.y = -18.5;
    isl.add(rock);
    // anti-grav emitters under the island
    const underLight = new THREE.PointLight(0xff4fd8, 40, 60, 2);
    underLight.position.y = -38;
    isl.add(underLight);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 16), glow(CONFIG.colors.magenta, 5));
    emitter.position.y = -36;
    isl.add(emitter);

    const screens = [];
    projects.forEach((proj, i) => {
      const z = (i - (n - 1) / 2) * 44;
      const mono = new THREE.Group();
      mono.position.set(14, 1.5, z);
      const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 22, 34), metal(0x1d2330, 0.4, 0.9));
      frameMesh.position.y = 11.5;
      mono.add(frameMesh);
      const tex = makeTextTexture(
        [
          { text: `PROJECT ${String(i + 1).padStart(2, '0')}`, size: 40, color: '#ff9cea', weight: 500, glow: '#ff4fd8' },
          { text: proj.name, size: 96, color: '#ffffff', glow: '#ff4fd8' },
          { text: proj.description, size: 34, color: '#ffd6f6', weight: 400, glow: '#ff4fd8' },
          { text: proj.stack.join('  ·  '), size: 34, color: '#9fefff', weight: 500, glow: '#38e1ff' },
        ],
        { width: 1536, height: 1000, bg: 'rgba(20,4,24,0.92)', border: '#ff4fd8' },
      );
      const screenMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.5 });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(32, 32 * 1000 / 1536), screenMat);
      screen.rotation.y = Math.PI / 2;
      screen.position.set(1.02, 11.5, 0);
      mono.add(screen);
      const back = screen.clone();
      back.rotation.y = -Math.PI / 2;
      back.position.x = -1.02;
      mono.add(back);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 22.1, 34.1)), lineGlow(CONFIG.colors.magenta));
      edge.position.y = 11.5;
      mono.add(edge);
      isl.add(mono);
      screens.push(screenMat);
      const wx = C.x + 14, wz = C.z + z;
      colliders.push({ type: 'box', min: new THREE.Vector3(wx - 1.2, C.y + 1.5, wz - 17.2), max: new THREE.Vector3(wx + 1.2, C.y + 24, wz + 17.2) });
      addLandmark({
        id: `proj-${i}`, section: 'projects', title: proj.name, subtitle: proj.description,
        center: new THREE.Vector3(wx, C.y + 13, wz), radius: 40, yMin: C.y - 20, yMax: C.y + 50,
        approach: new THREE.Vector3(wx + 34, C.y + 12, wz), face: new THREE.Vector3(wx, C.y + 12, wz),
        data: proj,
        highlight: (on) => { screenMat.emissiveIntensity = on ? 1.1 : 0.6; },
      });
    });
    group.add(shadow(isl));
    emitter.castShadow = false;
    colliders.push({ type: 'cyl', x: C.x, z: C.z, r: topR, yMin: C.y - 6, yMax: C.y + 1.5 });
    colliders.push({ type: 'cone', x: C.x, z: C.z, r: topR - 2, yTop: C.y - 1.5, yBottom: C.y - 35.5 });

    // holographic bridge down to the ground (towards the hub)
    const steps = 40;
    const panelGeo = new THREE.BoxGeometry(2.4, 0.15, 7);
    const panelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(CONFIG.colors.magenta).multiplyScalar(1.4), transparent: true, opacity: 0.4, depthWrite: false });
    const bridge = new THREE.InstancedMesh(panelGeo, panelMat, steps);
    const from = new THREE.Vector3(C.x + topR, C.y + 1.4, C.z), to = new THREE.Vector3(-95, 0.3, C.z);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const pos = from.clone().lerp(to, t);
      pos.y = THREE.MathUtils.lerp(from.y, to.y, t * t * (3 - 2 * t));
      const slope = Math.atan2(from.y - to.y, to.x - from.x) * 6 * t * (1 - t);
      q.setFromEuler(new THREE.Euler(0, 0, -slope));
      mtx.compose(pos, q, s);
      bridge.setMatrixAt(i, mtx);
    }
    group.add(bridge);

    animators.push((t) => {
      isl.position.y = C.y + Math.sin(t * 0.5) * 0.6;
      emitter.material.emissiveIntensity = 4 + Math.sin(t * 4) * 1.5;
      panelMat.opacity = 0.3 + Math.sin(t * 2) * 0.1;
    });
  }

  /* ---------------- 5. Communications Tower (Contact) ---------------- */
  {
    const C = new THREE.Vector3(10, 0, 180);
    const tw = new THREE.Group();
    tw.name = 'CommsTower';
    tw.position.copy(C);
    const H = 120;
    const steel = metal(0x8f9aab, 0.4, 0.95);
    const strut = (a, b, r = 0.35) => {
      const d = b.clone().sub(a);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), steel);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      tw.add(m);
    };
    const corner = (k, y) => {
      const w = THREE.MathUtils.lerp(9, 1.8, y / H);
      return new THREE.Vector3(k & 1 ? w : -w, y, k & 2 ? w : -w);
    };
    const order = [0, 1, 3, 2];
    for (let k = 0; k < 4; k++) strut(corner(k, 0), corner(k, H), 0.55);
    for (let y = 12; y < H; y += 12) {
      for (let s = 0; s < 4; s++) {
        const a = order[s], b = order[(s + 1) % 4];
        strut(corner(a, y), corner(b, y), 0.22);
        strut(corner(a, y - 12), corner(b, y), 0.15);
      }
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 1.4, 6), metal(0x2a3140, 0.5, 0.7));
    base.position.y = 0.7;
    tw.add(base);
    // control pod + dish
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(5, 4, 6, 12), metal(0x2c3442, 0.35, 0.8));
    pod.position.y = H * 0.72;
    tw.add(pod);
    const podRing = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.18, 8, 48), glow(CONFIG.colors.amber, 3));
    podRing.rotation.x = Math.PI / 2;
    podRing.position.y = H * 0.72 + 1.5;
    tw.add(podRing);
    const dishPivot = new THREE.Group();
    dishPivot.position.y = H * 0.85;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    dish.rotation.x = -Math.PI / 2 - 0.4;
    dish.position.z = 2.5;
    dishPivot.add(dish);
    const feed = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), glow(CONFIG.colors.amber, 4));
    feed.position.set(0, 1.5, 6);
    dishPivot.add(feed);
    tw.add(dishPivot);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 16, 8), steel);
    mast.position.y = H + 8;
    tw.add(mast);
    const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16), glow(0xff2233, 5));
    beaconTop.position.y = H + 16.5;
    tw.add(beaconTop);

    // contact beacons
    const contacts = [
      { label: 'EMAIL', value: portfolio.contact.email, y: 52, a: 0.3 },
      { label: 'GITHUB', value: portfolio.contact.github.replace(/^https?:\/\//, ''), y: 70, a: 2.4 },
      { label: 'LINKEDIN', value: portfolio.contact.linkedin.replace(/^https?:\/\/(www\.)?/, ''), y: 88, a: 4.5 },
    ];
    const beacons = contacts.map((c, i) => {
      const g = new THREE.Group();
      g.position.y = c.y;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 12, 6), steel);
      arm.rotation.z = Math.PI / 2;
      arm.position.x = 6;
      g.add(arm);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 24), glow(CONFIG.colors.amber, 3));
      orb.position.x = 12.5;
      g.add(orb);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.1, 8, 48), glow(CONFIG.colors.cyan, 2.5));
      halo.position.x = 12.5;
      g.add(halo);
      const lbl = makeLabelSprite([{ text: c.label, size: 80, glow: '#ffb347' }, { text: c.value, size: 44, color: '#ffe2b8', weight: 500 }], { worldHeight: 4.2, height: 280 });
      lbl.position.set(12.5, 4.4, 0);
      g.add(lbl);
      g.rotation.y = c.a;
      tw.add(g);
      return { g, orb, halo, i };
    });

    // radiating signal pulses
    const pulses = [0, 1, 2].map(() => {
      const p = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(CONFIG.colors.amber).multiplyScalar(2), transparent: true, depthWrite: false }));
      p.rotation.x = Math.PI / 2;
      p.position.y = H + 16.5;
      tw.add(p);
      return p;
    });
    group.add(shadow(tw));
    beaconTop.castShadow = false;
    colliders.push({ type: 'cyl', x: C.x, z: C.z, r: 7, yMin: 0, yMax: H + 17 });
    colliders.push({ type: 'cyl', x: C.x, z: C.z, r: 14, yMin: 0, yMax: 1.4 });

    let hl = false;
    animators.push((t) => {
      dishPivot.rotation.y = t * 0.25;
      beaconTop.material.emissiveIntensity = (Math.sin(t * 4) > 0 ? 6 : 0.5);
      beacons.forEach((b) => {
        b.orb.material.emissiveIntensity = (hl ? 5 : 2.5) + Math.sin(t * 3 + b.i * 2) * 1.2;
        b.halo.rotation.y = t * 1.5 + b.i;
      });
      pulses.forEach((p, i) => {
        const k = ((t * 0.45 + i / 3) % 1);
        p.scale.setScalar(1 + k * 40);
        p.material.opacity = (1 - k) * 0.7;
      });
    });

    addLandmark({
      id: 'contact', section: 'contact', title: 'Comms Tower', subtitle: 'Contact & socials',
      center: new THREE.Vector3(C.x, 40, C.z), radius: 42, yMin: -5, yMax: H + 40,
      approach: new THREE.Vector3(C.x, 66, C.z - 38), face: new THREE.Vector3(C.x, 66, C.z),
      data: portfolio.contact,
      highlight: (on) => { hl = on; },
    });
  }

  scene.add(group);

  const districtCenters = {
    about: new THREE.Vector3(0, 0, 0),
    experience: new THREE.Vector3(0, 0, -175),
    skills: new THREE.Vector3(175, 0, 10),
    projects: new THREE.Vector3(-150, 0, 10),
    contact: new THREE.Vector3(10, 0, 180),
  };

  return {
    group,
    landmarks,
    colliders,
    districtCenters,
    update(t) { for (const a of animators) a(t); },
  };
}

// Horizontal-distance-with-vertical-band metric used for proximity (see §3).
export function landmarkDistance(lm, p) {
  const dh = Math.hypot(p.x - lm.center.x, p.z - lm.center.z);
  const dv = p.y < lm.yMin ? lm.yMin - p.y : p.y > lm.yMax ? p.y - lm.yMax : 0;
  return Math.hypot(dh, dv);
}
