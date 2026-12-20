import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from '../config.js';

// Renderer, scene, sky, lights, fog, env map, stars and bloom composer. See §4.
export function createEnvironment(container) {
  const R = CONFIG.render;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, R.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = R.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(R.fogColor, R.fogDensity);

  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, window.innerWidth / window.innerHeight, 0.1, 12000);

  // Sky + sun direction
  const sky = new Sky();
  sky.scale.setScalar(10000);
  const u = sky.material.uniforms;
  u.turbidity.value = 6;
  u.rayleigh.value = 2.2;
  u.mieCoefficient.value = 0.0025;
  u.mieDirectionalG.value = 0.75;
  if (u.cloudCoverage) {
    u.cloudCoverage.value = 0.45;
    u.cloudDensity.value = 0.5;
    u.cloudElevation.value = 0.55;
  }
  const sunDir = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - R.sunElevation),
    THREE.MathUtils.degToRad(R.sunAzimuth),
  );
  u.sunPosition.value.copy(sunDir);
  // The sun disc is far above the bloom threshold and washes out the frame when the player faces it.
  if (u.showSunDisc) u.showSunDisc.value = 0;
  scaleSky(sky, R.skyScale);
  scene.add(sky);

  // Environment map from sky (critical for metallic PBR)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(10000);
  scaleSky(envSky, R.skyScale);
  for (const k of Object.keys(u)) {
    const v = u[k].value;
    envSky.material.uniforms[k].value = v && v.clone ? v.clone() : v;
  }
  if (envSky.material.uniforms.showSunDisc) envSky.material.uniforms.showSunDisc.value = 0;
  envScene.add(envSky);
  scene.environment = pmrem.fromScene(envScene, 0, 0.1, 20000).texture;
  scene.environmentIntensity = 1.0;

  // Lights
  const sun = new THREE.DirectionalLight(0xffc38a, 2.4);
  sun.position.copy(sunDir).multiplyScalar(300);
  sun.castShadow = true;
  sun.shadow.mapSize.set(R.shadowMapSize, R.shadowMapSize);
  const sc = sun.shadow.camera;
  sc.left = -R.shadowExtent; sc.right = R.shadowExtent;
  sc.top = R.shadowExtent; sc.bottom = -R.shadowExtent;
  sc.near = 10; sc.far = 900;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xffd2a6, 0x20304a, 0.6);
  scene.add(hemi);

  // Stars (faint at golden hour, upper hemisphere only)
  const starCount = 1800;
  const sp = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.9 + 0.1;
    v.normalize().multiplyScalar(4500);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xcfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(stars);

  // Post-processing
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
    R.bloom.strength, R.bloom.radius, R.bloom.threshold,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
  }
  window.addEventListener('resize', resize);

  // Keep shadow frustum around the player
  function followShadow(target) {
    sun.position.copy(target).addScaledVector(sunDir, 300);
    sun.target.position.copy(target);
  }

  function update(time, playerPos) {
    if (u.time) u.time.value = time;
    stars.position.copy(playerPos ?? stars.position).setY(0);
    sky.position.set(playerPos?.x ?? 0, 0, playerPos?.z ?? 0);
  }

  return { renderer, scene, camera, composer, sky, sun, sunDir, followShadow, update, resize };
}

// Dim the physically-based sky so it sits below the bloom threshold and emissive accents pop.
function scaleSky(sky, k) {
  sky.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor = vec4( texColor, 1.0 );',
      `gl_FragColor = vec4( texColor * ${k.toFixed(3)}, 1.0 );`,
    );
  };
  sky.material.customProgramCacheKey = () => `sky-${k}`;
}
