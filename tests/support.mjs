// « Soutenir le jeu » : bouton de don seulement avec une vraie adresse https et hors de l'app iPhone, partage du jeu,
// deuxième chance sans fausse publicité.
import { chromium, devices } from 'playwright';
import fs from 'fs';
import { serve } from './server.mjs';
const srv = process.env.PORT ? { port: +process.env.PORT, close() {} } : await serve(0), errs = [];
const b = await chromium.launch();
async function page(link, app) {
  const p = await (await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('js/config.js', 'utf8').replace(/SUPPORT_URL = '[^']*'/, `SUPPORT_URL = ${JSON.stringify(link)}`) }));
  await p.addInitScript(app => {
    window.__sh = []; navigator.share = async d => { window.__sh.push(d.url); };
    if (app) window.Capacitor = { isNativePlatform: () => true, Plugins: {}, registerPlugin: () => ({ addListener() {} }) };
  }, app);
  await p.goto(`http://localhost:${srv.port}/`);
  await p.evaluate(async () => { const S = await import('/js/save.js'); Object.assign(S.save, S.freshSave(), { cls: 'mage', tutorialDone: true, story: 3, gold: 500 }); S.save.stats.runs = 5; S.persist(); });
  await p.reload(); await p.waitForSelector('[data-tab=shop]'); await p.waitForTimeout(900);
  p.click2 = async s => { await p.evaluate(s => document.querySelector(s)?.click(), s); await p.waitForTimeout(500); };
  await p.click2('.modal-wrap .btn.ghost'); await p.click2('[data-tab=shop]'); await p.click2('.sup-card');
  p.sheet = await p.evaluate(() => { const a = document.querySelector('.sup-tip'); return a ? [a.getAttribute('href'), a.target, a.rel].join(' ') : 'aucune'; });
  return p;
}
const [a, c, d, e] = await Promise.all([page('https://exemple.fr/don', false), page('', false), page('javascript:alert(1)', false), page('https://exemple.fr/don', true)]);
await a.click2('.support-modal [value=share], .support-modal .modal-btns .btn:last-child');
console.log('avec lien : fiche', a.sheet, '| partage', (await a.evaluate(() => window.__sh))[0]);
const n = await c.evaluate(() => window.__sh.length); await c.click2('[data-act=settings]');
console.log('sans lien : fiche', c.sheet, '| partages', n, '| options', await c.evaluate(() => document.querySelector('[data-v=support]').innerText.split('\n')[0]));
console.log('lien refusé : fiche', d.sheet); console.log('app iPhone : fiche', e.sheet);
console.log('deuxième chance sans pub :', await d.evaluate(async () => (await import('/js/ads.js')).showRewardedAd()), '| écran de pub', await d.evaluate(() => document.querySelectorAll('.ad-screen').length));
console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close(); srv.close?.(); process.exit(0);
