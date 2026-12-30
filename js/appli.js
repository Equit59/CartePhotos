// Point d'entrée : onglets, pages, recherche, réglages et messages.
import * as B from './base.js';
import { E, quand, dire, charger, modifier, place, date, mois, maj, plage, nb, pl, compte, pays, villes, ech, icone, chercher, GENRES, filtrees } from './etat.js';
import * as Lieux from './lieux.js';
import * as K from './carte.js';
import { Grille } from './grille.js';
import * as V from './visionneuse.js';
import * as A from './analyse.js';
const $ = i => document.getElementById(i), { iOS, travail, dossiers } = A, installee = matchMedia('(display-mode:standalone)').matches || navigator.standalone;

/* ---- messages ---- */
let tb; function bulle(t, bouton, f) { const o = $('bulle'); clearTimeout(tb); if (o.matches(':popover-open')) o.hidePopover(); $('bulle-t').textContent = t; const b = $('bulle-b'); b.hidden = !bouton; b.textContent = bouton || ''; b.onclick = () => { o.hidePopover(); f(); }; o.showPopover(); tb = setTimeout(() => { try { o.hidePopover(); } catch { /* déjà fermée */ } }, bouton ? 9000 : 5000); }
const erreur = e => e?.name === 'QuotaExceededError' || /quota/i.test(e?.message || '') ? 'Plus assez de place sur cet appareil.' : e?.message || 'Une erreur est survenue.';

/* ---- feuille ---- */
const F = $('feuille'); function feuille(html, brancher) { $('feuille-c').innerHTML = html; if (!F.open) F.showModal(); F.scrollTop = 0; brancher?.($('feuille-c')); }
F.onclick = e => { if (e.target === F) F.close(); };
{ let y = null; F.addEventListener('touchstart', e => y = F.scrollTop < 2 ? e.touches[0].clientY : null, { passive: true }); F.addEventListener('touchend', e => { if (y != null && e.changedTouches[0].clientY - y > 90) F.close(); }, { passive: true }); }
const rangee = (a, ic, t, s, c = '', em = '') => `<button data-a="${a}" class="${c}">${icone(ic)}<span>${ech(t)}${s ? `<small>${ech(s)}</small>` : ''}</span>${em !== '' ? `<em>${em}</em>` : ''}</button>`;

/* ---- onglets ---- */
let onglet = 'carte';
function montrer(o) {
  onglet = o; for (const b of $('onglets').children) b.dataset.o === o ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); $('biblio').hidden = o !== 'biblio'; $('cherche').hidden = o !== 'cherche'; finSelection();
  if (o === 'biblio') majBiblio(); if (o === 'cherche') majAccueilRecherche();
}
$('onglets').onclick = e => { const o = e.target.closest('button')?.dataset.o; if (!o) return; if (o === onglet && o === 'biblio') bib.el.scrollTo({ top: 1e9, behavior: 'smooth' }); if (o === onglet && o === 'cherche') $('q').focus(); montrer(o); };

/* ---- sélection ---- */
let gsel = null; function selectionner(g, bouton) { if (gsel) return finSelection(); gsel = g; g.bouton = bouton; bouton.classList.add('actif'); bouton.lastChild.textContent = 'Annuler'; g.selection(true); g.surSelection = compteur; $('outils').hidden = false; $('onglets').hidden = true; compteur(); }
function finSelection() { if (!gsel) return; const g = gsel; gsel = null; g.selection(false); g.bouton.classList.remove('actif'); g.bouton.lastChild.textContent = 'Sélectionner'; $('outils').hidden = true; $('onglets').hidden = !!piles.length; }
function compteur() { const n = gsel.sel.size; $('outils-n').textContent = n ? pl(n, 'élément') : 'Touche des photos'; }
$('outils').onclick = async e => { const a = e.target.closest('button')?.dataset.a; if (!a || !gsel) return; const l = gsel.choisies(); if (a === 'fin') return finSelection(); if (!l.length) return; finSelection();
  if (a === 'fav') { const v = l.every(i => i.f) ? undefined : 1; await modifier(l.map(i => [i, { f: v }])); bulle(v ? `${pl(l.length, 'photo ajoutée', 'photos ajoutées')} aux favoris` : `${pl(l.length, 'photo retirée', 'photos retirées')} des favoris`); }
  if (a === 'placer') viser(l); if (a === 'masquer') masquer(l); };
