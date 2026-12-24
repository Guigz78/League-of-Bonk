// Le BONK (js/bonk.js), avec de vrais touchers : courir charge la massue, lever le doigt frappe ; rien à portée = coup gardé ;
// lever le doigt pendant une fenêtre ne frappe pas ; les monstres s'envolent et retombent ; paliers ; Grosse massue ; début
// de partie sans temps mort.
import { chromium, devices } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT || 'tests/out/bonk'; fs.mkdirSync(OUT, { recursive: true });
const VP = process.env.VP || '13';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const dev = VP === 'se' ? { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } } : { ...devices['iPhone 13'] };
const ctx = await b.newContext({ ...dev, serviceWorkers: 'block' }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
const wait = ms => p.waitForTimeout(ms), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
await p.goto(`http://localhost:${process.env.PORT || 8765}/`);
await p.evaluate(async () => { localStorage.clear(); const S = await import('/js/save.js'), s = S.save; s.cls = 'knight'; s.tutorialDone = true; s.stats.runs = 9; s.zoneCleared[0] = true; s.unlockedZone = 1; s.lastZone = 0; S.persist(); });
await p.reload(); await wait(1500);
for (let i = 0; i < 4 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await wait(400); }
await p.evaluate(() => document.querySelector('[data-act=play]').click());
await p.waitForFunction(() => window.__lobRun?.view && !window.__lobRun.entering, null, { timeout: 20000 });
await p.evaluate(() => { const r = window.__lobRun; r.hurtPlayer = () => {}; r.updateWeapons = () => {}; r.onLevelUp = (t, o, d) => d(o[0]); });
const cx = VP === 'se' ? 150 : 190, cy = VP === 'se' ? 440 : 560;
// tourne en rond, doigt posé, jusqu'à ce que la massue soit chargée (ou ms écoulées)
const run = async (ms, full = true) => { await touch('touchStart', [{ x: cx, y: cy }]); const t0 = Date.now(); let i = 0; while (Date.now() - t0 < ms) { const a = i++ * 0.35; await touch('touchMove', [{ x: cx + Math.cos(a) * 45, y: cy + Math.sin(a) * 45 }]); await wait(60); if (full && i % 5 === 0 && await p.evaluate(() => window.__lobRun.bonk >= 1)) break; } };
const lift = () => touch('touchEnd', []);
const ring = n => p.evaluate(n => { const r = window.__lobRun, P = r.p; r.enemies.forEach(e => { e.dead = true; }); r.enemies.length = 0; const L = []; for (let i = 0; i < n; i++) { const a = i * 2.4, d = 45 + (i % 5) * 18; const e = r.addEnemy(r.zone.monsters[0], 0, { x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d }); e.hp = e.maxHp = 1e6; L.push(e); } window.__L = L; }, n);
// 1. pas assez couru : lever le doigt ne frappe pas
await ring(6); await run(500, false); const c0 = await p.evaluate(() => window.__lobRun.bonk); await lift(); await wait(150);
console.log(`charge partielle : ${c0 > 0.02 && c0 < 1} | coup ${await p.evaluate(() => window.__lobRun.track.bonks)}`);
// 2. chargée mais personne à portée : le coup est gardé
await run(15000); await p.evaluate(() => { const r = window.__lobRun; r.enemies.forEach(e => { e.dead = true; }); r.enemies.length = 0; r.spawn = () => {}; }); await lift(); await wait(150);
console.log(`personne : ${await p.evaluate(() => `coup ${window.__lobRun.track.bonks} | massue gardée ${window.__lobRun.bonk >= 1}`)}`);
// 3. fenêtre ouverte (montée de niveau) pendant que le doigt se lève : pas de coup
await touch('touchStart', [{ x: cx, y: cy }]); await ring(6); await p.evaluate(() => { window.__lobRun.paused = true; }); await lift(); await wait(100);
console.log(`en pause : coup ${await p.evaluate(() => { const r = window.__lobRun; r.paused = false; r.last = performance.now(); return r.track.bonks; })}`);
// 4. le vrai coup : 12 monstres, ils s'envolent, puis retombent plus loin et blessés
await touch('touchStart', [{ x: cx, y: cy }]); await touch('touchMove', [{ x: cx + 20, y: cy }]); await ring(12); await p.screenshot({ path: `${OUT}/${VP}-1-pret.png` });
await p.evaluate(() => { const r = window.__lobRun, o = r.tossStep; window.__fly = 0; window.__d0 = window.__L.map(e => Math.hypot(e.x - r.p.x, e.y - r.p.y)); r.tossStep = function (e, dt) { o.call(this, e, dt); window.__fly = Math.max(window.__fly, e.jumpH); }; });
await lift(); await wait(120); await p.screenshot({ path: `${OUT}/${VP}-2-bonk.png` }); await p.waitForFunction(() => window.__L.every(e => !e.toss), null, { timeout: 20000 });
console.log('BONK :', await p.evaluate(() => { const r = window.__lobRun, L = window.__L, m = a => a.reduce((x, y) => x + y, 0) / a.length; const d1 = m(L.map(e => Math.hypot(e.x - r.p.x, e.y - r.p.y))), d0 = m(window.__d0);
  return `coup ${r.track.bonks} | frappés ${r.track.bonkBest} | envol ${window.__fly > 40} | repoussés ${d1 > d0 + 50} | blessés ${L.filter(e => e.hp < e.maxHp).length}/12 | massue vide ${r.bonk < 0.5}`; }));
// 5. paliers et Grosse massue
console.log('paliers :', await p.evaluate(() => { const r = window.__lobRun, out = []; r.paused = true;
  for (const n of [4, 12, 30]) { r.enemies.length = 0; for (let i = 0; i < n; i++) { const e = r.addEnemy(r.zone.monsters[0], 0, { x: r.p.x + (i % 6) * 12 - 30, y: r.p.y + 40 }); e.hp = 1e6; } r.paused = false; r.bonk = 1; r.events.length = 0; r.bonkRelease(); out.push(r.events.find(e => e.type === 'bonk').tier); r.paused = true; }
  const R0 = r.bonkR(), k0 = r.p.bonkMul; r.addTome('club'); r.enemies.length = 0; r.paused = false; r.last = performance.now();
  return `${out.join(',')} | massue ×${(r.p.bonkMul / k0).toFixed(2)} rayon ×${(r.bonkR() / R0).toFixed(2)}`; }));
// 6. boss : blessé mais pas projeté
console.log('boss :', await p.evaluate(() => { const r = window.__lobRun; r.paused = true; r.altar.used = true; r.summonBoss(r.p.x, r.p.y, false); const B = r.boss; B.invuln = 0; B.x = r.p.x + 60; B.y = r.p.y; const h = B.hp; r.paused = false; r.bonk = 1; const ok = r.bonkRelease(); r.last = performance.now(); return `coup ${ok} | blessé ${B.hp < h} | au sol ${!B.toss}`; }));
// 7. début de partie : des monstres à frapper tout de suite
console.log('début :', await p.evaluate(async () => { const R = await import('/js/run.js'), D = await import('/js/data.js'), r = new R.Run({ zone: D.ZONES[0] }); r.p.maxHp = r.p.hp = 1e9; let near = 0; r.hud = () => {}; r.renderLoadout = () => {}; for (let i = 0; i < 30 * 8 && !near; i++) { r.paused = false; r.pending = 0; r.update(1 / 30); if (r.enemies.some(e => Math.hypot(e.x - r.p.x, e.y - r.p.y) < 200)) near = r.time; } return `premier monstre proche ${near > 0 && near < 6}`; }));
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
