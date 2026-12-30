// Visionneuse plein écran : glisser pour changer, pincer ou toucher deux fois pour zoomer, tirer vers le bas pour fermer, vers le haut pour les infos.
import { E, place, lieu, jourSem, heure, maj, ech, icone, nb, modifier, dire } from './etat.js';
import { poserVignette, vignette } from './base.js';
import { afficher, original, iOS } from './analyse.js';
import { mini } from './carte.js';
const $ = i => document.getElementById(i), V = $('vis'), P = $('v-piste'); let liste = [], pos = 0, dia = [], echel = 1, tx = 0, ty = 0, chrome = true, plan = null, retour = null;
const courant = () => E.items.get(liste[pos]);

export function ouvrir(items, i, depuis) {
  liste = items.map(x => x.id); pos = i; retour = depuis; chrome = true; V.classList.remove('nu', 'info'); V.showModal(); P.textContent = ''; dia = [-1, 0, 1].map(d => { const e = document.createElement('div'); e.className = 'dia'; e.dataset.d = d; P.append(e); return e; });
  dia.forEach(garnir); placer(0, false); barre(); const c = depuis?.getBoundingClientRect?.(); if (c && !calme()) { const l = innerWidth, h = innerHeight; dia[1].animate([{ transform: `translate(${c.x + c.width / 2 - l / 2}px,${c.y + c.height / 2 - h / 2}px) scale(${Math.max(c.width / l, .12)})`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
}
const calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const ouverte = () => V.open;
export function fermer() { if (!V.open) return; legender(); V.close(); }
V.addEventListener('close', () => { if (V.open) return; dia.forEach(d => { d.querySelector('video')?.pause(); }); P.textContent = ''; dia = []; plan?.remove(); plan = null; dire('ferme', liste[pos]); });
V.addEventListener('cancel', e => { e.preventDefault(); V.classList.contains('info') ? infos(false) : fermer(); });

/* ---- contenu ---- */
function garnir(e) {
  const j = pos + +e.dataset.d, id = liste[j]; if (e.dataset.id === id && e.firstChild) return; e.querySelector('video')?.pause(); e.textContent = ''; e.dataset.id = id || ''; const it = E.items.get(id); if (!it) return;
  const z = document.createElement('div'), fl = new Image(); z.className = 'zoom'; fl.alt = ''; fl.draggable = false; fl.className = 'floue'; poserVignette(fl, id); z.append(fl); e.append(z); if (it.k === 'v') return garnirVideo(e, z, it); net(e, z, it);
}
async function net(e, z, it) {
  let u = null; try { u = await afficher(it); } catch (x) { if (x.dossier) return bandeau(e, `Reconnecte le dossier « ${x.dossier.nom} » pour voir l’original.`, 'Reconnecter', () => dire('reconnecter', x.dossier)); }
  if (e.dataset.id !== it.id) return; if (!u) { z.firstChild.classList.add('seule'); return; }
  const im = new Image(); im.alt = [lieu(it), it.l].filter(Boolean).join(', ') || it.n; im.draggable = false; im.src = u; try { await im.decode(); } catch { return; } if (e.dataset.id === it.id) z.append(im);
}
function garnirVideo(e, z, it) {
  const b = document.createElement('button'); b.className = 'jouer'; b.setAttribute('aria-label', 'Lire la vidéo'); b.innerHTML = icone('lire'); e.append(b);
  b.onclick = async ev => { ev.stopPropagation(); let f = null; try { f = await original(it); } catch (x) { if (x.dossier) return bandeau(e, `Reconnecte le dossier « ${x.dossier.nom} » pour lire la vidéo.`, 'Reconnecter', () => dire('reconnecter', x.dossier)); } if (!f) return bandeau(e, iOS ? 'L’original est dans ton app Photos.' : 'L’original n’est pas sur cet appareil.'); lireVideo(e, z, f); };
}
function lireVideo(e, z, f, live) {
  const v = document.createElement('video'); v.playsInline = true; v.controls = !live; v.autoplay = true; v.src = URL.createObjectURL(f); e.querySelector('.jouer')?.remove(); z.append(v);
  const clore = () => { URL.revokeObjectURL(v.src); v.remove(); }, illisible = () => { clore(); bandeau(e, 'Ce navigateur ne sait pas lire cette vidéo (format HEVC).', 'Enregistrer une copie', () => telecharger(f)); };
  v.onerror = illisible; v.onloadeddata = () => { if (!v.videoWidth) illisible(); }; if (live) v.onended = clore; else basculer(false);
}
function bandeau(e, t, bouton, f) { e.querySelector('.band')?.remove(); const d = document.createElement('div'); d.className = 'band'; d.innerHTML = `<span>${ech(t)}</span>${bouton ? `<button>${ech(bouton)}</button>` : ''}`; if (bouton) d.querySelector('button').onclick = x => { x.stopPropagation(); f(); }; e.append(d); }
export function rafraichir() { if (V.open) { dia.forEach(d => { d.dataset.id = ''; d.textContent = ''; garnir(d); }); barre(); } }
function telecharger(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

/* ---- barres ---- */
function barre() {
  const it = courant(); if (!it) return; $('v-t').textContent = lieu(it) || (place(it) ? 'Lieu sans nom' : 'Sans lieu'); $('v-s').textContent = it.t ? (it.e ? 'vers le ' + jourSem(it.t) : `${maj(jourSem(it.t))}  ${heure(it.t)}`) : 'Date inconnue';
  $('v-fav').classList.toggle('on', !!it.f); $('v-fav').setAttribute('aria-pressed', !!it.f); $('v-carte').hidden = !place(it); $('v-live').hidden = !(it.lv && it.d); film(); if (V.classList.contains('info')) fiche();
}
function film() {
  const f = $('v-film'), n = Math.ceil(innerWidth / 34 / 2) + 6, a = Math.max(0, pos - n), b = Math.min(liste.length, pos + n + 1), vus = new Map([...f.children].map(c => [+c.dataset.i, c]));
  for (const [i, c] of vus) if (i < a || i >= b || c.dataset.id !== liste[i]) { c.remove(); vus.delete(i); }
  for (let i = a; i < b; i++) { let c = vus.get(i); if (!c) { c = document.createElement('button'); c.dataset.i = i; c.dataset.id = liste[i]; c.tabIndex = -1; const im = new Image(); im.alt = ''; im.draggable = false; poserVignette(im, liste[i]); c.append(im); c.onclick = () => sauter(+c.dataset.i); f.append(c); } c.style.transform = `translateX(${(i - pos) * 32 + (i > pos ? 14 : i < pos ? -14 : 0)}px)`; c.classList.toggle('ici', i === pos); }
}
function basculer(v = !chrome) { chrome = v; V.classList.toggle('nu', !v); }
const sauter = i => { legender(); pos = i; dia.forEach(d => { d.dataset.id = ''; garnir(d); }); placer(0, false); barre(); };

/* ---- infos ---- */
function infos(on = !V.classList.contains('info')) { V.classList.toggle('info', on); if (on) { basculer(true); fiche(); } else { legender(); plan?.remove(); plan = null; } }
function fiche() {
  const it = courant(), o = $('v-fiche'), mpx = it.w && it.h ? it.w * it.h / 1e6 : 0, ex = it.ex ? (it.ex < .4 ? `1/${Math.round(1 / it.ex)} s` : `${String(Math.round(it.ex * 10) / 10).replace('.', ',')} s`) : '', poids = it.z > 1e9 ? (it.z / 1e9).toFixed(1).replace('.', ',') + ' Go' : it.z > 1e6 ? (it.z / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.round(it.z / 1e3) + ' Ko'; plan?.remove(); plan = null;
  o.innerHTML = `<input id="v-leg" maxlength="300" placeholder="Ajouter une légende" autocomplete="off" aria-label="Légende" value="${ech(it.l)}">
  <div class="bloc"><b>${it.t ? ech(maj(jourSem(it.t)) + (it.e ? ' (date approximative)' : ', ' + heure(it.t))) : 'Date inconnue'}</b><span>${ech(it.n)}</span></div>
  <div class="bloc"><b>${ech(it.mo || (it.k === 'v' ? 'Vidéo' : 'Photo'))}</b><span>${[mpx >= 1 && it.k === 'p' && Math.round(mpx) + ' Mpx', it.w && `${it.w} × ${it.h}`, poids, it.n.split('.').pop().toUpperCase()].filter(Boolean).join('  ·  ')}</span>${it.iso || it.fn ? `<span>${[it.iso && 'ISO ' + it.iso, it.fo && it.fo + ' mm', it.fn && 'ƒ/' + String(Math.round(it.fn * 100) / 100).replace('.', ','), ex].filter(Boolean).join('  ·  ')}</span>` : ''}</div>
  ${place(it) ? `<button class="plan" id="v-mini" aria-label="Voir sur la carte"></button><div class="bloc"><b>${ech(lieu(it) || 'Lieu sans nom')}</b><span>${ech([it.r, it.ms && 'placée à la main'].filter(Boolean).join('  ·  '))}</span></div>` : ''}
  <div class="liste"><button data-a="placer">${icone('lieu')}${place(it) ? 'Modifier le lieu' : 'Ajouter un lieu'}</button>${place(it) ? `<a target="_blank" rel="noopener" href="${iOS ? `https://maps.apple.com/?ll=${it.la},${it.ln}&q=Photo` : `https://www.google.com/maps/search/?api=1&query=${it.la},${it.ln}`}">${icone('route')}Ouvrir dans ${iOS ? 'Plans' : 'Google Maps'}</a>` : ''}<button data-a="masquer">${icone('oeil')}Masquer de la carte</button></div>`;
  if (place(it)) { try { plan = mini($('v-mini'), it); } catch { $('v-mini').remove(); } const m = $('v-mini'); if (m) m.onclick = () => { fermer(); dire('surcarte', it); }; }
  $('v-leg').onblur = legender; $('v-leg').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
}
function legender() { const c = $('v-leg'), it = courant(); if (!c || !it) return; const l = c.value.trim(); if (l !== (it.l || '')) modifier([[it, { l }]]); }
$('v-fiche').onclick = e => { const b = e.target.closest('[data-a]'), it = courant(); if (!b) return; if (b.dataset.a === 'placer') { fermer(); dire('placer', [it]); } if (b.dataset.a === 'masquer') { const i = pos; liste.splice(i, 1); modifier([[it, { q: 1 }]]); dire('masquee', it); if (!liste.length) return fermer(); infos(false); sauter(Math.min(i, liste.length - 1)); } };
$('v-x').onclick = fermer; $('v-i').onclick = () => infos(); $('v-carte').onclick = () => { const it = courant(); fermer(); dire('surcarte', it); };
$('v-fav').onclick = () => { const it = courant(); modifier([[it, { f: it.f ? undefined : 1 }]]); barre(); };
$('v-live').onclick = async () => { const it = courant(), e = dia[1]; try { const f = await original(it, it.lv); if (f && !e.querySelector('video')) lireVideo(e, e.querySelector('.zoom'), f, true); } catch (x) { if (x.dossier) dire('reconnecter', x.dossier); } };
$('v-part').onclick = async () => { const it = courant(); let f = await original(it).catch(() => null); if (!f) { const u = await afficher(it).catch(() => null) || await vignette(it.id); if (!u) return; const b = await (await fetch(u)).blob(); f = new File([b], it.n.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }); } if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else telecharger(f); };

/* ---- gestes ---- */
const L = () => P.clientWidth + 16;
function placer(dx, anime, fin) { dia.forEach(d => { d.style.transition = anime ? 'transform .3s cubic-bezier(.2,.8,.2,1)' : 'none'; d.style.transform = `translateX(${+d.dataset.d * L() + dx}px)`; }); if (fin) anime && !calme() ? setTimeout(fin, 290) : fin(); }
let glisse = false; function tourner(s) {
  if (glisse) return; const j = pos + s; if (j < 0 || j >= liste.length || !s) return placer(0, true); glisse = true; legender();
  placer(-s * L(), true, () => { glisse = false; pos = j; const sort = dia.find(d => +d.dataset.d === -s); dia.forEach(d => d.dataset.d = +d.dataset.d - s); sort.dataset.d = s; dia.sort((a, b) => a.dataset.d - b.dataset.d); dia[1].querySelector('.zoom')?.style.removeProperty('transform'); dia.filter(d => d.dataset.d !== '0').forEach(d => { d.querySelector('video')?.pause(); }); garnir(sort); raz(); placer(0, false); barre(); });
}
const zoomEl = () => dia[1]?.querySelector('.zoom');
function appliquer(anime) { const z = zoomEl(); if (!z) return; z.style.transition = anime ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none'; z.style.transform = echel === 1 && !tx && !ty ? '' : `translate(${tx}px,${ty}px) scale(${echel})`; }
function raz(anime) { echel = 1; tx = ty = 0; appliquer(anime); }
function borner() { const it = courant(), W = P.clientWidth, H = P.clientHeight, k = it?.w ? Math.min(W / it.w, H / it.h) : 1, w = it?.w ? it.w * k : W, h = it?.h ? it.h * k : H, mx = Math.max(0, (w * echel - W) / 2), my = Math.max(0, (h * echel - H) / 2); tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); }
function zoomer(k, x, y, anime) { const r = P.getBoundingClientRect(), cx = x - r.left - r.width / 2, cy = y - r.top - r.height / 2, n = Math.max(1, Math.min(8, k)); tx = cx - (cx - tx) * n / echel; ty = cy - (cy - ty) * n / echel; echel = n; if (n === 1) tx = ty = 0; borner(); appliquer(anime); if (n > 1 && chrome && !V.classList.contains('info')) basculer(false); }
const pts = new Map(); let g = null, tap = 0;
P.addEventListener('pointerdown', e => { if (e.target.closest('button,video,.band') || glisse) return; P.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); if (pts.size === 1) g = { x: e.clientX, y: e.clientY, t: e.timeStamp, axe: '', tx, ty, px: e.clientX, v: 0 }; else if (pts.size === 2) { const [a, b] = [...pts.values()]; g = { axe: 'pince', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), k: echel, x: 0, y: 0 }; placer(0, true); } });
P.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId) || !g) return; pts.set(e.pointerId, e);
  if (g.axe === 'pince') { if (pts.size < 2) return; const [a, b] = [...pts.values()]; zoomer(g.k * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / g.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); return; }
  const dx = e.clientX - g.x, dy = e.clientY - g.y; g.v = (e.clientX - g.px) / Math.max(1, e.timeStamp - (g.pt || g.t)); g.px = e.clientX; g.pt = e.timeStamp;
  if (!g.axe) { if (Math.hypot(dx, dy) < 8) return; g.axe = echel > 1 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
  if (g.axe === 'pan') { tx = g.tx + dx; ty = g.ty + dy; borner(); appliquer(); } else if (g.axe === 'x') placer(((dx > 0 && !pos) || (dx < 0 && pos === liste.length - 1)) ? dx / 3 : dx, false);
  else if (dy > 0 && !V.classList.contains('info')) { const z = zoomEl(); z.style.transition = 'none'; z.style.transform = `translate(${dx}px,${dy}px) scale(${Math.max(.6, 1 - dy / 900)})`; V.style.setProperty('--fond', Math.max(0, 1 - dy / 320)); }
});
const lacher = e => {
  if (!pts.delete(e.pointerId) || !g) return; if (pts.size) { g = null; return; } const a = g; g = null; V.style.removeProperty('--fond');
  if (a.axe === 'pince') { if (echel < 1.05) raz(true); return; } const dx = e.clientX - a.x, dy = e.clientY - a.y;
  if (a.axe === 'x') return tourner(dx < -L() * .35 || (a.v < -.35 && dx < -20) ? 1 : dx > L() * .35 || (a.v > .35 && dx > 20) ? -1 : 0); if (a.axe === 'y') { if (V.classList.contains('info')) { if (dy > 60) infos(false); return; } if (dy > 90) return fermer(); raz(true); if (dy < -60) infos(true); return; } if (a.axe) return;
  if (e.type === 'pointercancel') return; if (tap && e.timeStamp - tap.t < 280 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 30) { clearTimeout(tap.m); tap = 0; echel > 1 ? raz(true) : zoomer(2.5, e.clientX, e.clientY, true); return; }
  tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, m: setTimeout(() => { tap = 0; V.classList.contains('info') ? infos(false) : basculer(); }, 285) };
};
P.addEventListener('pointerup', lacher); P.addEventListener('pointercancel', lacher);
P.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || echel > 1) zoomer(echel * Math.exp(-e.deltaY / 220), e.clientX, e.clientY); else if (Math.abs(e.deltaX) + Math.abs(e.deltaY) > 25 && Date.now() - (P.der || 0) > 420) { P.der = Date.now(); tourner((e.deltaX || e.deltaY) > 0 ? 1 : -1); } }, { passive: false });
V.addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') tourner(1); else if (e.key === 'ArrowLeft') tourner(-1); else if (e.key === 'i') infos(); else if (e.key === 'f') $('v-fav').click(); else return; e.preventDefault(); });
$('v-g').onclick = () => tourner(-1); $('v-d').onclick = () => tourner(1); addEventListener('resize', () => { if (V.open) { placer(0, false); film(); } });