async function masquer(l) { await modifier(l.map(i => [i, { q: 1 }])); bulle(`${pl(l.length, 'élément masqué', 'éléments masqués')}. Tes fichiers ne bougent pas.`, 'Annuler', () => modifier(l.map(i => [i, { q: undefined }]))); }
quand('masquee', it => bulle('Masquée de la carte. Ton fichier ne bouge pas.', 'Annuler', () => modifier([[it, { q: undefined }]])));

/* ---- pages empilées ---- */
const piles = [];
function page({ titre, filtre, sens = 'haut', cle }) {
  const s = document.createElement('section'); s.className = 'page'; s.innerHTML = `<div class="defile"></div><header class="tete-g"><button class="rond" aria-label="Retour">${icone('g')}</button><div><h2></h2><p></p></div><button class="rond" data-c aria-label="Voir sur la carte">${icone('carte')}</button><button class="pilule" aria-label="Sélectionner">${icone('coche')}<span>Sélectionner</span></button></header>`; $('pages').append(s);
  const note = document.createElement('div'), [bk, ca, se] = s.querySelectorAll('button'), h = s.querySelector('h2'), p = s.querySelector('header p'), P = { s, cle };
  const g = P.g = new Grille(s.firstChild, { ouvrir: (l, i, c) => V.ouvrir(l, i, c), enTete: note });
  P.maj = ou => { let l = filtre(); if (!l.length && ou === undefined) return fermerPage(P); l = [...l].sort((a, b) => (b.t || '') < (a.t || '') ? -1 : (b.t || '') > (a.t || '') ? 1 : 0); g.definir(l, ou); h.textContent = titre || villes(l)[0] || 'Photos'; const d = l.filter(i => i.t); p.textContent = [compte(l), d.length && plage(d.at(-1).t, d[0].t)].filter(Boolean).join(' · '); ca.hidden = !l.some(place); if (cle === 'sans') devinette(note, l); };
  bk.onclick = () => fermerPage(P); se.onclick = () => selectionner(g, se); ca.onclick = () => { toutFermer(); montrer('carte'); K.cadrer(g.items); };
  piles.push(P); $('onglets').hidden = true; P.maj(sens); return P;
}
function fermerPage(P = piles.at(-1)) { if (!P) return; finSelection(); piles.splice(piles.indexOf(P), 1); P.s.classList.add('sort'); setTimeout(() => { P.g.detruire(); P.s.remove(); }, 280); $('onglets').hidden = !!piles.length; }
const toutFermer = () => { while (piles.length) fermerPage(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !F.open && !V.ouverte()) gsel ? finSelection() : fermerPage(); });
{ let x = null, y; $('pages').addEventListener('touchstart', e => { x = e.touches[0].clientX < 28 ? e.touches[0].clientX : null; y = e.touches[0].clientY; }, { passive: true }); $('pages').addEventListener('touchend', e => { if (x != null && e.changedTouches[0].clientX - x > 70 && Math.abs(e.changedTouches[0].clientY - y) < 90) fermerPage(); }, { passive: true }); }
const genre = k => page({ titre: GENRES[k][0], cle: k, filtre: () => E.liste.filter(GENRES[k][1]) });

/* photos sans GPS : même lieu que la photo prise le plus près dans le temps */
function deviner(l) { const pt = E.liste.filter(i => place(i) && i.t && !i.e).map(i => [date(i.t).getTime(), i]), r = []; if (!pt.length) return r; for (const it of l) if (it.t && !it.e) { const t = date(it.t).getTime(); let a = 0, b = pt.length - 1; while (a < b) { const m = (a + b) >> 1; pt[m][0] < t ? a = m + 1 : b = m; } const c = [pt[a - 1], pt[a]].filter(Boolean).sort((x, y) => Math.abs(x[0] - t) - Math.abs(y[0] - t))[0]; if (Math.abs(c[0] - t) <= 36e5) r.push([it, c[1]]); } return r; }
function devinette(o, l) { const r = deviner(l); o.innerHTML = r.length ? `<div class="note"><p>${pl(r.length, 'élément a été pris', 'éléments ont été pris')} à moins d’une heure d’une photo déjà placée.</p><button class="btn">Mettre au même endroit</button></div>` : '<div class="note">Sélectionne des photos prises au même endroit, puis touche le repère pour les placer.</div>'; if (r.length) o.querySelector('button').onclick = () => { modifier(r.map(([i, x]) => [i, { la: x.la, ln: x.ln, c: x.c, r: x.r, pays: x.pays, ms: 1 }])); bulle(`${pl(r.length, 'élément placé', 'éléments placés')}`); }; }

