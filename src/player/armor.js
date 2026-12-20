import * as THREE from 'three';

// Procedural armored-hero rig. Faces -Z. Root origin at hips. Dimensions: PROJECT_ARCHITECTURE.md §5.
export function createArmor() {
  const red = new THREE.MeshStandardMaterial({ color: 0xa3121b, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a636, metalness: 1.0, roughness: 0.28, envMapIntensity: 1.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.8, roughness: 0.5 });
  const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7ff3ff, emissiveIntensity: 4 });
  const eyeGlow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xdffbff, emissiveIntensity: 5 });
  const thrustGlow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: 2 });
  const palmGlow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x7ff3ff, emissiveIntensity: 2 });

  const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };

  const root = new THREE.Group();
  root.name = 'Player';
  const body = new THREE.Group();
  root.add(body);

  // Pelvis + torso
  body.add(mesh(new THREE.BoxGeometry(0.34, 0.16, 0.2), red, 0, 0, 0));
  const belt = mesh(new THREE.BoxGeometry(0.36, 0.05, 0.22), gold, 0, 0.09, 0);
  body.add(belt);
  const torso = mesh(new THREE.CapsuleGeometry(0.25, 0.3, 6, 16), red, 0, 0.42, 0);
  torso.scale.set(1, 1, 0.72);
  body.add(torso);
  const chest = mesh(new THREE.BoxGeometry(0.36, 0.18, 0.06), gold, 0, 0.56, -0.15);
  chest.rotation.x = -0.12;
  body.add(chest);
  const abs = mesh(new THREE.BoxGeometry(0.18, 0.24, 0.05), gold, 0, 0.24, -0.16);
  body.add(abs);
  for (let i = 0; i < 3; i++) body.add(mesh(new THREE.BoxGeometry(0.19, 0.008, 0.052), dark, 0, 0.16 + i * 0.07, -0.16));
  // Arc reactor
  const reactor = mesh(new THREE.CircleGeometry(0.06, 24), cyanGlow, 0, 0.53, -0.196);
  reactor.rotation.y = Math.PI;
  reactor.rotation.x = 0.12;
  body.add(reactor);
  const reactorRing = mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 24), gold, 0, 0.53, -0.19);
  reactorRing.rotation.x = 0.12;
  body.add(reactorRing);
  const reactorLight = new THREE.PointLight(0x7ff3ff, 6, 4, 2);
  reactorLight.position.set(0, 0.53, -0.35);
  body.add(reactorLight);
  // Back thruster pack
  body.add(mesh(new THREE.BoxGeometry(0.26, 0.3, 0.08), dark, 0, 0.45, 0.19));

  // Neck + head
  body.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12), dark, 0, 0.74, 0));
  const head = new THREE.Group();
  head.position.set(0, 0.88, 0);
  body.add(head);
  const helmet = mesh(new THREE.SphereGeometry(0.17, 24, 18), red);
  helmet.scale.set(1, 1.15, 1.05);
  head.add(helmet);
  const face = mesh(new THREE.SphereGeometry(0.174, 24, 16, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.22, Math.PI * 0.62), gold);
  face.scale.set(1, 1.15, 1.06);
  head.add(face);
  for (const s of [-1, 1]) {
    const eye = mesh(new THREE.BoxGeometry(0.065, 0.017, 0.02), eyeGlow, s * 0.055, 0.03, -0.172);
    eye.rotation.z = s * -0.12;
    eye.rotation.y = s * 0.25;
    head.add(eye);
  }

  const limbs = {};
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'R' : 'L'; // facing -Z, +x is the hero's right
    // Arm chain
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.31, 0.62, 0);
    body.add(shoulder);
    const pad = mesh(new THREE.SphereGeometry(0.115, 16, 12), red);
    pad.scale.set(1.05, 0.95, 1);
    shoulder.add(pad);
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.068, 0.2, 4, 12), red, 0, -0.18, 0));
    const elbow = new THREE.Group();
    elbow.position.y = -0.33;
    shoulder.add(elbow);
    elbow.add(mesh(new THREE.SphereGeometry(0.06, 12, 10), dark));
    elbow.add(mesh(new THREE.CapsuleGeometry(0.064, 0.18, 4, 12), gold, 0, -0.15, 0));
    elbow.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.08, 12), red, 0, -0.24, 0));
    const hand = new THREE.Group();
    hand.position.y = -0.29;
    elbow.add(hand);
    hand.add(mesh(new THREE.BoxGeometry(0.05, 0.11, 0.09), gold, 0, -0.06, 0));
    const palm = mesh(new THREE.CircleGeometry(0.03, 16), palmGlow, -s * 0.0255, -0.06, 0);
    palm.rotation.y = -s * Math.PI / 2;
    palm.castShadow = false;
    hand.add(palm);
    const palmMarker = new THREE.Object3D();
    palmMarker.position.set(-s * 0.05, -0.06, 0);
    hand.add(palmMarker);

    // Leg chain
    const hip = new THREE.Group();
    hip.position.set(s * 0.11, -0.08, 0);
    body.add(hip);
    hip.add(mesh(new THREE.CapsuleGeometry(0.095, 0.26, 4, 12), red, 0, -0.2, 0));
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    const kneecap = mesh(new THREE.SphereGeometry(0.07, 12, 10), gold, 0, 0, -0.03);
    knee.add(kneecap);
    knee.add(mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 12), red, 0, -0.19, 0));
    knee.add(mesh(new THREE.BoxGeometry(0.09, 0.18, 0.04), gold, 0, -0.18, -0.07));
    const foot = new THREE.Group();
    foot.position.y = -0.42;
    knee.add(foot);
    foot.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.22), red, 0, -0.02, -0.04));
    const sole = mesh(new THREE.CircleGeometry(0.045, 16), thrustGlow, 0, -0.0705, 0.0);
    sole.rotation.x = Math.PI / 2;
    sole.castShadow = false;
    foot.add(sole);
    const bootMarker = new THREE.Object3D();
    bootMarker.position.set(0, -0.09, 0);
    foot.add(bootMarker);

    limbs[side] = { shoulder, elbow, hand, hip, knee, foot, palmMarker, bootMarker, s };
  }

  // Thruster glow cones (scale with thrust)
  const coneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.6, 0.25).multiplyScalar(1.1), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const cones = ['L', 'R'].map((k) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 12, 1, true), coneMat);
    c.rotation.x = Math.PI; // wide end at the sole, apex trailing away
    c.position.y = -0.33;
    limbs[k].foot.add(c);
    return c;
  });

  const tmp = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  function lerp(a, b, t) { return a + (b - a) * t; }

  // pose: { flight 0..1, boost 0..1, thrust 0..1, bank rad, t seconds }
  function setPose({ flight, boost, thrust, bank, t, pitch }) {
    const hover = 1 - flight;
    body.position.y = Math.sin(t * Math.PI * 2 * 0.8) * 0.12 * hover;
    body.rotation.set(-pitch, 0, bank, 'YXZ');
    head.rotation.x = flight * 0.9; // look ahead while horizontal
    for (const k of ['L', 'R']) {
      const l = limbs[k], s = l.s;
      l.shoulder.rotation.set(lerp(0.15, -0.15 - boost * 0.1, flight), 0, s * lerp(0.38 + Math.sin(t * 1.3) * 0.03, 0.12, flight));
      l.elbow.rotation.set(lerp(0.35, 0.02, flight), 0, 0);
      l.hand.rotation.set(0, 0, s * (Math.PI / 2)); // palms always face along the body's -Y (down in hover, backward in flight)
      l.hip.rotation.set(lerp(0.12 + (s > 0 ? 0.08 : 0), -0.02, flight), 0, s * lerp(0.06, 0.04, flight));
      l.knee.rotation.set(lerp(-0.32 - (s > 0 ? 0.15 : 0), -0.05, flight), 0, 0);
      l.foot.rotation.set(lerp(0.15, -0.45, flight), 0, 0);
    }
    thrustGlow.emissiveIntensity = 1.5 + thrust * 6;
    palmGlow.emissiveIntensity = 1.5 + hover * 2.5 + boost * 3;
    reactorLight.intensity = 5 + thrust * 4;
    for (const c of cones) {
      c.scale.set(1 + thrust * 0.4, 0.4 + thrust * 1.0 + boost * 0.8, 1 + thrust * 0.4);
      c.position.y = -0.09 - c.scale.y * 0.25;
    }
    coneMat.opacity = 0.25 + thrust * 0.3;
  }

  // World-space emitter positions/directions for particles
  function emitters() {
    root.updateMatrixWorld(true);
    const out = [];
    for (const k of ['L', 'R']) {
      const l = limbs[k];
      const bp = l.bootMarker.getWorldPosition(new THREE.Vector3());
      l.foot.getWorldQuaternion(tmpQ);
      const bd = tmp.set(0, -1, 0).applyQuaternion(tmpQ).clone();
      const pp = l.palmMarker.getWorldPosition(new THREE.Vector3());
      l.hand.getWorldQuaternion(tmpQ);
      const pd = new THREE.Vector3(-l.s, 0, 0).applyQuaternion(tmpQ);
      out.push({ type: 'boot', pos: bp, dir: bd }, { type: 'palm', pos: pp, dir: pd });
    }
    return out;
  }

  setPose({ flight: 0, boost: 0, thrust: 0.3, bank: 0, t: 0, pitch: 0 });
  return { root, body, setPose, emitters };
}
