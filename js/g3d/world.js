// Monde 3D low-poly façon Megabonk : sol à facettes colorées + texture pixel, chemins, rivières, lacs gelés,
// brume, failles du Néant, décor instancié (arbres, rochers, buissons, tours…), touffes d'herbe et fleurs,
// collines au-delà du bord de la carte, particules d'ambiance. Plan du monde (thème, tracés) : layout.js.
import { THREE, S, TAU, Build, G, T, lowpoly, col, shade, clamp, TX, billboardGeo, flatGeo, ADD, Pool } from './kit.js';
import { HALF } from '../data.js';
import { rng } from '../pixel.js';
import { THEMES, makeFeatures, onFeature } from './layout.js';
import { groundMat, paveTex, cloudy, waterMat, pondMat, windy, WIND } from './nature.js';

// ambiance 3D par thème : fond/brouillard, ciel et sol de la lumière d'ambiance, soleil, reflet de bord des
// personnages (rim, rimW) ; t = couleurs du thème (layout.js) remplacées en 3D (sol un peu plus profond et moins saturé
// que les personnages, chemins plus sobres : héros et monstres ressortent mieux, comme sur le concept)
export const LOOK = {
  lane:   { fog: '#a4dcf8', fogK: 1, sky: '#fff4dc', grd: '#40602a', hemi: 1.42, sun: '#fff0d0', sunI: 2.2, edge: '#3e6a2c', hill: '#4a8a34', rim: '#fff2d8', rimW: 0.4,
    t: { g0: '#55a338', g1: '#478f30', g2: '#6db348', tuft: '#3e8a2c', tuft2: '#86cc58', pave: ['#cbb88c', '#e4d4ac', '#9a845e', '#836c4a'] } },
  jungle: { fog: '#5eae84', fogK: 0.9, sky: '#f0ffe0', grd: '#24401c', hemi: 1.6, sun: '#ffe8b0', sunI: 1.9, edge: '#1e4a1a', hill: '#2e6a28', rim: '#f4ffd8', rimW: 0.4,
    t: { g0: '#3f8c34', g1: '#347a2c', g2: '#54a242', tuft: '#286a22', tuft2: '#6cbc4e' } },
  river:  { fog: '#a4e0fc', fogK: 1, sky: '#f4fbff', grd: '#40705a', hemi: 1.5, sun: '#fff4dc', sunI: 2.2, edge: '#3a7050', hill: '#5a9a48', rim: '#f0fbff', rimW: 0.4,
    t: { g0: '#64b049', g1: '#58a040', g2: '#7cc25c', tuft: '#428a32', tuft2: '#9cd876', pave: ['#bab3a2', '#d6cfbd', '#8a8370', '#746d5c'] } },
  ice:    { fog: '#b8d2f0', fogK: 0.95, sky: '#ffffff', grd: '#6a88b0', hemi: 1.38, sun: '#fff6ea', sunI: 1.7, edge: '#8aa8c8', hill: '#c4d6ec', rim: '#ffffff', rimW: 0.55, rimD: 0.5,
    t: { g0: '#bccfe6', g1: '#aabfda', g2: '#d2e0f2', tuft: '#8eaacb', tuft2: '#e6f0fc', pave: ['#94aac4', '#bfd2e8', '#66809e', '#546e8e'] } },
  shadow: { fog: '#1c3834', fogK: 0.7, sky: '#9affe0', grd: '#14261f', hemi: 1.2, sun: '#b8d8ff', sunI: 0.95, edge: '#18302a', hill: '#22403a', dark: 1, rim: '#a8fff0', rimW: 0.6, rimD: 0.1 },
  void:   { fog: '#200e34', fogK: 0.7, sky: '#e0a8ff', grd: '#1a0a2a', hemi: 1.15, sun: '#ffb8f0', sunI: 1.0, edge: '#1a0c2a', hill: '#2a1640', dark: 1, rim: '#ffc8ff', rimW: 0.6, rimD: 0.12,
    t: { g0: '#2e1a4a', g1: '#26143e', g2: '#3c245e' } },
};

