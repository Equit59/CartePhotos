// Grille de vignettes virtualisée : fluide même avec des dizaines de milliers de photos. Pincer change le nombre de colonnes.
import { poserVignette } from './base.js';
import { ech, lieu, jour } from './etat.js';
const duree = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export class Grille {
  constructor(el, { ouvrir, vue, enTete }) {
    this.el = el; this.ouvrir = ouvrir; this.vue = vue; this.items = []; this.cells = new Map(); this.sel = null; this.niveau = 1;
    el.classList.add('grille'); if (enTete) el.append(enTete); this.tete = enTete; this.sol = document.createElement('div'); this.sol.className = 'sol'; el.append(this.sol);
    el.addEventListener('scroll', () => { this.prevu ||= requestAnimationFrame(() => { this.prevu = 0; this.dessiner(); }); }, { passive: true });
    this.sol.addEventListener('click', e => { const c = e.target.closest('.c'); if (!c) return; const i = +c.dataset.i; if (this.sel) this.basculer(i); else this.ouvrir(this.items, i, c); });
    this.pincer(); this.ro = new ResizeObserver(() => { if (el.clientWidth && el.clientWidth !== this.L) this.mesurer(true); }); this.ro.observe(el);
  }
  colonnes() { const l = this.el.clientWidth, n = this.niveau; return l < 620 ? [1, 3, 5, 9][n] : Math.max(2, Math.round(l / [340, 176, 112, 64][n])); }
  mesurer(garder) {
    const a = garder && this.items.length ? this.ancre() : null; this.L = this.el.clientWidth; if (!this.L) return; this.col = this.colonnes(); this.jeu = this.col > 7 ? 1 : 2; this.pas = (this.L + this.jeu) / this.col;
    this.sol.style.height = Math.ceil(this.items.length / this.col) * this.pas + 'px'; this.effacer(); if (a) this.vers(a.i, a.y); this.dessiner();
  }
  effacer() { for (const c of this.cells.values()) c.remove(); this.cells.clear(); }
  definir(items, ou) { const a = !ou && this.items.length ? this.items[this.ancre().i]?.id : null, bas = this.auBas(); this.items = items; this.mesurer(); if (ou === 'bas' || (!ou && bas && a)) this.el.scrollTop = 1e9; else if (ou === 'haut') this.el.scrollTop = 0; else if (a) { const i = items.findIndex(x => x.id === a); if (i >= 0) this.vers(i, this.ay || 0); } this.dessiner(); }
  auBas() { return this.el.scrollTop + this.el.clientHeight > this.el.scrollHeight - 40; }
  haut() { return this.sol.offsetTop; }
  ancre(y = 120) { const r = Math.max(0, Math.floor((this.el.scrollTop + y - this.haut()) / this.pas)); this.ay = this.haut() + r * this.pas - this.el.scrollTop; return { i: Math.min(this.items.length - 1, r * this.col), y: this.ay }; }
  vers(i, y = 110) { this.el.scrollTop = this.haut() + Math.floor(i / this.col) * this.pas - y; }
  cadre(i) { const c = this.cells.get(i); return c?.getBoundingClientRect(); }
  montrer(i) { const t = this.haut() + Math.floor(i / this.col) * this.pas; if (t < this.el.scrollTop + 100 || t + this.pas > this.el.scrollTop + this.el.clientHeight - 110) this.vers(i, this.el.clientHeight / 2 - this.pas / 2); this.dessiner(); }
  dessiner() {
    if (!this.pas || !this.el.clientHeight) return; const s = this.el.scrollTop - this.haut(), h = this.el.clientHeight, m = h * .6, a = Math.max(0, Math.floor((s - m) / this.pas)) * this.col, b = Math.min(this.items.length, Math.ceil((s + h + m) / this.pas) * this.col);
    for (const [i, c] of this.cells) if (i < a || i >= b) { c.remove(); this.cells.delete(i); }
    const f = document.createDocumentFragment(); for (let i = a; i < b; i++) if (!this.cells.has(i)) { const c = this.cellule(i); this.cells.set(i, c); f.append(c); } this.sol.append(f);
    if (this.vue) { const p = Math.max(0, Math.floor((s + 60) / this.pas)) * this.col, d = Math.min(this.items.length, Math.max(p + 1, Math.floor((s + h - 120) / this.pas) * this.col)); this.vue(this.items.slice(p, d)); }
  }
  cellule(i) {
    const it = this.items[i], c = document.createElement('button'), im = new Image(), t = this.pas - this.jeu; c.className = 'c'; c.dataset.i = i; c.style.cssText = `width:${t}px;height:${t}px;transform:translate(${(i % this.col) * this.pas}px,${Math.floor(i / this.col) * this.pas}px)`; im.alt = ''; im.draggable = false; c.append(im); poserVignette(im, it.id);
    c.setAttribute('aria-label', [it.k === 'v' ? 'Vidéo' : 'Photo', lieu(it), it.t && jour(it.t)].filter(Boolean).join(', '));
    if (this.col < 8) c.insertAdjacentHTML('beforeend', (it.k === 'v' ? `<span class="du">${it.du ? duree(it.du) : 'Vidéo'}</span>` : '') + (it.f ? '<svg class="fv"><use href="#i-coeur"/></svg>' : ''));
    if (this.sel) { c.classList.toggle('sel', this.sel.has(it.id)); c.setAttribute('aria-pressed', this.sel.has(it.id)); } return c;
  }
  selection(on) { this.sel = on ? new Set() : null; this.effacer(); this.dessiner(); }
  basculer(i) { const id = this.items[i].id, c = this.cells.get(i); this.sel.has(id) ? this.sel.delete(id) : this.sel.add(id); c?.classList.toggle('sel', this.sel.has(id)); c?.setAttribute('aria-pressed', this.sel.has(id)); this.surSelection?.(); }
  choisies() { return this.items.filter(i => this.sel?.has(i.id)); }
  zoomer(d, y) { const n = Math.max(0, Math.min(3, this.niveau + d)); if (n === this.niveau) return; const r = this.el.getBoundingClientRect(), a = this.ancre((y ?? r.top + r.height / 2) - r.top); this.niveau = n; this.mesurer(); this.vers(a.i, a.y); this.dessiner(); this.sol.classList.remove('saut'); void this.sol.offsetWidth; this.sol.classList.add('saut'); }
  pincer() {
    let d0 = 0, y = 0; const e = this.el, dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    e.addEventListener('touchstart', v => { if (v.touches.length === 2) { d0 = dist(v.touches); y = (v.touches[0].clientY + v.touches[1].clientY) / 2; } }, { passive: true });
    e.addEventListener('touchmove', v => { if (v.touches.length !== 2 || !d0) return; v.preventDefault(); const k = dist(v.touches) / d0; if (k > 1.3) { this.zoomer(-1, y); d0 = dist(v.touches); } else if (k < .75) { this.zoomer(1, y); d0 = dist(v.touches); } }, { passive: false });
    e.addEventListener('touchend', () => d0 = 0); let der = 0; e.addEventListener('wheel', v => { if (!v.ctrlKey) return; v.preventDefault(); if (Date.now() - der < 260) return; der = Date.now(); this.zoomer(v.deltaY > 0 ? 1 : -1, v.clientY); }, { passive: false });
  }
  detruire() { this.ro.disconnect(); this.effacer(); }
}
