import * as THREE from 'three';
import './styles.css';
import { CONFIG } from './config.js';
import { portfolio } from './data/portfolio.js';
import { state } from './core/state.js';
import { Input } from './core/input.js';
import { createEnvironment } from './world/environment.js';
import { createTerrain, createRoads, floorHeight } from './world/terrain.js';
import { createLandmarks, landmarkDistance } from './world/landmarks.js';
import { createCity } from './world/city.js';
import { ThrusterParticles, AmbientMotes } from './world/particles.js';
import { createArmor } from './player/armor.js';
import { FlightController } from './player/controller.js';
import { FollowCam } from './player/followCam.js';
import { HUD } from './ui/hud.js';
import { Radar } from './ui/radar.js';
import { CardUI } from './ui/cards.js';

// Bootstrap + single RAF loop. Module boundaries: PROJECT_ARCHITECTURE.md §2.
const container = document.getElementById('app');
let env;
try {
  env = createEnvironment(container);
} catch (err) {
  document.getElementById('title-screen').innerHTML =
    '<div class="title-inner"><h1>WebGL unavailable</h1><p class="title-tagline">This experience needs a browser with WebGL enabled.</p></div>';
  throw err;
}
const { scene, camera, composer } = env;

const terrain = createTerrain(scene);
const world = createLandmarks(scene, portfolio);
const dc = world.districtCenters;
createRoads(scene, [
  { to: dc.experience, color: 0x38e1ff },
  { to: dc.skills, color: 0x7dff9b },
  { to: dc.projects, color: 0xff4fd8 },
  { to: dc.contact, color: 0xffb347 },
]);
createCity(
  scene,
  {
    keepOut: [
      { x: 0, z: 0, r: 45 },
      { x: 0, z: -175, r: 95 },
      { x: 175, z: 10, r: 70 },
      { x: -185, z: 10, r: 80 },
      { x: 10, z: 180, r: 45 },
    ],
    roads: [dc.experience, dc.skills, dc.projects, dc.contact],
  },
  world.colliders,
);

const particles = new ThrusterParticles(scene);
const motes = new AmbientMotes(scene);
const armor = createArmor();
scene.add(armor.root);
const input = new Input(env.renderer.domElement);
const player = new FlightController(armor, world.colliders, particles);
const SPAWN = new THREE.Vector3(0, floorHeight(0, 22) + 1.6, 22);
player.spawn(SPAWN, 0);
const cam = new FollowCam(camera);

const landmarksBySection = (s) => world.landmarks.filter((l) => l.section === s);
const warpTargets = {
  about: () => world.landmarks.find((l) => l.id === 'about'),
  experience: () => landmarksBySection('experience')[0],
  skills: () => world.landmarks.find((l) => l.id === 'skills'),
  projects: () => landmarksBySection('projects')[0],
  contact: () => world.landmarks.find((l) => l.id === 'contact'),
};

const cards = new CardUI({
  card: document.getElementById('card'),
  modal: document.getElementById('modal'),
  modalBody: document.getElementById('modal-body'),
  modalClose: document.getElementById('modal-close'),
  onPause: (p) => { state.paused = p; input.keys.clear(); },
  onToast: (m) => hud.toast(m),
});

function warpTo(section) {
  if (state.mode !== 'flight') return;
  const lm = warpTargets[section]?.();
  if (!lm) return;
  hud.toast(`Autopilot engaged → ${lm.title}`);
  hud.setActiveSection(section);
  player.startAutopilot(lm.approach, lm.face, () => hud.toast(`Arrived: ${lm.title}`));
}

const hud = new HUD(portfolio.profile, {
  onStart: () => {
    state.mode = 'flight';
    cam.yaw = player.heading;
    cam.pitch = CONFIG.camera.defaultPitch;
    cam.initialized = false;
    hud.toast('Flight systems online. Explore, or use WARP.');
  },
  onWarp: warpTo,
});
const radar = new Radar(document.getElementById('radar'));

input.onAnyMoveKey = () => {
  if (player.autopilot) { player.cancelAutopilot(); hud.toast('Manual control'); }
};

/* ---------------- Loop ---------------- */
let lastTime = performance.now();
let elapsed = 0;
let lastActive = null;

function step(dt) {
  elapsed += dt;
  const t = elapsed;

  if (state.mode === 'title') {
    // slow cinematic orbit around the hub behind the title overlay
    const a = t * 0.06 + 0.6;
    camera.position.set(Math.sin(a) * 60, 26 + Math.sin(t * 0.2) * 4, Math.cos(a) * 60);
    camera.lookAt(0, 10, 0);
    player.update(dt, null, 0, 0);
  } else if (!state.paused) {
    const drag = input.consumeDrag();
    if (drag.x || drag.y) cam.applyDrag(drag.x, drag.y);
    if (player.autopilot) cam.steerToward(player.heading, dt);
    player.update(dt, input, cam.yaw, cam.pitch);
    cam.update(dt, player.position, player.boost);

    // proximity
    let best = null, bestD = Infinity;
    for (const lm of world.landmarks) {
      const d = landmarkDistance(lm, player.position);
      if (d < lm.radius && d < bestD) { best = lm; bestD = d; }
    }
    if (best !== lastActive) {
      lastActive?.highlight(false);
      best?.highlight(true);
      lastActive = best;
      state.activeLandmarkId = best?.id ?? null;
      cards.show(best);
      if (best) hud.setActiveSection(best.section);
      else hud.setActiveSection(null);
    }

    const speed = player.velocity.length();
    hud.telemetry(dt, {
      speed, alt: player.position.y - CONFIG.world.waterLevel, heading: player.heading,
      mode: player.mode, thrust: player.thrust,
    });
    radar.draw(dt, player.position, cam.yaw, world.landmarks, state.activeLandmarkId, t);
  } else {
    input.consumeDrag();
  }

  if (!state.paused) particles.update(dt);
  world.update(t);
  terrain.update(t, player.position);
  motes.update(t, player.position);
  env.update(t, player.position);
  env.followShadow(player.position);
}

function frame() {
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, CONFIG.flight.maxDt);
  lastTime = now;
  step(dt);
  composer.render();
}
env.renderer.setAnimationLoop(frame);

// Debug / test hooks
window.__portfolio = { state, player, cam, warpTo, world, step, render: () => composer.render(), stop: () => env.renderer.setAnimationLoop(null) };
