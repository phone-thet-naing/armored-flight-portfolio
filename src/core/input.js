import { CONFIG } from '../config.js';

// Keyboard + drag input. Exposes held keys, drag deltas and boost (C or double-tap W).
export class Input {
  constructor(dragTarget) {
    this.keys = new Set();
    this.dragDX = 0;
    this.dragDY = 0;
    this.dragging = false;
    this.doubleTapBoost = false;
    this._lastW = 0;
    this._pointerId = null;
    this.onAnyMoveKey = null;

    window.addEventListener('keydown', (e) => this._down(e));
    window.addEventListener('keyup', (e) => this._up(e));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.doubleTapBoost = false;
      this.dragging = false;
    });

    dragTarget.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this._pointerId = e.pointerId;
      dragTarget.setPointerCapture?.(e.pointerId);
      this._lx = e.clientX;
      this._ly = e.clientY;
    });
    dragTarget.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerId !== this._pointerId) return;
      this.dragDX += e.clientX - this._lx;
      this.dragDY += e.clientY - this._ly;
      this._lx = e.clientX;
      this._ly = e.clientY;
    });
    const end = (e) => {
      if (e.pointerId !== this._pointerId) return;
      this.dragging = false;
      this._pointerId = null;
    };
    dragTarget.addEventListener('pointerup', end);
    dragTarget.addEventListener('pointercancel', end);
  }

  _isTyping(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  _down(e) {
    if (this._isTyping(e)) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (code === 'KeyW' || code === 'ArrowUp') {
      if (!e.repeat) {
        const now = performance.now();
        if (now - this._lastW < CONFIG.flight.doubleTapMs) this.doubleTapBoost = true;
        this._lastW = now;
      }
    }
    if (!this.keys.has(code) && this.isMoveKey(code)) this.onAnyMoveKey?.(code);
    this.keys.add(code);
  }

  _up(e) {
    const code = e.code;
    this.keys.delete(code);
    if ((code === 'KeyW' || code === 'ArrowUp') && !this.down('KeyW', 'ArrowUp')) this.doubleTapBoost = false;
  }

  isMoveKey(code) {
    return [
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE',
    ].includes(code);
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // Returns { forward, right, up, boost } each in -1..1 (boost boolean)
  axes() {
    const forward = (this.down('KeyW', 'ArrowUp') ? 1 : 0) - (this.down('KeyS', 'ArrowDown') ? 1 : 0);
    const right = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0);
    const up = (this.down('Space', 'KeyE') ? 1 : 0) - (this.down('ShiftLeft', 'ShiftRight', 'KeyQ') ? 1 : 0);
    const boost = this.down('KeyC') || this.doubleTapBoost;
    return { forward, right, up, boost };
  }

  consumeDrag() {
    const d = { x: this.dragDX, y: this.dragDY };
    this.dragDX = 0;
    this.dragDY = 0;
    return d;
  }
}
