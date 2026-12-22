// Boss 3D uniques (variante 'b' du MonsterPool) : Roi Gobelin, Ronce-Brûlante, Léviathan pourpre, Dragon Sorbet,
// Geôlier spectral, Ver-Roi glouton ; et le giga boss Gorgoth (3 formes, une par phase). Même chaîne que les monstres (géométrie animée dans le shader) ;
// la « pose » (rugissement, élan d'attaque) lève les bras, ouvre les gueules, redresse les têtes.
import { THREE, PI, TAU, shade } from './models-kit.js';
import { BOSS, crown } from './models-monsters.js';
import { GIGA_FORMS } from '../data.js';

const GOLD = '#ffd54a', GOLD_D = '#c8901a', INK = '#1a1020', GOB = '#84c440', GOB_D = '#5e9a2e';
const L2 = [[1, 0], [-1, PI]];

// ---------- Roi Gobelin : gros ventre, cape royale, couronne, sceptre-masse doré ----------
BOSS['Roi Gobelin'] = c => {
  const { s } = c, robe = '#7a2a9a', cape = '#c8283a', fur = '#fbf6ec';
  for (const [sd, off] of L2) {
    s.part([0.32 * sd, 0.6, 0], { rx: 0.4, off, body: 0 });
    s.put('rbox:0.35', GOB_D, 0.32 * sd, 0.36, 0, 0.32, 0.46, 0.34);
    s.put('rbox:0.3', '#5a3a22', 0.32 * sd, 0.1, 0.06, 0.4, 0.2, 0.52, 0, 0, 0, { grad: 0.2 });
    s.put('rbox:0.3', GOLD, 0.32 * sd, 0.22, 0.06, 0.42, 0.06, 0.5, 0, 0, 0, { grad: 0, glow: 0.2 });
  }
  s.part(null);
  // cape (derrière, ondule)
  s.part([0, 1.62, -0.4], { rx: 0.08, f: 1, off: 0.5 });
  s.put('frust:0.36:0.62:6', cape, 0, 0.95, -0.62, 1.7, 1.4, 0.18, 0.18, 0, 0, { grad: 0.35 });
  s.put('frust:0.62:0.64:6', fur, 0, 0.28, -0.74, 1.72, 0.12, 0.2, 0.18, 0, 0, { grad: 0 });
  s.part(null);
  // ventre et tunique
  s.put('sph:10:8', GOB, 0, 1.02, 0.08, 1.56, 1.24, 1.3, 0, 0, 0, { grad: 0.25 });
  s.put('sph:8:6', shade(GOB, 0.15), 0, 0.95, 0.42, 0.9, 0.8, 0.5);
  s.put('sph:4:3', GOB_D, 0, 0.92, 0.72, 0.1, 0.1, 0.06); // nombril
  for (const sd of [1, -1]) {
    s.put('rbox:0.4', robe, 0.55 * sd, 1.1, 0.02, 0.5, 1.1, 1.1, 0, 0, 0.1 * sd, { grad: 0.2 });
    s.put('box', GOLD, 0.34 * sd, 1.1, 0.5, 0.07, 1.0, 0.07, 0, 0, 0.12 * sd, { grad: 0, glow: 0.2 });
  }
  s.put('tor:0.08:4:14', GOLD_D, 0, 0.86, 0.08, 1.52, 1.52, 1.3, PI / 2, 0, 0, { grad: 0 });
  s.put('rbox:0.3', GOLD, 0, 0.86, 0.72, 0.34, 0.28, 0.1, 0, 0, 0, { grad: 0, glow: 0.4 });
  s.put('oct', '#ff3a5a', 0, 0.86, 0.78, 0.14, 0.16, 0.08, 0, 0, 0, { glow: 1 });
  // col d'hermine
  s.put('tor:0.17:5:12', fur, 0, 1.6, 0.0, 1.3, 1.3, 1.1, PI / 2, 0, 0, { grad: 0.1 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; s.put('box', INK, Math.cos(a) * 0.66, 1.7, Math.sin(a) * 0.56, 0.06, 0.1, 0.06, 0, 0, 0, { grad: 0 }); }
  // tête : grandes oreilles, gros nez, sourire avec dent en or, couronne
  s.part([0, 1.66, 0.05], { rx: 0.05, f: 2, off: 0.6, pose: [-0.35, 0, 0, 0.06] });
  s.put('rbox:0.42', GOB, 0, 2.08, 0.1, 1.1, 0.86, 0.92, 0, 0, 0, { grad: 0.15 });
  s.put('rbox:0.4', GOB, 0, 1.8, 0.2, 0.74, 0.3, 0.7, 0, 0, 0, { grad: 0.1 });
  s.symTip('cone:4', GOB, 0.5, 2.14, 0.06, 0, 0, -1.2, 0.36, 0.95, 0.16, { grad: -0.3 });
  s.symTip('cone:4', '#e0907a', 0.55, 2.14, 0.1, 0, 0, -1.2, 0.2, 0.66, 0.1, { grad: 0 });
  s.eye(0.24, 2.16, 0.52, 0.13, { white: '#fff4b0', pr: 0.5, ry: 0.25 });
  s.eye(-0.24, 2.12, 0.52, 0.12, { white: '#fff4b0', pr: 0.5, ry: -0.25, tall: 0.8 }); // un œil plissé, l'air narquois
  s.put('box', GOB_D, 0.24, 2.36, 0.55, 0.3, 0.08, 0.08, 0, 0, -0.25, { grad: 0 });
  s.put('box', GOB_D, -0.24, 2.3, 0.55, 0.3, 0.08, 0.08, 0, 0, -0.35, { grad: 0 });
  s.tip('cone:5', GOB, 0, 2.02, 0.5, PI / 2 - 0.3, 0, 0, 0.24, 0.42, 0.24, { grad: -0.2 });
  s.put('box', '#3a1420', 0.04, 1.8, 0.56, 0.62, 0.14, 0.06, 0, 0, 0.08, { grad: 0 });
  s.put('box', '#ffffff', -0.14, 1.85, 0.58, 0.1, 0.07, 0.04, 0, 0, 0.08, { grad: 0 });
  s.put('box', GOLD, 0.06, 1.86, 0.585, 0.1, 0.07, 0.04, 0, 0, 0.08, { grad: 0, glow: 0.6 });
  s.put('box', '#ffffff', 0.24, 1.88, 0.58, 0.1, 0.07, 0.04, 0, 0, 0.08, { grad: 0 });
  crown(s, 0, 2.58, 0.06, 0.8, GOLD, '#ff3a5a');
  s.put('tor:0.12:4:12', '#ff3a5a', 0, 2.56, 0.06, 0.82, 0.82, 0.82, PI / 2, 0, 0, { grad: 0, glow: 0.2 });
  s.part(null);
  // bras : sceptre-masse dans la main droite, la gauche levée (bagues)
  for (const sd of [1, -1]) {
    s.part([0.78 * sd, 1.5, 0], { rx: 0.35, off: sd > 0 ? PI : 0, pose: sd < 0 ? [-2.9, 0, 0, 0] : [-2.2, 0.5, 0, 0] });
    s.put('rbox:0.4', robe, 0.84 * sd, 1.42, 0, 0.44, 0.4, 0.44, 0, 0, 0, { grad: 0.1 });
    s.put('rbox:0.4', GOB, 0.88 * sd, 1.0, 0.02, 0.3, 0.6, 0.3, 0, 0, 0.06 * sd);
    s.put('sph:7:5', GOB, 0.92 * sd, 0.66, 0.06, 0.4, 0.38, 0.4);
    s.put('tor:0.2:4:8', GOLD, 0.92 * sd, 0.8, 0.06, 0.34, 0.34, 0.34, PI / 2, 0, 0, { glow: 0.3 });
    if (sd < 0) {
      s.tip('cyl:6', GOLD_D, -0.92, 0.5, 0.06, 0.4, 0, 0, 0.12, 1.5, 0.12, { grad: 0 });
      const ex = -0.92, ey = 0.5 + Math.cos(0.4) * 1.55, ez = 0.06 + Math.sin(0.4) * 1.55;
      s.put('ico:1', GOLD, ex, ey, ez, 0.56, 0.56, 0.56, 0, 0, 0, { grad: 0.1, glow: 0.35 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.tip('cone:4', '#fff6c0', ex + Math.cos(a) * 0.22, ey + Math.sin(a) * 0.22, ez, 0, 0, a - PI / 2, 0.12, 0.26, 0.12, { glow: 0.4 }); }
      s.put('oct', '#ff3a5a', ex, ey, ez + 0.28, 0.18, 0.22, 0.1, 0, 0, 0, { glow: 1.2 });
    }
  }
  s.part(null);
  c.body = [0.05, 0.06, 0.015, 0];
  c.h = 3.0;
};

// ---------- Ronce-Brûlante : géant de ronces en feu ----------
BOSS['Ronce-Brûlante'] = c => {
  const { s, P } = c, bark = '#5a2618', vine = '#7a2a1a', fire = '#ff8a2a', fire2 = '#ffd54a', ember = '#ff5a2a';
  for (const [sd, off] of L2) {
    s.part([0.38 * sd, 0.75, 0], { rx: 0.35, off, body: 0 });
    s.put('dod', bark, 0.38 * sd, 0.45, 0, 0.5, 0.8, 0.5, 0, 0.4, 0, { grad: 0.2 });
    for (let i = 0; i < 3; i++) s.tip('cone:4', vine, (0.38 + Math.cos(i * 2.1) * 0.2) * sd, 0.08, Math.sin(i * 2.1) * 0.2, 1.2, i * 2.1, 0, 0.12, 0.4, 0.12, { grad: 0 });
  }
  s.part(null);
  // tronc tressé de ronces avec braises qui brillent dans les fissures
  s.put('dod', bark, 0, 1.4, 0, 1.6, 1.5, 1.2, 0, 0.3, 0, { grad: 0.3 });
  s.put('dod', vine, 0, 1.05, 0.1, 1.1, 0.7, 0.9, 0, 0.7, 0, { grad: 0.2 });
  for (const [x, y, rz] of [[0.2, 1.5, 0.5], [-0.25, 1.3, -0.4], [0.05, 1.1, 0.1], [-0.1, 1.75, 1.2]]) s.put('box', ember, x, y, 0.6, 0.08, 0.42, 0.04, 0, 0, rz, { grad: 0, glow: 1.6 });
  s.put('oct', fire2, 0, 1.4, 0.58, 0.3, 0.38, 0.12, 0, 0, 0, { grad: 0, glow: 1.8 }); // cœur ardent
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996, y = 0.9 + (i % 5) * 0.22, r = 0.7 - Math.abs(y - 1.4) * 0.25;
    s.tip('cone:4', i % 3 ? P.m : '#e8c8a0', Math.cos(a) * r, y, Math.sin(a) * r * 0.85, Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3, 0.12, 0.34, 0.12, { grad: -0.2 });
  }
  // tête : masque de bois, yeux de braise, couronne de flammes
  s.part([0, 2.0, 0.1], { rx: 0.06, f: 2, off: 1, pose: [-0.4, 0, 0, 0.08] });
  s.put('dod', bark, 0, 2.28, 0.12, 0.95, 0.8, 0.8, 0, 0.2, 0, { grad: 0.15 });
  s.put('box', '#120808', 0, 2.3, 0.5, 0.66, 0.16, 0.06, 0, 0, 0, { grad: 0 });
  s.sym('box', fire2, 0.17, 2.3, 0.53, 0.18, 0.1, 0.04, 0, 0, 0.25, { grad: 0, glow: 2 });
  s.put('box', '#120808', 0, 2.06, 0.5, 0.44, 0.1, 0.06, 0, 0, 0, { grad: 0 });
  for (let i = -2; i <= 2; i++) s.tip('cone:4', '#e8c8a0', i * 0.08, 2.1, 0.52, PI, 0, 0, 0.06, 0.1, 0.05, { grad: 0 });
  s.symTip('cone:5', vine, 0.36, 2.5, 0.0, -0.3, 0, -0.6, 0.18, 0.5, 0.18, { grad: -0.2 });
  s.part(null);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7 - 0.5) * 2.4;
    s.part([Math.sin(a) * 0.35, 2.6, -0.05], { sway: 0.06, bob: 0.08, f: 3.2, off: i * 1.7 });
    s.tip('cone:4', i % 2 ? fire : fire2, Math.sin(a) * 0.35, 2.55, -0.05 + Math.abs(a) * 0.05, -0.2, 0, -a * 0.45, 0.32, 0.75 - Math.abs(a) * 0.15, 0.32, { grad: -0.4, glow: 1.4 });
  }
  s.part(null);
  // bras-lianes : gros poings de ronce, épines
  for (const sd of [1, -1]) {
    s.part([0.85 * sd, 1.85, 0], { rx: 0.35, off: sd > 0 ? PI : 0, pose: [-2.6, 0.4 * sd, 0, 0] });
    s.seg('rbox:0.3', vine, [0.85 * sd, 1.85, 0], [1.05 * sd, 1.1, 0.1], 0.32, 0.32);
    s.seg('rbox:0.3', bark, [1.05 * sd, 1.1, 0.1], [1.1 * sd, 0.6, 0.18], 0.28, 0.28);
    s.put('dod', bark, 1.12 * sd, 0.5, 0.2, 0.62, 0.55, 0.62, 0, 0.5, 0, { grad: 0.2 });
    for (let i = 0; i < 4; i++) s.tip('cone:4', '#e8c8a0', 1.12 * sd + Math.cos(i * 1.6) * 0.25, 0.5 + Math.sin(i * 1.6) * 0.22, 0.2, 0, 0, i * 1.6 - PI / 2, 0.1, 0.24, 0.1, { grad: 0 });
    s.put('box', ember, 1.0 * sd, 1.3, 0.28, 0.06, 0.4, 0.04, 0, 0, 0.3 * sd, { grad: 0, glow: 1.4 });
  }
  s.part(null);
  c.body = [0.05, 0.07, 0, 0];
  c.h = 3.2;
};