const PCELL = 256, EDGE = 640; // décor par cellules de 256 px ; collines jusqu'à 640 px au-delà du bord
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash2(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// hauteur du sol (unités 3D) : plat dans l'arène de jeu, collines au-delà du bord
export function heightAt(x, y) {
  const e = Math.max(Math.abs(x), Math.abs(y)) - HALF + 40;
  if (e <= 0) return 0;
  return smooth(0, 300, e) * (2.2 + vnoise(x * 0.004, y * 0.004) * 3.2) + smooth(250, EDGE, e) * 3;
}

// touffe d'herbe légère : 5 brins triangulaires à deux faces, base sombre → pointe claire (couleurs par sommet)
function tuftGeo(c0, c1, n = 5) {
  const P = [], C = [], a0 = col(c0), a1 = col(c1);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + 0.4, h = 0.6 + (i % 3) * 0.22, w = 0.12, ca = Math.cos(a), sa = Math.sin(a);
    const v = [[ca * 0.1 + sa * w, 0, sa * 0.1 - ca * w], [ca * 0.1 - sa * w, 0, sa * 0.1 + ca * w], [ca * 0.34, h, sa * 0.34]];
    for (const tri of [[0, 1, 2], [1, 0, 2]]) for (const k of tri) { P.push(...v[k]); const c = k === 2 ? a1 : a0; C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  // normales vers le haut : l'herbe prend la même lumière que le sol, sans facettes sombres
  const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.computeBoundingSphere();
  return g;
}

// ---------- Décor (modèles low-poly) ----------
const PROP = {
  tree(b, T0, r) {
    const L = T0.leaf, tk = T0.trunk;
    switch (T0.tree) {
      case 'pine':
        b.add(G.cyl(0.18, 0.26, 1.2, 5), tk, T(0, 0.6, 0));
        for (let i = 0; i < 3; i++) { const y = 1.1 + i * 1.05, w = 1.45 - i * 0.36; b.add(G.cone(w, 1.6, 7), i & 1 ? L[0] : L[1], T(0, y + 0.7, 0, 1, 1, 1, 0, r() * 2), 0.08); b.add(G.cone(w * 0.62, 0.7, 7), '#ffffff', T(0, y + 1.2, 0, 1, 1, 1, 0, r() * 2), 0.04); }
        return 4.6;
      case 'dead': {
        b.add(G.cyl(0.14, 0.32, 2.6, 5), tk, T(0, 1.3, 0, 1, 1, 1, 0.08, 0, 0.06));
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), y = 1.6 + i * 0.35; b.add(G.cyl(0.05, 0.11, 1.2, 4), tk, T(Math.cos(a) * 0.45, y + 0.3, Math.sin(a) * 0.45, 1, 1, 1, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)); }
        b.add(G.ico(0.35, 0), L[0], T(0.1, 2.7, 0.1), 0.1, 0.2);
        return 3.2;
      }
      case 'crystal':
        b.add(G.cyl(0.16, 0.3, 1.6, 5), tk, T(0, 0.8, 0));
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + r() * 0.5; b.add(G.oct(0.5), i % 2 ? L[0] : L[2], T(Math.cos(a) * 0.55, 2.0 + r() * 0.6, Math.sin(a) * 0.55, 0.7, 2.0, 0.7, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4), 0.12); }
        b.add(G.oct(0.6), L[2], T(0, 2.8, 0, 0.8, 2.2, 0.8), 0.08);
        return 3.8;
      case 'palm': {
        let x = 0, y = 0;
        for (let i = 0; i < 5; i++) { b.add(G.cyl(0.17, 0.22, 0.75, 6), i % 2 ? tk : shade(tk, -0.15), T(x, y + 0.37, 0, 1, 1, 1, 0, 0, -0.12)); x += 0.1; y += 0.72; }
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r() * 0.3; b.add(G.box(1.7, 0.08, 0.5), i % 2 ? L[0] : L[1], T(x + Math.cos(a) * 0.75, y - 0.1, Math.sin(a) * 0.75, 1, 1, 1, 0, -a, -0.45)); }
        b.add(G.ico(0.18, 0), '#7a5a2a', T(x + 0.15, y - 0.25, 0.1)); b.add(G.ico(0.18, 0), '#7a5a2a', T(x - 0.1, y - 0.28, -0.12));
        return 4.2;
      }
      case 'jungle':
        b.add(G.cyl(0.22, 0.4, 2.4, 6), tk, T(0, 1.2, 0));
        b.add(G.ico(1.5, 0), L[1], T(0, 2.8, 0, 1.2, 0.7, 1.2), 0.1, 0.12);
        b.add(G.ico(1.15, 0), L[0], T(0.5, 3.4, 0.3, 1, 0.75, 1), 0.1, 0.12);
        b.add(G.ico(0.9, 0), L[2], T(-0.4, 3.75, -0.2, 1, 0.8, 1), 0.1, 0.12);
        for (let i = 0; i < 3; i++) b.add(G.box(0.06, 1.1, 0.06), L[1], T(-0.9 + i * 0.8, 2.2, 0.8));
        return 4.4;
      default: // arbre rond et touffu
        b.add(G.cyl(0.2, 0.32, 1.5, 6), tk, T(0, 0.75, 0));
        b.add(G.ico(1.2, 1), L[1], T(0, 2.2, 0, 1.1, 0.95, 1.1), 0.1, 0.1);
        b.add(G.ico(0.95, 1), L[0], T(0.45, 2.75, 0.25), 0.1, 0.1);
        b.add(G.ico(0.8, 1), L[2], T(-0.35, 3.05, -0.1), 0.1, 0.1);
        return 3.8;
    }
  },
  bush(b, T0, r) {
    const L = T0.leaf;
    b.add(G.ico(0.7, 0), L[1], T(0, 0.45, 0, 1.2, 0.8, 1.1), 0.1, 0.15);
    b.add(G.ico(0.55, 0), L[0], T(0.45, 0.55, 0.2), 0.1, 0.15);
    b.add(G.ico(0.45, 0), L[2], T(-0.35, 0.7, -0.1), 0.1, 0.15);
    if (T0.flowers && r() < 0.7) for (let i = 0; i < 4; i++) b.add(G.oct(0.12), T0.flowers[i % T0.flowers.length], T(Math.cos(i * 1.6) * 0.6, 0.95 + r() * 0.2, Math.sin(i * 1.6) * 0.5));
    return 1.2;
  },
  rock(b, T0, r) {
    const R = T0.rock;
    b.add(G.dode(0.75), R[0], T(0, 0.45, 0, 1.25, 0.8, 1.05), 0.1, 0.16);
    if (r() < 0.6) b.add(G.dode(0.42), R[1], T(0.75, 0.25, 0.3, 1, 0.8, 1), 0.1, 0.18);
    b.add(G.dode(0.45), T0.moss, T(-0.05, 0.92, 0, 1.4, 0.35, 1.1), 0.08, 0.1);
    return 1.1;
  },
  tower(b, T0) {
    const st = T0.border, R = T0.roof;
    b.add(G.cyl(0.95, 1.1, 3.2, 8), st[0], T(0, 1.6, 0), 0.08);
    b.add(G.cyl(1.15, 1.15, 0.35, 8), st[1], T(0, 3.3, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(G.box(0.36, 0.4, 0.36), st[1], T(Math.cos(a) * 1.0, 3.65, Math.sin(a) * 1.0, 1, 1, 1, 0, -a)); }
    b.add(G.cone(1.25, 1.7, 8), R[0], T(0, 4.5, 0), 0.06);
    b.add(G.box(0.4, 0.6, 0.1), '#2a1a10', T(0, 0.3, 1.05));
    b.add(G.box(0.25, 0.35, 0.1), '#ffd54a', T(0, 2.2, 1.0));
    b.add(G.cyl(0.04, 0.04, 1.2, 4), '#6a4a2a', T(0, 5.7, 0));
    b.add(G.box(0.7, 0.42, 0.04), T0.flag, T(0.37, 6.05, 0));
    return 6.2;
  },
  banner(b, T0) {
    b.add(G.cyl(0.07, 0.09, 3, 5), '#6a4a2a', T(0, 1.5, 0));
    b.add(G.oct(0.14), '#ffd54a', T(0, 3.1, 0));
    b.add(G.box(1.1, 0.08, 0.08), '#6a4a2a', T(0, 2.85, 0));
    b.add(G.box(0.95, 1.5, 0.05), T0.flag, T(0, 2.05, 0.05));
    b.add(G.cone(0.48, 0.4, 3), T0.flag, T(0, 1.15, 0.05, 1, 1, 0.12, Math.PI));
    b.add(G.box(0.4, 0.4, 0.06), '#ffd54a', T(0, 2.25, 0.09, 1, 1, 1, 0, 0, Math.PI / 4));
    b.add(G.box(0.5, 0.25, 0.5), T0.border[0], T(0, 0.12, 0));
    return 3.2;
  },
  mushroom(b, T0, r) {
    for (let i = 0; i < 2; i++) {
      const x = i ? 0.55 : 0, s = i ? 0.6 : 1;
      b.add(G.cyl(0.18 * s, 0.24 * s, 0.9 * s, 6), '#f4ead8', T(x, 0.45 * s, i * 0.3));
      b.add(G.sph(0.65 * s, 7, 3), '#e84a3a', T(x, 0.9 * s, i * 0.3, 1, 0.7, 1), 0.06);
      for (let k = 0; k < 4; k++) { const a = k * 1.7 + r(); b.add(G.ico(0.09 * s, 0), '#ffffff', T(x + Math.cos(a) * 0.38 * s, 1.18 * s, i * 0.3 + Math.sin(a) * 0.38 * s)); }
    }
    return 1.4;
  },
  reeds(b, T0, r) {
    for (let i = 0; i < 7; i++) { const a = r() * TAU, d = r() * 0.5, h = 1.1 + r() * 0.9; b.add(G.cone(0.07, h, 4), i % 3 ? T0.leaf[0] : T0.leaf[1], T(Math.cos(a) * d, h / 2, Math.sin(a) * d, 1, 1, 1, (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)); if (i % 3 === 0) b.add(G.cyl(0.08, 0.08, 0.3, 5), '#7a4a2a', T(Math.cos(a) * d, h * 0.8, Math.sin(a) * d)); }
    return 1.6;
  },
  icecrystal(b, T0, r) {
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); b.add(G.oct(0.45), i % 2 ? '#a8e0fa' : '#e0f6ff', T(Math.cos(a) * 0.35 * (i > 0), 0.7 + (i ? 0 : 0.3), Math.sin(a) * 0.35 * (i > 0), 0.6, i ? 1.6 : 2.4, 0.6, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35), 0.1); }
    b.add(G.dode(0.4), '#b8cce4', T(0, 0.1, 0, 1.4, 0.5, 1.4));
    return 2;
  },
  grave(b, T0, r) {
    const R = T0.rock;
    if (r() < 0.5) { b.add(G.box(0.85, 1.1, 0.25), R[0], T(0, 0.55, 0, 1, 1, 1, 0, 0, (r() - 0.5) * 0.2)); b.add(G.cyl(0.42, 0.42, 0.25, 8, 1), R[0], T(0, 1.1, 0, 1, 1, 1, Math.PI / 2)); }
    else { b.add(G.box(0.22, 1.4, 0.2), R[1], T(0, 0.7, 0)); b.add(G.box(0.9, 0.22, 0.2), R[1], T(0, 1.05, 0)); }
    b.add(G.box(1.0, 0.12, 1.4), shade(T0.g0, -0.25), T(0, 0.05, 0.5));
    return 1.4;
  },
  lantern(b) {
    b.add(G.cyl(0.07, 0.1, 2.2, 5), '#3a3a44', T(0, 1.1, 0));
    b.add(G.box(0.7, 0.07, 0.07), '#3a3a44', T(0.3, 2.15, 0));
    b.add(G.box(0.36, 0.45, 0.36), '#c8ffd8', T(0.6, 1.8, 0));
    b.add(G.cone(0.3, 0.25, 4), '#2a2a34', T(0.6, 2.15, 0, 1, 1, 1, 0, Math.PI / 4));
    return 2.4;
  },
  tentacle(b, T0, r) {
    const L = T0.leaf, bend = (r() - 0.5) * 0.8;
    let x = 0, y = 0, a = 0;
    for (let i = 0; i < 7; i++) { const s = 0.42 - i * 0.05; b.add(G.ico(s, 0), i % 2 ? L[0] : L[1], T(x, y + s, 0)); a += 0.22 + bend * 0.2; x += Math.sin(a) * 0.4; y += Math.cos(a) * 0.48; if (i < 5) b.add(G.ico(0.08, 0), L[2], T(x + 0.25, y, 0.15)); }
    return 3.2;
  },
  vcrystal(b, T0, r) {
    const L = T0.leaf;
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + r(); b.add(G.oct(0.55), i % 2 ? L[0] : L[2], T(Math.cos(a) * 0.4 * (i > 0), 0.9 + (i ? 0 : 0.5), Math.sin(a) * 0.4 * (i > 0), 0.55, i ? 1.7 : 2.6, 0.55, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45), 0.12); }
    b.add(G.dode(0.5), T0.rock[1], T(0, 0.1, 0, 1.4, 0.5, 1.4));
    return 2.6;
  },
  // ---- petit décor du terrain de jeu (3D seulement) : bas, ne cache jamais les monstres ----
  stump(b, T0, r) {
    const tk = T0.trunk;
    b.add(G.cyl(0.42, 0.52, 0.55, 7), tk, T(0, 0.27, 0), 0.08);
    b.add(G.cyl(0.4, 0.4, 0.04, 7), shade(tk, 0.45), T(0, 0.56, 0));
    b.add(G.cyl(0.22, 0.22, 0.05, 7), shade(tk, 0.25), T(0, 0.58, 0));
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); b.add(G.box(0.5, 0.16, 0.18), shade(tk, -0.1), T(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5, 1, 1, 1, 0, -a, 0)); }
    if (r() < 0.6) b.add(G.ico(0.18, 0), T0.moss, T(0.2, 0.6, 0.1, 1.3, 0.5, 1));
    return 0.7;
  },
  log(b, T0, r) {
    const tk = T0.trunk;
    b.add(G.cyl(0.3, 0.3, 2.0, 7), tk, T(0, 0.3, 0, 1, 1, 1, 0, 0, Math.PI / 2), 0.08);
    for (const s of [-1, 1]) b.add(G.cyl(0.27, 0.27, 0.04, 7), shade(tk, 0.45), T(s * 1.01, 0.3, 0, 1, 1, 1, 0, 0, Math.PI / 2));
    b.add(G.box(0.12, 0.35, 0.1), tk, T(0.3, 0.6, 0.05, 1, 1, 1, 0, 0, 0.5));
    b.add(G.ico(0.22, 0), T0.moss, T(-0.4, 0.55, 0, 1.6, 0.45, 1.1), 0.1);
    return 0.6;
  },
  flowerbed(b, T0, r) {
    const F = T0.flowers || ['#ffffff'];
    for (let i = 0; i < 5; i++) { const a = r() * TAU, d = r() * 0.6; b.add(G.cone(0.22, 0.42, 3), i % 2 ? T0.tuft : T0.tuft2, T(Math.cos(a) * d, 0.2, Math.sin(a) * d, 1, 1, 1, 0, a, 0), 0.1); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = 0.15 + r() * 0.7; b.add(G.oct(0.13), F[i % F.length], T(Math.cos(a) * d, 0.32 + r() * 0.15, Math.sin(a) * d, 1, 0.6, 1)); }
    return 0.4;
  },
  pebbles(b, T0, r) {
    const R = T0.rock;
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), d = i ? 0.45 + r() * 0.3 : 0, s = i ? 0.22 + r() * 0.12 : 0.42; b.add(G.dode(s), R[i % 2], T(Math.cos(a) * d, s * 0.5, Math.sin(a) * d, 1.2, 0.75, 1), 0.1, 0.16); }
    return 0.5;
  },
  fence(b, T0, r) {
    const w = '#9a6a3a', d = '#6a4424';
    for (let i = -1; i <= 1; i++) { b.add(G.box(0.16, 0.95, 0.16), d, T(i * 0.9, 0.47, 0, 1, 1, 1, 0, 0, (r() - 0.5) * 0.12)); b.add(G.cone(0.12, 0.16, 4), d, T(i * 0.9, 1.0, 0, 1, 1, 1, 0, Math.PI / 4)); }
    for (const y of [0.35, 0.7]) b.add(G.box(1.95, 0.12, 0.08), w, T(0, y, 0.09, 1, 1, 1, 0, 0, (r() - 0.5) * 0.08));
    return 1;
  },
  ferns(b, T0, r) {
    const L = T0.leaf;
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r() * 0.3; b.add(G.box(1.05, 0.05, 0.3), i % 2 ? L[0] : L[2], T(Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45, 1, 1, 1, 0, -a, -0.45), 0.1); }
    b.add(G.ico(0.18, 0), L[1], T(0, 0.15, 0));
    return 0.6;
  },
  bones(b, T0, r) {
    const c = '#e8e0d0';
    b.add(G.ico(0.26, 1), c, T(0, 0.22, 0, 1, 0.9, 1.1));
    for (const s of [-1, 1]) b.add(G.box(0.08, 0.08, 0.04), '#1a1418', T(s * 0.1, 0.26, 0.26));
    for (let i = 0; i < 4; i++) { const a = r() * TAU; b.add(G.box(0.55, 0.07, 0.07), c, T(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45, 1, 1, 1, 0, -a, 0)); }
    b.add(G.box(1.2, 0.08, 1.0), shade(T0.g0, -0.3), T(0, 0.02, 0.1));
    return 0.5;
  },
  shardlet(b, T0, r) {
    const C = T0.ice ? ['#a8e0fa', '#e0f6ff', '#ffffff'] : T0.leaf;
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); b.add(G.oct(0.32), C[i % C.length], T(Math.cos(a) * 0.25 * (i > 0), 0.4 + (i ? 0 : 0.15), Math.sin(a) * 0.25 * (i > 0), 0.55, i ? 1.3 : 1.9, 0.55, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4), 0.12); }
    b.add(G.dode(0.3), T0.rock[1], T(0, 0.05, 0, 1.3, 0.45, 1.3));
    return 1;
  },
  snowpile(b, T0, r) {
    b.add(G.ico(0.55, 1), '#e8f0fa', T(0, 0.12, 0, 1.4, 0.45, 1.1), 0.06);
    b.add(G.ico(0.35, 1), '#eef6ff', T(0.5, 0.1, 0.2, 1.2, 0.5, 1), 0.04);
    if (r() < 0.6) b.add(G.box(0.07, 0.6, 0.07), T0.trunk, T(-0.2, 0.35, 0, 1, 1, 1, 0.2, 0, 0.3));
    return 0.4;
  },
};
// petit décor par thème (3D) : [sorte, poids]
const DECO = {
  lane: [['stump', 1], ['log', 0.6], ['flowerbed', 1.6], ['pebbles', 1.2], ['fence', 0.6], ['bush', 0.5]],
  jungle: [['ferns', 2], ['stump', 0.8], ['log', 0.8], ['flowerbed', 1], ['mushroom', 0.8], ['pebbles', 0.6]],
  river: [['flowerbed', 1.4], ['pebbles', 1.4], ['log', 0.6], ['fence', 0.5], ['stump', 0.6], ['reeds', 0.6]],
  ice: [['snowpile', 0.8], ['pebbles', 1.3], ['stump', 0.7], ['shardlet', 1]],
  shadow: [['bones', 1.4], ['stump', 1], ['pebbles', 1], ['log', 0.6], ['ferns', 0.5]],
  void: [['shardlet', 1.6], ['pebbles', 1.2], ['bones', 0.4]],
};
const PROP_LIGHT = { lantern: [0.6, 1.8, 0, '#a8ffc8', 3.2], vcrystal: [0, 1.4, 0, '#d070ff', 4], tree_crystal: [0, 2.6, 0, '#c070ff', 4.5] };

