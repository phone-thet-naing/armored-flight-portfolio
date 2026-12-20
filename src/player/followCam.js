import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { floorHeight } from '../world/terrain.js';

const C = CONFIG.camera;
const expK = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Third-person follow camera. yaw = heading the camera looks along; pitch = elevation above player. See §7.
export class FollowCam {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = C.defaultPitch;
    this.distance = C.distance;
    this.lookTarget = new THREE.Vector3();
    this._desired = new THREE.Vector3();
    this.initialized = false;
  }

  applyDrag(dx, dy) {
    this.yaw -= dx * C.dragSensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * C.dragSensitivity, C.minPitch, C.maxPitch);
  }

  // Ease yaw toward a heading (used during autopilot).
  steerToward(heading, dt, rate = 2.5) {
    this.yaw += wrapAngle(heading - this.yaw) * expK(rate, dt);
  }

  update(dt, target, boost) {
    const dist = THREE.MathUtils.lerp(C.distance, C.boostDistance, boost);
    this.distance = THREE.MathUtils.lerp(this.distance, dist, expK(4, dt));
    const cp = Math.cos(this.pitch);
    this._desired.set(
      target.x + Math.sin(this.yaw) * cp * this.distance,
      target.y + 1.0 + Math.sin(this.pitch) * this.distance,
      target.z + Math.cos(this.yaw) * cp * this.distance,
    );
    const minY = floorHeight(this._desired.x, this._desired.z) + C.minGroundClearance;
    if (this._desired.y < minY) this._desired.y = minY;
    if (!this.initialized) {
      this.camera.position.copy(this._desired);
      this.initialized = true;
    } else {
      this.camera.position.lerp(this._desired, expK(C.followRate, dt));
    }
    this.lookTarget.set(target.x, target.y + 1.0, target.z);
    this.camera.lookAt(this.lookTarget);
    const fov = THREE.MathUtils.lerp(C.fov, C.boostFov, boost);
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, fov, expK(4, dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