// ---------- Léviathan pourpre : serpent de mer dressé sur ses anneaux ----------
BOSS['Léviathan pourpre'] = c => {
  const { s, P } = c, sk = P.m, dk = P.d, belly = '#f0c8ff', fin = '#ff6ad8';
  // anneaux posés au sol
  s.put('tor:0.2:6:14', sk, 0, 0.26, -0.2, 1.5, 1.5, 1.2, PI / 2, 0, 0, { grad: 0.2 });
  s.put('tor:0.19:6:12', shade(sk, -0.12), 0.08, 0.56, -0.25, 1.1, 1.1, 0.95, PI / 2 - 0.15, 0, 0.15, { grad: 0.2 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; s.tip('wedge', fin, Math.cos(a) * 0.75, 0.5, -0.2 + Math.sin(a) * 0.6, 0, -a, 0, 0.08, 0.32, 0.3, { grad: 0, glow: 0.3 }); }
  // queue qui dépasse, nageoire
  s.part([-0.7, 0.3, -0.8], { ry: 0.4, f: 1.5 });
  s.seg('sph:6:4', sk, [-0.7, 0.3, -0.8], [-1.25, 0.55, -1.25], 0.32, 0.32);
  s.tip('wedge', fin, -1.25, 0.55, -1.25, 0, 0.8, -0.9, 0.12, 0.7, 0.6, { glow: 0.4 });
  s.part(null);
  // cou en S : 4 segments qui ondulent
  const neck = [[0, 0.95, 0.15, 0.55], [0, 1.45, 0.3, 0.5], [0, 1.95, 0.42, 0.46], [0, 2.38, 0.6, 0.42]];
  neck.forEach(([x, y, z, r], i) => {
    s.part([0, y - 0.3, z - 0.1], { sway: 0.07 * (i + 1), rx: 0.03, f: 1.2, off: -i * 0.7, pose: [0, 0, 0, 0.05 * i] });
    s.put('sph:8:6', sk, x, y, z, r * 2, r * 2.2, r * 2, 0, 0, 0, { grad: 0.15 });
    s.put('sph:7:5', belly, x, y, z + r * 0.62, r * 1.3, r * 2.0, r * 0.9, 0, 0, 0, { grad: 0.1 });
    s.tip('wedge', fin, x, y + r * 0.6, z - r * 0.7, -0.6, 0, 0, 0.08, 0.5, 0.5, { glow: 0.4 });
  });
  // tête de dragon marin : long museau, mâchoire, crocs, yeux brillants, cornes, collerette
  s.part([0, 2.55, 0.6], { sway: 0.32, rx: 0.06, f: 1.2, off: -2.8, pose: [-0.5, 0, 0, 0.2] });
  s.put('rbox:0.35', sk, 0, 2.9, 0.78, 1.0, 0.7, 0.92, 0, 0, 0, { grad: 0.15 });
  s.put('rbox:0.35', sk, 0, 2.82, 1.34, 0.62, 0.36, 0.74, 0.1, 0, 0, { grad: 0.1 });
  s.put('rbox:0.35', belly, 0, 2.58, 1.2, 0.5, 0.18, 0.8, -0.25, 0, 0, { grad: 0 }); // mâchoire ouverte
  s.put('box', '#3a0a2a', 0, 2.7, 1.25, 0.46, 0.12, 0.6, -0.1, 0, 0, { grad: 0 });
  for (let i = 0; i < 4; i++) for (const sd of [1, -1]) {
    s.tip('cone:4', '#ffffff', 0.2 * sd, 2.72, 1.0 + i * 0.16, PI, 0, 0, 0.08, 0.14, 0.06, { grad: 0 });
    s.tip('cone:4', '#ffffff', 0.18 * sd, 2.62, 1.0 + i * 0.16, 0, 0, 0, 0.07, 0.12, 0.05, { grad: 0 });
  }
  s.eye(0.32, 3.02, 1.05, 0.11, { white: '#ffe8ff', pupil: '#ff2ad8', glow: 1.2, pr: 0.55, tall: 0.8, ry: 0.7 });
  s.eye(-0.32, 3.02, 1.05, 0.11, { white: '#ffe8ff', pupil: '#ff2ad8', glow: 1.2, pr: 0.55, tall: 0.8, ry: -0.7 });
  s.sym('box', dk, 0.3, 3.16, 1.06, 0.3, 0.08, 0.08, 0, 0.6, 0.35, { grad: 0 });
  s.symTip('cone:5', '#f0e0ff', 0.28, 3.15, 0.6, -0.9, 0, -0.35, 0.16, 0.7, 0.16, { grad: -0.2 });
  for (const sd of [1, -1]) for (let i = 0; i < 3; i++) s.tip('wedge', fin, 0.42 * sd, 2.9 - i * 0.12, 0.6, -0.5, 0, -sd * (1.1 + i * 0.25), 0.06, 0.55 - i * 0.1, 0.32, { glow: 0.4 });
  s.part(null);
  c.body = [0.03, 0.03, 0.02, 0];
  c.h = 3.4;
};

// ---------- Dragon Sorbet : dragon rose tout en boules de glace, cornes en cornet, ailes à la fraise ----------
BOSS['Dragon Sorbet'] = c => {
  const { s, P } = c, rose = P.m, deep = P.d, cream = P.l, mint = '#a8f0d0', mintD = '#6ac8a4', cone = '#d8a050', coneD = '#a8702e', cherry = '#ff3a5a';
  // queue en boules de glace de plus en plus petites, pointe à la menthe
  [[0.85, 0.72, -0.75, rose], [0.68, 0.62, -1.2, cream], [0.52, 0.66, -1.58, mint], [0.38, 0.82, -1.86, rose]].forEach(([d, y, z, col], i) => {
    s.part([0, 0.75, -0.6], { sway: 0.05 + i * 0.05, f: 1.3, off: -i * 0.6 });
    s.put('sph:8:6', col, 0, y, z, d, d * 0.95, d, 0, 0, 0, { grad: 0.2 });
  });
  s.tip('oct', mint, 0, 0.92, -1.95, -1.0, 0, 0, 0.36, 0.6, 0.2, { grad: 0.1, glow: 0.2 });
  s.part(null);
  // corps : une grosse boule fraise, ventre crème, nappage qui coule et vermicelles
  s.put('sph:10:8', rose, 0, 0.98, 0, 1.42, 1.34, 1.6, -0.2, 0, 0, { grad: 0.25 });
  s.put('sph:9:7', cream, 0, 0.84, 0.42, 0.96, 0.98, 0.76, 0, 0, 0, { grad: 0.1 });
  s.put('sph:9:6', mint, 0, 1.42, -0.12, 1.12, 0.6, 1.2, -0.2, 0, 0, { grad: 0.1 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3; s.put('sph:6:5', mint, Math.cos(a) * 0.55, 1.3 - (i % 2) * 0.12, -0.1 + Math.sin(a) * 0.58, 0.26, 0.44, 0.26, 0, 0, 0, { grad: 0 }); }
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.2 + (i % 4) * 0.1; s.put('box', ['#ffd54a', cherry, '#ffffff', '#5ac8ff'][i % 4], Math.cos(a) * r, 1.7 - r * 0.3, -0.12 + Math.sin(a) * r, 0.05, 0.05, 0.16, 0, a, 0, { grad: 0 }); }
  // pattes
  for (const sd of [1, -1]) {
    s.part([0.36 * sd, 0.5, 0.1], { rx: 0.25, off: sd > 0 ? 0 : PI, body: 0 });
    s.put('sph:7:5', deep, 0.38 * sd, 0.3, 0.16, 0.36, 0.42, 0.44, 0, 0, 0, { grad: 0.15 });
    for (let i = -1; i <= 1; i++) s.tip('cone:4', '#fff6e8', (0.38 + i * 0.1) * sd, 0.16, 0.34, PI / 2 + 0.3, 0, 0, 0.08, 0.16, 0.08, { grad: 0 });
  }
  s.part(null);
  // cou et tête : museau rond, narines qui fument de froid, cornes en cornet de glace, cerise sur le crâne
  s.part([0, 1.4, 0.35], { rx: 0.08, f: 1, off: 0.8, pose: [-0.55, 0, 0, 0.15] });
  s.seg('sph:8:6', rose, [0, 1.25, 0.4], [0, 1.95, 0.62], 0.62, 0.62);
  s.put('sph:9:7', rose, 0, 2.16, 0.68, 0.98, 0.86, 0.92, 0, 0, 0, { grad: 0.15 });
  s.put('sph:8:6', cream, 0, 2.02, 1.12, 0.7, 0.46, 0.62, 0, 0, 0, { grad: 0.1 });
  s.sym('sph:5:4', deep, 0.14, 2.14, 1.4, 0.09, 0.07, 0.05, 0, 0, 0, { grad: 0 });
  s.put('sph:7:5', '#7a1a3a', 0, 1.87, 1.2, 0.46, 0.16, 0.42, 0, 0, 0, { grad: 0 });
  s.symTip('cone:4', '#ffffff', 0.17, 1.95, 1.36, PI, 0, 0, 0.09, 0.17, 0.08, { grad: 0 });
  s.eye(0.28, 2.32, 1.02, 0.15, { white: '#ffffff', pupil: '#5a2a8a', glow: 0.3, pr: 0.6, tall: 1.1, ry: 0.45 });
  s.eye(-0.28, 2.32, 1.02, 0.15, { white: '#ffffff', pupil: '#5a2a8a', glow: 0.3, pr: 0.6, tall: 1.1, ry: -0.45 });
  s.sym('box', deep, 0.28, 2.5, 1.06, 0.34, 0.09, 0.08, 0, 0.45, 0.42, { grad: 0 });
  for (const sd of [1, -1]) {
    s.tip('cone:6', cone, 0.34 * sd, 2.42, 0.5, -0.45, 0, -0.55 * sd, 0.3, 0.78, 0.3, { grad: 0.15 });
    s.put('tor:0.08:4:8', coneD, 0.42 * sd, 2.56, 0.45, 0.27, 0.27, 0.27, PI / 2 - 0.45, 0, -0.55 * sd, { grad: 0 });
    s.tip('wedge', mint, 0.46 * sd, 2.12, 0.5, -0.4, 0, -1.3 * sd, 0.07, 0.5, 0.4, { grad: 0.1 });
  }
  s.put('sph:8:6', mint, 0, 2.58, 0.6, 0.66, 0.36, 0.62, 0, 0, 0, { grad: 0.1 });
  s.put('sph:7:6', cherry, 0, 2.84, 0.6, 0.26, 0.26, 0.26, 0, 0, 0, { grad: 0.1, glow: 0.2 }); s.tip('cyl:4', '#5a8a3a', 0, 2.94, 0.6, -0.2, 0, 0.3, 0.04, 0.22, 0.04, { grad: 0 });
  s.part(null);
  // ailes de dragon : trois doigts et une membrane pâle
  for (const [sd] of L2) {
    s.part([0.5 * sd, 1.35, -0.15], { rz: 0.55 * sd, f: 1.3, pose: [0, 0.6 * sd, 0, 0] });
    s.seg('cyl:5', deep, [0.45 * sd, 1.35, -0.15], [1.35 * sd, 2.0, -0.2], 0.15);
    for (const [x, y, z] of [[2.5, 1.95, -0.35], [2.2, 1.25, -0.5], [1.55, 0.85, -0.55]]) s.seg('cyl:4', deep, [1.35 * sd, 2.0, -0.2], [x * sd, y, z], 0.09);
    s.put('rbox:0.2', '#ffc0d8', 1.86 * sd, 1.72, -0.34, 0.95, 0.52, 0.05, 0.1, 0.15 * sd, -0.18 * sd, { grad: 0.2, glow: 0.15 });
    s.put('rbox:0.2', cream, 1.62 * sd, 1.34, -0.42, 0.85, 0.56, 0.05, 0.15, 0.15 * sd, 0.5 * sd, { grad: 0.2, glow: 0.15 });
    s.put('rbox:0.2', '#ffc0d8', 1.02 * sd, 1.32, -0.36, 0.8, 0.62, 0.05, 0.15, 0.1 * sd, 0.45 * sd, { grad: 0.2, glow: 0.15 });
    s.tip('cone:4', mintD, 1.35 * sd, 2.0, -0.2, 0, 0, -0.3 * sd, 0.14, 0.34, 0.14, { grad: 0 });
  }
  s.part(null);
  c.body = [0.14, 0.05, 0, 1];
  c.h = 2.9;
};

// ---------- Geôlier spectral : fantôme prune à cape et tricorne, trousseau de clés, clé géante en guise de masse ----------
BOSS['Geôlier spectral'] = c => {
  const { s, P } = c, coat = '#5a3a6e', coatD = '#3a2448', skin = '#d8c8f0', gold = P.m, goldD = P.d, wood = '#6a4426';
  // manteau de gardien en lambeaux, boutons dorés
  s.put('frust:0.55:0.95:8', coat, 0, 1.0, 0, 1, 1.4, 0.9, 0, 0, 0, { grad: -0.25, glow: 0.05 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    s.part([Math.cos(a) * 0.8, 0.3, Math.sin(a) * 0.7], { sway: 0.1, rx: 0.2, f: 1.4, off: i * 1.1 });
    s.tip('cone:4', i % 2 ? coat : coatD, Math.cos(a) * 0.8, 0.36, Math.sin(a) * 0.7, PI + Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, 0.42, 0.6, 0.3, { grad: 0 });
  }
  s.part(null);
  s.put('rbox:0.4', coat, 0, 1.85, -0.05, 1.5, 0.8, 1.1, 0, 0, 0, { grad: 0.15 });
  for (let i = 0; i < 4; i++) s.put('sph:6:4', gold, 0, 2.0 - i * 0.3, 0.56 + i * 0.05, 0.13, 0.13, 0.08, 0, 0, 0, { grad: 0, glow: 0.3 });
  // ceinture et trousseau : un gros anneau et ses clés dépareillées
  s.put('frust:0.66:0.7:8', wood, 0, 1.18, 0, 1, 0.16, 0.92, 0, 0, 0, { grad: 0 });
  s.part([0.56, 1.1, 0.6], { rz: 0.14, f: 1.6, off: 0.6 });
  s.put('tor:0.08:5:12', goldD, 0.56, 0.92, 0.66, 0.46, 0.46, 0.46, 0, 0.35, 0, { grad: 0, glow: 0.2 });
  for (const [dx, r, col] of [[-0.12, 0.35, gold], [0.02, 0, '#c8d0dc'], [0.16, -0.35, '#e08a4a']]) { s.tip('cyl:4', col, 0.56 + dx, 0.74, 0.7, PI, 0, r, 0.07, 0.42, 0.07, { grad: 0, glow: 0.15 }); s.put('box', col, 0.62 + dx * 2.0, 0.42, 0.72, 0.13, 0.07, 0.05, 0, 0, r, { grad: 0, glow: 0.15 }); }
  s.part(null);
  // tête de fantôme : visage pâle, gros sourcils, moustache, tricorne à plume
  s.part([0, 2.0, 0.05], { rx: 0.05, f: 1, off: 0.4, pose: [-0.35, 0, 0, 0.1] });
  s.put('rbox:0.45', coatD, 0, 2.18, 0.0, 1.15, 0.3, 0.95, 0, 0, 0, { grad: 0.1 });
  s.put('sph:9:7', skin, 0, 2.5, 0.06, 1.06, 1.0, 0.98, 0, 0, 0, { grad: 0.12, glow: 0.12 });
  s.eye(0.21, 2.58, 0.5, 0.15, { white: '#fffbe8', pupil: '#5a2a18', glow: 0.5, pr: 0.5, tall: 1.2, ry: 0.35 });
  s.eye(-0.21, 2.58, 0.5, 0.15, { white: '#fffbe8', pupil: '#5a2a18', glow: 0.5, pr: 0.5, tall: 1.2, ry: -0.35 });
  s.sym('rbox:0.4', coatD, 0.22, 2.77, 0.5, 0.36, 0.1, 0.1, 0, 0.3, 0.38, { grad: 0 });
  s.put('sph:6:5', '#b89ae0', 0, 2.44, 0.58, 0.2, 0.2, 0.2, 0, 0, 0, { grad: 0 });
  s.symTip('sph:6:4', '#f4f0ff', 0.0, 2.34, 0.58, 0, 0, -1.25, 0.16, 0.42, 0.12, { grad: 0 });
  s.put('box', '#3a1a3a', 0, 2.2, 0.5, 0.3, 0.07, 0.05, 0, 0, 0, { grad: 0 });
  s.put('frust:0.5:0.42:8', coatD, 0, 3.02, 0, 1, 0.36, 0.95, 0, 0, 0, { grad: 0.1 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + PI / 2; s.put('rbox:0.35', coat, Math.cos(a + PI / 3) * 0.42, 3.0, Math.sin(a + PI / 3) * 0.42, 1.0, 0.3, 0.12, 0, -(a + PI / 3) + PI / 2, 0, { grad: 0 }); s.put('rbox:0.35', gold, Math.cos(a + PI / 3) * 0.44, 3.16, Math.sin(a + PI / 3) * 0.44, 1.0, 0.06, 0.14, 0, -(a + PI / 3) + PI / 2, 0, { grad: 0, glow: 0.3 }); }
  s.tip('rbox:0.45', '#ff7a4a', -0.4, 3.08, -0.1, -0.5, 0, 0.6, 0.2, 0.8, 0.08, { grad: 0.1 });
  s.part(null);
  // bras : clé géante (main droite), bougie (main gauche)
  for (const sd of [1, -1]) {
    s.part([0.75 * sd, 2.0, 0], { rx: 0.25, off: sd > 0 ? PI : 0, f: 1, pose: sd < 0 ? [-2.7, 0, 0, 0] : [-1.4, 0.3, 0, 0] });
    s.seg('frust:0.5:0.3:6', coat, [0.75 * sd, 2.05, 0], [0.95 * sd, 1.25, 0.15], 0.5, 0.5);
    s.put('frust:0.24:0.2:6', gold, 0.95 * sd, 1.26, 0.15, 1, 0.1, 1, 0, 0, 0, { grad: 0, glow: 0.2 });
    s.put('sph:6:4', skin, 0.98 * sd, 1.12, 0.2, 0.28, 0.28, 0.28, 0, 0, 0, { glow: 0.2 });
    if (sd < 0) { // tige, anneau en trèfle en bas, panneton denté en haut
      s.tip('cyl:6', gold, -0.98, 0.3, 0.2, 0.15, 0, 0, 0.17, 2.5, 0.17, { grad: 0, glow: 0.35 });
      const tx = -0.98, ty = 0.3 + Math.cos(0.15) * 2.4, tz = 0.2 + Math.sin(0.15) * 2.4;
      s.put('rbox:0.2', gold, tx - 0.36, ty - 0.02, tz, 0.62, 0.2, 0.15, 0, 0, 0, { grad: 0, glow: 0.35 }); s.put('rbox:0.2', gold, tx - 0.28, ty - 0.36, tz - 0.05, 0.46, 0.2, 0.15, 0, 0, 0, { grad: 0, glow: 0.35 });
      s.put('rbox:0.2', gold, tx - 0.58, ty - 0.12, tz, 0.18, 0.4, 0.15, 0, 0, 0, { grad: 0, glow: 0.35 }); s.put('sph:6:5', goldD, tx, ty + 0.1, tz, 0.3, 0.3, 0.3, 0, 0, 0, { grad: 0 });
      for (const [dx, dy] of [[0, -0.3], [-0.2, -0.02], [0.2, -0.02]]) s.put('tor:0.1:5:10', gold, -0.98 + dx, 0.28 + dy, 0.18, 0.42, 0.42, 0.5, 0, 0, 0, { grad: 0, glow: 0.35 });
    } else {
      s.put('cyl:8', goldD, 0.98, 1.28, 0.34, 0.42, 0.06, 0.42, 0, 0, 0, { grad: 0 });
      s.put('cyl:7', '#fff4dc', 0.98, 1.44, 0.34, 0.2, 0.34, 0.2, 0, 0, 0, { grad: 0.1 });
      s.tip('cone:5', '#ff9a2a', 0.98, 1.6, 0.34, 0, 0, 0, 0.2, 0.38, 0.2, { grad: -0.4, glow: 1.6 }); s.put('sph:5:4', '#fff0a0', 0.98, 1.68, 0.34, 0.1, 0.16, 0.1, 0, 0, 0, { grad: 0, glow: 2 });
    }
  }
  s.part(null);
  c.body = [0.16, 0.05, 0, 1];
  c.h = 3.4;
};

// ---------- Ver-Roi glouton : ver géant dressé hors d'un gouffre, couronné d'or, gueule circulaire, serviette de table au cou ----------
BOSS['Ver-Roi glouton'] = c => {
  const { s, P } = c, sk = P.m, dk = P.d, rune = P.l, plate = '#8a3418';
  // gouffre au sol
  s.put('tor:0.14:5:14', '#1c2c58', 0, 0.05, 0, 1.7, 1.7, 1.7, PI / 2, 0, 0, { grad: 0 });
  s.put('cyl:14', '#060a18', 0, 0.02, 0, 1.6, 0.03, 1.6, 0, 0, 0, { grad: 0, glow: 0 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.tip('cone:4', dk, Math.cos(a) * 0.98, 0.06, Math.sin(a) * 0.98, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6, 0.14, 0.42, 0.14, { grad: 0, glow: 0.2 }); }
  // tentacules autour
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.4, x = Math.cos(a) * 0.85, z = Math.sin(a) * 0.85;
    s.part([x, 0.1, z], { rx: 0.25, rz: 0.2, f: 1.1, off: i * 1.6 });
    s.tip('cone:5', sk, x, 0.1, z, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7, 0.26, 1.2, 0.26, { grad: -0.2 });
  }
  s.part(null);
  // corps en segments qui ondulent de plus en plus en montant
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const y = 0.35 + i * 0.42, r = 0.72 - i * 0.04;
    s.part([0, 0.2, 0], { sway: 0.025 * i * i, rz: 0.01 * i, f: 1.1, off: -i * 0.5, body: 1, pose: [-0.05 * i, 0, 0, 0] });
    s.put('sph:9:6', i % 2 ? sk : shade(sk, -0.08), 0, y, 0, r * 2, 0.6, r * 2, 0, 0, 0, { grad: 0.25 });
    s.put('tor:0.08:4:12', plate, 0, y + 0.22, 0, r * 1.9, r * 1.9, r * 1.9, PI / 2, 0, 0, { grad: 0 });
    s.put('box', rune, 0, y, r * 0.98, 0.08, 0.24, 0.05, 0, 0, 0, { grad: 0, glow: 1.4 });
    s.tip('cone:4', plate, 0, y + 0.1, -r * 0.9, -1.0, 0, 0, 0.2, 0.4, 0.2, { grad: 0 });
  }
  // tête : gueule ronde pleine de dents, yeux tout autour, couronne
  const hy = 0.35 + segs * 0.42 + 0.2;
  s.part([0, 0.2, 0], { sway: 0.025 * 49, rz: 0.06, f: 1.1, off: -3.3, pose: [-0.45, 0, 0, 0.2] });
  s.put('sph:10:8', sk, 0, hy, 0.1, 1.5, 1.3, 1.4, 0, 0, 0, { grad: 0.2 });
  s.put('cyl:12', '#3a0a10', 0, hy - 0.05, 0.72, 1.0, 0.1, 1.0, PI / 2 - 0.25, 0, 0, { grad: 0 });
  for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU + k * 0.3, rr = 0.48 - k * 0.18;
    s.tip('cone:4', k ? '#ffe8c0' : '#fff6f0', Math.cos(a) * rr, hy - 0.05 + Math.sin(a) * rr, 0.74 - k * 0.06, 0, 0, a + PI / 2, 0.1, 0.24 - k * 0.06, 0.08, { grad: 0 });
  }
  s.put('sph:6:4', '#ff5a6a', 0, hy - 0.05, 0.62, 0.3, 0.3, 0.1, 0, 0, 0, { grad: 0, glow: 1.6 });
  for (let i = 0; i < 6; i++) { const a = PI * (0.15 + i * 0.14); s.put('sph:5:3', '#ffffff', Math.cos(a) * 0.62, hy + Math.sin(a) * 0.5, 0.52, 0.14, 0.14, 0.08, 0, 0, 0, { glow: 0.6 }); s.put('sph:4:3', '#2a1a10', Math.cos(a) * 0.62, hy + Math.sin(a) * 0.5, 0.57, 0.08, 0.08, 0.04, 0, 0, 0, { grad: 0 }); }
  crown(s, 0, hy + 0.66, -0.05, 0.9, GOLD, '#4ad8ff');
  // serviette à carreaux nouée sous la gueule
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) s.put('box', (i + j) % 2 ? '#e8483a' : '#fff8ec', (j - (2 - i) / 2) * 0.3, hy - 0.72 - i * 0.26, 0.74 - i * 0.03, 0.3, 0.26, 0.06, -0.12, 0, 0, { grad: 0 });
  s.put('tor:0.1:4:14', '#fff8ec', 0, hy - 0.56, 0.06, 1.36, 1.36, 1.3, PI / 2, 0, 0, { grad: 0 });
  for (let i = 0; i < 5; i++) s.tip('cone:4', rune, -0.5 + i * 0.25, hy + 0.66, -0.3, -0.4, 0, (2 - i) * 0.25, 0.12, 0.5, 0.12, { glow: 1 });
  s.part(null);
  c.body = [0.02, 0, 0.02, 0];
  c.h = hy + 1.2;
};