/* ---- carte ---- */
quand('grappe', l => { if (l.length === 1) return V.ouvrir(l, 0); const ids = new Set(l.map(i => i.id)); page({ filtre: () => E.liste.filter(i => ids.has(i.id)) }); });
quand('vue', () => { const n = E.items.size ? K.visibles().length : 0; $('ici').hidden = !E.liste.length; $('ici').textContent = n ? `${pl(n, 'photo')} ici` : 'Rien ici, dézoome'; });
$('ici').onclick = () => { const l = K.visibles(); if (!l.length) return K.cadrer(filtrees()); const ids = new Set(l.map(i => i.id)); page({ filtre: () => E.liste.filter(i => ids.has(i.id)) }); };
quand('surcarte', it => { toutFermer(); montrer('carte'); K.aller(it.la, it.ln); });
$('b-couche').onclick = () => $('b-couche').classList.toggle('on', K.basculer()); $('b-filtre').onclick = filtrer; $('b-plus').onclick = reglages;
function filtrer() {
  const ans = [...new Set(E.liste.map(i => (i.t || '').slice(0, 4)).filter(Boolean))].reverse(), b = (k, v, t) => `<button data-k="${k}" data-v="${v}" aria-pressed="${E.filtre[k] === v}">${t}</button>`;
  feuille(`<h2>Filtrer la carte</h2><h3>Type</h3><div class="puces">${b('genre', '', 'Tout')}${Object.entries(GENRES).filter(([k, g]) => k !== 'sans' && E.liste.some(g[1])).map(([k, g]) => b('genre', k, g[0])).join('')}</div>${ans.length > 1 ? `<h3>Année</h3><div class="puces">${b('an', '', 'Toutes')}${ans.map(a => b('an', a, a)).join('')}</div>` : ''}<div class="actions"><button class="btn plein" data-ok>Voir</button></div>`, o => o.onclick = e => { const x = e.target.closest('button'); if (!x) return; if ('ok' in x.dataset) { F.close(); return K.cadrer(filtrees()); } E.filtre[x.dataset.k] = x.dataset.v; x.parentNode.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === x)); K.indexer(); majTete(); });
}
function majTete() { const l = filtrees(), d = l.filter(i => i.t), on = !!(E.filtre.an || E.filtre.genre); $("b-filtre").classList.toggle('on', on); $('tete-s').innerHTML = l.length ? ech(compte(l)) + (d.length ? `<span> · ${plageAns(d)}</span>` : '') : ''; }
const plageAns = d => { const a = d[0].t.slice(0, 4), b = d.at(-1).t.slice(0, 4); return a === b ? a : `${a} – ${b}`; };

/* ---- placement à la main ---- */
let cible = null; quand('placer', l => viser(l));
function viser(l) { cible = l; if ($('bulle').matches(':popover-open')) $('bulle').hidePopover(); toutFermer(); montrer('carte'); $('vise').hidden = false; $('onglets').hidden = $('ici').hidden = $('capsule').hidden = true; $('vise-t').textContent = `Déplace la carte pour mettre le viseur là où ${l.length > 1 ? `ces ${l.length} photos ont été prises` : 'la photo a été prise'}.`; const p = l.find(place); if (p) K.aller(p.la, p.ln); K.viser(true); }
function finViser() { cible = null; $('vise').hidden = true; $('onglets').hidden = false; K.viser(false); dire('vue'); majCapsule(); }
$('vise-non').onclick = finViser; $('vise-oui').onclick = async () => { const c = K.viser(true), l = cible; $('vise-oui').disabled = true; const s = await Lieux.situer(c.lat, c.lng).catch(() => ({ c: '', r: '', pays: '' })); $('vise-oui').disabled = false; finViser(); await modifier(l.map(i => [i, { la: +c.lat.toFixed(6), ln: +c.lng.toFixed(6), ...s, ms: 1 }])); bulle(`${pl(l.length, 'photo placée', 'photos placées')}${s.c ? ' à ' + s.c : ''}`); };

