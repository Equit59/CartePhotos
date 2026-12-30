// Lecture des métadonnées d'un fichier (lieu, date, appareil). Utilisable dans la page et dans un worker.
self.Meta = (() => {
  const deux = n => String(n).padStart(2, '0');
  const mur = d => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}:${deux(d.getSeconds())}`;
  const VID = /\.(mov|mp4|m4v|webm|3gp|avi|mkv)$/i, IMG = /\.(jpe?g|png|webp|gif|heic|heif|avif|tiff?|bmp)$/i;
  const estVideo = f => VID.test(f.name) || /^video\//.test(f.type || ''), estImage = f => IMG.test(f.name) || /^image\//.test(f.type || '');
  const okGps = (a, o) => Number.isFinite(a) && Number.isFinite(o) && Math.abs(a) <= 90 && Math.abs(o) <= 180 && !(Math.abs(a) < 1e-6 && Math.abs(o) < 1e-6);

  // Date dans le nom : IMG_20250812_140300, IMG-20250812-WA0001, Screenshot 2025-08-12…
  function dateNom(n) {
    const m = n.match(/(?:^|\D)(20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:\D{1,4}([01]\d|2[0-3])[-_.h:]?([0-5]\d)[-_.m:]?([0-5]\d))?(?:\D|$)/);
    return m ? { t: `${m[1]}-${m[2]}-${m[3]}T${m[4] || '12'}:${m[5] || '00'}:${m[6] || '00'}`, e: m[4] ? 0 : 1 } : null;
  }

  async function image(f) {
    const r = {}, analyser = async src => {
      const x = await exifr.parse(src, { reviveValues: false, tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false });
      if (!x) return;
      if (okGps(x.latitude, x.longitude)) { r.la = x.latitude; r.ln = x.longitude; }
      const m = String(x.DateTimeOriginal || x.CreateDate || x.DateTimeDigitized || '').match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
      if (m && +m[1] > 1900) r.t = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
      const info = { mo: x.Model, iso: x.ISO, fn: x.FNumber, ex: x.ExposureTime, fo: x.FocalLengthIn35mmFormat };
      for (const k in info) if (typeof info[k] === 'number' ? Number.isFinite(info[k]) : info[k]) r[k] = typeof info[k] === 'string' ? info[k].trim().slice(0, 60) : info[k];
      if (/screenshot/i.test(x.UserComment || '')) r.cap = 1;
    };
    await analyser(f).catch(() => {});
    // Certains HEIC rangent leur bloc EXIF ailleurs : on le cherche alors directement dans le fichier.
    if (r.la == null && !r.t && /\.hei[cf]$/i.test(f.name)) {
      const b = new Uint8Array(await f.arrayBuffer());
      for (let i = 0, n = 0; i < b.length - 8 && n < 6 && r.la == null && !r.t; i++) if ((b[i] === 77 && b[i + 1] === 77 && !b[i + 2] && b[i + 3] === 42) || (b[i] === 73 && b[i + 1] === 73 && b[i + 2] === 42 && !b[i + 3])) { n++; await analyser(b.slice(i, i + 131072).buffer).catch(() => {}); }
    }
    return r;
  }

  // Vidéos : on parcourt les « atomes » du conteneur MP4/QuickTime.
  async function video(f) {
    const r = {}, lire = async (o, n) => new DataView(await f.slice(o, o + n).arrayBuffer());
    const txt = (v, o, n) => { let s = ''; for (let i = 0; i < n && o + i < v.byteLength; i++) s += String.fromCharCode(v.getUint8(o + i)); return s; };
    const iso = s => { const m = s.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/); if (m && r.la == null && okGps(+m[1], +m[2])) { r.la = +m[1]; r.ln = +m[2]; } };
    const enfants = (v, d, fin, cb) => { while (d + 8 <= fin) { let t = v.getUint32(d), e = 8; if (t === 1 && d + 16 <= fin) { t = Number(v.getBigUint64(d + 8)); e = 16; } if (t < e) break; cb(txt(v, d + 4, 4), d + e, Math.min(fin, d + t), v.getUint32(d + 4)); d += t; } };
    function visiter(v, ty, d, fin) {
      if (ty === 'mvhd') { const l = v.getUint8(d) === 1, s = l ? Number(v.getBigUint64(d + 4)) : v.getUint32(d + 4), ech = v.getUint32(d + (l ? 20 : 12)), du = l ? Number(v.getBigUint64(d + 24)) : v.getUint32(d + 16); if (ech) r.du = Math.round(du / ech * 10) / 10; if (s > 2082844800 + 6e8) r.t0 = mur(new Date((s - 2082844800) * 1000)); }
      else if (ty === 'udta') enfants(v, d, fin, (t, a, b) => visiter(v, t, a, b));
      else if (ty === '\xa9xyz') iso(txt(v, d, fin - d));
      else if (ty === 'loci') { let p = d + 6; while (p < fin && v.getUint8(p)) p++; p += 2; if (p + 8 <= fin) { const o = v.getInt32(p) / 65536, a = v.getInt32(p + 4) / 65536; if (r.la == null && okGps(a, o)) { r.la = a; r.ln = o; } } }
      else if (ty === 'meta') {
        const cles = [null]; if (txt(v, d + 4, 4) !== 'hdlr') d += 4;
        enfants(v, d, fin, (t, a, b) => {
          if (t === 'keys') { let p = a + 8; const n = v.getUint32(a + 4); for (let i = 0; i < n && p + 8 <= b; i++) { const k = v.getUint32(p); cles.push(txt(v, p + 8, k - 8)); p += Math.max(8, k); } }
          if (t === 'ilst') enfants(v, a, b, (_, c, e, num) => { const k = cles[num] || ''; enfants(v, c, e, (u, x, y) => { if (u !== 'data') return; const s = txt(v, x + 8, y - x - 8);
            if (/location\.ISO6709/i.test(k)) iso(s); if (/\.model$/i.test(k)) r.mo = s.slice(0, 60);
            if (/creationdate/i.test(k)) { const m = s.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d)/); if (m) r.t = m[1] + 'T' + m[2]; } }); });
        });
      }
    }
    try {
      let o = 0;
      while (o + 8 <= f.size) {
        const h = await lire(o, 16); let t = h.getUint32(0), e = 8; const ty = txt(h, 4, 4);
        if (t === 1) { t = Number(h.getBigUint64(8)); e = 16; } else if (t === 0) t = f.size - o;
        if (t < e) break;
        if (ty === 'moov' && t < 8e7) { const v = await lire(o + e, t - e); enfants(v, 0, v.byteLength, (k, a, b) => visiter(v, k, a, b)); break; }
        o += t;
      }
    } catch { /* conteneur inconnu */ }
    if (!r.t && r.t0) r.t = r.t0; delete r.t0;
    return r;
  }

  async function lire(f) {
    const r = estVideo(f) ? await video(f) : await image(f);
    if (!r.t) { const d = dateNom(f.name); if (d) { r.t = d.t; if (d.e) r.e = 1; } }
    if (!r.t && f.lastModified && Date.now() - f.lastModified > 6e5) { r.t = mur(new Date(f.lastModified)); r.e = 1; }
    if (/screenshot|capture d.?.cran|screen recording/i.test(f.name)) r.cap = 1;
    return r;
  }
  return { lire, estVideo, estImage, mur };
})();
