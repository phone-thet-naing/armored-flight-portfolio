import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { floorHeight } from '../world/terrain.js';

const F = CONFIG.flight;
const _v = new THREE.Vector3();
const _wish = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const expK = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Flight physics, collisions, autopilot and pose driving. Parameters: §6.
export class FlightController {
  constructor(armor, colliders, particles) {
    this.armor = armor;
    this.colliders = colliders;
    this.particles = particles;
    this.position = armor.root.position;
    this.velocity = new THREE.Vector3();
    this.heading = 0; // radians, 0 = facing -Z
    this.yawRate = 0;
    this.pitch = 0;
    this.bank = 0;
    this.flight = 0;
    this.boost = 0;
    this.thrust = 0.3;
    this.mode = 'HOVER';
    this.autopilot = null;
    this.time = 0;
    this._emitAcc = 0;
  }

  spawn(pos, heading = 0) {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    this.heading = heading;
    this.armor.root.rotation.y = heading;
  }

  startAutopilot(target, face, onArrive) {
    const from = this.position.clone();
    const dist = from.distanceTo(target);
    const mid = from.clone().lerp(target, 0.5);
    mid.y = Math.max(from.y, target.y) + Math.max(CONFIG.autopilot.minArc, dist * 0.25);
    const duration = THREE.MathUtils.clamp(dist / CONFIG.autopilot.speed, CONFIG.autopilot.minDuration, CONFIG.autopilot.maxDuration);
    this.autopilot = { from, ctrl: mid, to: target.clone(), face: face.clone(), t: 0, duration, onArrive };
  }

  cancelAutopilot() { this.autopilot = null; }

  // camYaw/camPitch from follow camera. Returns nothing; mutates position/velocity/pose.
  update(dt, input, camYaw, camPitch) {
    this.time += dt;
    const ax = input ? input.axes() : { forward: 0, right: 0, up: 0, boost: false };
    const prevHeading = this.heading;

    if (this.autopilot) {
      this._updateAutopilot(dt);
    } else {
      // Wish direction: forward follows camera yaw + part of camera pitch.
      const lookPitch = -camPitch * F.lookPitchInfluence * (ax.forward !== 0 ? 1 : 0);
      _fwd.set(-Math.sin(camYaw) * Math.cos(lookPitch), Math.sin(lookPitch), -Math.cos(camYaw) * Math.cos(lookPitch));
      _right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
      _wish.set(0, 0, 0).addScaledVector(_fwd, ax.forward).addScaledVector(_right, ax.right);
      if (_wish.lengthSq() > 1) _wish.normalize();
      const boosting = ax.boost && ax.forward > 0;
      const speed = boosting ? F.boostSpeed : F.maxSpeed;
      _wish.multiplyScalar(speed);
      _wish.y += ax.up * F.verticalSpeed;
      const moving = ax.forward !== 0 || ax.right !== 0 || ax.up !== 0;
      const rate = moving ? F.accelRate * (boosting ? 1.3 : 1) : F.decelRate;
      this.velocity.lerp(_wish, expK(rate, dt));
      this.boost = THREE.MathUtils.lerp(this.boost, boosting ? 1 : 0, expK(4, dt));

      this.position.addScaledVector(this.velocity, dt);
      this._collide();

      // Heading: face camera yaw while moving horizontally, else hold.
      const horiz = Math.hypot(this.velocity.x, this.velocity.z);
      if (ax.forward !== 0 || ax.right !== 0) {
        this.heading += wrapAngle(camYaw - this.heading) * expK(F.headingTurnRate, dt);
      }
      this.mode = boosting ? 'BOOST' : horiz > 3 ? 'FLIGHT' : 'HOVER';
    }

    this.yawRate = THREE.MathUtils.lerp(this.yawRate, wrapAngle(this.heading - prevHeading) / Math.max(dt, 1e-4), expK(6, dt));
    this.armor.root.rotation.y = this.heading;

    // Local-frame velocity for pose
    _v.copy(this.velocity).applyAxisAngle(UP, -this.heading); // now forward = -z
    const fwdSpeed = -_v.z;
    const lat = _v.x;
    const maxS = F.maxSpeed;
    const flightTarget = THREE.MathUtils.clamp(Math.abs(fwdSpeed) / maxS, 0, 1);
    this.flight = THREE.MathUtils.lerp(this.flight, flightTarget, expK(3, dt));
    const pitchTarget = Math.sign(fwdSpeed) * this.flight * THREE.MathUtils.degToRad(70 + 12 * this.boost)
      * (fwdSpeed < 0 ? 0.25 : 1)
      - THREE.MathUtils.clamp(this.velocity.y / F.verticalSpeed, -1, 1) * 0.15 * (1 - this.flight);
    this.pitch = THREE.MathUtils.lerp(this.pitch, pitchTarget, expK(4, dt));
    const bankTarget = THREE.MathUtils.clamp(-lat * 0.035 - this.yawRate * 0.25, -0.6, 0.6);
    this.bank = THREE.MathUtils.lerp(this.bank, bankTarget, expK(5, dt));
    const speedNorm = this.velocity.length() / maxS;
    this.thrust = THREE.MathUtils.clamp(0.3 + speedNorm * 0.5 + Math.abs(this.velocity.y) / F.verticalSpeed * 0.3 + this.boost * 0.4, 0, 1.2);

    this.armor.setPose({ flight: this.flight, boost: this.boost, thrust: this.thrust, bank: this.bank, t: this.time, pitch: this.pitch });
    this._emit(dt);
  }