/* ---- photothèque ---- */
let mode = 'tout', premiere = true;
const bib = new Grille($('bib-grille'), { ouvrir: (l, i, c) => V.ouvrir(l, i, c), vue: l => { const d = l.filter(i => i.t); $('bib-t').textContent = d.length ? maj(plage(d[0].t, d.at(-1).t)) : 'Photothèque'; $('bib-s').textContent = villes(l).slice(0, 2).join(', ') || compte(E.liste); } });
function majBiblio() { if (mode === 'tout') { bib.definir(E.liste, premiere ? 'bas' : undefined); if (E.liste.length) premiere = false; } else resume(); $('bib-sel').hidden = mode !== 'tout'; $('bib-grille').hidden = mode !== 'tout'; $('bib-resume').hidden = mode === 'tout'; }
$('bib-sel').onclick = () => selectionner(bib, $('bib-sel'));
$('bib-seg').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) changerMode(v); };
function changerMode(v, vers) { finSelection(); mode = v; for (const b of $('bib-seg').children) b.setAttribute('aria-selected', b.dataset.v === v); majBiblio(); if (vers) { if (v === 'tout') { const i = E.liste.findIndex(x => (x.t || '').startsWith(vers)); if (i >= 0) { bib.mesurer(); bib.vers(i); bib.dessiner(); } } else document.querySelector(`#bib-resume [data-t^="${vers}"]`)?.scrollIntoView({ block: 'start' }); } }
const meilleures = (l, n) => { const p = l.filter(i => i.k === 'p' && !i.cap), s = [...p.filter(i => i.f), ...p.filter(i => !i.f && place(i)), ...p.filter(i => !i.f && !place(i)), ...l.filter(i => i.k === 'v' || i.cap)]; if (s.length <= n) return s; const fav = s.filter(i => i.f).slice(0, n), pas = s.length / n; for (let k = 0; fav.length < n && k < n; k++) { const x = s[Math.floor(k * pas)]; if (!fav.includes(x)) fav.push(x); } return fav; };
const veille = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { veille.unobserve(e.target); B.poserVignette(e.target, e.target.dataset.v); } }, { rootMargin: '500px' });
const grouper = n => { const m = new Map(); for (const i of E.liste) if (i.t) { const k = i.t.slice(0, n); (m.get(k) || m.set(k, []).get(k)).push(i); } return [...m].reverse(); };
function resume() {
  const o = $('bib-resume'), an = mode === 'ans'; $('bib-t').textContent = an ? 'Années' : 'Mois'; $('bib-s').textContent = compte(E.liste);
  o.innerHTML = grouper(an ? 4 : 7).map(([k, l]) => { const v = villes(l), p = meilleures(l, an ? 1 : 3); return an ? `<button class="an" data-t="${k}"><img alt="" data-v="${p[0].id}"><div><b>${k}</b><span>${ech(compte(l))}</span></div></button>` : `<button class="mo" data-t="${k}"><h3>${ech(maj(mois(k + '-01T00:00:00')))}</h3><p>${ech([compte(l), v.slice(0, 3).join(', ')].filter(Boolean).join(' · '))}</p><div class="mos ${p.length < 3 ? 'un' : ''}">${p.slice(0, p.length < 3 ? 1 : 3).map(i => `<img alt="" data-v="${i.id}">`).join('')}</div></button>`; }).join('') || '<p style="color:var(--txt2)">Aucune photo datée.</p>';
  o.querySelectorAll('img').forEach(i => veille.observe(i));
}
$('bib-resume').onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t) changerMode(mode === 'ans' ? 'mois' : 'tout', t); };