// ---------- GIGA BOSS : Gorgoth, Roi des Bonks (niveau 3 de l'expédition, js/giga.js) ----------
// Titan cuirassé à la massue géante, ≈ 2 fois un boss de monde en jeu (rayon 7 × GB.scale). Une forme par phase :
//  1 armure intacte : heaume à visière fendue, cornes de fer, couronne, épaulières à pointes, plastron frappé d'un B doré ;
//  2 armure brisée : visière et épaulière gauche arrachées, plastron fendu, visage à défenses, fissures de magma ;
//  3 embrasé : plus d'armure, peau fendue de magma, cornes et massue en feu, couronne de flammes, roches en orbite.
const G_IRON = '#4e4a62', G_IRON_D = '#2c283c', G_IRON_L = '#8a86a2', G_SKIN = '#7a64a0', G_SKIN_D = '#4e3e70', G_MAGMA = '#ff7a1a', G_HOT = '#ffd54a';
function gorgoth(c, form) {
  const { s } = c, hot = form >= 3, mg = hot ? G_HOT : G_MAGMA, gl = hot ? 2.2 : 1.5;
  const crack = (x, y, z, h, rz, ry = 0, w = 0.06) => s.put('box', mg, x, y, z, w, h, 0.05, 0, ry, rz, { grad: 0, glow: gl });
  // ---- jambes courtes et massives : grèves de fer (forme 3 : fissures) ----
  for (const [sd, off] of L2) {
    s.part([0.46 * sd, 0.78, 0], { rx: 0.28, off, body: 0 });
    s.put('rbox:0.4', G_SKIN_D, 0.46 * sd, 0.62, 0, 0.56, 0.62, 0.56, 0, 0, 0, { grad: 0.2 });
    if (form < 3) {
      s.put('rbox:0.3', G_IRON, 0.46 * sd, 0.36, 0.05, 0.64, 0.52, 0.64, 0, 0, 0, { grad: 0.3 });
      s.put('rbox:0.3', G_IRON_L, 0.46 * sd, 0.66, 0.3, 0.3, 0.26, 0.12, 0, 0, 0.785, { grad: 0, glow: 0.05 }); // genouillère
    } else crack(0.46 * sd + 0.12, 0.45, 0.29, 0.4, 0.4 * sd);
    s.put('rbox:0.3', G_IRON_D, 0.46 * sd, 0.09, 0.12, 0.7, 0.2, 0.86, 0, 0, 0, { grad: 0.1 });
    s.put('box', GOLD, 0.46 * sd, 0.2, 0.5, 0.5, 0.06, 0.06, 0, 0, 0, { grad: 0, glow: 0.2 });
  }
  s.part(null);
  // ---- bassin, ceinture et boucle (rubis) ----
  s.put('rbox:0.45', G_IRON_D, 0, 1.0, 0, 1.62, 0.5, 1.2, 0, 0, 0, { grad: 0.2 });
  s.put('tor:0.1:4:16', GOLD_D, 0, 1.1, 0, 1.66, 1.66, 1.24, PI / 2, 0, 0, { grad: 0 });
  s.put('rbox:0.3', GOLD, 0, 1.08, 0.64, 0.5, 0.42, 0.12, 0, 0, 0, { grad: 0, glow: 0.35 });
  s.put('oct', '#ff3a5a', 0, 1.08, 0.71, 0.18, 0.22, 0.08, 0, 0, 0, { grad: 0, glow: 0.9 });
  // pagne de mailles (devant, derrière)
  for (const z of [0.5, -0.5]) s.put('frust:0.32:0.42:6', G_IRON_L, 0, 0.72, z, 1, 0.42, 0.22, 0, 0, 0, { grad: 0.3 });
  // ---- torse énorme ----
  s.put('sph:10:8', G_SKIN, 0, 1.78, 0, 2.05, 1.6, 1.5, 0, 0, 0, { grad: 0.25 });
  s.put('sph:8:6', shade(G_SKIN, 0.12), 0, 1.66, 0.42, 1.2, 0.9, 0.7, 0, 0, 0, { grad: 0.1 });
  if (form === 1) { // plastron entier : B doré, rivets
    s.put('rbox:0.42', G_IRON, 0, 1.82, 0.22, 1.86, 1.3, 1.2, 0, 0, 0, { grad: 0.3 });
    s.put('rbox:0.3', G_IRON_L, 0, 1.95, 0.8, 1.1, 0.12, 0.08, 0, 0, 0, { grad: 0 });
    s.put('rbox:0.3', GOLD, 0, 1.68, 0.83, 0.6, 0.62, 0.08, 0, 0, 0, { grad: 0, glow: 0.3 });
    s.put('box', '#5a1424', -0.12, 1.68, 0.88, 0.09, 0.46, 0.04, 0, 0, 0, { grad: 0 });
    for (const [y, r] of [[1.8, 0.2], [1.57, 0.24]]) s.put('tor:0.28:4:10', '#5a1424', -0.08 + r * 0.3, y, 0.88, r, r * 0.92, 0.12, 0, 0, 0, { grad: 0 }); // « B »
    for (const [x, y] of [[-0.75, 2.2], [0.75, 2.2], [-0.8, 1.4], [0.8, 1.4]]) s.put('sph:5:3', G_IRON_L, x, y, 0.62, 0.12, 0.12, 0.08, 0, 0, 0, { grad: 0 });
  } else if (form === 2) { // plastron fendu : seule la moitié droite tient encore
    s.put('rbox:0.42', G_IRON, -0.42, 1.84, 0.22, 1.0, 1.3, 1.2, 0, 0, -0.08, { grad: 0.3 });
    s.put('rbox:0.3', GOLD, -0.28, 1.66, 0.82, 0.32, 0.5, 0.08, 0, 0, -0.08, { grad: 0, glow: 0.3 });
    for (let i = 0; i < 4; i++) s.tip('wedge', G_IRON_D, 0.06, 1.3 + i * 0.27, 0.72, 0, 0, -PI / 2 + (i % 2 ? 0.4 : -0.3), 0.08, 0.2, 0.18, { grad: 0 }); // bord déchiré
    crack(0.35, 1.9, 0.72, 0.6, 0.5); crack(0.55, 1.55, 0.62, 0.42, -0.6); crack(0.22, 1.45, 0.75, 0.3, 0.2);
  } else { // embrasé : peau fendue de magma, cœur ardent
    crack(0.3, 1.95, 0.74, 0.7, 0.5); crack(-0.35, 1.9, 0.74, 0.62, -0.45); crack(0.55, 1.5, 0.62, 0.5, -0.7);
    crack(-0.58, 1.48, 0.6, 0.46, 0.7); crack(0, 1.42, 0.78, 0.36, 0.1); crack(0.1, 2.2, 0.62, 0.4, 1.2);
    s.put('oct', G_HOT, 0, 1.72, 0.76, 0.42, 0.5, 0.16, 0, 0, 0, { grad: 0, glow: 2.4 });
    s.put('sph:6:4', G_MAGMA, 0, 1.72, 0.7, 0.66, 0.74, 0.2, 0, 0, 0, { grad: 0, glow: 1.2 });
  }
  // dos : pointes
  for (let i = 0; i < 4; i++) s.tip('cone:4', form < 3 ? G_IRON_D : G_SKIN_D, (i - 1.5) * 0.36, 2.15 - Math.abs(i - 1.5) * 0.1, -0.62, -1.1, 0, (i - 1.5) * 0.2, 0.2, 0.55, 0.2, { grad: -0.2, glow: hot ? 0.3 : 0 });
  // ---- épaulières (forme 1 : les deux ; forme 2 : la droite) ----
  for (const sd of [1, -1]) {
    if (form === 1 || (form === 2 && sd < 0)) {
      s.put('sph:8:5', G_IRON, 1.02 * sd, 2.38, 0, 0.95, 0.66, 0.95, 0, 0, -0.3 * sd, { grad: 0.3 });
      s.put('tor:0.12:4:12', GOLD_D, 1.02 * sd, 2.3, 0, 0.92, 0.92, 0.92, PI / 2, 0, -0.3 * sd, { grad: 0, glow: 0.15 });
      for (let i = 0; i < 3; i++) s.tip('cone:4', G_IRON_L, (0.88 + i * 0.16) * sd, 2.6 - i * 0.05, -0.15 + i * 0.12, -0.2, 0, -sd * (0.5 + i * 0.25), 0.16, 0.5, 0.16, { grad: -0.3 });
    } else { // épaule nue : rocher de chair fissuré
      s.put('sph:7:5', G_SKIN_D, 1.0 * sd, 2.32, 0, 0.78, 0.58, 0.78, 0, 0, -0.3 * sd, { grad: 0.2 });
      crack(1.05 * sd, 2.45, 0.3, 0.32, 0.8 * sd);
    }
  }
  // ---- tête : heaume (1), heaume brisé et visage (2), tête nue en feu (3) ----
  s.part([0, 2.45, 0.08], { rx: 0.05, f: 1.6, off: 0.6, pose: [-0.35, 0, 0, 0.05] });
  s.put('rbox:0.45', G_SKIN, 0, 2.78, 0.16, 0.92, 0.8, 0.86, 0, 0, 0, { grad: 0.15 });
  s.put('rbox:0.4', G_SKIN, 0, 2.58, 0.34, 0.86, 0.36, 0.7, 0, 0, 0, { grad: 0.1 }); // mâchoire
  if (form === 1) {
    s.put('rbox:0.42', G_IRON, 0, 2.86, 0.16, 1.04, 0.96, 1.0, 0, 0, 0, { grad: 0.25 });
    s.put('rbox:0.3', G_IRON_D, 0, 2.78, 0.66, 0.84, 0.36, 0.08, 0, 0, 0, { grad: 0 });       // visière
    for (const sd of [1, -1]) s.put('box', G_HOT, 0.2 * sd, 2.8, 0.71, 0.24, 0.07, 0.03, 0, 0, -0.18 * sd, { grad: 0, glow: 2 }); // fente lumineuse
    s.put('box', G_IRON_L, 0, 2.95, 0.68, 0.06, 0.4, 0.06, 0, 0, 0, { grad: 0 });
    s.put('tor:0.1:4:12', GOLD_D, 0, 2.48, 0.16, 1.06, 1.06, 1.0, PI / 2, 0, 0, { grad: 0 }); // gorgerin
  } else {
    if (form === 2) { // calotte cabossée qui tient encore
      s.put('hemi:9:4', G_IRON, 0.04, 3.04, 0.12, 1.02, 0.6, 0.98, 0, 0, 0.12, { grad: 0.2 });
      for (let i = 0; i < 3; i++) s.tip('wedge', G_IRON_D, -0.3 + i * 0.25, 3.0, 0.56, PI / 2 + 0.3, 0, (i - 1) * 0.5, 0.08, 0.14, 0.12, { grad: 0 });
    }
    // visage furieux : sourcils, yeux brûlants, défenses, nez écrasé
    for (const sd of [1, -1]) {
      s.put('box', G_SKIN_D, 0.22 * sd, 2.98, 0.6, 0.34, 0.1, 0.12, 0, 0, -0.38 * sd, { grad: 0 });
      s.eye(0.2 * sd, 2.84, 0.58, 0.1, { white: hot ? '#ffffff' : '#fff2a0', pupil: hot ? G_HOT : '#ff4a1a', glow: hot ? 2.2 : 1.4, pr: 0.6, tall: 0.8, ry: 0.25 * sd, noHi: true });
      s.tip('cone:4', '#f4ead0', 0.26 * sd, 2.5, 0.66, -0.25, 0, 0.25 * sd, 0.12, 0.32, 0.12, { grad: 0 }); // défense
    }
    s.put('sph:6:4', shade(G_SKIN, -0.1), 0, 2.72, 0.66, 0.3, 0.2, 0.2, 0, 0, 0, { grad: 0 });
    s.put('box', '#2a0a14', 0, 2.52, 0.7, 0.5, 0.1, 0.05, 0, 0, 0, { grad: 0 });
    if (hot) crack(0.32, 2.95, 0.52, 0.3, 0.6);
  }
  // cornes : de fer (1, 2), de pierre embrasée (3)
  for (const sd of [1, -1]) {
    s.tip('cone:5', form < 3 ? G_IRON_L : G_SKIN_D, 0.42 * sd, 3.02, 0.1, -0.15, 0, -sd * 0.95, 0.24, 0.62, 0.24, { grad: -0.3, glow: hot ? 0.3 : 0 });
    s.tip('cone:4', form < 3 ? '#e8e4f8' : G_HOT, 0.42 * sd + Math.sin(sd * 0.95) * 0.5, 3.02 + Math.cos(0.95) * 0.5, 0.06, -0.3, 0, -sd * 0.35, 0.14, 0.42, 0.14, { grad: -0.2, glow: hot ? 1.6 : 0.1 });
  }
  if (form < 3) crown(s, form === 2 ? 0.1 : 0, 3.36, 0.1, 0.72, GOLD, '#ff3a5a');
  s.part(null);
  if (hot) { // couronne de flammes au-dessus de la tête, flammes des cornes, roches de magma en orbite
    for (let i = 0; i < 5; i++) {
      const a = (i / 4 - 0.5) * 1.6;
      s.part([Math.sin(a) * 0.32, 3.3, 0.1], { sway: 0.05, bob: 0.08, f: 3.4, off: i * 1.7 });
      s.tip('cone:4', i % 2 ? G_MAGMA : G_HOT, Math.sin(a) * 0.32, 3.26, 0.1 - Math.abs(a) * 0.05, -0.1, 0, -a * 0.4, 0.26, 0.7 - Math.abs(a) * 0.14, 0.26, { grad: -0.4, glow: 1.8 });
    }
    for (const sd of [1, -1]) {
      s.part([0.9 * sd, 3.45, 0.06], { sway: 0.05, bob: 0.07, f: 3, off: sd * 1.3 });
      s.tip('cone:4', G_MAGMA, 0.9 * sd, 3.4, 0.06, 0, 0, -sd * 0.3, 0.24, 0.55, 0.24, { grad: -0.4, glow: 1.8 });
    }
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.6, x = Math.cos(a) * 1.55, z = Math.sin(a) * 1.0, y = 2.2 + (i % 2) * 0.5;
      s.part([x, y, z], { bob: 0.22, f: 1.4, off: i * 1.6, body: 0 });
      s.put('dod', G_SKIN_D, x, y, z, 0.32, 0.3, 0.32, i, i * 0.7, 0, { grad: 0.1 });
      s.put('box', G_HOT, x, y, z + 0.12, 0.05, 0.22, 0.04, 0, 0, 0.5 + i, { grad: 0, glow: 2 });
    }
    s.part(null);
  }
  // ---- bras : la massue géante « Bonkeur » (main gauche du modèle), le poing droit levé à l'élan ----
  for (const sd of [1, -1]) {
    s.part([1.05 * sd, 2.25, 0], { rx: 0.28, off: sd > 0 ? PI : 0, pose: sd < 0 ? [-2.65, 0.25, 0, 0] : [-1.9, -0.5, 0, 0] });
    s.seg('rbox:0.4', G_SKIN, [1.08 * sd, 2.2, 0], [1.24 * sd, 1.45, 0.1], 0.52, 0.52);
    if (form < 3) s.put('rbox:0.3', G_IRON, 1.26 * sd, 1.3, 0.12, 0.6, 0.5, 0.6, 0, 0, 0.1 * sd, { grad: 0.25 }); // gantelet
    else crack(1.3 * sd, 1.5, 0.36, 0.4, 0.3 * sd);
    s.put('sph:7:5', G_SKIN_D, 1.3 * sd, 0.98, 0.18, 0.56, 0.52, 0.56, 0, 0, 0, { grad: 0.15 }); // poing
    if (form < 3) for (let i = 0; i < 3; i++) s.put('box', G_IRON_L, 1.3 * sd + (i - 1) * 0.14, 1.06, 0.42, 0.1, 0.1, 0.12, 0, 0, 0, { grad: 0 });
    if (sd < 0) { // massue : manche cerclé d'or, tête énorme hérissée de pointes
      const hx = -1.3, hy = 0.98, hz = 0.18, ang = 0.55, L = 1.9;
      s.tip('cyl:7', '#5a3a26', hx, hy - 0.3, hz, ang, 0, 0, 0.2, L, 0.2, { grad: 0.1 });
      const ex = hx, ey = hy - 0.3 + Math.cos(ang) * L, ez = hz + Math.sin(ang) * L;
      for (const k of [0.3, 0.62]) s.put('tor:0.2:4:8', GOLD, hx, hy - 0.3 + Math.cos(ang) * L * k, hz + Math.sin(ang) * L * k, 0.3, 0.3, 0.3, ang + PI / 2, 0, 0, { grad: 0, glow: 0.2 });
      s.put('dod', form < 3 ? G_IRON : G_SKIN_D, ex, ey, ez, 1.05, 1.15, 1.05, ang, 0.3, 0, { grad: 0.2, glow: hot ? 0.2 : 0 });
      s.put('tor:0.14:4:10', GOLD_D, ex, ey - 0.12, ez, 0.92, 0.92, 0.92, ang + PI / 2, 0, 0, { grad: 0 });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996, b = Math.acos(1 - 2 * (i + 0.5) / 9), dx = Math.sin(b) * Math.cos(a), dy = Math.cos(b), dz = Math.sin(b) * Math.sin(a);
        s.tip('cone:4', form < 3 ? G_IRON_L : G_HOT, ex + dx * 0.46, ey + dy * 0.5, ez + dz * 0.46, Math.atan2(dz, dy), 0, -Math.asin(Math.max(-1, Math.min(1, dx))), 0.16, 0.42, 0.16, { grad: -0.2, glow: hot ? 1.4 : 0 });
      }
      if (form >= 2) { s.put('box', mg, ex + 0.2, ey + 0.1, ez + 0.5, 0.06, 0.5, 0.04, 0, 0.4, 0.6, { grad: 0, glow: gl }); s.put('box', mg, ex - 0.25, ey - 0.15, ez + 0.45, 0.06, 0.42, 0.04, 0, -0.3, -0.5, { grad: 0, glow: gl }); }
      if (hot) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; s.tip('cone:4', i % 2 ? G_MAGMA : G_HOT, ex + Math.cos(a) * 0.35, ey + 0.35, ez + Math.sin(a) * 0.35, 0, 0, Math.cos(a) * 0.3, 0.2, 0.6, 0.2, { grad: -0.3, glow: 2 }); }
    }
  }
  s.part(null);
  c.body = [0.04, 0.05, 0.012, 0];
  c.h = 3.9;
  c.k = 0.7; // rayon de collision du giga boss ≈ 2 × celui d'un boss : le modèle est un peu réduit pour ne pas cacher le héros
}
BOSS[GIGA_FORMS[0].name] = c => gorgoth(c, 1);
BOSS[GIGA_FORMS[1].name] = c => gorgoth(c, 2);
BOSS[GIGA_FORMS[2].name] = c => gorgoth(c, 3);
