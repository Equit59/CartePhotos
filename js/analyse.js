// Dossiers liés, import de fichiers et catalogue. Les originaux sont seulement lus, jamais copiés ni modifiés.
import * as B from './base.js';
import { E, dire, trier, modifier, identifiant, place } from './etat.js';
import * as Lieux from './lieux.js';

export const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const peutLier = 'showDirectoryPicker' in window;
export const travail = { actif: false, phase: '', fait: 0, total: 0, neuf: 0, stop: false };
export const dossiers = new Map();
const pause = ms => new Promise(r => setTimeout(r, ms)), limite = (p, ms) => Promise.race([p, pause(ms).then(() => { throw new Error('délai dépassé'); })]);

/* ---- équipe de workers ---- */
const NB = Math.max(1, Math.min(iOS ? 2 : 6, (navigator.hardwareConcurrency || 4) - 1)); let equipe = [], tour = 0, num = 0; const promesses = new Map();
function demander(quoi, d) {
  if (!equipe.length) equipe = Array.from({ length: NB }, () => { const w = new Worker(new URL('./travailleur.js', import.meta.url)); w.onmessage = e => { const p = promesses.get(e.data.n); if (!p) return; promesses.delete(e.data.n); e.data.err ? p.ko(Object.assign(new Error(e.data.err), { m: e.data.m })) : p.ok(e.data.r); }; return w; });
  const n = ++num; return limite(new Promise((ok, ko) => { promesses.set(n, { ok, ko }); equipe[tour++ % NB].postMessage({ n, quoi, ...d }); }), 90000).finally(() => promesses.delete(n));
}
const congedier = () => { equipe.forEach(w => w.terminate()); equipe = []; };

/* ---- vidéos : une image du début sert de vignette ---- */
const evt = (el, n) => new Promise((ok, ko) => { el.addEventListener(n, ok, { once: true }); el.addEventListener('error', () => ko(new Error('illisible')), { once: true }); });
async function affiche(f) {
  const v = document.createElement('video'), u = URL.createObjectURL(f); v.muted = v.playsInline = true; v.preload = 'auto'; v.src = u;
  try {
    await limite(evt(v, 'loadeddata'), 12000); if (iOS) { await limite(v.play(), 3000).catch(() => {}); v.pause(); }
    const d = Number.isFinite(v.duration) ? v.duration : 0; if (d > .3) { const p = evt(v, 'seeked'); v.currentTime = Math.min(1, d / 3); await limite(p, 5000).catch(() => {}); }
    const w = v.videoWidth, h = v.videoHeight; if (!w) throw new Error('illisible'); const k = Math.min(1, 240 / Math.min(w, h), 900 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .72)); return { w, h, d, vig: await b.arrayBuffer() };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); }
}

/* ---- une fiche par fichier ---- */
async function lireFichier(f, apercu) {
  const v = Meta.estVideo(f); let m, vig, ap;
  if (v) { m = await demander('meta', { f }).catch(() => ({})); const a = await affiche(f).catch(() => null); if (a) { m.w = a.w; m.h = a.h; m.du ||= Math.round(a.d * 10) / 10; vig = a.vig; } }
  else try { ({ m, vig, ap } = await demander('image', { f, apercu })); } catch (e) { m = e.m || {}; }
  const it = { k: v ? 'v' : 'p', n: f.name, z: f.size, t: m.t || null };
  for (const k of ['e', 'w', 'h', 'du', 'mo', 'iso', 'fn', 'ex', 'fo', 'cap']) if (m[k]) it[k] = m[k];
  if (m.la != null) { it.la = +m.la.toFixed(6); it.ln = +m.ln.toFixed(6); Object.assign(it, await Lieux.situer(it.la, it.ln).catch(() => ({}))); }
  if (ap) it.ap = 1; it.id = identifiant(it); return { it, vig, ap };
}