/* ---- recherche ---- */
const res = new Grille($('c-res'), { ouvrir: (l, i, c) => V.ouvrir(l, i, c), enTete: Object.assign(document.createElement('div'), { id: 'c-tete' }) });
function majAccueilRecherche() {
  if ($('q').value.trim()) return lancer(); const o = $('c-accueil'), m = new Map(), ps = new Map(); $('c-res').hidden = true; o.hidden = false;
  for (const i of E.liste) if (i.c) { const k = i.c + '|' + i.pays; (m.get(k) || m.set(k, []).get(k)).push(i); if (i.pays) ps.set(i.pays, (ps.get(i.pays) || 0) + 1); }
  const v = [...m].sort((a, b) => b[1].length - a[1].length).slice(0, 24), pp = [...ps].sort((a, b) => b[1] - a[1]);
  o.innerHTML = (v.length ? `<h2 class="titre">Lieux</h2><div class="rang">${v.map(([k, l]) => `<button class="lieu" data-l="${ech(k)}"><img alt="" data-v="${meilleures(l, 1)[0].id}"><div><b>${ech(k.split('|')[0])}</b><span>${nb(l.length)}</span></div></button>`).join('')}</div>` : '') +
    `<h2 class="titre">Catégories</h2><div class="liste">${Object.entries(GENRES).map(([k, g]) => [k, g, E.liste.reduce((a, i) => a + !!g[1](i), 0)]).filter(x => x[2]).map(([k, g, n]) => rangee('g-' + k, g[2], g[0], '', '', nb(n))).join('') || '<span style="color:var(--txt2)">Aucune photo pour l’instant.</span>'}</div>` +
    (pp.length > 1 ? `<h2 class="titre">Pays</h2><div class="liste">${pp.map(([c, n]) => rangee('p-' + c, 'lieu', pays(c), '', '', nb(n))).join('')}</div>` : '');
  o.querySelectorAll('img').forEach(i => veille.observe(i));
}
$('c-accueil').onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l, a = e.target.closest('[data-a]')?.dataset.a; if (l) { const [c, p] = l.split('|'); page({ titre: c, filtre: () => E.liste.filter(i => i.c === c && String(i.pays) === p) }); } if (a?.startsWith('g-')) genre(a.slice(2)); if (a?.startsWith('p-')) page({ titre: pays(a.slice(2)), filtre: () => E.liste.filter(i => i.pays === a.slice(2)) }); };
function lancer() {
  const q = $('q').value.trim(); $('q-x').hidden = !q; if (!q) return majAccueilRecherche(); $('c-accueil').hidden = true; $('c-res').hidden = false; const l = chercher(q).slice().reverse(), t = Lieux.trouver(q, 3), o = $('c-tete');
  o.innerHTML = (t.length ? `<div class="liste">${t.map((x, i) => rangee(i, 'lieu', 'Aller à ' + x.n, [x.r !== x.n && x.r, pays(x.pays)].filter(Boolean).join(', '))).join('')}</div>` : '') + `<p class="res-t">${l.length ? ech(compte(l)) : 'Aucune photo ne correspond. Essaie une ville, « août 2025 » ou un nom de fichier.'}</p>`;
  o.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const x = t[b.dataset.a]; $('q').blur(); montrer('carte'); K.aller(x.la, x.ln, x.pop > 3e5 ? 11.5 : 13); }; res.definir(l, 'haut');
}
let dq; $('q').oninput = () => { clearTimeout(dq); dq = setTimeout(lancer, 130); }; $('q').onfocus = () => Lieux.charger().catch(() => {}); $('q-x').onclick = () => { $('q').value = ''; lancer(); $('q').focus(); }; $('c-form').onsubmit = e => { e.preventDefault(); $('q').blur(); lancer(); };

