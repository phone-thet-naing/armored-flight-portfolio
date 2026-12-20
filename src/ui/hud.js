// HUD wiring: bindings, telemetry, warp menu, toast, title screen. See §8.
export class HUD {
  constructor(profile, { onStart, onWarp }) {
    document.querySelectorAll('[data-bind]').forEach((el) => { el.textContent = profile[el.dataset.bind] ?? ''; });
    document.title = `${profile.name} — ${profile.title}`;
    this.root = document.getElementById('hud');
    this.el = {
      speed: document.getElementById('t-speed'),
      alt: document.getElementById('t-alt'),
      hdg: document.getElementById('t-hdg'),
      mode: document.getElementById('t-mode'),
      thrust: document.getElementById('t-thrust'),
      toast: document.getElementById('toast'),
    };
    this.warp = document.getElementById('warp');
    const toggle = document.getElementById('warp-toggle');
    toggle.addEventListener('click', () => {
      const collapsed = this.warp.classList.toggle('collapsed');
      toggle.setAttribute('aria-expanded', String(!collapsed));
    });
    this.warp.querySelectorAll('[data-section]').forEach((b) => {
      b.addEventListener('click', () => { onWarp(b.dataset.section); b.blur(); });
    });
    const title = document.getElementById('title-screen');
    const start = document.getElementById('start-btn');
    start.addEventListener('click', () => {
      title.classList.add('leaving');
      setTimeout(() => title.classList.add('hidden'), 900);
      this.root.classList.remove('hidden');
      onStart();
    });
    start.focus();
    this._acc = 0;
    this._toastTimer = 0;
  }

  setActiveSection(section) {
    this.warp.querySelectorAll('[data-section]').forEach((b) => b.classList.toggle('active', b.dataset.section === section));
  }

  telemetry(dt, { speed, alt, heading, mode, thrust }) {
    this._acc += dt;
    if (this._acc < 0.1) return;
    this._acc = 0;
    this.el.speed.textContent = speed.toFixed(0);
    this.el.alt.textContent = alt.toFixed(0);
    const deg = ((-heading * 180) / Math.PI % 360 + 360) % 360;
    this.el.hdg.textContent = String(Math.round(deg) % 360).padStart(3, '0');
    this.el.mode.textContent = mode;
    this.el.thrust.style.width = `${Math.min(100, thrust * 85)}%`;
  }

  toast(msg, ms = 2400) {
    const t = this.el.toast;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
}