/* ---- moteur : traite une file, enregistre par paquets, se reprend là où il s'est arrêté ---- */
async function traiter(file, { d, apercu }) {
  const w = travail; let tas = [], chem = [], dernier = Date.now(), dernierTri = 0, verrou = Promise.resolve(), casse = null; const nouveaux = [];
  const vider = force => verrou = verrou.then(async () => {
    if (!tas.length && !chem.length) return; if (!force && tas.length < 120 && Date.now() - dernier < 1200) return;
    const t = tas, c = chem; tas = []; chem = []; dernier = Date.now(); for (const x of t) E.items.set(x[0].id, x[0]);
    await B.ecrire({ items: t.map(x => [x[0].id, x[0]]), vig: t.filter(x => x[1]).map(x => [x[0].id, x[1]]), ap: t.filter(x => x[2]).map(x => [x[0].id, x[2]]), chemins: c });
    if (force || Date.now() - dernierTri > (E.items.size > 8000 ? 6000 : 2000)) { dernierTri = Date.now(); trier(); }
  }).catch(e => { casse ||= e; w.stop = true; });
  async function un(e) {
    let f; try { f = e.f || await e.h.getFile(); } catch { return; }
    if (!f.size) return;
    const { it, vig, ap } = await lireFichier(f, apercu), a = E.items.get(it.id) || tas.find(x => x[0].id === it.id)?.[0];
    if (d) { it.d = d.id; it.ch = e.p; if (e.lv) it.lv = e.lv; }
    if (a) { // déjà connue : on garde les modifications, on complète la source
      const n = { ...a }; if (d && (!a.d || a.x || !dossiers.has(a.d))) Object.assign(n, { d: d.id, ch: e.p, ...(e.lv && { lv: e.lv }) }); if (a.d === d?.id && a.ch !== e.p && !w.vus?.has(a.ch)) n.ch = e.p; delete n.x; if (ap) n.ap = 1; tas.push([n, vig, ap]); w.double++;
    } else { tas.push([it, vig, ap]); nouveaux.push(it); w.neuf++; if (!place(it)) w.sans++; }
    if (d) chem.push([d.id + '|' + e.p, it.id]);
  }
  const film = e => Meta.estVideo({ name: e.p || e.f.name, type: e.f?.type }), photos = file.filter(e => !film(e)), videos = file.filter(film);
  const coureur = l => (async () => { while (l.length && !w.stop) { const e = l.shift(); w.nom = (e.p || e.f.name).split('/').pop(); await un(e).catch(x => console.warn(w.nom, x)); w.fait++; dire('travail'); await vider(); } })();
  await Promise.all([...Array.from({ length: NB + (iOS ? 0 : 2) }, () => coureur(photos)), ...Array.from({ length: iOS ? 1 : 2 }, () => coureur(videos))]);
  await vider(true); await verrou; if (casse) throw casse; return nouveaux;
}
async function session(f) {
  if (travail.actif) return null; Object.assign(travail, { actif: true, phase: 'liste', fait: 0, total: 0, neuf: 0, sans: 0, double: 0, stop: false, nom: '', vus: null }); dire('travail');
  let veille = null; try { veille = await navigator.wakeLock?.request('screen'); } catch { /* facultatif */ }
  let erreur = null, r = null; try { r = await f(); } catch (e) { erreur = e; console.error(e); }
  veille?.release().catch(() => {}); congedier(); travail.actif = false; trier(); dire('travail'); dire('fini', { ...travail, erreur, nouveaux: r || [] }); return r;
}

/* ---- dossiers ---- */
export async function chargerDossiers() { for (const [k, v] of await B.lireTout('dossiers')) dossiers.set(k, v); }
export const permission = async d => { try { return await d.handle.queryPermission({ mode: 'read' }); } catch { return 'granted'; } };
export async function rouvrir(d) { try { return (await d.handle.requestPermission({ mode: 'read' })) === 'granted'; } catch { return true; } }
export async function lier() {
  const h = await showDirectoryPicker({ id: 'photos', mode: 'read', startIn: 'pictures' }); let d = null;
  for (const x of dossiers.values()) if (await x.handle.isSameEntry(h)) d = x;
  if (!d) { d = { id: Math.random().toString(36).slice(2, 8), nom: h.name, handle: h }; dossiers.set(d.id, d); await B.ecrire({ dossiers: [[d.id, d]] }); }
  return analyser([d]);
}
export async function delier(d) { dossiers.delete(d.id); const l = [...E.items.values()].filter(i => i.d === d.id), ks = (await B.lireTout('chemins')).filter(([k]) => k.startsWith(d.id + '|')); for (const i of l) E.items.delete(i.id); await B.ecrire({ dossiers: [[d.id, undefined]], items: l.map(i => [i.id, undefined]), vig: l.map(i => [i.id, undefined]), ap: l.map(i => [i.id, undefined]), chemins: ks.map(([k]) => [k, undefined]) }); trier(); }

