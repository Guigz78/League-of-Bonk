// Gameplay plus agréable : un monstre à distance hors de l'écran ne tire pas, à l'écran il tire ; les tireurs simultanés
// sont plafonnés ; un coup reçu fait reculer la foule ; le décor devant le héros s'efface ; les bandeaux restent sous le
// chrono (ils ne cachent plus le héros).
import { chromium, devices } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const VP = process.env.VP || '13';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const dev = VP === 'se' ? { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } } : { ...devices['iPhone 13'] };
const p = await (await b.newContext({ ...dev, serviceWorkers: 'block' })).newPage();
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
const wait = ms => p.waitForTimeout(ms);
await p.goto(`http://localhost:${process.env.PORT || 8765}/`);
await p.evaluate(async () => { localStorage.clear(); const S = await import('/js/save.js'), s = S.save; s.cls = 'mage'; s.tutorialDone = true; s.stats.runs = 5; s.zoneCleared = [true, false, false, false, false, false]; s.storyCh = { c1: 1 }; S.persist(); });
await p.reload(); await wait(1500);
for (let i = 0; i < 4 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await wait(400); }
await p.evaluate(() => document.querySelector('[data-act=play]')?.click()); await wait(800);
await p.evaluate(() => document.querySelector('.modal .btn.primary')?.click());
await p.waitForFunction(() => window.__lobRun?.view && !window.__lobRun.entering, null, { timeout: 20000 }); await wait(1500);
console.log('vue :', await p.evaluate(() => { const V = window.__lobRun.view; return `x ${Math.round(V.x0)}..${Math.round(V.x1)} y ${Math.round(V.y0)}..${Math.round(V.y1)}`; }));
// tireur hors de l'écran (sur le côté) puis à l'écran : tirs comptés sur 6 s, le héros ne bouge pas
const shots = side => p.evaluate(side => {
  const r = window.__lobRun, P = r.p; r.onLevelUp = (t, o, d) => d(o[0]); r.onChest = (c, g, d) => d && d();
  r.enemies.forEach(e => { e.dead = true; }); r.eshots.length = 0; r.update(1 / 30);
  const def = r.zone.monsters.find(m => m.ranged && m.body === 'humanoid'), k = r.zone.monsters.indexOf(def);
  const e = r.addEnemy(def, k, { x: P.x + side, y: P.y }); e.shootT = 0; e.speed = 0; e.hp = e.maxHp = 1e9; // le héros ne doit pas le tuer avant son tir
  let n = 0; const ef = r.enemyFire.bind(r); r.enemyFire = (en, a) => { if (en === e) n++; ef(en, a); };
  for (let i = 0; i < 180; i++) { P.inv = 9; P.hp = P.maxHp; e.x = P.x + side; e.y = P.y; r.update(1 / 30); }
  r.enemyFire = ef; e.dead = true; return n;
}, side);
console.log(`tireur hors de l'écran : ${await shots(330)} salve(s) | à l'écran : ${await shots(140)} salve(s)`);
// plafond des tireurs : 8 lanceurs à l'écran, combien visent en même temps (au plus 2 dans le monde 1 en Normal)
console.log('tireurs en même temps au plus :', await p.evaluate(() => {
  const r = window.__lobRun, P = r.p; r.enemies.forEach(e => { e.dead = true; }); r.update(1 / 30);
  const def = r.zone.monsters.find(m => m.ranged && m.body === 'humanoid'), k = r.zone.monsters.indexOf(def), L = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, e = r.addEnemy(def, k, { x: P.x + Math.cos(a) * 150, y: P.y + Math.sin(a) * 150 }); e.shootT = 0; e.speed = 0; e.hp = e.maxHp = 1e9; L.push([e, a]); }
  let mx = 0; for (let i = 0; i < 150; i++) { P.inv = 9; P.hp = P.maxHp; for (const [e, a] of L) { e.x = P.x + Math.cos(a) * 150; e.y = P.y + Math.sin(a) * 150; } r.update(1 / 30); mx = Math.max(mx, L.filter(([e]) => !e.dead && e.act && (e.act.kind === 'volley' || e.act.kind === 'shoot')).length); }
  L.forEach(([e]) => { e.dead = true; }); return mx;
}));
// coup reçu : la foule collée au héros recule
console.log(await p.evaluate(() => {
  const r = window.__lobRun, P = r.p; r.enemies.forEach(e => { e.dead = true; }); r.update(1 / 30);
  const L = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; L.push(r.addEnemy(r.zone.monsters[0], 0, { x: P.x + Math.cos(a) * 40, y: P.y + Math.sin(a) * 40 })); }
  r.grid.clear(); for (const e of r.enemies) r.grid.add(e);
  P.inv = 0; P.hp = P.maxHp; r.hurtPlayer(5, L[0]);
  for (let i = 0; i < 9; i++) { P.inv = 9; r.update(1 / 30); }
  const d = L.map(e => Math.hypot(e.x - P.x, e.y - P.y)), avg = d.reduce((a, b) => a + b, 0) / d.length;
  L.forEach(e => { e.dead = true; }); return `coup reçu : foule à ${Math.round(avg)} px en moyenne (40 avant le coup)`;
}));
// décor devant le héros : effet actif (rayon > 0) pendant la partie ; bandeau sous le chrono
await wait(300);
console.log('décor transparent devant le héros :', await p.evaluate(async () => { const W = await import('/js/g3d/world.js'); return W.SEE.v.z > 0; }));
await p.evaluate(() => window.__lobRun.banner('Une horde vous encercle !', 3000, 'warn'));
await wait(400);
console.log('bandeau :', await p.evaluate(() => { const b = document.querySelector('#banner div').getBoundingClientRect(), t = document.querySelector('.hud-top').getBoundingClientRect(), P = window.__lobRun.p, [, hy] = window.__lobRun.gfx.ws(P.x, P.y, 30); return `sous le haut de l'écran ${Math.round(b.top) >= Math.round(t.bottom) - 4}, au-dessus du héros ${Math.round(b.bottom) < Math.round(hy)}`; }));
await p.screenshot({ path: `${OUT}/${VP}-bandeau.png` });
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
