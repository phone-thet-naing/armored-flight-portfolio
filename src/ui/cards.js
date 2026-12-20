import { SECTION_COLORS } from '../config.js';

// Proximity card + Read More modal. All content is escaped; links limited to http(s)/mailto/#.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^(https?:|mailto:|#)/i.test(String(u ?? '')) ? esc(u) : '#');
const link = (url, label, cls = 'btn') => `<a class="${cls}" href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const tags = (arr) => `<div class="c-tags">${(arr || []).map((t) => `<span>${esc(t)}</span>`).join('')}</div>`;
const metrics = (arr) => (arr?.length ? `<div class="c-metrics">${arr.map((m) => `<div class="c-metric"><b>${esc(m.value)}</b><span>${esc(m.label)}</span></div>`).join('')}</div>` : '');
const list = (arr) => (arr?.length ? `<ul class="c-list">${arr.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : '');

const KICKER = { about: 'Command Hub · About', experience: 'Skyscraper District · Experience', skills: 'Tech Lab · Skills', projects: 'Sky Gallery · Project', contact: 'Comms Tower · Contact' };

export function renderCard(lm, full = false) {
  const d = lm.data;
  const k = `<div class="c-kicker">${esc(KICKER[lm.section])}</div>`;
  const more = full ? '' : `<button class="btn" data-action="more">Read More ↗</button>`;
  const titleAttr = full ? ' id="modal-title"' : '';
  switch (lm.section) {
    case 'about':
      return `${k}<div class="c-avatar" style="--accent:${SECTION_COLORS.about}">${esc(d.avatarInitials)}</div>
        <div class="c-title"${titleAttr}>${esc(d.name)}</div><div class="c-sub">${esc(d.title)} · ${esc(d.location)}</div>
        <p class="c-text"><em>${esc(d.tagline)}</em></p><p class="c-text">${esc(d.bio)}</p>
        <div class="c-actions">${link(d.resumeUrl, 'Résumé', 'btn primary')}${more}</div>`;
    case 'experience':
      return `${k}<div class="c-title"${titleAttr}>${esc(d.company)}</div><div class="c-sub">${esc(d.role)} · ${esc(d.years)} · ${esc(d.location)}</div>
        <p class="c-text">${esc(d.summary)}</p>${metrics(d.metrics)}${list(full ? d.highlights : d.highlights?.slice(0, 2))}${tags(d.stack)}
        <div class="c-actions">${d.url ? link(d.url, 'Company site') : ''}${more}</div>`;
    case 'skills':
      return `${k}<div class="c-title"${titleAttr}>Skills & Stack</div><div class="c-sub">Proficiency by category</div>
        ${d.map((cat) => `<div class="skill-cat">${esc(cat.category)}</div>${cat.items.map((s) => `
          <div class="skill"><span>${esc(s.name)}</span><span class="bar"><i style="width:${Math.max(0, Math.min(100, Number(s.level) || 0))}%"></i></span><em>${esc(s.level)}</em></div>`).join('')}`).join('')}
        <div class="c-actions">${more}</div>`;
    case 'projects':
      return `${k}<div class="c-title"${titleAttr}>${esc(d.name)}</div><div class="c-sub">${esc(d.description)}</div>
        ${full ? `<p class="c-text">${esc(d.longDescription)}</p>` : ''}${metrics(d.metrics)}${tags(d.stack)}
        <div class="c-actions">${(d.links || []).map((l, i) => link(l.url, l.label, i === 0 ? 'btn primary' : 'btn')).join('')}${more}</div>`;
    case 'contact':
      return `${k}<div class="c-title"${titleAttr}>Open a channel</div><p class="c-text">${esc(d.message)}</p>
        <a class="contact-row" href="mailto:${esc(d.email)}"><b>EMAIL</b>${esc(d.email)}</a>
        <a class="contact-row" href="${safeUrl(d.github)}" target="_blank" rel="noopener noreferrer"><b>GITHUB</b>${esc(d.github.replace(/^https?:\/\//, ''))}</a>
        <a class="contact-row" href="${safeUrl(d.linkedin)}" target="_blank" rel="noopener noreferrer"><b>LINKEDIN</b>${esc(d.linkedin.replace(/^https?:\/\/(www\.)?/, ''))}</a>
        <div class="c-actions"><button class="btn primary" data-action="copy-email">Copy email</button>${more}</div>`;
    default:
      return '';
  }
}

export class CardUI {
  constructor({ card, modal, modalBody, modalClose, onPause, onToast }) {
    this.card = card;
    this.modal = modal;
    this.modalBody = modalBody;
    this.current = null;
    this.onPause = onPause;
    this.onToast = onToast;
    card.addEventListener('click', (e) => this._action(e));
    modalBody.addEventListener('click', (e) => this._action(e));
    modalClose.addEventListener('click', () => this.closeModal());
    modal.addEventListener('click', (e) => { if (e.target === modal) this.closeModal(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeModal(); });
  }

  _action(e) {
    const a = e.target.closest('[data-action]');
    if (!a || !this.current) return;
    if (a.dataset.action === 'more') this.openModal();
    if (a.dataset.action === 'copy-email') {
      navigator.clipboard?.writeText(this.current.data.email).then(() => this.onToast?.('Email copied to clipboard'), () => {});
    }
  }

  show(lm) {
    if (lm === this.current) return;
    this.current = lm;
    if (!lm) { this.card.classList.remove('open'); return; }
    this.card.style.setProperty('--accent', SECTION_COLORS[lm.section]);
    this.card.innerHTML = renderCard(lm);
    this.card.scrollTop = 0;
    this.card.classList.add('open');
  }

  openModal() {
    if (!this.current) return;
    this.modal.querySelector('.modal-box').style.setProperty('--accent', SECTION_COLORS[this.current.section]);
    this.modalBody.innerHTML = renderCard(this.current, true);
    this.modal.classList.remove('hidden');
    this.onPause?.(true);
    this.modal.querySelector('.modal-close').focus();
  }

  closeModal() {
    if (this.modal.classList.contains('hidden')) return;
    this.modal.classList.add('hidden');
    this.onPause?.(false);
  }
}
