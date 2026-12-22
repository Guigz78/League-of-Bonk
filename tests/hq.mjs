// Image complète (ombres portées, HDR, halo, étalonnage) : « ?hq » la force dans ce navigateur sans carte graphique.
// Vérifie qu'elle tourne sans erreur WebGL, que l'arrivée d'un boss est mise en scène, et que le mode léger s'active et se retire.
import { chromium, devices } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ ...devices['iPhone SE'], deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (/THREE|GL_INVALID|shader/i.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 300)); });
const U = `http://localhost:${process.env.PORT || 8765}/?hq`;
await p.goto(U);
await p.evaluate(async () => { localStorage.clear(); const S = await import('/js/save.js'), s = S.save; s.cls = 'mage'; s.tutorialDone = true; s.stats.runs = 3; s.unlockedZone = 2; s.zoneCleared = [true, true, false, false, false, false]; s.storyCh = { c1: 7 }; S.persist(); });
await p.reload(); await p.waitForTimeout(1200);
for (let i = 0; i < 4 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await p.waitForTimeout(400); }
if (!(await p.evaluate(async () => { const m = /url\("?([^")]+)/.exec(getComputedStyle(document.querySelector('.home-bg')).backgroundImage), i = new Image(); i.src = m[1]; await i.decode(); return i.width > 500; }).catch(() => false))) errs.push('décor de l\'accueil absent');
await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/01-accueil.png` });
await p.evaluate(() => document.querySelector('[data-act=play]')?.click()); await p.waitForTimeout(700);
await p.evaluate(() => document.querySelector('.modal .btn.primary')?.click());
await p.waitForFunction(() => window.__lobRun?.gfx && !window.__lobRun.entering, null, { timeout: 25000 });
await p.waitForTimeout(500);
const R = await p.evaluate(() => {
  const r = window.__lobRun, g = r.gfx, P = r.p, gl = g.renderer.getContext(); r.frame = () => {}; cancelAnimationFrame(r.raf); while (gl.getError()); // boucle arrêtée : on dessine à la main
  for (let i = 0; i < 4; i++) { r.update(0.03); g.render(0.03); }
  const out = { full: g.full, sh: !!g.sun.shadow.map, post: !!g.post?.rt && g.post.mips.length > 3, e1: gl.getError() };
  g.intro = 0; P.x = r.altar.x; P.y = r.altar.y + 70; g.render(0.05); const z0 = g.cam.z;
  r.summonBoss(r.altar.x, r.altar.y, false);
  const draw = g.renderer.render; g.renderer.render = () => {}; for (let i = 0; i < 16; i++) g.render(0.05); g.renderer.render = draw; g.render(0.016); // seule la dernière image est vraiment dessinée
  out.bars = g.scr.bars > 0.05; out.zoom = g.cam.z < z0; out.e2 = gl.getError();
  return out;
});
console.log('image : complète', R.full, '| ombres', R.sh, '| halo', R.post);
console.log('boss : bandes de cinéma', R.bars, '| caméra rapprochée', R.zoom);
await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/02-boss.png` });
const L = await p.evaluate(() => { const g = window.__lobRun.gfx, gl = g.renderer.getContext(); g.setLite(true); g.render(0.016); const a = !g.full && !g.post && !g.renderer.shadowMap.enabled; g.setLite(false); g.render(0.016); return { a, b: g.full && !!g.post, e: gl.getError() }; });
console.log('mode léger : direct', L.a, '| retour complet', L.b);
// qualité automatique, avec des durées d'image simulées : un téléphone bridé à 30 images/s (économie d'énergie) garde la belle
// image ; un appareil vraiment lent passe en mode léger et n'en ressort pas aussitôt
const Q = await p.evaluate(() => {
  const g = window.__lobRun.gfx, go = (ms, s) => { let n = 0; for (let t = 0; t < s; t += ms / 1000) { const a = g.lite; g.perf(ms / 1000); if (g.lite !== a) n++; } return n; };
  g.renderer.render = () => {}; go(33.3, 40); const cap = !g.lite && g.quality > 0.8; go(33.3, 60); const stay = !g.lite;
  go(16.6, 5); go(55, 60); const slow = g.lite, flips = go(16.6, 60); return { cap, stay, slow, flips, saved: localStorage.getItem('lob-q') };
});
console.log('30 images/s bridées : image complète gardée', Q.cap && Q.stay, '| appareil lent : léger', Q.slow, '| allers-retours', Q.flips, '| niveau gardé', Q.saved);
console.log('erreurs WebGL :', [R.e1, R.e2, L.e].filter(Boolean).length);
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
