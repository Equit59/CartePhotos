// Dessin du plan : tuiles vectorielles OpenFreeMap (données OpenStreetMap), couleurs douces façon plan de téléphone.
const C = {
  clair: { sol: '#f4f2ec', bati: '#e7e3da', batiB: '#dad5ca', eau: '#a4d7ef', parc: '#cdeabd', bois: '#d3ebc6', herbe: '#dcf0cf', sable: '#f3e9c8', glace: '#ffffff', zone: '#ebe8e0', sante: '#f8e3e3', ecole: '#f1ebdc', piste: '#dcd9e2', route: '#ffffff', routeB: '#dcd7cc', prim: '#fff3cf', primB: '#ecd9a0', auto: '#fcd57e', autoB: '#e9b44d', rail: '#cfcabf', chemin: '#d8d1c2', front: '#a59fae', texte: '#33343a', texte2: '#6d6e75', halo: '#ffffffe0', eauT: '#3f86ab', parcT: '#3f7f3a' },
  sombre: { sol: '#1d1f24', bati: '#282b31', batiB: '#31343b', eau: '#16374a', parc: '#20362a', bois: '#1f3228', herbe: '#22332a', sable: '#33301f', glace: '#3a4148', zone: '#22252a', sante: '#35272b', ecole: '#2b2a24', piste: '#2c2d36', route: '#3b3f47', routeB: '#17191d', prim: '#4a4d54', primB: '#17191d', auto: '#7d6433', autoB: '#1b1a16', rail: '#3d4047', chemin: '#3a3d44', front: '#77717f', texte: '#eceef2', texte2: '#a5a8b0', halo: '#15171bd9', eauT: '#7fb9d8', parcT: '#8fc28a' },
};
export const tuiles = { plan: 'https://tiles.openfreemap.org/planet', glyphes: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' };
const ex = (...p) => ['interpolate', ['exponential', 1.5], ['zoom'], ...p], cl = (...c) => ['match', ['get', 'class'], c, true, false], poly = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false], ligne = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false];
const nomL = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];