async function* parcourir(dir, base) {
  const sous = []; try { for await (const h of dir.values()) { if (/^[.$]/.test(h.name)) continue; if (h.kind === 'directory') sous.push(h); else if (Meta.estImage(h) || Meta.estVideo(h)) yield { h, p: base + h.name, b: base }; } } catch (e) { console.warn('dossier illisible', base, e); travail.partiel = true; }
  for (const s of sous) yield* parcourir(s, base + s.name + '/');
}
// Un iPhone range une Live Photo en deux fichiers (IMG_1234.HEIC + .MOV) et une retouche en IMG_E1234 : on les réunit.
export function reunir(l) {
  const rep = new Map(); for (const e of l) { const r = rep.get(e.b) || rep.set(e.b, { i: new Map(), v: new Map() }).get(e.b), s = e.h.name.replace(/\.[^.]+$/, '').toLowerCase(); Meta.estVideo(e.h) ? r.v.set(s.replace(/_hevc$/, ''), e) : r.i.set(s, e); }
  const ignore = new Set();
  for (const { i, v } of rep.values()) for (const [s, e] of i) {
    const m = s.match(/^img_e(\d+)$/), o = m && 'img_' + m[1]; if (o && i.has(o)) ignore.add(i.get(o)); if (ignore.has(e) || (/^img_\d+$/.test(s) && i.has(s.replace('img_', 'img_e')))) continue;
    const film = v.get(s) || (o && v.get(o)); if (film) { e.lv = film.p; e.film = film; ignore.add(film); if (o && v.get(o)) ignore.add(v.get(o)); }
  }
  return l.filter(e => !ignore.has(e));
}
export function analyser(ds = [...dossiers.values()]) {
  return session(async () => {
    await Lieux.charger().catch(() => {}); const connus = new Map(await B.lireTout('chemins')); let tout = [];
    for (const d of ds) {
      travail.partiel = false; const l = [], vus = new Set(); for await (const e of parcourir(d.handle, '')) { l.push(e); vus.add(e.p); if (l.length % 200 === 0) { travail.total = l.length; dire('travail'); } if (travail.stop) return tout; }
      travail.vus = vus; const file = []; for (const e of reunir(l)) { if (connus.has(d.id + '|' + e.p) && E.items.has(connus.get(d.id + '|' + e.p))) continue; if (e.film) { const f = await e.film.h.getFile().catch(() => null); if (f && f.size > 3e7) { file.push(e.film); delete e.lv; } } file.push(e); }
      file.sort((a, b) => a.p < b.p ? 1 : -1); Object.assign(travail, { phase: 'lecture', fait: 0, total: file.length }); dire('travail');
      tout = tout.concat(await traiter(file, { d }));
      if (!travail.stop && !travail.partiel && l.length) { // fichiers déplacés ou supprimés du dossier
        const ch = [...E.items.values()].filter(i => i.d === d.id && !i.x !== vus.has(i.ch)).map(i => [i, { x: vus.has(i.ch) ? undefined : 1 }]); if (ch.length) await modifier(ch, false);
        d.vu = Date.now(); await B.ecrire({ dossiers: [[d.id, d]] });
      }
    }
    return tout;
  });
}
export function importer(liste) {
  const l = [...liste].filter(f => Meta.estImage(f) || Meta.estVideo(f)); if (!l.length) return Promise.resolve(null);
  return session(async () => { await Lieux.charger().catch(() => {}); Object.assign(travail, { phase: 'lecture', total: l.length }); return traiter(l.map(f => ({ f })), { apercu: true }); });
}

