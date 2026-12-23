// Première partie d'un nouveau joueur : écran du héros (logo), accueil, JOUER → vraie partie du monde 1 plus facile, avec le
// guide ; boss battu → menu du portail → niveau 2 (guide fini, difficulté à moitié adoucie). Puis une sauvegarde de
// l'ancien mode histoire : titres et familier gardés, plus proposés aux nouveaux joueurs.
import { chromium, devices } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT || 'tests/out/first-run'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const DEV = process.env.VP === 'se' ? { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } } : devices['iPhone 13'];
const p = await (await b.newContext({ ...DEV, serviceWorkers: 'block' })).newPage();
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
const wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${OUT}/${process.env.VP || '13'}-${n}.png` });
const dismiss = async () => { for (let i = 0; i < 5 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await wait(500); } };
const adv = async s => { await p.evaluate(s => { const r = window.__lobRun; for (let i = 0; i < s * 30 && r && !r.over && !r.paused; i++) { r.p.hp = r.p.maxHp; r.update(1 / 30); } }, s); await wait(300); };
await p.goto(`http://localhost:${process.env.PORT || 8765}/`);
await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('.title-logo', { timeout: 20000 }); await wait(1200);
console.log('titre :', await p.evaluate(() => document.querySelector('.title-logo').innerText.replace(/\s+/g, '')), '| page', await p.title()); await shot('01-heros');
const over = await p.evaluate(() => [...document.querySelectorAll('.title-logo > div')].some(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }));
if (over) errs.push('PAGEERR logo plus large que l\'écran');
await p.evaluate(() => (document.querySelector('.cs .btn.primary') || document.querySelector('.btn.primary')).click()); await wait(1800); await shot('02-accueil');
console.log('accueil : jouer', !!(await p.$('[data-act=play]')), '| histoire', /histoire|chapitre/i.test(await p.evaluate(() => document.body.innerText)));
await p.evaluate(() => document.querySelector('[data-act=play]')?.click());
await p.waitForFunction(() => window.__lobRun && !window.__lobRun.over, null, { timeout: 30000 }); await wait(2500); await shot('03-partie');
const hp0 = await p.evaluate(() => { const r = window.__lobRun; r.onLevelUp = (t, o, d) => d(o[0]); r.onChest = (c, g, d) => d && d(); return r.sk.hp; });
console.log('lancée :', await p.evaluate(() => `${document.querySelector('#worldTag').innerText.replace(/\s+/g, ' ')} | facile ${window.__lobRun.easy} | guide ${!!document.querySelector('.coach')} | PV monstres ×${window.__lobRun.sk.hp.toFixed(2)}`));
if (Math.abs(hp0 - 0.6) > 0.01) errs.push('PAGEERR première partie pas adoucie : ' + hp0);
// boss du monde 1
await p.evaluate(() => { const r = window.__lobRun; r.enemies.forEach(e => e.dead = true); r.altar.used = true; r.summonBoss(r.altar.x, r.altar.y, false); }); await wait(2500); await adv(2);
await p.evaluate(() => { const r = window.__lobRun; r.boss.invuln = 0; r.boss.hp = 1; r.hitEnemy(r.boss, 1e9, {}); }); await adv(3); await shot('04-portail');
await p.evaluate(() => { const r = window.__lobRun; r.p.x = r.portal.x; r.p.y = r.portal.y; }); await adv(3);
await p.waitForSelector('.portal-menu', { timeout: 20000 }).catch(() => {}); await wait(900); await shot('05-menu');
console.log('portail : menu', !!(await p.$('.portal-menu')));
await p.evaluate(() => document.querySelector('.pm-next')?.click()); await wait(2500);
console.log('niveau 2 :', await p.evaluate(async () => {
  const S = await import('/js/save.js'), r = window.__lobRun, D = await import('/js/data.js'), R = await import('/js/run.js');
  const e = r.easy; r.easy = false; const full = (() => { const k = { ...r.sk }, w = { ...r.wm }; r.setupWorld?.(r.zone); const f = r.sk.hp; r.sk = k; r.wm = w; return f; })(); r.easy = e;
  return `stage ${r.stage} | guide fini ${S.save.tutorialDone && !document.querySelector('.coach')} | PV monstres ×${(r.sk.hp / full).toFixed(2)}`;
})); await shot('06-niveau2');
// ancienne sauvegarde du mode histoire
const titles = () => p.evaluate(async () => { const T = await import('/js/season.js'); return T.titleList().filter(t => ['soupe', 'chef'].includes(t.id)).length; });
await p.evaluate(async () => { localStorage.clear(); const S = await import('/js/save.js'); S.resetSave(); });
const fresh = await titles();
await p.evaluate(async () => {
  const S = await import('/js/save.js'), s = S.freshSave(); localStorage.clear();
  Object.assign(s, { cls: 'mage', tutorialDone: true, story: 12, storyCh: Object.fromEntries([...Array(12)].map((_, i) => ['c' + (i + 1), 7])), titles: { soupe: 1, chef: 1 }, title: 'soupe', pets: ['poro', 'plume'], pet: 'plume', mythShards: 5 });
  s.stats.runs = 20; s.zoneCleared = [true, true, true, true, true, true]; s.unlockedZone = 5; localStorage.setItem('lob_save_v1', JSON.stringify(s));
});
await p.reload(); await wait(2500); await dismiss();
console.log('anciens titres : joueur nouveau', fresh, '| joueur ancien', `${await titles()}, affiché « ${await p.evaluate(async () => (await import('/js/season.js')).titleName())} »`);
console.log('familier Plume gardé :', await p.evaluate(async () => { const { save } = await import('/js/save.js'); return save.pets.includes('plume') && save.pet === 'plume' && save.mythShards === 5; })); await shot('07-ancien-joueur');
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
