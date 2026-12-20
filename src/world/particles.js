import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { glowTexture } from './textures.js';

const vert = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  uniform float uScale;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // fade particles that drift close to the camera so boost trails never white-out the view
    vAlpha = aAlpha * smoothstep(1.5, 7.0, -mv.z);
    gl_PointSize = min(aSize * uScale / -mv.z, 28.0);
    gl_Position = projectionMatrix * mv;
  }`;
const frag = /* glsl */ `
  uniform sampler2D uMap;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha * 0.5);
  }`;

// Pooled additive particles for boot/palm thrusters (see §10).
export class ThrusterParticles {
  constructor(scene) {
    const n = CONFIG.fx.thrusterParticles;
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n).fill(1);
    this.size0 = new Float32Array(n);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.color = new Float32Array(n * 3);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uMap: { value: glowTexture() }, uScale: { value: window.innerHeight * 0.9 } };
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, uniforms: this.uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    window.addEventListener('resize', () => { this.uniforms.uScale.value = window.innerHeight * 0.9; });
  }

  emit(origin, dir, { count = 1, speed = 8, spread = 0.25, life = 0.35, size = 0.6, color = new THREE.Color(1, 0.7, 0.3), inherit }) {
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.n;
      const jitter = 0.05;
      this.pos[i * 3] = origin.x + (Math.random() - 0.5) * jitter;
      this.pos[i * 3 + 1] = origin.y + (Math.random() - 0.5) * jitter;
      this.pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * jitter;
      const sp = speed * (0.7 + Math.random() * 0.6);
      this.vel[i * 3] = (dir.x + (Math.random() - 0.5) * spread) * sp + (inherit?.x ?? 0);
      this.vel[i * 3 + 1] = (dir.y + (Math.random() - 0.5) * spread) * sp + (inherit?.y ?? 0);
      this.vel[i * 3 + 2] = (dir.z + (Math.random() - 0.5) * spread) * sp + (inherit?.z ?? 0);
      this.maxLife[i] = this.life[i] = life * (0.7 + Math.random() * 0.6);
      this.size0[i] = size * (0.7 + Math.random() * 0.6);
      this.color[i * 3] = color.r; this.color[i * 3 + 1] = color.g; this.color[i * 3 + 2] = color.b;
    }
  }

  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3] *= 0.96; this.vel[i * 3 + 1] *= 0.96; this.vel[i * 3 + 2] *= 0.96;
      this.alpha[i] = k * k;
      this.size[i] = this.size0[i] * (0.4 + (1 - k) * 1.2);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aColor.needsUpdate = true;
  }
}

// Ambient floating motes that wrap around the player.
export class AmbientMotes {
  constructor(scene) {
    const n = CONFIG.fx.motes, S = CONFIG.fx.moteCube;
    this.S = S;
    const pos = new Float32Array(n * 3), phase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * S;
      pos[i * 3 + 1] = Math.random() * S * 0.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * S;
      phase[i] = Math.random() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.uniforms = {
      uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSize: { value: S },
      uMap: { value: glowTexture() }, uScale: { value: window.innerHeight * 0.5 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime; uniform vec3 uCenter; uniform float uSize; uniform float uScale;
        varying float vA;
        void main() {
          vec3 p = position + vec3(sin(uTime*0.3+aPhase)*2.0, uTime*0.6 + aPhase, cos(uTime*0.25+aPhase)*2.0);
          vec3 half3 = vec3(uSize*0.5, uSize*0.3, uSize*0.5);
          vec3 base = uCenter - half3;
          p = base + mod(p - base, vec3(uSize, uSize*0.6, uSize));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = (0.35 + 0.65*abs(sin(uTime*1.7 + aPhase*3.0))) * smoothstep(uSize*0.5, uSize*0.2, length(p - uCenter));
          gl_PointSize = 0.35 * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; varying float vA;
        void main() { vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(0.55,0.95,1.0)*1.6*t.rgb, t.a*vA); }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    window.addEventListener('resize', () => { this.uniforms.uScale.value = window.innerHeight * 0.5; });
  }

  update(t, center) {
    this.uniforms.uTime.value = t;
    this.uniforms.uCenter.value.copy(center);
  }
}

export { CONFIG };
