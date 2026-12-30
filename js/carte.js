// Carte : plan ou satellite, vignettes regroupées, mini-carte et viseur.
import { style } from './style-carte.js';
import { E, dire, place, filtrees, lieu, compte } from './etat.js';
import { poserVignette } from './base.js';
const sombre = matchMedia('(prefers-color-scheme:dark)'), theme = () => sombre.matches ? 'sombre' : 'clair';
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* tant pis */ } };
export let carte = null, satellite = !!lire('cp-sat'); let idx = null, vis = [], fige = false; const reperes = new Map();

export function creer() {
  const v = lire('cp-vue');
  carte = new maplibregl.Map({ container: 'carte', style: style(theme(), satellite), center: v?.slice(0, 2) || [2.4, 46.6], zoom: v?.[2] ?? 4.6, maxZoom: 19, minZoom: 1.2, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 150, locale: { 'AttributionControl.ToggleAttribution': 'Sources de la carte' } });
  carte.touchZoomRotate.disableRotation(); carte.keyboard.disableRotation(); carte.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left'); document.querySelector('#carte .maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
  carte.on('error', e => { if (!/Failed to fetch|NetworkError|Load failed|AJAXError/i.test(e.error?.message || '')) console.warn(e.error); });
  carte.on('moveend', () => { const c = carte.getCenter(); garder('cp-vue', [c.lng, c.lat, carte.getZoom()]); epingler(); dire('vue'); });
  sombre.addEventListener('change', () => carte.setStyle(style(theme(), satellite)));
  return !v;
}
export function basculer() { satellite = !satellite; garder('cp-sat', satellite); carte.setStyle(style(theme(), satellite), { diff: false }); return satellite; }
export function indexer() {
  if (!carte) return; vis = filtrees().filter(place);
  idx = new Supercluster({ radius: 72, maxZoom: 20, minPoints: 2, map: p => ({ i: p.i, f: p.f }), reduce: (a, b) => { if (b.f > a.f || (b.f === a.f && b.i > a.i)) { a.i = b.i; a.f = b.f; } } }).load(vis.map((it, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [it.ln, it.la] }, properties: { i, f: it.f ? 1 : 0 } }))); epingler(); dire('vue');
}
function epingler() {
  if (!idx || fige) return; const b = carte.getBounds(), z = Math.min(20, Math.round(carte.getZoom())), mx = (b.getEast() - b.getWest()) * .1, my = (b.getNorth() - b.getSouth()) * .1, garde = new Set();
  const o = b.getWest() - mx, e = b.getEast() + mx, l = idx.getClusters(e - o >= 360 ? [-180, -85, 180, 85] : [o, Math.max(-85, b.getSouth() - my), e, Math.min(85, b.getNorth() + my)], z);
  for (const c of l) {
    const p = c.properties, n = p.cluster ? p.point_count : 1, it = vis[p.i], [x, y] = c.geometry.coordinates, k = `${it.id}|${n}|${x.toFixed(5)}|${y.toFixed(5)}`; garde.add(k); const d = reperes.get(k); if (d) { d.cid = p.cluster_id; continue; }
    const w = document.createElement('div'), t = document.createElement('button'), im = new Image(); im.alt = ''; im.draggable = false; t.className = 'pin'; t.append(im); poserVignette(im, it.id); t.setAttribute('aria-label', n > 1 ? `${n} photos, ${lieu(it)}` : `${it.k === 'v' ? 'Vidéo' : 'Photo'}, ${lieu(it) || it.n}`);
    if (n > 1) t.insertAdjacentHTML('beforeend', `<b>${n > 9999 ? Math.round(n / 1000) + ' k' : n.toLocaleString('fr-FR')}</b>`); else if (it.k === 'v') t.insertAdjacentHTML('beforeend', '<svg class="lec"><use href="#i-lire"/></svg>');
    w.append(t); w.style.zIndex = Math.min(900, n); const m = { cid: p.cluster_id, mk: new maplibregl.Marker({ element: w }).setLngLat([x, y]).addTo(carte) }; reperes.set(k, m);
    t.onclick = ev => { ev.stopPropagation(); if (!fige) dire('grappe', n === 1 ? [it] : idx.getLeaves(m.cid, Infinity).map(q => vis[q.properties.i])); };
  }
  for (const [k, m] of reperes) if (!garde.has(k)) { m.mk.remove(); reperes.delete(k); }
}
export function visibles() { const b = carte.getBounds(), o = b.getWest(), e = b.getEast(), s = b.getSouth(), n = b.getNorth(), tour = e - o >= 360; return vis.filter(i => i.la >= s && i.la <= n && (tour || (i.ln >= o && i.ln <= e) || (i.ln + 360 >= o && i.ln + 360 <= e) || (i.ln - 360 >= o && i.ln - 360 <= e))); }
export function cadrer(l, anime = true) { l = l.filter(place); if (!l.length || !carte) return; const b = new maplibregl.LngLatBounds(); for (const i of l) b.extend([i.ln, i.la]); const h = carte.getContainer().clientHeight; carte.fitBounds(b, { padding: { top: Math.min(130, h * .18), bottom: Math.min(190, h * .25), left: 50, right: 50 }, maxZoom: 15, animate: anime, duration: 900 }); }
export const aller = (la, ln, z) => carte.flyTo({ center: [ln, la], zoom: z ?? Math.max(15, carte.getZoom()), duration: 900 });
export function viser(on) { fige = on; carte.getContainer().classList.toggle('vise', on); if (!on) epingler(); return carte.getCenter().wrap(); }
export function mini(el, it) { const m = new maplibregl.Map({ container: el, style: style(theme(), satellite), center: [it.ln, it.la], zoom: 13.5, interactive: false, attributionControl: false, fadeDuration: 0 }); const p = document.createElement('div'); p.className = 'point'; new maplibregl.Marker({ element: p }).setLngLat([it.ln, it.la]).addTo(m); return m; }