// ---------- Monde ----------
// ---------- Décor qui laisse voir le héros ----------
// Matériau du grand décor (arbres, rochers, tours…) : les parties hautes placées DEVANT le héros (plus près de la caméra)
// et autour de lui à l'écran deviennent transparentes en pointillés (sans tri, sans coût). On voit le héros et les monstres
// qui l'entourent au lieu d'une cime d'arbre. SEE.v = (x, y du héros en pixels du tampon WebGL — bas = 0 —, rayon en
// pixels, profondeur du héros vue de la caméra) ; rayon 0 = effet coupé. Mis à jour à chaque image par le rendu.
export const SEE = { v: new THREE.Vector4(0, 0, 0, 0) };
const SEE_H = 0.55; // hauteur au-dessus du pied du décor à partir de laquelle il s'efface (souches, cailloux : jamais)
function seeMat() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uSee = { value: SEE.v };
    sh.vertexShader = 'varying float vSeeY;\nvarying float vSeeZ;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 seeW = vec4(transformed, 1.0), seeB = vec4(0.0, 0.0, 0.0, 1.0);
      #ifdef USE_INSTANCING
        seeW = instanceMatrix * seeW; seeB = instanceMatrix * seeB;
      #endif
      vSeeY = (modelMatrix * seeW).y - (modelMatrix * seeB).y;
      vSeeZ = -mvPosition.z;`);
    sh.fragmentShader = `uniform vec4 uSee;\nvarying float vSeeY;\nvarying float vSeeZ;\n` + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uSee.z > 0.0 && vSeeY > ${SEE_H.toFixed(2)} && vSeeZ < uSee.w) {
        float sd = length(gl_FragCoord.xy - uSee.xy) / uSee.z;
        if (sd < 1.0) {
          float hide = (1.0 - smoothstep(0.5, 1.0, sd)) * 0.8;
          float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
          if (n < hide) discard;
        }
      }`);
  };
  m.customProgramCacheKey = () => 'see-through-1';
  return m;
}