  _updateAutopilot(dt) {
    const ap = this.autopilot;
    ap.t = Math.min(1, ap.t + dt / ap.duration);
    const e = ap.t * ap.t * (3 - 2 * ap.t);
    const p = quadBezier(ap.from, ap.ctrl, ap.to, e);
    const prev = this.position.clone();
    this.position.copy(p);
    this.velocity.copy(p).sub(prev).divideScalar(Math.max(dt, 1e-4));
    const horiz = Math.hypot(this.velocity.x, this.velocity.z);
    if (horiz > 1) {
      const target = Math.atan2(-this.velocity.x, -this.velocity.z);
      this.heading += wrapAngle(target - this.heading) * expK(5, dt);
    }
    this.boost = THREE.MathUtils.lerp(this.boost, ap.t < 0.85 ? 1 : 0, expK(4, dt));
    this.mode = 'AUTOPILOT';
    if (ap.t >= 1) {
      // turn to face the landmark on arrival
      const f = ap.face;
      this.heading = Math.atan2(-(f.x - this.position.x), -(f.z - this.position.z));
      this.velocity.set(0, 0, 0);
      this.autopilot = null;
      ap.onArrive?.();
    }
  }

  _collide() {
    const p = this.position, r = F.playerRadius;
    // floor & ceiling
    const floor = floorHeight(p.x, p.z) + F.groundClearance;
    if (p.y < floor) { p.y = floor; if (this.velocity.y < 0) this.velocity.y = 0; }
    if (p.y > CONFIG.world.ceiling) { p.y = CONFIG.world.ceiling; if (this.velocity.y > 0) this.velocity.y = 0; }
    // soft world boundary
    const hr = Math.hypot(p.x, p.z);
    if (hr > CONFIG.world.boundaryRadius) {
      const k = (hr - CONFIG.world.boundaryRadius) * 2;
      this.velocity.x -= (p.x / hr) * k * 0.016;
      this.velocity.z -= (p.z / hr) * k * 0.016;
    }
    for (const c of this.colliders) {
      if (c.type === 'box') pushBox(p, this.velocity, c, r);
      else if (c.type === 'cyl') pushCyl(p, this.velocity, c, r);
      else if (c.type === 'sphere') pushSphere(p, this.velocity, c, r);
      else if (c.type === 'cone') pushCone(p, this.velocity, c, r);
    }
  }