/* ---- accès à l'original ---- */
export async function original(it, ch = it.ch) {
  const d = dossiers.get(it.d); if (!d || !ch) return null; if (await permission(d) !== 'granted') throw Object.assign(new Error('permission'), { dossier: d });
  let h = d.handle; const p = ch.split('/'); for (const s of p.slice(0, -1)) h = await h.getDirectoryHandle(s); return (await h.getFileHandle(p.at(-1))).getFile();
}
const convertis = new Map();
export async function afficher(it) { // image en grand : l'original si possible, sinon l'aperçu enregistré
  if (convertis.has(it.id)) return convertis.get(it.id); let b = null; const f = await original(it).catch(e => { if (e.dossier) throw e; return null; });
  if (f) { b = f; if (/\.hei[cf]$/i.test(f.name)) { const natif = await createImageBitmap(f).then(x => (x.close(), true), () => false); if (!natif) b = new Blob([(await demander('convertir', { f })).j], { type: 'image/jpeg' }); } }
  else if (it.ap) { const a = await B.lire('ap', it.id); if (a) b = new Blob([a], { type: 'image/jpeg' }); }
  if (!b) return null; const u = URL.createObjectURL(b); convertis.set(it.id, u); if (convertis.size > 14) { const [k, v] = convertis.entries().next().value; URL.revokeObjectURL(v); convertis.delete(k); } return u;
}

/* ---- catalogue : fiches + vignettes dans un seul fichier, pour passer du PC à l'iPhone ---- */
const MARQUE = 'CPC1';
export async function creerCatalogue(suivi) {
  const l = [...E.items.values()].filter(i => !i.x), bouts = [], fiches = []; let o = 0;
  for (let i = 0; i < l.length; i += 300) {
    const p = l.slice(i, i + 300), v = await B.lireListe('vig', p.map(x => x.id)); bouts.push(new Blob(v.filter(Boolean)));
    p.forEach((x, j) => { const { d, ch, ap, ...r } = x; if (r.lv) r.lv = 1; const n = v[j]?.byteLength || 0; fiches.push([r, n]); o += n; }); suivi?.(Math.min(l.length, i + 300), l.length);
  }
  const j = new TextEncoder().encode(JSON.stringify({ v: 1, date: Date.now(), fiches })), t = new Uint8Array(8); t.set([...MARQUE].map(c => c.charCodeAt(0))); new DataView(t.buffer).setUint32(4, j.length, true);
  return new Blob([t, j, ...bouts], { type: 'application/octet-stream' });
}
export async function lireCatalogue(f, suivi) {
  const t = await f.slice(0, 8).arrayBuffer(); if (String.fromCharCode(...new Uint8Array(t, 0, 4)) !== MARQUE) throw new Error('Ce fichier n’est pas un catalogue de la carte.');
  const n = new DataView(t).getUint32(4, true), { fiches } = JSON.parse(await f.slice(8, 8 + n).text()); let o = 8 + n, neuf = 0, maj = 0;
  for (let i = 0; i < fiches.length; i += 200) {
    const p = fiches.slice(i, i + 200), s = p.reduce((a, x) => a + x[1], 0), b = await f.slice(o, o + s).arrayBuffer(), items = [], vig = []; let k = 0; o += s;
    for (const [r, lg] of p) {
      const v = lg ? b.slice(k, k + lg) : null; k += lg; if (!r || typeof r.id !== 'string') continue; const a = E.items.get(r.id); let it = r;
      if (a) { if ((r.u || 0) <= (a.u || 0)) { if (!a.lv && r.lv) { it = { ...a, lv: r.lv }; } else continue; } else { it = { ...a }; for (const c of ['f', 'l', 'ms', 'la', 'ln', 'c', 'r', 'pays', 'q', 'u']) r[c] === undefined ? delete it[c] : it[c] = r[c]; maj++; } } else { neuf++; if (v) vig.push([r.id, v]); }
      E.items.set(r.id, it); items.push([r.id, it]);
    }
    await B.ecrire({ items, vig }); suivi?.(Math.min(fiches.length, i + 200), fiches.length);
  }
  trier(); return { neuf, maj, total: fiches.length };
}
