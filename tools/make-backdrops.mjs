// Images de l'accueil : node tools/make-backdrops.mjs [n° de monde…]  (Playwright ; à relancer si le décor des mondes change)
import { chromium } from 'playwright';
import fs from 'fs';
import { serve } from '../tests/server.mjs';
const srv = await serve(), out = new URL('../img/', import.meta.url); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [0, 1, 2, 3, 4, 5];
await Promise.all(ids.map(async id => {
  const p = await b.newPage(); p.on('pageerror', e => console.log('erreur', id, e.message)); p.setDefaultTimeout(110000);
  await p.goto(`http://localhost:${srv.port}/tools/make-icons.html?hq`); // page vide quelconque, même origine
  const url = await p.evaluate(async id => { const D = await import('/js/data.js'), B = await import('/tools/backdrop.js'); return B.drawBackdrop(D.ZONES[id]); }, id);
  const f = new URL(`home-${id}.jpg`, out); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('monde', id, Math.round(fs.statSync(f).size / 1024), 'Ko'); await p.close();
}));
await b.close(); srv.close();