/* ---- ajout et réglages ---- */
const ajoutFichiers = () => { F.open && F.close(); iOS || matchMedia('(pointer:coarse)').matches ? $('fichiers').click() : $('rep').click(); };
$('fichiers').onchange = $('rep').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) A.importer(l); }; $('cat').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) recevoir(f); };
async function lier() { F.open && F.close(); try { await A.lier(); } catch (e) { if (e.name !== 'AbortError') bulle(erreur(e)); } }
async function reconnecter(d) { if (await A.rouvrir(d)) { V.rafraichir(); majCapsule(); A.analyser([d]); } }
quand('reconnecter', reconnecter);
async function envoyer() {
  const o = $('feuille-c'); feuille('<h2>Catalogue pour l’iPhone</h2><p class="txt" id="cat-t">Préparation…</p><div class="actions"><button class="btn plein" disabled>Enregistrer</button></div>');
  try {
    const f = await A.creerCatalogue((a, b) => { $('cat-t').textContent = `Préparation : ${nb(a)} sur ${nb(b)}`; }), n = `Catalogue photos ${new Date().toLocaleDateString('fr-CA')}.carte`, mo = Math.max(1, Math.round(f.size / 1e6)); $('cat-t').textContent = `Fichier de ${nb(mo)} Mo : les vignettes, dates, lieux, légendes et favoris, sans les originaux. Mets-le dans iCloud Drive, puis ouvre la carte sur l’iPhone et choisis « Recevoir un catalogue ».`; const b = o.querySelector('.btn'); b.disabled = false;
    b.onclick = async () => { const x = new File([f], n, { type: 'application/octet-stream' }); if (iOS && navigator.canShare?.({ files: [x] })) return navigator.share({ files: [x] }).catch(() => {}); const a = document.createElement('a'); a.href = URL.createObjectURL(x); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); F.close(); };
  } catch (e) { $('cat-t').textContent = erreur(e); }
}
async function recevoir(f) { feuille('<h2>Réception du catalogue</h2><p class="txt" id="cat-t">Lecture…</p>'); const vide = !E.items.size; try { const r = await A.lireCatalogue(f, (a, b) => { $('cat-t').textContent = `${nb(a)} photos sur ${nb(b)}`; }); F.close(); if (vide) K.cadrer(E.liste, false); bulle(r.neuf || r.maj ? `${pl(r.neuf, 'photo ajoutée', 'photos ajoutées')}${r.maj ? `, ${nb(r.maj)} mises à jour` : ''}` : 'Ton catalogue était déjà à jour'); } catch (e) { $('cat-t').textContent = erreur(e); } }
async function reglages() {
  const e = await navigator.storage?.estimate?.().catch(() => null), mo = n => n > 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.round(n / 1e6) + ' Mo', sans = E.liste.filter(i => !place(i)).length, cach = [...E.items.values()].filter(i => i.q);
  const ds = await Promise.all([...dossiers.values()].map(async d => [d, await A.permission(d), E.liste.reduce((a, i) => a + (i.d === d.id), 0)]));
  feuille(`<h2>Mes photos</h2><p class="txt">${ech(compte(E.liste))}${e?.usage ? `. ${mo(e.usage)} utilisés sur cet appareil.` : ''}</p>
  ${travail.actif ? `<div class="liste" style="margin-top:12px">${rangee('stop', 'x', 'Arrêter l’analyse', 'Elle reprendra où elle en était', 'danger')}</div>` : ''}
  ${A.peutLier ? `<h3>Dossiers de ce PC</h3><div class="liste">${ds.map(([d, p, n]) => rangee('d-' + d.id, 'dossier', d.nom, p === 'granted' ? 'Relié, photos lues sur place' : 'Toucher pour reconnecter', '', nb(n))).join('')}${rangee('lier', 'plus', 'Ajouter un dossier', 'Les photos restent où elles sont')}</div>` : ''}
  <h3>Ajouter</h3><div class="liste">${rangee('fichiers', 'photos', iOS ? 'Depuis Photos' : 'Importer un dossier copié', iOS ? 'Par lots de 200. Dans « Options », garde la position' : 'Garde un aperçu net dans le navigateur')}${rangee('recevoir', 'recu', 'Recevoir un catalogue', 'Le fichier .carte créé sur ton autre appareil')}${E.liste.length ? rangee('envoyer', 'envoi', iOS ? 'Créer un catalogue' : 'Envoyer vers l’iPhone', 'Vignettes, lieux, légendes et favoris') : ''}</div>
  ${sans || cach.length ? `<h3>À ranger</h3><div class="liste">${sans ? rangee('sans', 'sanslieu', 'Sans lieu', '', '', nb(sans)) : ''}${cach.length ? rangee('cachees', 'oeil', 'Réafficher les photos masquées', '', '', nb(cach.length)) : ''}</div>` : ''}
  ${E.items.size ? `<h3>Zone sensible</h3><div class="liste">${rangee('vider', 'corbeille', 'Tout effacer de la carte', 'Tes fichiers originaux ne sont pas touchés', 'danger')}</div>` : ''}`, o => o.onclick = async ev => {
    const b = ev.target.closest('[data-a]'), a = b?.dataset.a; if (!a) return;
    if (a === 'stop') { travail.stop = true; F.close(); } else if (a === 'lier') lier(); else if (a === 'fichiers') ajoutFichiers(); else if (a === 'recevoir') { F.close(); $('cat').click(); } else if (a === 'envoyer') envoyer(); else if (a === 'sans') { F.close(); genre('sans'); }
    else if (a === 'cachees') { F.close(); await modifier(cach.map(i => [i, { q: undefined }])); bulle(`${pl(cach.length, 'photo réaffichée', 'photos réaffichées')}`); } else if (a.startsWith('d-')) { const d = dossiers.get(a.slice(2)); if (await A.permission(d) !== 'granted') { F.close(); return reconnecter(d); }
      feuille(`<h2>${ech(d.nom)}</h2><p class="txt">${d.vu ? 'Dernière analyse le ' + new Date(d.vu).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Analyse à terminer'}</p><div class="liste" style="margin-top:12px">${rangee('scan', 'relance', 'Rechercher les nouveautés')}${rangee('retirer', 'corbeille', 'Retirer ce dossier de la carte', 'Tes fichiers ne sont pas touchés', 'danger')}</div>`, o => o.onclick = async x => { const y = x.target.closest('[data-a]'); if (!y) return; if (y.dataset.a === 'scan') { F.close(); A.analyser([d]); } else if (!y.dataset.sur) { y.dataset.sur = 1; y.querySelector('span').firstChild.textContent = 'Toucher encore pour confirmer'; } else { F.close(); travail.stop = true; await A.delier(d); bulle('Dossier retiré de la carte.'); } }); }
    else if (a === 'vider') { if (!b.dataset.sur) { b.dataset.sur = 1; b.querySelector('span').firstChild.textContent = 'Toucher encore pour confirmer'; return; } travail.stop = true; await B.vider(); location.reload(); }
  });
}

