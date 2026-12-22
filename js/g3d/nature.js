// Matières vivantes du décor : sol peint (sans carrés visibles, ombres de nuages), pavés, eau qui coule avec écume,
// glace fendillée, mares, et vent dans l'herbe et les arbres. Tout part de matériaux Lambert de three.js complétés :
// lumières, ombres portées et brouillard restent communs au reste de la scène.
import { THREE, col, tex, shade } from './kit.js';
import { rng } from '../pixel.js';

export const WIND = { t: { value: 0 }, cloud: { value: 0 } }; // horloge et force des ombres de nuages (réglées par le monde)
const NOISE = `
float nHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.0); }
float nVal(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(nHash(i), nHash(i + vec2(1.0, 0.0)), f.x), mix(nHash(i + vec2(0.0, 1.0)), nHash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
// ajoute à un matériau : position au sol (vWP), éventuel code à la place de la texture, ombres de nuages
function patch(m, key, { map = null, uniforms = {}, cloud = true, defs = '' } = {}) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms, { uWT: WIND.t, uCloud: WIND.cloud });
    sh.vertexShader = 'varying vec3 vWP;\nvarying vec2 vWU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWU = uv;');
    let f = sh.fragmentShader;
    if (map) f = f.replace('#include <map_fragment>', 'vec3 wEm = vec3(0.0);\n' + map).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += wEm;');
    if (cloud) f = f.replace('#include <color_fragment>', `#include <color_fragment>
      if (uCloud > 0.0) { float cl = nVal(vWP.xz * 0.055 + vec2(uWT * 0.045, uWT * 0.02)) * 0.65 + nVal(vWP.xz * 0.13 + vec2(uWT * 0.07, 0.0)) * 0.35; diffuseColor.rgb *= 1.0 - uCloud * smoothstep(0.5, 0.68, cl); }`);
    sh.fragmentShader = 'varying vec3 vWP;\nvarying vec2 vWU;\nuniform float uWT;\nuniform float uCloud;\n' + defs + NOISE + '\n' + f;
  };
  m.customProgramCacheKey = () => 'nat-' + key;
  return m;
}

// ---------- Textures peintes (raccord invisible : chaque trait est dessiné aussi de l'autre côté du bord) ----------
const wrap = (g, n, x, y, r, f) => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { const X = x + dx, Y = y + dy; if (X > -r && X < n + r && Y > -r && Y < n + r) f(X, Y); } };
// texture blanche nuancée qui multiplie la couleur du sol : brins couchés, neige soufflée ou dalles fendues
export function soilTex(bg) {
  return tex('soil-' + bg, 256, 256, g => {
    const N = 256, r = rng('soil' + bg); g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 46; i++) { // grandes nuances douces
      const x = r() * N, y = r() * N, R = 22 + r() * 40, l = r() < 0.5;
      wrap(g, N, x, y, R, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, l ? 'rgba(255,255,255,.2)' : 'rgba(120,130,140,.16)'); q.addColorStop(1, 'rgba(200,200,200,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, R * 2, R * 2); });
    }
    g.lineCap = 'round';
    if (bg === 'ice') {
      for (let i = 0; i < 90; i++) { const x = r() * N, y = r() * N, L = 14 + r() * 34; g.strokeStyle = r() < 0.6 ? 'rgba(255,255,255,.4)' : 'rgba(150,170,205,.2)'; g.lineWidth = 1 + r() * 3; wrap(g, N, x, y, 60, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + L * 0.5, Y - 5, X + L, Y + 2); g.stroke(); }); }
      for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(r() * N, r() * N, 1.3, 1.3); }
    } else if (bg === 'void') {
      for (let i = 0; i < 26; i++) { let x = r() * N, y = r() * N, a = r() * 6.28; const P = [[x, y]]; for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 16; y += Math.sin(a) * 16; P.push([x, y]); } g.strokeStyle = r() < 0.7 ? 'rgba(50,40,80,.38)' : 'rgba(255,240,255,.25)'; g.lineWidth = 1 + r() * 1.6; wrap(g, N, P[0][0], P[0][1], 80, (X, Y) => { g.beginPath(); for (const [px, py] of P) g.lineTo(px - P[0][0] + X, py - P[0][1] + Y); g.stroke(); }); }
      for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,60,110,.25)' : 'rgba(255,250,255,.25)'; g.fillRect(r() * N, r() * N, 2, 2); }
    } else {
      for (let i = 0; i < 1500; i++) { // brins d'herbe, tous un peu penchés dans le même sens
        const x = r() * N, y = r() * N, L = 5 + r() * 8, a = -1.35 + (r() - 0.5) * 1.1, k = r();
        g.strokeStyle = k < 0.42 ? `rgba(110,135,110,${0.16 + r() * 0.2})` : k < 0.8 ? `rgba(255,255,240,${0.2 + r() * 0.28})` : `rgba(235,240,170,${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 1.1;
        wrap(g, N, x, y, 16, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * L * 0.4, Y + Math.sin(a) * L * 0.6, X + Math.cos(a) * L + 1.5, Y + Math.sin(a) * L); g.stroke(); });
      }
    }
  }, { repeat: true });
}
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
export function paveTex(bg, C, kind) {
  return tex('pave2-' + bg + kind, 256, 256, g => {
    const N = 256, r = rng('pave2' + bg); g.fillStyle = C[3]; g.fillRect(0, 0, N, N);
    if (kind === 'dirt') {
      g.fillStyle = C[0]; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 60; i++) { const x = r() * N, y = r() * N, R = 12 + r() * 30, c = r() < 0.5 ? C[1] : C[2]; wrap(g, N, x, y, R, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, c + '55'); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(X - R, Y - R, R * 2, R * 2); }); }
      for (let i = 0; i < 70; i++) { const x = r() * N, y = r() * N, R = 1.5 + r() * 4; wrap(g, N, x, y, 8, (X, Y) => { g.fillStyle = C[3] + '88'; g.beginPath(); g.ellipse(X + 1, Y + 1.5, R, R * 0.8, 0, 0, 7); g.fill(); g.fillStyle = r() < 0.5 ? C[1] : C[2]; g.beginPath(); g.ellipse(X, Y, R, R * 0.75, 0, 0, 7); g.fill(); }); }
      return;
    }
    const n = kind === 'cobble' ? 4 : 3, cs = N / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * cs + (j & 1) * cs * 0.5 + (r() - 0.5) * 5, y = j * cs + (r() - 0.5) * 4, w = cs - 7 - r() * 5, h = cs - 7 - r() * 4, sh = (r() - 0.5) * 0.2, R = kind === 'void' ? 5 : 15;
      wrap(g, N, x, y, cs, (X, Y) => {
        g.fillStyle = shade(C[2], -0.25); rrect(g, X + 4, Y + 6, w, h, R); g.fill();
        const q = g.createLinearGradient(X, Y, X + w * 0.5, Y + h); q.addColorStop(0, shade(C[1], sh)); q.addColorStop(0.4, shade(C[0], sh)); q.addColorStop(1, shade(C[2], sh * 0.5)); g.fillStyle = q; rrect(g, X + 3, Y + 3, w, h, R); g.fill();
      });
    }
    for (let i = 0; i < 220; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(r() * N, r() * N, 0.6 + r() * 1.6, 0, 7); g.fill(); }
  }, { repeat: true });
}

