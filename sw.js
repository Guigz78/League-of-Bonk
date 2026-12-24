// Service worker : le jeu fonctionne entièrement hors connexion.
const VERSION = 'lob-v56';
// musiques et bruitages : gros fichiers gardés d'une version à l'autre, chargés à part (js/audio.js : cacheMedia) pour ne
// jamais empêcher l'installation du jeu ; un fichier modifié change d'adresse (?n, MEDIA_V)
const MEDIA = 'lob-media-1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'vendor/supabase.min.js',
  'js/main.js', 'js/game.js', 'js/sfx-map.js', 'js/item-ui.js', 'js/chests.js', 'js/forge.js', 'js/account.js', 'js/run.js', 'js/giga.js', 'js/visuals.js', 'vendor/three.module.min.js',
  'js/g3d/fx.js', 'js/g3d/fx-c1.js', 'js/g3d/fx-c2.js', 'js/g3d/fx-w2.js', 'js/g3d/fx-w3.js', 'js/g3d/index.js', 'js/g3d/kit.js', 'js/g3d/layout.js', 'js/g3d/models-bosses.js', 'js/g3d/models-heroes.js', 'js/g3d/models-heroes-c1.js', 'js/g3d/models-heroes-c2.js', 'js/g3d/models-kit.js', 'js/g3d/models-monsters.js', 'js/g3d/models.js', 'js/g3d/nature.js', 'js/g3d/objects.js', 'js/g3d/overlay.js', 'js/g3d/portraits.js', 'js/g3d/post.js', 'js/g3d/items3d.js', 'js/g3d/preview.js', 'js/g3d/renderer.js', 'js/g3d/stand-in.js', 'js/g3d/tex2d.js', 'js/g3d/world.js', 'js/data.js', 'js/save.js', 'js/cloud.js', 'js/config.js',
  'js/art.js', 'js/pixel.js', 'js/ui.js', 'js/audio.js', 'js/ads.js', 'js/daily.js', 'js/native.js', 'js/weapons-reg.js', 'js/arsenal-w2.js', 'js/arsenal-w3.js', 'js/unlocks.js', 'js/mastery.js', 'js/abyss.js', 'js/season.js', 'js/season-ui.js', 'js/mission.js', 'js/pompon.js', 'js/mythic.js', 'js/bonk.js', 'js/resume.js', 'js/modes.js', 'js/champions-c1.js', 'js/champions-c2.js', 'js/g3d/fx-engineer.js', 'js/g3d/models-hero-engineer.js', 'js/arsenal-engineer.js', 'js/champion-engineer.js', 'js/g3d/fx-pirate.js', 'js/g3d/models-hero-pirate.js', 'js/arsenal-pirate.js', 'js/champion-pirate.js',
  'img/home-0.jpg', 'img/home-1.jpg', 'img/home-2.jpg', 'img/home-3.jpg', 'img/home-4.jpg', 'img/home-5.jpg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'fonts/lilita-one-latin.woff2', 'fonts/lilita-one-latin-ext.woff2', 'fonts/fredoka.woff2', 'fonts/nunito.woff2',
  'js/arsenal-w1.js', 'js/g3d/fx-w1.js', 'js/champion-monk.js', 'js/support.js', 'js/arsenal-monk.js', 'js/g3d/models-hero-monk.js', 'js/g3d/fx-monk.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== MEDIA).map(k => caches.delete(k))))
    // anciennes voix du mode histoire : place rendue
    .then(() => caches.open(MEDIA)).then(c => c.keys().then(ks => Promise.all(ks.filter(k => k.url.includes('/voices/')).map(k => c.delete(k)))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API cloud : réseau direct
  if (/\/music\/[^/]+\.mp3$/.test(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(async cache => {
      const hit = await cache.match(e.request); if (hit) return hit;
      const res = await fetch(e.request).catch(() => null); if (!res) return Response.error();
      if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()).catch(() => {})); // place insuffisante : tant pis
      return res;
    }));
    return;
  }
  // cache d'abord (démarrage instantané), mise à jour en arrière-plan pour le prochain lancement
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || cache.match('index.html');
  }));
});