export class World3D {
  constructor(scene, zone, avoid = [], { banner = null } = {}) {
    this.zone = zone;
    this.L = LOOK[zone.bg] || LOOK.lane;
    this.T = { ...(THEMES[zone.bg] || THEMES.lane), ...(this.L.t || {}) };
    this.group = new THREE.Group();
    scene.add(this.group);
    this.features = banner || makeFeatures(zone.bg, rng('w2d' + zone.id));
    this.avoid = avoid;
    this.mats = [];
    this.t = 0;
    this.lights = [];
    this.lim = banner ? banner.lim : HALF + EDGE;
    this.buildGround();
    this.buildFeatures();
    this.buildProps(banner);
    this.buildDetails();
    if (!banner) this.buildAmbient();
    else this.refresh(banner.cx, banner.cy, banner.wx, banner.up, banner.down);
  }

  onFeature(x, y, pad = 0) { return onFeature(this.features, x, y, pad); }

  // sol : grande grille à facettes, couleurs de l'herbe nuancées par un bruit, collines au-delà du bord
  buildGround() {
    const T0 = this.T, L = this.L, lim = this.lim, step = 64, n = Math.ceil(lim * 2 / step);
    const g = new THREE.PlaneGeometry(n * step * S, n * step * S, n, n);
    g.rotateX(-Math.PI / 2);
    const P = g.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i] / S, y = P[i + 2] / S;
      const inside = Math.max(Math.abs(x), Math.abs(y)) < HALF - 60;
      if (!inside) P[i + 1] = heightAt(x, y);
      else { P[i] += (hash2(x, y) - 0.5) * 0.5; P[i + 2] += (hash2(y, x) - 0.5) * 0.5; } // facettes irrégulières
    }
    // couleurs par sommet, en dégradé continu : plus de carrés visibles
    const C = new Float32Array(P.length), c0 = col(T0.g0), c1 = col(T0.g1), c2 = col(T0.g2), ce = col(L.hill), cd = col(shade(T0.g1, -0.22)), tmp = new THREE.Color();
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i] / S, y = P[i + 2] / S, h = P[i + 1], nz = vnoise(x * 0.0045, y * 0.0045), nz2 = vnoise(x * 0.011 + 7, y * 0.011 + 3);
      tmp.copy(c0).lerp(c1, smooth(0.55, 0.3, nz)).lerp(c2, smooth(0.5, 0.72, nz)).lerp(cd, smooth(0.6, 0.85, nz2) * 0.6).lerp(c2, smooth(0.4, 0.15, nz2) * 0.4);
      if (h > 0.05) tmp.lerp(ce, smooth(0, 4, h) * 0.7);
      C[i] = tmp.r; C[i + 1] = tmp.g; C[i + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.computeVertexNormals();
    const mat = groundMat(this.zone.bg);
    this.mats.push(mat); this.ground = new THREE.Mesh(g, mat); this.ground.receiveShadow = true;
    this.group.add(this.ground);
  }

  // ruban le long d'une polyligne (chemins, rivières, failles), UV : u le long, v en travers
  ribbon(pts, w, y, uScale = 4) {
    const pos = [], uv = [], idx = [];
    let d = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l * w / 2, ny = dx / l * w / 2, [x, z] = pts[i];
      if (i) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      pos.push((x + nx) * S, y + heightAt(x + nx, z + ny), (z + ny) * S, (x - nx) * S, y + heightAt(x - nx, z - ny), (z - ny) * S);
      uv.push(d * S / uScale, 0, d * S / uScale, w * S / uScale);
      if (i) { const o = (i - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // polyligne plus dense (virages lisses)
  dense(pts, step = 30) {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  buildFeatures() {
    const T0 = this.T, F = this.features, grp = this.group, bg = this.zone.bg;
    const lam = o => { const m = cloudy(o); this.mats.push(m); return m; };
    const stones = [];
    for (const Ln of F.lines) {
      const pts = this.dense(Ln.pts);
      if (Ln.kind === 'path') {
        const kind = T0.path;
        const edge = new THREE.Mesh(this.ribbon(pts, Ln.w + 18, 0.03), lam({ color: col(shade(T0.pave[3], -0.15)) }));
        const main = new THREE.Mesh(this.ribbon(pts, Ln.w, 0.06, 3.2), lam({ map: paveTex(bg, T0.pave, kind) }));
        edge.renderOrder = -2; main.renderOrder = -1; edge.receiveShadow = main.receiveShadow = true;
        grp.add(edge, main);
        // pierres de bordure
        if (kind !== 'void') for (let i = 0; i < pts.length; i++) if (i % 2 === 0) for (const sd of [-1, 1]) stones.push(this.side(pts, i, (Ln.w / 2 + 8) * sd, kind === 'dirt' ? 0.5 : 0.75));
      } else if (Ln.kind === 'water') {
        // berge de sable humide, puis l'eau (courant, écume et reflets dans le shader)
        const bank = new THREE.Mesh(this.ribbon(pts, Ln.w + 30, 0.035), lam({ color: col(shade(T0.pave[0], -0.12)) }));
        const wm = waterMat(T0.water2, T0.water, T0.foam || '#e8fbff', Ln.w * S, 3); this.mats.push(wm);
        const main = new THREE.Mesh(this.ribbon(pts, Ln.w, 0.07, 3), wm);
        bank.renderOrder = -2; main.renderOrder = -1; bank.receiveShadow = main.receiveShadow = true;
        grp.add(bank, main);
        for (let i = 0; i < pts.length; i++) for (const sd of [-1, 1]) if ((i + (sd > 0)) % 2 === 0) stones.push(this.side(pts, i, (Ln.w / 2 + 14) * sd, 0.9));
      } else if (Ln.kind === 'crack') {
        const m1 = new THREE.MeshBasicMaterial({ color: col(T0.crack), transparent: true, opacity: 0.55, blending: ADD, depthWrite: false });
        const m2 = new THREE.MeshBasicMaterial({ color: col('#ffc0ff').multiplyScalar(2.6) }); // au-delà du blanc : halo
        this.mats.push(m1, m2);
        const glow = new THREE.Mesh(this.ribbon(pts, 34, 0.05), m1), core = new THREE.Mesh(this.ribbon(pts, 9, 0.07), m2);
        grp.add(glow, core); this.crackMat = m1;
      }
    }
    // ponts de bois
    const bb = new Build(11);
    for (const B of F.bridges) {
      const n = Math.max(3, Math.round(B.len / 16)), ca = Math.cos(B.a), sa = Math.sin(B.a), w = B.w * S;
      for (let i = 0; i < n; i++) {
        const k = (i / (n - 1) - 0.5) * B.len, x = (B.x + ca * k) * S, z = (B.y + sa * k) * S, arch = Math.cos((i / (n - 1) - 0.5) * Math.PI) * 0.35;
        bb.add(G.box(0.62, 0.16, w), i % 2 ? '#b07a44' : '#9a6a3a', T(x, 0.22 + arch, z, 1, 1, 1, 0, -B.a));
      }
      for (const sd of [-1, 1]) for (let i = 0; i < n; i += 2) {
        const k = (i / (n - 1) - 0.5) * B.len, ox = -sa * sd * B.w * 0.5, oy = ca * sd * B.w * 0.5, arch = Math.cos((i / (n - 1) - 0.5) * Math.PI) * 0.35;
        bb.add(G.box(0.14, 0.7, 0.14), '#6a4424', T((B.x + ca * k + ox) * S, 0.5 + arch, (B.y + sa * k + oy) * S));
      }
      for (const sd of [-1, 1]) {
        const ox = -sa * sd * B.w * 0.5, oy = ca * sd * B.w * 0.5;
        bb.add(G.box(B.len * S, 0.1, 0.12), '#7a5030', T((B.x + ox) * S, 0.95, (B.y + oy) * S, 1, 1, 1, 0, -B.a));
      }
    }
    if (F.bridges.length) { const br = new THREE.Mesh(bb.geo(), lowpoly()); br.castShadow = br.receiveShadow = true; grp.add(br); }
    // lacs gelés, mares de brume
    for (const b of F.blobs) {
      const g = new THREE.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2);
      const m = b.kind === 'ice' ? pondMat('ice', T0.ice2, T0.ice, '#ffffff') : pondMat('mist', shade(T0.g0, -0.45), shade(T0.g0, -0.15), T0.mist); this.mats.push(m);
      const me = new THREE.Mesh(g, m); me.position.set(b.x * S, 0.07, b.y * S); me.scale.set((b.rx + 14) * S, 1, (b.ry + 14) * S); me.rotation.y = -b.rot; me.renderOrder = -1; me.receiveShadow = true; grp.add(me);
    }
    // pierres des bords (rangées par cellules : seules celles autour de la caméra sont dessinées)
    this.scells = new Map();
    if (stones.length) {
      const R = this.T.border, b = new Build(4);
      b.add(G.ico(0.5, 0), R[0], T(0, 0.15, 0, 1, 0.55, 0.85), 0.12, 0.15);
      b.add(G.ico(0.32, 0), R[1], T(0.1, 0.32, -0.05, 1, 0.5, 0.9), 0.1, 0.1);
      this.stonePool = new Pool(this.group, b.geo(), lowpoly(), stones.length, {}); this.stonePool.mesh.castShadow = false;
      for (const st of stones) {
        const k = Math.floor(st[0] / PCELL) + ',' + Math.floor(st[1] / PCELL);
        let c = this.scells.get(k); if (!c) this.scells.set(k, c = []);
        c.push(st[0] * S, heightAt(st[0], st[1]), st[1] * S, st[3], st[2]);
      }
    }
  }
  side(pts, i, off, s) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = hash2(i, off);
    return [pts[i][0] - dy / l * off + (r - 0.5) * 8, pts[i][1] + dx / l * off + (hash2(off, i) - 0.5) * 8, s * (0.8 + r * 0.5), r * 6];
  }

  // grand décor : cellules de 256 tirées de graines fixes, hors des chemins et loin des points d'intérêt.
  // Tout est généré au départ, mais seules les cellules autour de la caméra remplissent les instances.
  buildProps(banner) {
    const T0 = this.T, kinds = T0.props.map(p => p[0]), tot = T0.props.reduce((s, p) => s + p[1], 0);
    this.pcells = new Map();
    const all = [];
    const cellOf = (x, y) => Math.floor(x / PCELL) + ',' + Math.floor(y / PCELL);
    const push = p => { const k = cellOf(p.x, p.y); let c = this.pcells.get(k); if (!c) this.pcells.set(k, c = []); c.push(p); all.push(p); };
    if (banner) banner.props.forEach(push);
    else {
      const lim = HALF + EDGE - 100;
      for (let gx = Math.floor(-lim / PCELL); gx <= Math.floor(lim / PCELL); gx++) for (let gy = Math.floor(-lim / PCELL); gy <= Math.floor(lim / PCELL); gy++) {
        const r = rng(`p${this.zone.id}:${gx}:${gy}`), cx = gx * PCELL, cy = gy * PCELL;
        const out = Math.max(Math.abs(cx + PCELL / 2), Math.abs(cy + PCELL / 2));
        const edge = out > HALF - 200, far = out > HALF + 100;
        const n = far ? 5 : edge ? 7 : (r() * 3.2) | 0;
        for (let i = 0; i < n; i++) {
          const x = cx + r() * PCELL, y = cy + r() * PCELL, o2 = Math.max(Math.abs(x), Math.abs(y));
          if (o2 > lim) continue;
          if (!edge && Math.hypot(x, y) < 230) continue;
          if (this.avoid.some(a => Math.hypot(a.x - x, a.y - y) < (a.r || 80))) continue;
          let kind = 'tree';
          if (!edge) { let q = r() * tot; for (const [k, w] of T0.props) { q -= w; if (q <= 0) { kind = k; break; } } }
          else if (r() < 0.3) kind = kinds.includes('rock') ? 'rock' : 'tree';
          if (kind !== 'reeds' && this.onFeature(x, y, 16)) continue;
          if (kind === 'reeds' && !this.onFeature(x, y, 30) && r() < 0.7) continue;
          push({ x, y, kind, v: (r() * 3) | 0, s: (0.85 + r() * 0.35) * (edge ? 1.25 : 1) * (far ? 1.2 : 1), a: r() * TAU });
        }
      }
      // petit décor bas du terrain de jeu (souches, rondins, massifs de fleurs, cailloux, barrières…)
      const D = DECO[this.zone.bg] || DECO.lane, dt = D.reduce((s, d) => s + d[1], 0);
      for (let gx = Math.floor(-HALF / PCELL); gx < Math.ceil(HALF / PCELL); gx++) for (let gy = Math.floor(-HALF / PCELL); gy < Math.ceil(HALF / PCELL); gy++) {
        const r = rng(`q${this.zone.id}:${gx}:${gy}`), n = 2 + ((r() * 2.6) | 0);
        for (let i = 0; i < n; i++) {
          const x = (gx + r()) * PCELL, y = (gy + r()) * PCELL;
          let q = r() * dt, kind = D[0][0];
          for (const [k, w] of D) { q -= w; if (q <= 0) { kind = k; break; } }
          const v = (r() * 2) | 0, s = 0.8 + r() * 0.45, a = r() * TAU;
          if (Math.max(Math.abs(x), Math.abs(y)) > HALF - 90 || Math.hypot(x, y) < 210) continue;
          if (kind === 'reeds' ? !this.onFeature(x, y, 40) : this.onFeature(x, y, 14)) continue;
          if (this.avoid.some(o => Math.hypot(o.x - x, o.y - y) < (o.r || 80) * 0.8)) continue;
          push({ x, y, kind, v, s, a, low: 1 });
        }
      }
    }
    this.props = all;
    // un groupe d'instances par sorte et variante
    const count = new Map();
    for (const p of all) count.set(p.kind + p.v, (count.get(p.kind + p.v) || 0) + 1);
    this.propPool = new Map();
    let lights = 0;
    const pm = windy(seeMat(), 0.0045); this.mats.push(pm);
    for (const [key, n] of count) {
      const p0 = all.find(p => p.kind + p.v === key), kind = p0.kind, b = new Build(31 + p0.v * 7), r = rng('prop' + this.zone.id + kind + p0.v);
      const h = PROP[kind](b, T0, r);
      const pool = new Pool(this.group, b.geo(), pm, n);
      pool.h = h; pool.light = PROP_LIGHT[kind === 'tree' ? 'tree_' + T0.tree : kind];
      if (pool.light) lights += n;
      this.propPool.set(key, pool);
    }
    for (const p of all) { p.gy = heightAt(p.x, p.y); p.pool = this.propPool.get(p.kind + p.v); p.h = p.pool.h * p.s; }
    // ombres douces sous le décor
    const sm = new THREE.MeshBasicMaterial({ map: TX.shadow(), color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
    this.mats.push(sm); this.blobMat = sm;
    this.shadowPool = new Pool(this.group, flatGeo(), sm, Math.max(1, all.length), { order: -1 });
    // halos des lanternes et cristaux
    if (lights) {
      const gm = new THREE.MeshBasicMaterial({ map: TX.glow(), transparent: true, blending: ADD, depthWrite: false, fog: false });
      this.mats.push(gm);
      this.glowPool = new Pool(this.group, billboardGeo(), gm, lights, { color: true, order: 5 });
    }
  }

  // petits détails d'une cellule (touffes, fleurs, cailloux…), générés à la demande
  detailCell(gx, gy) {
    const k = gx + ',' + gy;
    let c = this.dcells.get(k);
    if (c) return c;
    c = [];
    const r = rng(`d${this.zone.id}:${gx}:${gy}`), D = this.dtypes;
    for (let t = 0; t < D.length; t++) {
      const d = D[t], n = Math.floor(d.n + r());
      for (let i = 0; i < n; i++) {
        const x = (gx + r()) * PCELL, y = (gy + r()) * PCELL, s = d.s[0] + r() * (d.s[1] - d.s[0]), a = r() * TAU;
        if (Math.max(Math.abs(x), Math.abs(y)) > HALF + 160) continue;
        if (d.free && this.onFeature(x, y, 4)) continue;
        c.push(t, x * S, heightAt(x, y), y * S, a, s);
      }
    }
    // taches de sol (herbe plus sombre ou plus claire, terre) : -1, x, y, z, couleur, rayon
    if (this.patchPool) for (let i = 0; i < 3; i++) {
      const x = (gx + r()) * PCELL, y = (gy + r()) * PCELL, ci = (r() * this.patchC.length) | 0, R = 45 + r() * 70;
      if (Math.max(Math.abs(x), Math.abs(y)) > HALF + 100 || this.onFeature(x, y, 0)) continue;
      c.push(-1, x * S, 0.03 + heightAt(x, y), y * S, ci, R * S);
    }
    this.dcells.set(k, c);
    return c;
  }

  buildDetails() {
    const T0 = this.T, bg = this.zone.bg, D = this.dtypes = [];
    this.dcells = new Map();
    const add = (b, perCell, free = true, s = [0.8, 1.3]) => D.push({ g: b.geo(), n: perCell, free, s });
    // touffes d'herbe (ou neige)
    const tuft = new Build(5);
    if (bg === 'ice') { tuft.add(G.ico(0.32, 0), '#ffffff', T(0, 0.05, 0, 1.4, 0.45, 1.1), 0.05); tuft.add(G.ico(0.2, 0), '#e4f0fa', T(0.3, 0.04, 0.1, 1.2, 0.5, 1)); }
    if (bg === 'ice') add(tuft, 11, true, [0.5, 1.1]); // petites congères, pas un tapis de cailloux blancs
    else D.push({ g: tuftGeo(T0.tuft, shade(T0.tuft2, 0.1)), n: 30, free: true, s: [0.8, 1.3] }); // brins légers (10 triangles)
    D[0].k = 0.5; // mode allégé : une touffe sur deux
    // fleurs
    const fl = T0.flowers || [];
    for (let v = 0; v < Math.min(3, fl.length); v++) {
      const b = new Build(8 + v);
      b.add(new THREE.ConeGeometry(0.2, 0.32, 3, 1, true), '#3a8a2a', T(0, 0.16, 0, 1, 1, 1, Math.PI));
      for (let i = 0; i < 3; i++) { const a = i * 2.1, d = i ? 0.2 : 0; b.add(G.oct(0.12), fl[(v + i) % fl.length], T(Math.cos(a) * d, 0.3 + (i ? 0 : 0.06), Math.sin(a) * d, 1, 0.6, 1)); }
      add(b, 4); D[D.length - 1].k = 0; // fleurs : absentes en mode allégé
    }
    // cailloux
    const pb = new Build(12); pb.add(G.ico(0.22, 0), T0.rock[0], T(0, 0.06, 0, 1.2, 0.55, 1), 0.12, 0.2); pb.add(G.oct(0.13), T0.rock[1], T(0.25, 0.04, 0.12, 1, 0.6, 1), 0.1, 0.2);
    add(pb, 3.5, false);
    // touche du thème
    if (bg === 'jungle' || bg === 'lane' || bg === 'river') { const b = new Build(2); b.add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 4, 1, true), '#f4ead8', T(0, 0.15, 0)); b.add(G.sph(0.18, 6, 2), '#ff5a3a', T(0, 0.3, 0, 1, 0.6, 1)); add(b, bg === 'jungle' ? 4 : 1.2); }
    if (bg === 'ice') { const b = new Build(2); b.add(G.oct(0.2), '#bfeaff', T(0, 0.25, 0, 0.6, 1.8, 0.6), 0.1); b.add(G.oct(0.14), '#ffffff', T(0.15, 0.15, 0.05, 0.6, 1.4, 0.6, 0, 0, 0.4)); add(b, 4.5); }
    if (bg === 'shadow') { const b = new Build(2); b.add(G.box(0.08, 0.06, 0.5), '#e8e0d0', T(0, 0.04, 0, 1, 1, 1, 0, 0.4)); b.add(G.ico(0.13, 0), '#e8e0d0', T(0.1, 0.1, 0.3)); add(b, 3); }
    if (bg === 'void') { const b = new Build(2); b.add(G.oct(0.18), '#e070ff', T(0, 0.2, 0, 0.7, 1.8, 0.7), 0.1); add(b, 4.5); }
    const gm = windy(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.15), fm = windy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.12); this.mats.push(gm, fm);
    this.dpools = D.map((d, i) => { const P = new Pool(this.group, d.g, bg === 'ice' ? lowpoly() : i ? (d.free ? fm : lowpoly()) : gm, Math.ceil((d.n + 1) * 1.2 * 7 * 9)); P.mesh.castShadow = false; return P; });
    // taches de sol douces (le sol n'est plus uniforme) : herbe sombre, herbe claire, terre
    const pm = new THREE.MeshLambertMaterial({ map: TX.soft(), transparent: true, depthWrite: false, opacity: T0.dark ? 0.4 : 0.42 });
    this.mats.push(pm);
    this.patchC = [col(shade(T0.g1, -0.32)), col(shade(T0.g2, 0.2)), col(shade(T0.g1, -0.2)), col(bg === 'ice' || bg === 'void' ? shade(T0.g2, 0.2) : shade(T0.pave[3], 0.05))];
    this.patchPool = new Pool(this.group, flatGeo(), pm, 3 * 7 * 9 + 8, { color: true, order: -3 });
  }

  // remplit les instances du décor et des détails autour d'un point (px) : appelé quand la caméra change de cellule
  refresh(x, y, wx = 600, up = 1150, down = 760) {
    const gx0 = Math.floor((x - wx) / PCELL), gx1 = Math.floor((x + wx) / PCELL), gy0 = Math.floor((y - up) / PCELL), gy1 = Math.floor((y + down) / PCELL);
    for (const p of this.propPool.values()) p.begin();
    this.shadowPool.begin(); this.glowPool?.begin();
    for (const p of this.dpools) p.begin();
    this.patchPool?.begin();
    const SP = this.stonePool; SP?.begin();
    const sh = this.shadowPool, gl = this.glowPool, dark = this.L.dark ? 0.75 : 0.45;
    for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
      const sc = SP && this.scells.get(gx + ',' + gy);
      if (sc) for (let i = 0; i < sc.length; i += 5) SP.put(sc[i], sc[i + 1], sc[i + 2], sc[i + 3], sc[i + 4], sc[i + 4] * 0.9, sc[i + 4]);
      const list = this.pcells.get(gx + ',' + gy);
      if (list) for (const p of list) {
        const P = p.pool, noRot = p.kind === 'tower' || p.kind === 'banner';
        P.put(p.x * S, p.gy, p.y * S, noRot ? 0 : p.a, p.s);
        const w = (p.kind === 'tree' ? 3.6 : p.kind === 'tower' ? 3 : p.kind === 'bush' ? 2 : p.kind === 'log' || p.kind === 'fence' ? 2.2 : p.low ? 1.4 : 1.8) * p.s;
        sh.put(p.x * S + 0.25 * p.s, p.gy + 0.08, p.y * S + 0.2 * p.s, 0, w, 1, w * 0.8);
        if (P.light && gl) { const Lt = P.light, i = gl.put(p.x * S + Lt[0] * p.s, p.gy + Lt[1] * p.s, p.y * S, 0, Lt[4] * p.s); gl.tint(i, col(Lt[3]), dark); }
      }
      if (Math.max(Math.abs(gx * PCELL + PCELL / 2), Math.abs(gy * PCELL + PCELL / 2)) > HALF + 300) continue;
      const c = this.detailCell(gx, gy), DP = this.dpools, PP = this.patchPool, DT = this.dtypes, lite = this.lite;
      for (let i = 0; i < c.length; i += 6) {
        if (lite && (c[i] < 0 || (DT[c[i]].k < 1 && (!DT[c[i]].k || (i / 6) & 1)))) continue; // mode allégé
        if (c[i] < 0) { const R = c[i + 5], j = PP.put(c[i + 1], c[i + 2], c[i + 3], c[i + 4] * 1.7, R * 2, 1, R * 1.5); PP.tint(j, this.patchC[c[i + 4]]); }
        else DP[c[i]].put(c[i + 1], c[i + 2], c[i + 3], c[i + 4], c[i + 5]);
      }
    }
    for (const p of this.propPool.values()) p.end();
    this.shadowPool.end(); this.glowPool?.end();
    for (const p of this.dpools) p.end();
    this.patchPool?.end();
    SP?.end();
    this.rx = x; this.ry = y;
  }
  // à chaque image : on ne recalcule que si la caméra s'est assez déplacée
  follow(x, y) { if (this.rx == null || Math.abs(x - this.rx) > 180 || Math.abs(y - this.ry) > 180) this.refresh(x, y); }
  // mode allégé (appareil qui peine) : ni taches de sol, ni fleurs, ni particules d'ambiance, moitié moins d'herbe
  setLite(on) {
    if (this.lite === on) return;
    this.lite = on; this.rx = null; this.blobMat.opacity = on ? 0.3 : 0.14; // avec les ombres portées, l'ombre douce n'est plus qu'un contact
    if (this.patchPool) this.patchPool.mesh.visible = !on && this.patchPool.n > 0;
  }

  // particules d'ambiance autour de la caméra (feuilles, lucioles, bulles, neige, brume, Néant)
  buildAmbient() {
    const kind = this.T.ambient, n = kind === 'mist' ? 14 : kind === 'snow' ? 140 : 60;
    const add = kind === 'firefly' || kind === 'void' || kind === 'bubble';
    const m = new THREE.MeshBasicMaterial({ map: kind === 'mist' ? TX.soft() : kind === 'leaf' ? null : TX.glow(), transparent: true, depthWrite: false, blending: add ? ADD : THREE.NormalBlending, fog: false, opacity: kind === 'mist' ? 0.12 : 1 });
    this.mats.push(m);
    const g = kind === 'leaf' ? new THREE.PlaneGeometry(0.3, 0.16) : billboardGeo();
    this.amb = { kind, pool: new Pool(this.group, g, m, n, { color: true, order: 8 }), q: [] };
    if (kind === 'leaf') m.side = THREE.DoubleSide;
    const c = { leaf: ['#8acb62', '#5a9a3a'], firefly: ['#d8ff6a'], bubble: ['#ffffff'], snow: ['#ffffff'], mist: ['#9affe0'], void: ['#e070ff', '#ffb0ff'] }[kind] || ['#ffffff'];
    for (let i = 0; i < n; i++) this.amb.q.push({ x: (Math.random() - 0.5) * 34, y: Math.random() * 8, z: (Math.random() - 0.5) * 60, ph: Math.random() * TAU, s: 0.6 + Math.random() * 0.8, v: 0.6 + Math.random() * 0.6, c: col(c[i % c.length]) });
  }

  update(dt, t, cx, cz) {
    this.t = t;
    WIND.t.value = this.t; WIND.cloud.value = this.lite || this.L.dark ? 0 : 0.2;
    if (this.crackMat) this.crackMat.opacity = 0.45 + Math.sin(t * 2.4) * 0.2;
    const A = this.amb;
    if (!A) return;
    const P = A.pool, k = A.kind;
    P.begin();
    if (this.lite) { P.end(); return; }
    for (const q of A.q) {
      if (k === 'snow') { q.y -= 2.2 * q.v * dt; q.x += Math.sin(t + q.ph) * 0.6 * dt; }
      else if (k === 'leaf') { q.y -= 1.0 * q.v * dt; q.x += (0.7 + Math.sin(t * 1.5 + q.ph)) * dt; }
      else if (k === 'firefly' || k === 'bubble') { q.x += Math.sin(t * 0.7 + q.ph) * 0.7 * dt; q.z += Math.cos(t * 0.9 + q.ph) * 0.5 * dt; q.y += (k === 'bubble' ? 0.6 : Math.sin(t + q.ph) * 0.3) * dt; }
      else if (k === 'void') q.y += 0.9 * q.v * dt;
      else if (k === 'mist') q.x += 0.4 * q.v * dt;
      if (q.y < 0) q.y += 8; if (q.y > 8) q.y -= 8;
      // enroulement autour de la caméra
      let x = q.x, z = q.z;
      x = ((x - cx) % 34 + 51) % 34 - 17 + cx; z = ((z - cz) % 60 + 90) % 60 - 30 + cz;
      q.x = x; q.z = z;
      let i;
      if (k === 'leaf') { i = P.putM(leafM(x, q.y + 1, z, t * 2 * q.v + q.ph, q.s)); P.tint(i, q.c); }
      else if (k === 'mist') { i = P.put(x, 0.8 + q.y * 0.15, z, 0, 9 * q.s, 4 * q.s, 1); P.tint(i, q.c); }
      else {
        const s = k === 'snow' ? 0.22 * q.s : k === 'bubble' ? 0.3 * q.s : 0.55 * q.s;
        i = P.put(x, q.y + 0.3, z, 0, s);
        const a = k === 'firefly' ? 0.5 + Math.sin(t * 3 + q.ph) * 0.45 : k === 'void' ? 0.5 + Math.sin(t * 4 + q.ph) * 0.3 : k === 'bubble' ? 0.35 : 0.9;
        P.tint(i, q.c, a);
      }
    }
    P.end();
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    for (const m of this.mats) { m.map?.dispose?.(); m.dispose(); }
  }
}
const _lm = new Float32Array(16);
function leafM(x, y, z, a, s) {
  const c = Math.cos(a), sn = Math.sin(a), f = Math.cos(a * 1.7);
  _lm[0] = c * s; _lm[1] = sn * s; _lm[2] = 0; _lm[3] = 0;
  _lm[4] = -sn * s * f; _lm[5] = c * s * f; _lm[6] = 0.3 * s; _lm[7] = 0;
  _lm[8] = 0; _lm[9] = -0.3 * s; _lm[10] = s; _lm[11] = 0;
  _lm[12] = x; _lm[13] = y; _lm[14] = z; _lm[15] = 1;
  return _lm;
}

