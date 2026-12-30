// État partagé : toutes les fiches, triées, et les modifications.
import * as B from './base.js';
export const bus = new EventTarget(), dire = (n, d) => bus.dispatchEvent(new CustomEvent(n, { detail: d })), quand = (n, f) => bus.addEventListener(n, e => f(e.detail));
export const E = { items: new Map(), liste: [], filtre: { an: '', genre: '' } };

/* Une fiche : id, k ('p' photo | 'v' vidéo), n nom, z taille, t date locale, e date approximative, la/ln position, ms placée à la main,
   c ville, r région, pays, w/h, du durée, f favori, l légende, u date de modification, mo/iso/fn/ex/fo appareil, cap capture d'écran,
   d dossier lié, ch chemin, lv chemin de la vidéo Live, ap aperçu net enregistré, x absente du dossier, q masquée */
export const place = it => it.la != null;
const cmp = (a, b) => (a.t || '') < (b.t || '') ? -1 : (a.t || '') > (b.t || '') ? 1 : a.n < b.n ? -1 : 1;
export function trier() { E.liste = [...E.items.values()].filter(i => !i.q && !i.x).sort(cmp); dire('liste'); }
export async function charger() { for (const [k, v] of await B.lireTout('items')) E.items.set(k, v); trier(); }
export async function ajouter(fiches) { for (const [it] of fiches) E.items.set(it.id, it); await B.ecrire({ items: fiches.map(([it]) => [it.id, it]), vig: fiches.filter(x => x[1]).map(([it, v]) => [it.id, v]), ap: fiches.filter(x => x[2]).map(([it, , a]) => [it.id, a]) }); }
export async function modifier(paires, marque = true) {
  const u = Date.now(), l = paires.map(([it, d]) => { const n = { ...E.items.get(it.id), ...d }; if (marque) n.u = u; E.items.set(it.id, n); return [n.id, n]; });
  trier(); await B.ecrire({ items: l });
}

// Identifiant stable : le même fichier donne le même identifiant sur le PC et sur l'iPhone.
export function identifiant({ k, n, t, z, e }) {
  const s = [k, n.replace(/\.[^.]+$/, '').replace(/^IMG_E(\d)/i, 'IMG_$1').toLowerCase(), t && !e ? t : z].join('|'); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* dates et textes */
export const date = t => { const [a, m, j, h, i, s] = t.split(/\D/).map(Number); return new Date(a, m - 1, j, h || 0, i || 0, s || 0); };
const F = o => { const f = new Intl.DateTimeFormat('fr-FR', o); return t => f.format(date(t)); };
export const jour = F({ day: 'numeric', month: 'long', year: 'numeric' }), mois = F({ month: 'long', year: 'numeric' }), heure = F({ hour: '2-digit', minute: '2-digit' }), jourSem = F({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const maj = s => s ? s[0].toUpperCase() + s.slice(1) : '';
export function plage(a, b) {
  if (!a && !b) return 'Date inconnue'; a ||= b; b ||= a; if (a > b) [a, b] = [b, a];
  if (a.slice(0, 10) === b.slice(0, 10)) return jour(a); if (a.slice(0, 7) === b.slice(0, 7)) return `${+a.slice(8, 10)} – ${jour(b)}`;
  return a.slice(0, 4) === b.slice(0, 4) ? `${mois(a).replace(/ \d+$/, '')} – ${mois(b)}` : `${mois(a)} – ${mois(b)}`;
}
export const nb = n => n.toLocaleString('fr-FR'), pl = (n, s, p) => `${nb(n)} ${n > 1 ? p || s + 's' : s}`;
export const compte = l => { const v = l.reduce((a, i) => a + (i.k === 'v'), 0), p = l.length - v; return [p && pl(p, 'photo'), v && pl(v, 'vidéo')].filter(Boolean).join(', ') || 'Aucune photo'; };
let dn; try { dn = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch { /* ancien navigateur */ }
export const pays = c => { try { return c ? dn?.of(c) || c : ''; } catch { return c || ''; } };
export const lieu = it => [it.c, it.pays && it.pays !== 'FR' && pays(it.pays)].filter(Boolean).join(', ');
export const villes = l => { const m = new Map(); for (const i of l) if (i.c) m.set(i.c, (m.get(i.c) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
export const ech = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const icone = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const norme = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-'’_]/g, ' ');

/* recherche */
const foins = new WeakMap(), foin = it => { let h = foins.get(it); if (!h) { h = ' ' + norme([it.n, it.c, it.r, pays(it.pays), it.l, it.t && jour(it.t), it.k === 'v' ? 'vidéo film' : 'photo image', it.f && 'favori', it.cap && 'capture écran', it.mo].filter(Boolean).join(' ')); foins.set(it, h); } return h; };
export function chercher(q, l = E.liste) { const m = norme(q).split(/\s+/).filter(Boolean); return m.length ? l.filter(it => { const h = foin(it); return m.every(x => h.includes(x.length < 3 || /^\d/.test(x) ? ' ' + x : x)); }) : []; }
export const GENRES = { video: ['Vidéos', i => i.k === 'v', 'video'], fav: ['Favoris', i => i.f, 'coeur'], live: ['Live Photos', i => i.lv, 'live'], cap: ['Captures d’écran', i => i.cap, 'capture'], sans: ['Sans lieu', i => !place(i), 'sanslieu'] };
export const filtrees = () => E.liste.filter(i => (!E.filtre.an || (i.t || '').startsWith(E.filtre.an)) && (!E.filtre.genre || GENRES[E.filtre.genre][1](i)));
