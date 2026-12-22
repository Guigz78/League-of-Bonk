// Dessine le décor de l'accueil d'un monde (vu au ras du sol, ombres et étalonnage du jeu) : module de page chargé par
// tools/make-backdrops.mjs, qui enregistre les images img/home-<n° du monde>.jpg livrées avec le jeu.
import { LOOK, World3D } from '../js/g3d/world.js';
import { THEMES } from '../js/g3d/layout.js';
import { WIND } from '../js/g3d/nature.js';
import { Post } from '../js/g3d/post.js';
import { THREE, S, TAU, col, shade } from '../js/g3d/kit.js';
import { HALF } from '../js/data.js';
import { rng } from '../js/pixel.js';
const EDGE = 640; // collines jusqu'à 640 px au-delà du bord (world.js)

function skyTex(L, zone) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 512), dark = L.dark;
  const f = L.fog; v.addColorStop(0, shade(f, dark ? -0.45 : -0.42)); v.addColorStop(0.2, shade(f, dark ? 0.02 : -0.16)); v.addColorStop(0.4, dark ? shade(f, 0.3) : shade(f, 0.35)); v.addColorStop(1, f); g.fillStyle = v; g.fillRect(0, 0, 256, 512);
  const r = rng('ciel' + zone.id), sun = g.createRadialGradient(176, 96, 0, 176, 96, 150); sun.addColorStop(0, dark ? 'rgba(220,240,255,.7)' : 'rgba(255,250,225,.95)'); sun.addColorStop(0.1, dark ? 'rgba(190,220,255,.4)' : 'rgba(255,244,205,.6)'); sun.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sun; g.fillRect(0, 0, 256, 300);
  if (dark) for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`; g.fillRect(r() * 256, r() * 190, 1, 1); }
  else for (let i = 0; i < 9; i++) { const x = r() * 256, y = 40 + r() * 120, w = 24 + r() * 46; for (let k = 0; k < 6; k++) { const X = x + (k - 2.5) * w * 0.28, R = w * (0.16 + r() * 0.16); const q = g.createRadialGradient(X, y, 0, X, y, R); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(X - R, y - R, R * 2, R * 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export async function drawBackdrop(zone) {
  const W = 800, H = 1060, R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  let post = null, w = null, sky = null, sun = null;
  try {
    R.setPixelRatio(1); R.setSize(W, H, false); R.autoClear = false;
    const L = LOOK[zone.bg] || LOOK.lane, T0 = { ...(THEMES[zone.bg] || THEMES.lane), ...L.t }, bg = zone.bg, y0 = -HALF + 330;
    const scene = new THREE.Scene(); scene.background = sky = skyTex(L, zone); scene.fog = new THREE.Fog(col(L.fog), 26, 74);
    scene.add(new THREE.HemisphereLight(col(L.sky), col(L.grd), L.hemi * 0.8 + (L.dark ? 0.35 : 0)));
    sun = new THREE.DirectionalLight(col(L.sun), L.sunI * 1.45 + (L.dark ? 0.7 : 0)); sun.position.set(13, 22, y0 * S + 9); sun.target.position.set(0, 0, y0 * S - 9); scene.add(sun, sun.target);
    // chemin qui part du héros vers les collines ; décor du monde en cadre, à gauche et à droite
    const bf = { lines: [{ pts: [[-30, y0 + 330], [0, y0 + 60], [30, y0 - 90], [-50, y0 - 250], [20, y0 - 420]], w: 84, kind: 'path' }], blobs: [], bridges: [], lim: HALF + EDGE, props: [], cx: 0, cy: y0 - 160, wx: 620, up: 620, down: 380 };
    if (bg === 'river') bf.lines.push({ pts: [[-560, y0 - 190], [-250, y0 - 60], [-190, y0 + 60], [-230, y0 + 330]], w: 120, kind: 'water' });
    if (bg === 'ice') bf.blobs.push({ x: -190, y: y0 - 60, rx: 120, ry: 80, rot: 0.2, kind: 'ice' });
    if (bg === 'shadow') bf.blobs.push({ x: -190, y: y0 - 60, rx: 110, ry: 80, rot: 0.2, kind: 'mist' });
    if (bg === 'void') bf.lines.push({ pts: [[-320, y0 - 40], [-150, y0 - 10], [-110, y0 + 90], [-190, y0 + 240]], w: 8, kind: 'crack' });
    const has = k => T0.props.some(p => p[0] === k), kinds = T0.props.map(p => p[0]).filter(k => k !== 'tower' && k !== 'banner' && k !== 'reeds'), r = rng('accueil' + zone.id);
    const spots = [[-150, -170, 1.5, 'tree'], [165, -120, 1.7, 'tree'], [-250, -330, 1.6, 'tree'], [255, -290, 1.7, 'tree'], [90, -330, 1.2, 'tree'], [-90, -400, 1.3, 'tree'], [340, -420, 1.8, 'tree'], [-370, -440, 1.8, 'tree'], [130, -20, 0.8], [-120, 30, 0.6], [210, 40, 0.9], [-60, -260, 0.8], [180, -400, 1]];
    if (has('tower')) spots.push([120, -235, 1.25, 'tower']); if (has('banner')) spots.push([-85, -95, 1, 'banner']);
    for (const [x, y, s, k] of spots) if (bg !== 'river' || x > -140 || y < -300) bf.props.push({ x, y: y + y0, kind: k || kinds[(r() * kinds.length) | 0], v: (r() * 3) | 0, s, a: r() * TAU });
    w = new World3D(scene, zone, [], { banner: bf }); w.setLite(false); w.refresh(bf.cx, bf.cy, bf.wx, bf.up, bf.down);
    WIND.t.value = 3.2; WIND.cloud.value = L.dark ? 0 : 0.2;
    const cam = new THREE.PerspectiveCamera(42, W / H, 0.5, 200); cam.position.set(0, 4.3, y0 * S + 11.5); cam.lookAt(0, 1.75, y0 * S - 1.5);
    {
      const sh = sun.shadow, c = sh.camera; sun.castShadow = true; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; sh.mapSize.set(2048, 2048); c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 80; sh.bias = -0.0006; sh.normalBias = 0.05; sh.radius = 1.7;
      post = new Post(R, bg); post.resize(W, H, 4); if (post.bad) { post.dispose(); post = null; }
    }
    if (post) post.begin();
    R.clear(); R.render(scene, cam);
    if (post) post.end({});
    return R.domElement.toDataURL('image/jpeg', 0.82);
  } finally { w?.dispose(); post?.dispose(); sky?.dispose(); sun?.shadow.map?.dispose(); R.dispose(); R.forceContextLoss?.(); }
}