/* ---- capsule d'avancement ---- */
let aReconnecter = null;
function majCapsule() {
  const c = $('capsule'); if (cible) return; if (travail.actif) { c.hidden = false; const l = travail.phase === 'liste'; c.classList.toggle('tourne', l); $('cap-a').style.setProperty('--p', l ? 25 : travail.total ? travail.fait / travail.total * 100 : 100); $('cap-t').textContent = l ? `Recherche… ${nb(travail.total)} fichiers` : `${nb(travail.fait)} sur ${nb(travail.total)}`; return; }
  c.classList.remove('tourne'); c.hidden = !aReconnecter; if (aReconnecter) { $('cap-a').style.setProperty('--p', 0); $('cap-t').textContent = `Reconnecter « ${aReconnecter.nom} »`; }
}
$('capsule').onclick = () => { if (travail.actif || !aReconnecter) return reglages(); const d = aReconnecter; aReconnecter = null; reconnecter(d); };
let tm = 0; quand('travail', () => { if (!E.items.size) $('accueil').hidden = true; if (!travail.actif || Date.now() - tm > 150) { tm = Date.now(); majCapsule(); } });
let cadree = false; quand('fini', r => { majCapsule(); majAccueil(); if (r.erreur) return bulle(erreur(r.erreur)); if (r.phase === 'liste' && !r.stop) { if (!E.items.size) bulle('Aucune photo trouvée dans ce dossier.'); return; } const n = r.neuf; if (n && !cadree) { cadree = true; K.cadrer(r.nouveaux); }
  if (n) bulle(`${pl(n, 'nouvelle', 'nouvelles')} sur la carte${r.sans ? `, dont ${nb(r.sans)} sans lieu` : ''}`, r.sans ? 'Voir' : '', () => genre('sans')); else if (r.stop) bulle('Analyse arrêtée. Elle reprendra où elle en était.'); else if (r.double) bulle('Ces photos étaient déjà sur la carte.'); });