export function style(theme, satellite) {
  const c = satellite ? { ...C.sombre, texte: '#fff', texte2: '#f0f0f0', halo: '#000000b0', eauT: '#d5efff', parcT: '#dff5d8', front: '#ffffffa0' } : C[theme], s = 'omt', L = [];
  const aplat = (id, src, f, col, o = {}) => L.push({ id, type: 'fill', source: s, 'source-layer': src, ...(f && { filter: f }), ...(o.min && { minzoom: o.min }), paint: { 'fill-color': col, 'fill-opacity': o.op ?? 1, ...(o.bord && { 'fill-outline-color': o.bord }) } });
  const trait = (id, src, f, col, w, o = {}) => L.push({ id, type: 'line', source: s, 'source-layer': src, filter: f, ...(o.min && { minzoom: o.min }), layout: { 'line-join': 'round', 'line-cap': o.bout || 'round' }, paint: { 'line-color': col, 'line-width': w, ...(o.tirets && { 'line-dasharray': o.tirets }), ...(o.op && { 'line-opacity': o.op }) } });
  const texte = (id, src, f, taille, o = {}) => L.push({ id, type: 'symbol', source: s, 'source-layer': src, ...(f && { filter: f }), ...(o.min && { minzoom: o.min }), ...(o.max && { maxzoom: o.max }), layout: { 'text-field': o.champ || nomL, 'text-font': [o.police || 'Noto Sans Regular'], 'text-size': taille, 'text-max-width': o.large || 8, ...(o.ligne ? { 'symbol-placement': 'line', 'symbol-spacing': 320 } : {}), ...(o.tri && { 'symbol-sort-key': o.tri }), ...(o.esp && { 'text-letter-spacing': o.esp }), 'text-padding': o.marge ?? 4 }, paint: { 'text-color': o.col || c.texte, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } });

  if (satellite) {
    L.push({ id: 'fond', type: 'background', paint: { 'background-color': '#0b1a26' } }, { id: 'monde', type: 'raster', source: 'monde', paint: { 'raster-fade-duration': 150 } }, { id: 'ign', type: 'raster', source: 'ign', minzoom: 11, paint: { 'raster-fade-duration': 150 } });
    trait('routes', 'transportation', ['all', ligne, cl('motorway', 'trunk', 'primary')], '#ffffff', ex(8, .5, 14, 2, 18, 5), { op: .38, min: 8 });
  } else {
    L.push({ id: 'fond', type: 'background', paint: { 'background-color': c.sol } });
    aplat('zone', 'landuse', cl('residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail'), c.zone, { op: ['interpolate', ['linear'], ['zoom'], 6, .4, 12, .9] });
    aplat('bois', 'landcover', cl('wood'), c.bois); aplat('herbe', 'landcover', cl('grass'), c.herbe); aplat('sable', 'landcover', cl('sand'), c.sable); aplat('glace', 'landcover', cl('ice'), c.glace);
    aplat('parcs', 'park', poly, c.parc, { op: ['interpolate', ['linear'], ['zoom'], 6, .35, 11, .55] }); aplat('jardins', 'landcover', ['match', ['get', 'subclass'], ['park', 'garden', 'golf_course', 'recreation_ground'], true, false], c.parc);
    aplat('sport', 'landuse', cl('pitch', 'track', 'playground', 'stadium', 'cemetery'), c.herbe); aplat('sante', 'landuse', cl('hospital'), c.sante); aplat('ecole', 'landuse', cl('school', 'university', 'college', 'kindergarten'), c.ecole);
    trait('rivieres', 'waterway', ['!=', ['get', 'brunnel'], 'tunnel'], c.eau, ex(8, ['match', ['get', 'class'], 'river', 1, .3], 14, ['match', ['get', 'class'], 'river', 4, 1.4], 18, ['match', ['get', 'class'], 'river', 12, 5]));
    aplat('eau', 'water', ['!=', ['get', 'brunnel'], 'tunnel'], c.eau); aplat('aero', 'aeroway', poly, c.piste, { min: 11 }); trait('pistes', 'aeroway', ligne, c.piste, ex(11, 1.5, 17, 30), { min: 11 });
    aplat('bati', 'building', null, c.bati, { min: 14, bord: c.batiB });
    const R = [['chemins', cl('path', 'track', 'pedestrian'), c.chemin, null, [14, .7, 18, 3], 14], ['service', cl('service'), c.route, c.routeB, [14, .8, 18, 7], 14], ['rues', cl('minor', 'busway'), c.route, c.routeB, [12, .5, 14, 2.6, 18, 16], 12], ['secondaires', cl('secondary', 'tertiary'), c.route, c.routeB, [9, .5, 12, 2, 14, 4.5, 18, 22], 9], ['principales', cl('primary', 'trunk'), c.prim, c.primB, [6, .5, 10, 1.6, 14, 6, 18, 26], 6], ['autoroutes', cl('motorway'), c.auto, c.autoB, [5, .7, 9, 2, 14, 7, 18, 28], 5]];
    const surf = ['all', ligne, ['!=', ['get', 'brunnel'], 'tunnel']], plus = (p, d) => p.map((x, i) => i % 2 ? x + d * Math.min(1, x / 1.5) : x);
    trait('tunnels', 'transportation', ['all', ligne, ['==', ['get', 'brunnel'], 'tunnel'], cl('minor', 'secondary', 'tertiary', 'primary', 'trunk', 'motorway')], c.routeB, ex(10, .5, 14, 3, 18, 14), { min: 12, op: .5, tirets: [2, 1.5], bout: 'butt' });
    trait('rails', 'transportation', ['all', surf, cl('rail', 'transit')], c.rail, ex(10, .5, 14, 1.4, 18, 3), { min: 10, bout: 'butt' });
    for (const [n, f, , b, w, min] of R) if (b) trait(n + '-bord', 'transportation', ['all', surf, f], b, ex(...plus(w, 1.6)), { min: min + 1.5 });
    for (const [n, f, col, , w, min] of R) trait(n, 'transportation', ['all', surf, f], col, ex(...w), { min, ...(n === 'chemins' && { tirets: [2, 1.2], bout: 'butt' }) });
  }
  trait('regions', 'boundary', ['all', ['>=', ['get', 'admin_level'], 3], ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], c.front, ex(4, .5, 10, 1.2), { min: 4, tirets: [3, 2], op: .6, bout: 'butt' });
  trait('pays', 'boundary', ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], c.front, ex(1, .6, 6, 1.4, 12, 3));

  texte('t-cours', 'waterway', ligne, 12, { min: 13, ligne: 1, police: 'Noto Sans Italic', col: c.eauT }); texte('t-eau', 'water_name', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], ['interpolate', ['linear'], ['zoom'], 2, 11, 8, 14], { police: 'Noto Sans Italic', col: c.eauT, large: 6 });
  texte('t-rues', 'transportation_name', cl('minor', 'service', 'secondary', 'tertiary', 'primary', 'trunk', 'pedestrian'), ['interpolate', ['linear'], ['zoom'], 13, 10.5, 17, 13], { min: 13, ligne: 1, col: c.texte2 });
  texte('t-lieux', 'poi', ['all', ['has', 'name'], ['<=', ['get', 'rank'], ['step', ['zoom'], 3, 16, 12, 17, 40]], cl('attraction', 'castle', 'museum', 'park', 'garden', 'stadium', 'beach', 'monument', 'zoo', 'place_of_worship', 'town_hall', 'college', 'railway', 'hospital', 'theatre', 'art_gallery', 'campsite', 'harbor')], 11.5, { min: 14, col: ['match', ['get', 'class'], ['park', 'garden', 'zoo', 'campsite'], c.parcT, c.texte2], tri: ['get', 'rank'], marge: 10 });
  texte('t-sommets', 'mountain_peak', ['has', 'name'], 11.5, { min: 11, col: c.texte2, champ: ['concat', '▲ ', nomL, ['case', ['has', 'ele'], ['concat', '\n', ['to-string', ['get', 'ele']], ' m'], '']], tri: ['get', 'rank'] });
  texte('t-aero', 'aerodrome_label', ['has', 'iata'], 12, { min: 10, col: c.texte2 });
  const tri = ['get', 'rank']; texte('t-quartiers', 'place', cl('suburb', 'neighbourhood', 'quarter', 'hamlet', 'isolated_dwelling', 'island'), ['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 13], { min: 11.5, col: c.texte2, tri });
  texte('t-villages', 'place', cl('village'), ['interpolate', ['linear'], ['zoom'], 9, 11, 14, 16], { min: 9.5, tri }); texte('t-bourgs', 'place', cl('town'), ['interpolate', ['linear'], ['zoom'], 7, 11, 14, 19], { min: 7, tri });
  texte('t-etats', 'place', cl('state', 'province'), 11.5, { min: 5, max: 8, col: c.texte2, tri }); texte('t-villes', 'place', cl('city'), ['interpolate', ['linear'], ['zoom'], 3, ['step', tri, 13, 4, 12, 8, 11], 11, ['step', tri, 22, 8, 18]], { min: 3, max: 15, police: 'Noto Sans Bold', tri });
  texte('t-pays', 'place', cl('country'), ['interpolate', ['linear'], ['zoom'], 1, 11, 5, ['step', tri, 18, 3, 14]], { max: 8, police: 'Noto Sans Bold', col: c.texte2, tri, large: 6 });
  return {
    version: 8, glyphs: tuiles.glyphes, layers: L,
    sources: { omt: { type: 'vector', url: tuiles.plan }, ...(satellite && {
      monde: { type: 'raster', tileSize: 256, maxzoom: 14, tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'], attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> par EOX (Copernicus 2020)' },
      ign: { type: 'raster', tileSize: 256, minzoom: 11, maxzoom: 19, bounds: [-5.3, 41.3, 9.7, 51.1], tiles: ['https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM_0_19&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'], attribution: '© IGN' },
    }) },
  };
}