  _emit(dt) {
    if (!this.particles) return;
    this._emitAcc += dt;
    const step = 1 / 90;
    if (this._emitAcc < step) return;
    const n = Math.min(4, Math.floor(this._emitAcc / step));
    this._emitAcc -= n * step;
    const em = this.armor.emitters();
    const hover = 1 - this.flight;
    const amber = new THREE.Color(1.4, 0.7, 0.28), cyan = new THREE.Color(0.4, 1.1, 1.5), white = new THREE.Color(1.3, 1.0, 0.7);
    for (const e of em) {
      if (e.type === 'boot') {
        this.particles.emit(e.pos, e.dir, {
          count: n * (1 + Math.round(this.thrust * 1.2)),
          speed: 6 + this.thrust * 10 + this.boost * 14,
          spread: 0.3, life: 0.22 + this.boost * 0.08, size: 0.3 + this.thrust * 0.2,
          color: this.boost > 0.5 ? white : amber, inherit: this.velocity.clone().multiplyScalar(0.85),
        });
      } else if (hover > 0.4 || this.boost > 0.3) {
        this.particles.emit(e.pos, e.dir, {
          count: n, speed: 4 + this.boost * 8, spread: 0.35, life: 0.16 + this.boost * 0.2,
          size: 0.25 + this.boost * 0.25, color: cyan, inherit: this.velocity.clone().multiplyScalar(0.6),
        });
      }
    }
  }
}

function quadBezier(a, b, c, t) {
  const u = 1 - t;
  return new THREE.Vector3(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  );
}

function pushBox(p, v, c, r) {
  const cx = THREE.MathUtils.clamp(p.x, c.min.x, c.max.x);
  const cy = THREE.MathUtils.clamp(p.y, c.min.y, c.max.y);
  const cz = THREE.MathUtils.clamp(p.z, c.min.z, c.max.z);
  const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const nx = dx / d, ny = dy / d, nz = dz / d;
    const pen = r - d;
    p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
    const vn = v.x * nx + v.y * ny + v.z * nz;
    if (vn < 0) { v.x -= vn * nx; v.y -= vn * ny; v.z -= vn * nz; }
  } else {
    // centre inside box: push out along the smallest axis
    const opts = [
      [c.max.x - p.x + r, 1, 0, 0], [p.x - c.min.x + r, -1, 0, 0],
      [c.max.y - p.y + r, 0, 1, 0], [p.y - c.min.y + r, 0, -1, 0],
      [c.max.z - p.z + r, 0, 0, 1], [p.z - c.min.z + r, 0, 0, -1],
    ].sort((a, b) => a[0] - b[0]);
    const [pen, nx, ny, nz] = opts[0];
    p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
    const vn = v.x * nx + v.y * ny + v.z * nz;
    if (vn < 0) { v.x -= vn * nx; v.y -= vn * ny; v.z -= vn * nz; }
  }
}

function pushCyl(p, v, c, r) {
  if (p.y < c.yMin - r || p.y > c.yMax + r) return;
  const dx = p.x - c.x, dz = p.z - c.z;
  const d = Math.hypot(dx, dz);
  if (d > c.r + r) return;
  const penSide = c.r + r - d;
  const penTop = c.yMax + r - p.y;
  const penBottom = p.y - (c.yMin - r);
  if (penTop <= penSide && penTop <= penBottom) {
    p.y += penTop; if (v.y < 0) v.y = 0;
  } else if (penBottom <= penSide) {
    p.y -= penBottom; if (v.y > 0) v.y = 0;
  } else {
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
    p.x += nx * penSide; p.z += nz * penSide;
    const vn = v.x * nx + v.z * nz;
    if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
  }
}

function pushSphere(p, v, c, r) {
  const d = p.distanceTo(c.center);
  if (d > c.r + r || d < 1e-6) return;
  const n = _v.copy(p).sub(c.center).divideScalar(d);
  p.addScaledVector(n, c.r + r - d);
  const vn = v.dot(n);
  if (vn < 0) v.addScaledVector(n, -vn);
}

// Downward-pointing cone (floating island underside): radius shrinks linearly from yTop to yBottom.
function pushCone(p, v, c, r) {
  if (p.y > c.yTop + r || p.y < c.yBottom - r) return;
  const k = THREE.MathUtils.clamp((p.y - c.yBottom) / (c.yTop - c.yBottom), 0, 1);
  const rad = c.r * k;
  const dx = p.x - c.x, dz = p.z - c.z;
  const d = Math.hypot(dx, dz);
  if (d > rad + r) return;
  if (d < 1e-6) { p.y = c.yBottom - r; if (v.y > 0) v.y = 0; return; }
  const pen = rad + r - d;
  // push outward and slightly down along the cone surface
  const nx = dx / d, nz = dz / d;
  p.x += nx * pen; p.z += nz * pen;
  const vn = v.x * nx + v.z * nz;
  if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
}
