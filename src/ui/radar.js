import { SECTION_COLORS } from '../config.js';

// Heading-up circular radar (2D canvas). Range 300 m. See §8.
export class Radar {
  constructor(canvas, range = 300) {
    this.canvas = canvas;
    this.range = range;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = 170;
    canvas.width = canvas.height = this.size * dpr;
    this.g = canvas.getContext('2d');
    this.g.scale(dpr, dpr);
    this.sweep = 0;
  }

  draw(dt, player, camYaw, landmarks, activeId, t) {
    const g = this.g, S = this.size, c = S / 2, R = c - 6;
    g.clearRect(0, 0, S, S);
    // background
    const bg = g.createRadialGradient(c, c, 0, c, c, R);
    bg.addColorStop(0, 'rgba(56,225,255,0.10)');
    bg.addColorStop(1, 'rgba(56,225,255,0.02)');
    g.fillStyle = bg;
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(56,225,255,0.35)';
    g.lineWidth = 1;
    for (const k of [1, 0.66, 0.33]) { g.beginPath(); g.arc(c, c, R * k, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(56,225,255,0.15)';
    g.beginPath(); g.moveTo(c - R, c); g.lineTo(c + R, c); g.moveTo(c, c - R); g.lineTo(c, c + R); g.stroke();

    // sweep
    this.sweep += dt * 1.6;
    const sw = g.createConicGradient ? g.createConicGradient(this.sweep, c, c) : null;
    if (sw) {
      sw.addColorStop(0, 'rgba(56,225,255,0.28)');
      sw.addColorStop(0.12, 'rgba(56,225,255,0)');
      sw.addColorStop(1, 'rgba(56,225,255,0)');
      g.fillStyle = sw;
      g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
    }

    // heading-up transform: forward f=(-sin yaw, -cos yaw) in xz, right r=(cos yaw, -sin yaw)
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const scale = R / this.range;
    const toScreen = (x, z) => {
      const dx = x - player.x, dz = z - player.z;
      return [dx * rx + dz * rz, dx * fx + dz * fz];
    };

    // north marker (world -Z)
    const [nx, ny] = toScreen(player.x, player.z - 1);
    const nl = Math.hypot(nx, ny) || 1;
    g.fillStyle = '#9fefff';
    g.font = '700 9px ui-monospace, monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', c + (nx / nl) * (R - 8), c - (ny / nl) * (R - 8));

    for (const lm of landmarks) {
      let [sx, sy] = toScreen(lm.center.x, lm.center.z);
      sx *= scale; sy *= scale;
      const d = Math.hypot(sx, sy);
      const out = d > R - 6;
      if (out) { sx = (sx / d) * (R - 6); sy = (sy / d) * (R - 6); }
      const col = SECTION_COLORS[lm.section];
      const active = lm.id === activeId;
      g.fillStyle = col;
      g.strokeStyle = col;
      g.shadowColor = col; g.shadowBlur = 8;
      g.beginPath();
      if (out) { g.lineWidth = 1.5; g.arc(c + sx, c - sy, 3.2, 0, Math.PI * 2); g.stroke(); }
      else { g.arc(c + sx, c - sy, active ? 4.5 + Math.sin(t * 6) * 1.2 : 3.6, 0, Math.PI * 2); g.fill(); }
      g.shadowBlur = 0;
    }

    // player chevron (always pointing up = view direction)
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(c, c - 7); g.lineTo(c + 5, c + 5); g.lineTo(c, c + 2); g.lineTo(c - 5, c + 5);
    g.closePath(); g.fill();
  }
}
