// Base locale (IndexedDB) : fiches, vignettes, aperçus, dossiers liés. Rien ne quitte l'appareil.
const NOM = 'carte-photos', VERSION = 1;
let db = null;
export async function ouvrir() {
  db = await new Promise((ok, ko) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = () => { for (const s of ['items', 'vig', 'ap', 'chemins', 'dossiers', 'divers']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('Ferme les autres onglets de la carte puis recharge.'));
  });
  db.onversionchange = () => db.close();
  navigator.storage?.persist?.().catch(() => {});
}
const fin = t => new Promise((ok, ko) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error || new Error('Écriture impossible')); });
const val = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
export const lire = (s, k) => val(db.transaction(s).objectStore(s).get(k));
export async function lireTout(s) { const o = db.transaction(s).objectStore(s), [k, v] = await Promise.all([val(o.getAllKeys()), val(o.getAll())]); return k.map((x, i) => [x, v[i]]); }
export const lireListe = (s, ks) => { const o = db.transaction(s).objectStore(s); return Promise.all(ks.map(k => val(o.get(k)))); };
// lots = { magasin: [[clé, valeur | undefined pour supprimer], …] }, le tout dans une seule transaction
export function ecrire(lots) { const n = Object.keys(lots).filter(s => lots[s].length); if (!n.length) return Promise.resolve(); const t = db.transaction(n, 'readwrite'); for (const s of n) { const o = t.objectStore(s); for (const [k, v] of lots[s]) v === undefined ? o.delete(k) : o.put(v, k); } return fin(t); }
export function vider() { const n = [...db.objectStoreNames], t = db.transaction(n, 'readwrite'); for (const s of n) t.objectStore(s).clear(); return fin(t); }

// Vignettes affichées : lectures groupées et adresses gardées en mémoire (les plus récentes).
const urls = new Map(), attente = new Map(); let prevu = 0;
const servir = async () => {
  prevu = 0; const l = [...attente.keys()].slice(0, 240), rap = l.map(i => attente.get(i)); l.forEach(i => attente.delete(i)); if (attente.size) prevu = requestAnimationFrame(servir);
  const r = await lireListe('vig', l).catch(() => []);
  l.forEach((id, i) => { let u = ''; if (r[i]) { u = URL.createObjectURL(new Blob([r[i]], { type: 'image/jpeg' })); urls.set(id, u); } rap[i].forEach(f => f(u)); });
  if (urls.size > 2500) { let n = urls.size - 1800; for (const [k, u] of urls) { if (n-- <= 0) break; URL.revokeObjectURL(u); urls.delete(k); } }
};
export function vignette(id) {
  const u = urls.get(id); if (u) { urls.delete(id); urls.set(id, u); return u; }
  return new Promise(ok => { (attente.get(id) || attente.set(id, []).get(id)).push(ok); prevu ||= requestAnimationFrame(servir); });
}
export function oublier(ids) { for (const i of ids) { const u = urls.get(i); if (u) { URL.revokeObjectURL(u); urls.delete(i); } } }
const RIEN = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240"><rect width="24" height="24" fill="#8a8d96"/><path d="M7 8.500h10v7H7zM10.800 10.300v3.400l2.800-1.700z" fill="none" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/></svg>');
export function poserVignette(img, id) {
  img.dataset.id = id; const u = vignette(id);
  if (typeof u === 'string') { img.src = u; img.classList.add('ok'); return; }
  img.removeAttribute('src'); img.classList.remove('ok'); u.then(x => { if (img.dataset.id === id) { img.src = x || RIEN; img.classList.add('ok'); } });
}
