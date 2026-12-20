import * as THREE from 'three';

const FONT = 'ui-monospace, "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';

// Draws centered lines of glowing text onto a transparent canvas texture.
// lines: [{ text, size, color, weight }]
export function makeTextTexture(lines, { width = 1024, height = 256, glow = '#38e1ff', bg = null, border = null } = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (bg) {
    g.fillStyle = bg;
    roundRect(g, 4, 4, width - 8, height - 8, 24);
    g.fill();
  }
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 6;
    roundRect(g, 6, 6, width - 12, height - 12, 22);
    g.stroke();
  }
  const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
  let y = height / 2 - total / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const l of lines) {
    const h = l.size * 1.25;
    g.font = `${l.weight || 700} ${l.size}px ${FONT}`;
    g.shadowColor = l.glow || glow;
    g.shadowBlur = l.size * 0.35;
    g.fillStyle = l.color || '#ffffff';
    fitText(g, l.text, width / 2, y + h / 2, width - 60, l);
    y += h;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function fitText(g, text, x, y, maxW, l) {
  let size = l.size;
  while (g.measureText(text).width > maxW && size > 10) {
    size -= 2;
    g.font = `${l.weight || 700} ${size}px ${FONT}`;
  }
  g.fillText(text, x, y);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Building facade with lit windows. Returns { map, emissiveMap }.
export function makeWindowTextures({ cols = 8, rows = 32, lit = 0.35, tint = '#ffd9a0', seed = 1 } = {}) {
  const w = 256, h = 512;
  const base = document.createElement('canvas');
  base.width = w; base.height = h;
  const emi = document.createElement('canvas');
  emi.width = w; emi.height = h;
  const b = base.getContext('2d');
  const e = emi.getContext('2d');
  b.fillStyle = '#1b2230';
  b.fillRect(0, 0, w, h);
  e.fillStyle = '#000';
  e.fillRect(0, 0, w, h);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cw = w / cols, rh = h / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * cw + cw * 0.18, py = y * rh + rh * 0.2, ww = cw * 0.64, hh = rh * 0.55;
      b.fillStyle = '#2c3a4f';
      b.fillRect(px, py, ww, hh);
      if (rnd() < lit) {
        e.fillStyle = tint;
        e.globalAlpha = 0.5 + rnd() * 0.5;
        e.fillRect(px, py, ww, hh);
        e.globalAlpha = 1;
      }
    }
  }
  const map = new THREE.CanvasTexture(base);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emi);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, emissiveMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return { map, emissiveMap };
}

// Soft round sprite used for particles / glows.
let _glow;
export function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}

// Text sprite that always faces the camera. worldHeight = height in metres.
export function makeLabelSprite(lines, { worldHeight = 6, width = 1024, height = 256, glow, bg, border, opacity = 1 } = {}) {
  const tex = makeTextTexture(lines, { width, height, glow, bg, border });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity, fog: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(worldHeight * (width / height), worldHeight, 1);
  return s;
}
