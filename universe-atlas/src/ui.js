// Small DOM + storage helpers shared by all views.
import { REFS } from './content/refs.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- storage (localStorage can throw or be unavailable; fall back to memory)
const mem = new Map();
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem('ua.' + key); return v == null ? (mem.has(key) ? mem.get(key) : fallback) : JSON.parse(v); } catch { return mem.has(key) ? mem.get(key) : fallback; }
  },
  set(key, value) {
    mem.set(key, value);
    try { localStorage.setItem('ua.' + key, JSON.stringify(value)); } catch { /* storage blocked: kept in memory only */ }
  },
};

// ---- number formatting
export function fmtNum(x, digits = 3) {
  if (x == null || !isFinite(x)) return '—';
  const a = Math.abs(x);
  if (a === 0) return '0';
  if (a >= 1e6 || a < 1e-3) { const [m, e] = x.toExponential(digits - 1).split('e'); return `${m} × 10${sup(parseInt(e, 10))}`; }
  return x.toLocaleString('en-US', { maximumSignificantDigits: digits });
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');

export const badge = (text, kind = '') => h('span', { class: `badge ${kind}` }, text);
export const sourcesList = (keys = []) => {
  const items = keys.filter((k) => REFS[k]);
  if (!items.length) return null;
  return h('div', { class: 'sources' }, h('h4', 'Sources'), h('ul', items.map((k) => h('li', REFS[k].url
    ? h('a', { href: REFS[k].url, target: '_blank', rel: 'noopener noreferrer' }, REFS[k].label) : REFS[k].label))));
};

// ---- modal (focus-trapped, Esc closes)
let modalEl = null, lastFocus = null;
export function closeModal() {
  if (!modalEl) return;
  modalEl.remove(); modalEl = null;
  document.body.classList.remove('modal-open');
  lastFocus?.focus?.();
}
export function showModal(content, { title = '', wide = false } = {}) {
  closeModal();
  lastFocus = document.activeElement;
  const close = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: closeModal }, '✕');
  const card = h('div', { class: 'modal-card glass' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Details', tabindex: '-1' },
    h('div', { class: 'modal-head' }, h('span'), close), content);
  modalEl = h('div', { class: 'modal', onclick: (e) => { if (e.target === modalEl) closeModal(); } }, card);
  modalEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeModal(); }
    if (e.key === 'Tab') {
      const f = [...card.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  document.body.append(modalEl);
  document.body.classList.add('modal-open');
  card.focus();
  return card;
}

export const toast = (msg) => {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3200);
};

// Tabs helper: returns {el, select(i)}; panels are lazily built on first view.
export function tabs(defs, { start = 0, onChange } = {}) {
  const bar = h('div', { class: 'tabbar', role: 'tablist' });
  const body = h('div', { class: 'tabbody', role: 'tabpanel' });
  let cur = -1, cleanup = null;
  const btns = defs.map((d, i) => {
    const b = h('button', { type: 'button', role: 'tab', class: 'tabbtn', onclick: () => select(i) }, d.label);
    bar.append(b); return b;
  });
  function select(i) {
    if (i === cur) return;
    cleanup?.(); cleanup = null; body.replaceChildren();
    cur = i;
    btns.forEach((b, j) => { b.classList.toggle('active', j === i); b.setAttribute('aria-selected', j === i); });
    const r = defs[i].build(body);
    if (typeof r === 'function') cleanup = r;
    onChange?.(i);
  }
  select(start);
  return { el: h('div', { class: 'tabs' }, bar, body), select, destroy: () => cleanup?.() };
}