// ---------- Matériaux ----------
// sol : deux échelles de la même texture multipliées (la répétition ne se voit plus)
export function groundMat(bg) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: soilTex(bg) });
  return patch(m, 'ground', { map: 'diffuseColor.rgb *= texture2D(map, vWP.xz * 0.115).rgb * texture2D(map, vWP.zx * 0.043 + 0.37).rgb * 1.55;' });
}
export const cloudy = (o, key = 'plain') => patch(new THREE.MeshLambertMaterial(o), key + (o.map ? 'm' : ''));

// rivière : w = largeur du ruban (unités 3D) ; uv.x = le long, uv.y = en travers (divisés par sc)
export function waterMat(deep, shallow, foam, w, sc) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  return patch(m, 'water', {
    uniforms: { cD: { value: col(deep) }, cS: { value: col(shallow) }, cF: { value: col(foam) }, uW: { value: new THREE.Vector2(w, sc) } },
    defs: 'uniform vec3 cD; uniform vec3 cS; uniform vec3 cF; uniform vec2 uW;\n',
    map: `{
      float ac = vWU.y * uW.y, e = min(ac, uW.x - ac); vec2 q = vec2(vWU.x * uW.y - uWT * 0.85, ac);
      float wob = nVal(q * 0.8 + vec2(uWT * 0.1, 0.0)), dp = smoothstep(0.1, uW.x * 0.42, e + (wob - 0.5) * 0.8);
      vec3 c = mix(cS, cD, dp);
      vec2 d = q + vec2(nVal(q * 0.9 + uWT * 0.25), nVal(q.yx * 0.9 - uWT * 0.2)) * 1.5;
      float l1 = 1.0 - smoothstep(0.0, 0.17, abs(nVal(d * vec2(0.62, 1.05)) - 0.5)), l2 = 1.0 - smoothstep(0.0, 0.1, abs(nVal(d * vec2(1.2, 1.9) + 9.0) - 0.5));
      c = mix(c, mix(cS, cF, 0.45), l1 * 0.5 + l2 * 0.22);
      float f = e - 0.16 - 0.14 * sin(q.x * 1.1 + uWT * 1.3) - 0.34 * nVal(q * 1.7);
      float wv = fract(uWT * 0.23 + wob * 0.6), f2 = abs(e - 0.35 - (1.0 - wv) * 0.9 - 0.2 * nVal(q * 2.1));
      c = mix(c, cF, max(1.0 - smoothstep(0.0, 0.07, f), (1.0 - smoothstep(0.02, 0.07, f2)) * wv * 0.75));
      diffuseColor.rgb = c;
      float sp = nVal(d * 3.4 + uWT * 0.6); wEm = cF * smoothstep(0.86, 0.95, sp) * dp * 1.3;
    }`,
  });
}
// nappe ronde (lac gelé, mare) : bord irrégulier découpé dans le shader ; uv du disque
export function pondMat(kind, a, b, rim) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return patch(m, 'pond-' + kind, {
    uniforms: { cD: { value: col(a) }, cS: { value: col(b) }, cF: { value: col(rim) } }, defs: 'uniform vec3 cD; uniform vec3 cS; uniform vec3 cF;\n',
    map: `{
      vec2 w = vWP.xz; float r = length(vWU - 0.5) * 2.0 * 1.1 + (nVal(w * 0.9) - 0.5) * 0.2 + (nVal(w * 2.7) - 0.5) * 0.06;
      if (r > 1.0) discard;
      vec3 c = mix(cD, cS, smoothstep(0.25, 0.95, r) * 0.8);
      ${kind === 'ice' ? `vec2 d = w + vec2(nVal(w * 1.3), nVal(w.yx * 1.3)) * 1.1;
      float k1 = 1.0 - smoothstep(0.0, 0.03, abs(nVal(d * 0.55) - 0.5)), k2 = 1.0 - smoothstep(0.0, 0.05, abs(nVal(d * 1.3 + 4.0) - 0.5));
      c = mix(c, cF, k1 * 0.85 + k2 * 0.25); c = mix(c, cF, (nVal(w * vec2(0.5, 1.6)) - 0.5) * 0.35);
      float sh = fract(dot(w, vec2(0.07, -0.05)) - uWT * 0.03); wEm = cF * smoothstep(0.94, 1.0, sh) * 0.16;
      c = mix(c, cF, smoothstep(0.9, 0.95, r));` : `vec2 d = w + vec2(nVal(w + uWT * 0.3), nVal(w.yx - uWT * 0.25)) * 1.3;
      float k1 = 1.0 - smoothstep(0.0, 0.14, abs(nVal(d * 0.8) - 0.5)); c = mix(c, cF, k1 * 0.28); wEm = cF * k1 * 0.12;
      float fo = fract(uWT * 0.2 + nVal(w * 0.4)); c = mix(c, cF, (1.0 - smoothstep(0.0, 0.03, abs(r - 0.95 + fo * 0.14))) * (1.0 - fo) * 0.6);`}
      diffuseColor.rgb = c;
    }`,
  });
}

// vent : penche les instances selon leur hauteur (au carré), par rafales qui traversent la carte
export function windy(m, amp) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
  m.onBeforeCompile = (sh, R) => {
    if (prev) prev.call(m, sh, R);
    sh.uniforms.uWT = WIND.t;
    sh.vertexShader = 'uniform float uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    { vec3 wB = instanceMatrix[3].xyz; float wH = max(transformed.y, 0.0), wS = max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 1e-4);
      float wG = 0.3 + sin(uWT * 1.25 - wB.x * 0.3 - wB.z * 0.16) * 0.55 + sin(uWT * 3.1 + wB.x * 1.3 + wB.z * 0.9) * 0.28;
      transformed += (vec3(1.0, 0.0, 0.3) * mat3(instanceMatrix)) * (wG * wH * wH * ${amp.toFixed(4)} / wS); }
    #endif`);
  };
  m.customProgramCacheKey = () => key + '|vent' + amp;
  return m;
}
