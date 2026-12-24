// Partie interrompue (js/resume.js) : la page est fermée en pleine partie, le jeu propose de reprendre ; tout est retrouvé
// (monde, niveau, armes, or, coffres ouverts) ; boss battu → portail ouvert ; terminer → butin reçu ; K.O. → butin à prendre ;
// partie spéciale : rien n'est gardé ; nouvelle partie impossible sans choisir d'abord.
import { chromium, devices } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT || 'tests/out/resume'; fs.mkdirSync(OUT, { recursive: true });
const VP = process.env.VP || '13';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const dev = VP === 'se' ? { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } } : { ...devices['iPhone 13'] };
const p = await (await b.newContext({ ...dev, serviceWorkers: 'block' })).newPage();
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
const wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `${OUT}/${VP}-${n}.png` });
const inRun = () => p.waitForFunction(() => window.__lobRun?.view && !window.__lobRun.over, null, { timeout: 25000 });
const btn = t => p.evaluate(t => { const b = [...document.querySelectorAll('.modal-wrap .btn')].find(x => x.textContent.includes(t)); b?.click(); return !!b; }, t);
const state = () => p.evaluate(() => { const r = window.__lobRun; return JSON.stringify({ z: r.zone.id, st: r.stage, nv: r.p.level, or: r.gold, k: r.kills, armes: r.p.weapons.map(w => w.id + w.lv + (w.evo ? '*' : '')).join(','), tomes: r.p.tomes, coffres: r.chests.map(c => +c.open).join(''), pos: r.chests.map(c => Math.round(c.x)).join(','), butin: r.loot.length, evo: r.p.evo, route: r.route.join(',') }); });
const reload = async () => { await p.reload(); await p.waitForSelector('.hub', { timeout: 20000 }); await wait(1200); };
await p.goto(`http://localhost:${process.env.PORT || 8765}/`);
await p.evaluate(async () => { localStorage.clear(); const S = await import('/js/save.js'), s = S.save; s.cls = 'mage'; s.tutorialDone = true; s.stats.runs = 9; s.login = { day: 1, last: new Date().toISOString().slice(0, 10) }; s.zoneCleared[0] = true; s.unlockedZone = 1; s.lastZone = 0; s.gold = 100; S.persist(); });
await reload(); for (let i = 0; i < 4 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await wait(400); }
await p.evaluate(() => document.querySelector('[data-act=play]').click()); await inRun();
// une partie déjà avancée : niveau 2 de l'expédition, armes, tomes, butin
await p.evaluate(() => { const r = window.__lobRun; r.hurtPlayer = () => {}; r.onLevelUp = (t, o, d) => d(o[0]); r.cleared = [0]; r.nextWorld(); r.p.level = 9; r.p.xpNext = 1e9; r.gold = 77; r.kills = 432; r.addWeapon('arrows'); r.addWeapon('arrows', 2); r.addTome('power', 1); r.addTome('club'); r.chests[2].open = true; r.loot.push({ tier: 2, zone: 0 }); r.p.evo = 1; r.evolveReady = () => false; r.recalc(); });
await wait(1500); await p.evaluate(() => { const r = window.__lobRun; r.paused = false; r.time = 70; r.updatePickups = () => {}; r.updateWeapons = () => {}; r.snapT = 0; }); await wait(600);
await p.evaluate(() => { window.__lobRun.paused = true; }); const s0 = await state();
await reload(); await shot('1-fenetre');
console.log('fenêtre :', (await p.evaluate(() => document.querySelector('.resume-modal')?.innerText || 'aucune')).replace(/\s+/g, ' '));
await p.evaluate(() => document.querySelector('.resume-modal')?.closest('.modal-wrap')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await wait(500);
console.log('accueil : bouton', await p.evaluate(() => document.querySelector('.play-cta .pc-txt').innerText.replace(/\s+/g, ' '))); await shot('2-accueil');
console.log('débordement :', await p.evaluate(() => { const c = document.querySelector('.play-cta .pc-txt'); return c.scrollWidth > c.clientWidth + 1; }));
if (await p.$('.modal-wrap')) await btn('Reprendre'); else await p.evaluate(() => document.querySelector('[data-act=play]').click());
await inRun(); const s1 = await state(); console.log('reprise identique :', s0 === s1, s0 === s1 ? '' : `\n${s0}\n${s1}`);
console.log('temps :', await p.evaluate(() => { const r = window.__lobRun; return `${r.time >= 69 && r.time < 90} | protégé ${r.p.inv > 0 || r.time > 73} | parties comptées`; }), await p.evaluate(async () => (await import('/js/save.js')).save.stats.runs)); await wait(1200); await shot('3-reprise');
// boss battu, page fermée avant le portail
await p.evaluate(() => { const r = window.__lobRun; r.hurtPlayer = () => {}; r.onLevelUp = (t, o, d) => d(o[0]); r.altar.used = true; r.summonBoss(r.p.x, r.p.y, false); r.boss.invuln = 0; r.boss.hp = 1; r.hitEnemy(r.boss, 1e9, {}); }); await wait(300);
const nb = await p.evaluate(() => { const r = window.__lobRun; r.paused = false; r.snapT = 0; return r.loot.length + r.pickups.filter(i => i.type === 'loot' && i.boss).length; }); await wait(900); await p.evaluate(() => { window.__lobRun.paused = true; });
await reload(); await btn('Reprendre'); await inRun();
console.log('après le boss :', await p.evaluate(nb => { const r = window.__lobRun; return `portail ${!!r.portal} | pas de 2e boss ${r.bossSpawned && !r.boss} | mondes battus ${r.cleared.join(',')} | butin ${r.loot.length >= nb}`; }, nb));
// terminer : bilan, butin et or reçus, plus rien à reprendre
await p.evaluate(() => { window.__lobRun.paused = true; }); const n0 = await p.evaluate(async () => { const s = (await import('/js/save.js')).save; return [s.gold, s.pendingChests.length]; });
await reload(); await btn('Terminer'); await wait(1500);
console.log('terminer :', await p.evaluate(async ([g, c]) => { const s = (await import('/js/save.js')).save; return `or ${s.gold > g} | coffres ${s.pendingChests.length + document.querySelectorAll('.chest-screen').length > c || !!document.querySelector('.chest-screen, .chs, .reward-screen')} | monde 2 battu ${s.zoneCleared[1]} | reste ${localStorage.getItem('lob_run_v1')}`; }, n0)); await shot('4-terminer');
// K.O. puis page fermée : le butin reste à prendre, on ne peut pas rejouer la partie
await reload(); for (let i = 0; i < 4 && (await p.$('.modal-wrap')); i++) { await p.evaluate(() => document.querySelector('.modal-wrap .btn.ghost, .modal-wrap .btn')?.click()); await wait(400); }
await p.evaluate(() => document.querySelector('[data-act=play]').click()); await inRun(); await p.evaluate(() => { const r = window.__lobRun; r.gold = 55; r.snapT = 0; }); await wait(800);
await p.evaluate(() => { const r = window.__lobRun; r.p.hp = 0; r.die(); }); await wait(1200); await reload();
console.log('K.O. :', (await p.evaluate(() => document.querySelector('.resume-modal')?.innerText || 'aucune')).replace(/\s+/g, ' ')); await shot('5-ko');
await btn('Prendre'); await wait(1500); console.log('butin pris :', await p.evaluate(() => `bilan ${!!document.querySelector('.reward-screen, .chest-screen, .chs')} | reste ${localStorage.getItem('lob_run_v1')}`));
console.log(errs.length ? errs.join('\n') : 'no errors');
await b.close();