/* ---- premier lancement ---- */
function majAccueil() {
  const o = $('accueil'), vide = !E.items.size && !travail.actif; o.hidden = !vide; $('onglets').hidden = vide || !!piles.length; $('tete').hidden = vide; if (!vide || o.firstChild) return;
  const sur = '<small>Rien n’est envoyé sur Internet : l’analyse se fait sur ton appareil et tes originaux ne sont ni copiés ni modifiés.</small>';
  if (iOS && !installee) o.innerHTML = `<h1>Installe d’abord la carte</h1><p>Sur l’écran d’accueil, elle s’ouvre en plein écran et iOS n’efface pas ses données.</p><ol><li><span>Touche <b>Partager</b> dans Safari.</span></li><li><span>Choisis <b>Sur l’écran d’accueil</b>, puis Ajouter.</span></li><li><span>Ouvre <b>Ma carte</b> depuis son icône et ajoute tes photos là-bas.</span></li></ol><button class="btn" data-a="continuer">Continuer dans Safari</button>`;
  else if (A.peutLier) o.innerHTML = `<h1>Toutes tes photos sur une carte</h1><p>Choisis le dossier où elles sont rangées, même s’il fait des dizaines de gigas. Il est lu sur place, sans être copié.</p><button class="btn plein" data-a="lier">Choisir mon dossier de photos</button><button class="btn" data-a="recevoir">Recevoir un catalogue</button>${sur}`;
  else o.innerHTML = `<h1>Toutes tes photos sur une carte</h1><p>${iOS ? 'Le plus rapide : prépare le catalogue sur ton PC, puis reçois-le ici. Tu peux aussi choisir des photos sur ce téléphone, par lots de 200.' : 'Pour lier un dossier sans rien copier, ouvre cette page dans Chrome ou Edge. Sinon, importe tes photos ici.'}</p><button class="btn plein" data-a="recevoir">Recevoir le catalogue du PC</button><button class="btn" data-a="fichiers">${iOS ? 'Choisir dans Photos' : 'Importer un dossier'}</button>${iOS ? '<small>Dans le sélecteur, touche « Options » et garde la position, sinon l’iPhone la retire.</small>' : ''}${sur}`;
  o.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'lier') lier(); if (a === 'recevoir') $('cat').click(); if (a === 'fichiers') ajoutFichiers(); if (a === 'continuer') { o.innerHTML = `<h1>Toutes tes photos sur une carte</h1><p>Reçois le catalogue préparé sur ton PC, ou choisis des photos par lots de 200.</p><button class="btn plein" data-a="recevoir">Recevoir le catalogue du PC</button><button class="btn" data-a="fichiers">Choisir dans Photos</button><small>Dans le sélecteur, touche « Options » et garde la position, sinon l’iPhone la retire.</small>`; } };
}

/* ---- glisser-déposer ---- */
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer?.files || []]; if (f.length === 1 && /\.carte$/i.test(f[0].name)) recevoir(f[0]); else if (f.length) A.importer(f); });

/* ---- mises à jour et démarrage ---- */
quand('liste', () => { K.indexer(); majTete(); majAccueil(); if (onglet === 'biblio' && !gsel) majBiblio(); if (onglet === 'cherche') majAccueilRecherche(); if (!gsel) for (const p of [...piles]) p.maj(); });
quand('ferme', id => { const g = piles.at(-1)?.g || (onglet === 'biblio' && mode === 'tout' ? bib : null); if (g && id) { const i = g.items.findIndex(x => x.id === id); if (i >= 0) g.montrer(i); } });
(async () => {
  let neuve = true; try { neuve = K.creer(); } catch (e) { console.error(e); $('carte').innerHTML = '<p style="padding:120px 24px">La carte a besoin de WebGL, qui est désactivé dans ce navigateur. La photothèque et la recherche fonctionnent quand même.</p>'; }
  $('b-couche').classList.toggle('on', K.satellite);
  try { await B.ouvrir(); await A.chargerDossiers(); await charger(); } catch (e) { bulle('Le navigateur refuse d’enregistrer des données ici (navigation privée ?).'); console.error(e); }
  majAccueil(); if (E.items.size) { cadree = true; if (neuve) K.cadrer(E.liste, false); }
  for (const d of dossiers.values()) { if (await A.permission(d) === 'granted') { await A.analyser([d]); } else aReconnecter ||= d; } majCapsule();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