// ---------- Bandeau d'une zone : petit diorama 3D rendu une fois (URL d'image en cache) ----------
const banners = new Map();
let bannerR = null, bannerKill = 0;
export function zoneBannerURL(zone) {
  if (banners.has(zone.id)) return banners.get(zone.id);
  let url = '';
  try {
    const W = 360, H = 120, res = 2;
    if (!bannerR) { bannerR = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false }); bannerR.setPixelRatio(1); }
    bannerR.setSize(W * res, H * res, false);
    clearTimeout(bannerKill);
    bannerKill = setTimeout(() => { bannerR?.dispose(); bannerR?.forceContextLoss?.(); bannerR = null; }, 4000);
    const L = LOOK[zone.bg] || LOOK.lane, T0 = THEMES[zone.bg] || THEMES.lane;
    const scene = new THREE.Scene();
    scene.background = col(L.fog);
    scene.add(new THREE.HemisphereLight(col(L.sky), col(L.grd), L.hemi + (L.dark ? 0.6 : 0)));
    const sun = new THREE.DirectionalLight(col(L.sun), L.sunI + (L.dark ? 0.5 : 0)); sun.position.set(-4, 8, 5); scene.add(sun);
    // décor : chemin en diagonale à gauche (sous le texte), décor typique à droite
    const bf = { lines: [], blobs: [], bridges: [], lim: 760, props: [], cx: 180, cy: -20, wx: 380, up: 300, down: 300 };
    bf.lines.push({ pts: [[-140, 170], [-20, 60], [60, 0], [140, -90], [220, -190]], w: 70, kind: 'path' });
    if (zone.bg === 'river') { bf.lines.push({ pts: [[105, -230], [118, -60], [140, 230]], w: 88, kind: 'water' }); bf.bridges.push({ x: 116, y: -64, a: -0.86, len: 205, w: 58 }); }
    if (zone.bg === 'ice') bf.blobs.push({ x: 290, y: 50, rx: 80, ry: 42, rot: 0.1, kind: 'ice' });
    if (zone.bg === 'shadow') bf.blobs.push({ x: 270, y: 50, rx: 76, ry: 36, rot: 0.1, kind: 'mist' });
    if (zone.bg === 'void') bf.lines.push({ pts: [[120, 110], [180, 60], [250, 80], [320, 20], [400, 40]], w: 8, kind: 'crack' });
    const kinds = T0.props.map(p => p[0]).filter(k => k !== 'tower' && k !== 'banner' && k !== 'reeds');
    const r = rng('banner' + zone.id);
    const spots = [[205, 40, 0.95], [262, -70, 1.05, 'tree'], [330, 55, 1.15, 'tree'], [385, -60, 1.2, 'tree'], [430, 70, 1.1], [300, -10, 0.85], [185, -110, 0.8]];
    if (T0.props.some(p => p[0] === 'tower')) spots.push([235, -20, 0.7, 'tower']); else if (T0.props.some(p => p[0] === 'banner')) spots.push([235, -25, 0.9, 'banner']);
    for (const [x, y, s, k] of spots) bf.props.push({ x, y, kind: k || kinds[(r() * kinds.length) | 0], v: (r() * 3) | 0, s, a: r() * TAU });
    const w = new World3D(scene, zone, [], { banner: bf });
    const cam = new THREE.PerspectiveCamera(30, W / H, 1, 400);
    const tx = 190 * S, tz = -5 * S, D = 15.5;
    cam.position.set(tx, Math.sin(PITCH_B) * D, tz + Math.cos(PITCH_B) * D); cam.lookAt(tx, 0, tz);
    if (L.dark) scene.fog = null;
    bannerR.render(scene, cam);
    // lumière douce en haut à gauche, comme une arène au soleil
    const c = document.createElement('canvas'); c.width = W * res; c.height = H * res;
    const g = c.getContext('2d');
    g.drawImage(bannerR.domElement, 0, 0);
    const sunG = g.createLinearGradient(0, 0, c.width, c.height); sunG.addColorStop(0, 'rgba(255,250,220,.16)'); sunG.addColorStop(0.6, 'rgba(255,250,220,0)'); sunG.addColorStop(1, 'rgba(0,0,40,.14)');
    g.fillStyle = sunG; g.fillRect(0, 0, c.width, c.height);
    url = c.toDataURL('image/jpeg', 0.86);
    w.dispose();
  } catch (e) { url = ''; }
  if (url) banners.set(zone.id, url);
  return url;
}
const PITCH_B = 0.78;

