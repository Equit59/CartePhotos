// Noms de lieux sans connexion : commune exacte en France, ville la plus proche ailleurs (GeoNames, IGN).
import { norme } from './etat.js';
const L = { nom: [], pays: [], reg: [], la: null, ln: null, pop: null }; let grille, normes, deps = {}, communes = null, p1, p2;
export const charger = () => p1 ||= (async () => {
  const [t, p] = await Promise.all([fetch('donnees/lieux.csv').then(r => r.text()), fetch('donnees/pays.json').then(r => r.json())]); deps = p[0].deps;
  const l = t.trimEnd().split('\n'), n = l.length - 1, la = new Float32Array(n), ln = new Float32Array(n), pop = new Float64Array(n); grille = new Map();
  for (let i = 0; i < n; i++) { const c = l[i + 1].split(';'); L.nom.push(c[0]); la[i] = +c[1]; ln[i] = +c[2]; pop[i] = +c[3]; L.pays.push(c[4]); L.reg.push(c[5]); const k = Math.floor(la[i]) + '|' + Math.floor(ln[i]); (grille.get(k) || grille.set(k, []).get(k)).push(i); }
  Object.assign(L, { la, ln, pop });
})().catch(e => { p1 = null; throw e; });
const chargerCommunes = () => p2 ||= (async () => {
  const t = await fetch('donnees/communes.json').then(r => r.json()), g = new Map();
  for (const f of topojson.feature(t, t.objects.communes).features) {
    if (!f.geometry) continue; const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; let a = 99, b = 99, c = -99, d = -99;
    for (const q of ps) for (const [x, y] of q[0]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    const o = { a, b, c, d, ps, n: f.properties.n, k: f.properties.c };
    for (let x = Math.floor(a * 5); x <= Math.floor(c * 5); x++) for (let y = Math.floor(b * 5); y <= Math.floor(d * 5); y++) { const k = x + '|' + y; (g.get(k) || g.set(k, []).get(k)).push(o); }
  }
  communes = g;
})().catch(() => { p2 = null; });
const dans = (x, y, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
const cache = new Map();
export async function situer(la, ln) {
  const cle = la.toFixed(3) + ln.toFixed(3); if (cache.has(cle)) return cache.get(cle);
  await charger(); const metro = la > 41.2 && la < 51.2 && ln > -5.3 && ln < 9.7; let r = null;
  if (metro) { await chargerCommunes(); for (const f of communes?.get(Math.floor(ln * 5) + '|' + Math.floor(la * 5)) || []) if (!r && ln >= f.a && ln <= f.c && la >= f.b && la <= f.d) for (const p of f.ps) if (dans(ln, la, p[0]) && !p.slice(1).some(h => dans(ln, la, h))) { r = { c: f.n, r: (deps[f.k.slice(0, 2)] || []).join(', '), pays: 'FR' }; break; } }
  if (!r) {
    let m = 1e9, j = -1; const co = Math.cos(la * Math.PI / 180), A = Math.floor(la), B = Math.floor(ln);
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const i of grille.get(A + u + '|' + (B + v)) || []) { const dy = L.la[i] - la, dx = (L.ln[i] - ln) * co, d = (dy * dy + dx * dx) * (metro && communes && L.pays[i] === 'FR' ? 9 : 1); if (d < m) { m = d; j = i; } }
    r = j < 0 || m > .45 ** 2 ? { c: '', r: '', pays: '' } : { c: L.nom[j], r: L.pays[j] === 'FR' ? (Object.values(deps).find(d => d[0] === L.reg[j]) || [L.reg[j]]).join(', ') : L.reg[j], pays: L.pays[j] };
  }
  cache.set(cle, r); return r;
}
export function trouver(q, max = 4) {
  q = norme(q.trim()); if (!L.la || q.length < 2) return []; normes ||= L.nom.map(norme); const r = [];
  for (let i = 0; i < normes.length && r.length < max; i++) if (normes[i].startsWith(q)) r.push({ n: L.nom[i], r: L.reg[i], pays: L.pays[i], la: L.la[i], ln: L.ln[i], pop: L.pop[i] });
  return r;
}
