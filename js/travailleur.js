// Worker : lit les métadonnées et fabrique la vignette d'une image, sans bloquer l'interface.
importScripts('../lib/exifr.js', 'meta.js');
let heif = null;
const decodeur = () => { if (!heif) { importScripts('../lib/libheif.js'); heif = libheif(); } return heif; };
const estHeic = b => /^(hei|hev|mif|msf)/.test(String.fromCharCode(...b.slice(8, 11))) && String.fromCharCode(...b.slice(4, 8)) === 'ftyp';

// Un HEIC d'iPhone contient déjà une petite vignette : la décoder prend quelques millisecondes au lieu d'une seconde.
// Elle est déclarée « vignette de » la photo ; on masque ce lien pour que le décodeur la présente comme une image à part.
function detacherVignette(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), c = b.slice(); let d = 0;
  for (let i = 0; i < 6 && d + 8 < b.length; i++) {
    const t = v.getUint32(d), ty = String.fromCharCode(...b.slice(d + 4, d + 8));
    if (ty === 'meta') { for (let k = d + 8; k < Math.min(b.length, d + t) - 4; k++) if (b[k] === 116 && b[k + 1] === 104 && b[k + 2] === 109 && b[k + 3] === 98) { c[k] = 120; return c; } return null; }
    if (t < 8) break; d += t;
  }
  return null;
}
const proche = (r, g) => Math.abs(r - g.w / g.h) < .08;
const angle = b => { for (let k = 0; k < Math.min(b.length, 60000) - 5; k++) if (b[k] === 105 && b[k + 1] === 114 && b[k + 2] === 111 && b[k + 3] === 116) return b[k + 4] & 3; return 0; };
async function decoderHeic(b, petite) {
  const lib = decodeur(), dec = new lib.HeifDecoder(); let l = [];
  try {
    let src = petite && detacherVignette(b); if (petite && !src) return null;
    l = dec.decode(src || b); if (!l.length) throw new Error('HEIC illisible');
    const t = l.map(i => ({ i, w: i.get_width(), h: i.get_height() })), grande = t.reduce((a, x) => x.w * x.h > a.w * a.h ? x : a);
    const im = petite ? t.filter(x => Math.min(x.w, x.h) >= 150 && x.w <= 1024 && x !== grande && (proche(x.w / x.h, grande) || proche(x.h / x.w, grande)))[0] : t.find(x => x.i.is_primary()) || grande;
    if (!im) return null;
    const px = new ImageData(im.w, im.h); await new Promise((ok, ko) => im.i.display(px, r => r ? ok() : ko(new Error('HEIC illisible'))));
    let bmp = await createImageBitmap(px);
    if (petite && !proche(im.w / im.h, grande)) { // vignette stockée sans la rotation de la photo
      const k = (4 - angle(b)) % 4 || 1, c = new OffscreenCanvas(im.h, im.w), x = c.getContext('2d'); x.translate(im.h / 2, im.w / 2); x.rotate(k * Math.PI / 2); x.drawImage(bmp, -im.w / 2, -im.h / 2); bmp.close(); bmp = c.transferToImageBitmap();
    }
    return { bmp, W: grande.w, H: grande.h };
  } finally { for (const i of l) i.free?.(); if (dec.decoder) { lib.heif_context_free(dec.decoder); dec.decoder = null; } }
}
async function jpeg(bmp, k, q) {
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k)), c = new OffscreenCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'medium'; x.drawImage(bmp, 0, 0, w, h);
  return (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer();
}
const echelle = (w, h) => Math.min(1, 240 / Math.min(w, h), 900 / Math.max(w, h));

const taches = {
  async meta({ f }) { return Meta.lire(f); },
  // Métadonnées + vignette (et aperçu net si « apercu » : utile quand l'original ne restera pas accessible).
  async image({ f, apercu }) {
    const m = await Meta.lire(f); let bmp = null, W = 0, H = 0, b = null;
    const heic = /\.hei[cf]$/i.test(f.name) || /hei[cf]/.test(f.type);
    if (heic && !apercu) { b = new Uint8Array(await f.arrayBuffer()); if (estHeic(b)) { const r = await decoderHeic(b, true).catch(() => null); if (r) ({ bmp, W, H } = r); } }
    if (!bmp) try { bmp = await createImageBitmap(f); } catch (e) { b ||= new Uint8Array(await f.arrayBuffer()); if (!estHeic(b)) throw e; ({ bmp } = await decoderHeic(b, false)); }
    W ||= bmp.width; H ||= bmp.height; m.w = W; m.h = H;
    const vig = await jpeg(bmp, echelle(bmp.width, bmp.height), .72), ap = apercu ? await jpeg(bmp, Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), .7) : null;
    bmp.close(); return { m, vig, ap };
  },
  // Conversion complète d'un HEIC pour l'afficher en grand quand le navigateur ne sait pas le faire.
  async convertir({ f }) { const { bmp } = await decoderHeic(new Uint8Array(await f.arrayBuffer()), false); const j = await jpeg(bmp, 1, .88); bmp.close(); return { j }; },
};
onmessage = async ({ data }) => {
  try { const r = await taches[data.quoi](data); postMessage({ n: data.n, r }, [r.vig, r.ap, r.j].filter(Boolean)); }
  catch (e) { let m = null; if (data.quoi === 'image') m = await Meta.lire(data.f).catch(() => null); postMessage({ n: data.n, err: String(e?.message || e), m }); }
};