// ---------- Décor de l'accueil : le monde choisi, vu au ras du sol, rendu une seule fois puis gardé en image ----------
const drops = new Map();
function skyTex(L, zone) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 512), dark = L.dark;
  const f = L.fog; v.addColorStop(0, shade(f, dark ? -0.45 : -0.42)); v.addColorStop(0.2, shade(f, dark ? 0.02 : -0.16)); v.addColorStop(0.4, dark ? shade(f, 0.3) : shade(f, 0.35)); v.addColorStop(1, f); g.fillStyle = v; g.fillRect(0, 0, 256, 512);
  const r = rng('ciel' + zone.id), sun = g.createRadialGradient(176, 96, 0, 176, 96, 150); sun.addColorStop(0, dark ? 'rgba(220,240,255,.7)' : 'rgba(255,250,225,.95)'); sun.addColorStop(0.1, dark ? 'rgba(190,220,255,.4)' : 'rgba(255,244,205,.6)'); sun.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sun; g.fillRect(0, 0, 256, 300);
  if (dark) for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`; g.fillRect(r() * 256, r() * 190, 1, 1); }
  else for (let i = 0; i < 9; i++) { const x = r() * 256, y = 40 + r() * 120, w = 24 + r() * 46; for (let k = 0; k < 6; k++) { const X = x + (k - 2.5) * w * 0.28, R = w * (0.16 + r() * 0.16); const q = g.createRadialGradient(X, y, 0, X, y, R); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(X - R, y - R, R * 2, R * 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function homeBackdrop(zone) {
  if (!drops.has(zone.id)) drops.set(zone.id, drawBackdrop(zone).catch(() => null));
  return drops.get(zone.id);
}
async function drawBackdrop(zone) {
  const W = 800, H = 1060, R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false }), gl = R.getContext();
  let post = null, w = null, sky = null, sun = null;
  try {
    const e = gl.getExtension('WEBGL_debug_renderer_info'), soft = e && /swiftshader|llvmpipe|software/i.test(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) && !/[?&]hq\b/.test(location.search);
    R.setPixelRatio(soft ? 0.4 : 1); R.setSize(W, H, false); R.autoClear = false;
    const L = LOOK[zone.bg] || LOOK.lane, T0 = { ...(THEMES[zone.bg] || THEMES.lane), ...L.t }, bg = zone.bg, y0 = -HALF + 330;
    const scene = new THREE.Scene(); scene.background = sky = skyTex(L, zone); scene.fog = new THREE.Fog(col(L.fog), 26, 74);
    scene.add(new THREE.HemisphereLight(col(L.sky), col(L.grd), L.hemi * 0.8 + (L.dark ? 0.35 : 0)));
    sun = new THREE.DirectionalLight(col(L.sun), L.sunI * 1.45 + (L.dark ? 0.7 : 0)); sun.position.set(13, 22, y0 * S + 9); sun.target.position.set(0, 0, y0 * S - 9); scene.add(sun, sun.target);
    // chemin qui part du héros vers les collines ; décor du monde en cadre, à gauche et à droite
    const bf = { lines: [{ pts: [[-30, y0 + 330], [0, y0 + 60], [30, y0 - 90], [-50, y0 - 250], [20, y0 - 420]], w: 84, kind: 'path' }], blobs: [], bridges: [], lim: HALF + EDGE, props: [], cx: 0, cy: y0 - 160, wx: 620, up: 620, down: 380 };
    if (bg === 'river') bf.lines.push({ pts: [[-560, y0 - 190], [-250, y0 - 60], [-190, y0 + 60], [-230, y0 + 330]], w: 120, kind: 'water' });
    if (bg === 'ice') bf.blobs.push({ x: -190, y: y0 - 60, rx: 120, ry: 80, rot: 0.2, kind: 'ice' });
    if (bg === 'shadow') bf.blobs.push({ x: -190, y: y0 - 60, rx: 110, ry: 80, rot: 0.2, kind: 'mist' });
    if (bg === 'void') bf.lines.push({ pts: [[-320, y0 - 40], [-150, y0 - 10], [-110, y0 + 90], [-190, y0 + 240]], w: 8, kind: 'crack' });
    const has = k => T0.props.some(p => p[0] === k), kinds = T0.props.map(p => p[0]).filter(k => k !== 'tower' && k !== 'banner' && k !== 'reeds'), r = rng('accueil' + zone.id);
    const spots = [[-150, -170, 1.5, 'tree'], [165, -120, 1.7, 'tree'], [-250, -330, 1.6, 'tree'], [255, -290, 1.7, 'tree'], [90, -330, 1.2, 'tree'], [-90, -400, 1.3, 'tree'], [340, -420, 1.8, 'tree'], [-370, -440, 1.8, 'tree'], [130, -20, 0.8], [-120, 30, 0.6], [210, 40, 0.9], [-60, -260, 0.8], [180, -400, 1]];
    if (has('tower')) spots.push([120, -235, 1.25, 'tower']); if (has('banner')) spots.push([-85, -95, 1, 'banner']);
    for (const [x, y, s, k] of spots) if (bg !== 'river' || x > -140 || y < -300) bf.props.push({ x, y: y + y0, kind: k || kinds[(r() * kinds.length) | 0], v: (r() * 3) | 0, s, a: r() * TAU });
    w = new World3D(scene, zone, [], { banner: bf }); w.setLite(false); w.refresh(bf.cx, bf.cy, bf.wx, bf.up, bf.down);
    WIND.t.value = 3.2; WIND.cloud.value = L.dark ? 0 : 0.2;
    const cam = new THREE.PerspectiveCamera(42, W / H, 0.5, 200); cam.position.set(0, 4.3, y0 * S + 11.5); cam.lookAt(0, 1.75, y0 * S - 1.5);
    if (!soft) {
      const sh = sun.shadow, c = sh.camera; sun.castShadow = true; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; sh.mapSize.set(2048, 2048); c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 80; sh.bias = -0.0006; sh.normalBias = 0.05; sh.radius = 1.7;
      const { Post } = await import('./post.js'); post = new Post(R, bg); post.resize(W, H, 4); if (post.bad) { post.dispose(); post = null; }
    }
    if (post) post.begin();
    R.clear(); R.render(scene, cam);
    if (post) post.end({});
    const url = await new Promise(ok => R.domElement.toBlob(b => ok(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.86));
    return url;
  } finally { w?.dispose(); post?.dispose(); sky?.dispose(); sun?.shadow.map?.dispose(); R.dispose(); R.forceContextLoss?.(); }
}

