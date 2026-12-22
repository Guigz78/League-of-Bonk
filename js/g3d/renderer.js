// Rendu 3D low-poly d'une partie, façon Megabonk : caméra haute de trois quarts à orientation FIXE (jamais de
// rotation, pas de zoom qui pompe), suivi doux, sous un calque 2D net (chiffres, flèches, mini-carte, joystick).
// Image complète : ombres portées du soleil, HDR, anticrénelage, halo lumineux et étalonnage (post.js). Mode allégé (vieux
// appareils, option Graphismes « Léger », rendu logiciel) : sans tout cela, en basse résolution (effet pixel). Le jeu (run.js) ne connaît que :
// new Gfx(run, canvas), gfx.resize(), gfx.render(dt), gfx.dispose().
import { THREE, S, TAU, PITCH, clamp, col, backOut } from './kit.js';
import { World3D, LOOK, SEE } from './world.js';
import { Fx } from './fx.js';
import { Objects } from './objects.js';
import { Overlay } from './overlay.js';
import { save } from '../save.js';
import { PETS, GIGA_FORMS } from '../data.js';
import * as SI from './stand-in.js';
import { RIM } from './models-kit.js';
import { Post } from './post.js';
export { zoneBannerURL, homeBackdrop } from './world.js';

// personnages : js/g3d/models.js (agent des personnages) s'il est là, sinon les modèles provisoires
let M = SI;
try { const m = await import('./models.js'); if (m && m.heroModel && m.MonsterPool) M = m; } catch (e) { /* modèles provisoires */ }

let sup = null;
export function supported() {
  if (sup !== null) return sup;
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2');
    sup = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch (e) { sup = false; }
  return sup;
}

const FOV = 32, VIEW_W = 22; // ≈ 460 px de large au niveau du héros (écran portrait)
const QSTEPS = [1, 0.85, 0.72, 0.6]; // paliers de résolution de la 3D
let qLevel = 0, qLite = false;       // gardés d'un monde à l'autre (run.nextWorld recrée le rendu), et d'une séance à l'autre :
const Q_KEY = 'lob-q';               // un appareil qui a peiné repart au bon niveau au lieu de saccader à chaque lancement
try { const q = +localStorage.getItem(Q_KEY) || 0; qLevel = Math.min(q, QSTEPS.length - 1); qLite = q >= QSTEPS.length; } catch (e) { /* stockage bloqué */ }
// paliers qui ont ramé : heure du dernier échec et attente avant de réessayer (doublée à chaque échec) ; n° QSTEPS.length = image complète
const badAt = [], waitQ = [], clock = () => performance.now() / 1000;
const failed = q => { waitQ[q] = Math.min(1200, (waitQ[q] || (q === QSTEPS.length ? 120 : 22)) * 2); badAt[q] = clock(); };
const canTry = q => badAt[q] === undefined || clock() - badAt[q] > waitQ[q];
if (qLite) failed(QSTEPS.length);
// affichage bridé à 30 images/s par le téléphone (mode économie d'énergie) : baisser la qualité n'y change rien
let cap30 = false;
const keepQ = () => { if (litePref() || soft || cap30) return; try { localStorage.setItem(Q_KEY, qLite ? QSTEPS.length : qLevel); } catch (e) { /* tant pis */ } };
// réglage « Graphismes : léger » (Options) : on part du palier LITE_Q en mode allégé et on n'en remonte jamais
const LITE_Q = 2, litePref = () => save.settings?.quality === 'lite';
// rendu logiciel (navigateur sans carte graphique, tests automatiques) : mode allégé d'office ; « ?hq » force l'image complète
let soft = null;
function software(gl) {
  if (soft !== null) return soft;
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
  return (soft = /swiftshader|llvmpipe|software|basic render/i.test(n) && !/[?&]hq\b/.test(location.search));
}
const SUN_DIR = new THREE.Vector3(-0.66, 1, 0.46).normalize(), SH_X = 23, SH_Y = 31; // soleil ; demi-largeur et demi-hauteur de la zone d'ombres (unités 3D)

export class Gfx {
  constructor(run, canvas) {
    this.run = run;
    this.cv = canvas;
    this.t = 0; this.dt = 0;
    if (litePref()) { qLevel = Math.max(qLevel, LITE_Q); qLite = true; }
    this.quality = QSTEPS[qLevel]; this.frameMs = 16; this.slowT = 0; this.fastT = 0; this.lite = false;
    // toile WebGL sous la toile 2D (qui garde les entrées et l'interface dessinée)
    const c3 = this.c3 = document.createElement('canvas');
    c3.className = 'cv3d';
    Object.assign(c3.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', display: 'block', zIndex: '0', pointerEvents: 'none' });
    canvas.parentNode.insertBefore(c3, canvas);
    const R = this.renderer = new THREE.WebGLRenderer({ canvas: c3, antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' });
    R.autoClear = false;
    if (software(R.getContext())) { qLevel = Math.max(qLevel, 1); qLite = true; this.quality = QSTEPS[qLevel]; }
    R.info.autoReset = false; // les statistiques couvrent toute l'image (3 passes)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 2, 400);
    this.camera.rotation.set(-PITCH, 0, 0);
    // lumières : ciel + soleil chaud, brouillard pour la profondeur
    const L = this.look = LOOK[run.zone.bg] || LOOK.lane;
    RIM.c.value.set(L.rim || '#fff4e0'); RIM.w.value = L.rimW ?? 0.35; RIM.d.value = L.rimD ?? 0.25; // bords des personnages, par monde
    this.fogC = col(L.fog).clone(); this.skyC = col(L.sky).clone();
    this.scene.background = this.fogC.clone();
    this.scene.fog = new THREE.Fog(this.fogC.clone(), 80, 200);
    this.hemi = new THREE.HemisphereLight(this.skyC.clone(), col(L.grd), L.hemi);
    this.sun = new THREE.DirectionalLight(col(L.sun), L.sunI);
    this.sun.position.copy(SUN_DIR);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    const sc0 = this.sun.shadow.camera; sc0.up.set(0, 0, -1); sc0.near = 4; sc0.far = 130;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 1.7; this.sun.shadow.intensity = L.dark ? 0.75 : 0.9;
    this.sunR = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, -1), SUN_DIR).normalize(); this.sunU = new THREE.Vector3().crossVectors(SUN_DIR, this.sunR);
    R.shadowMap.type = THREE.PCFShadowMap;
    this.post = null; this.intro = 1; this.scr = { hurt: 0, bars: 0, flash: 0.8 };
    if (L.dark) { this.lamp = new THREE.PointLight(col(L.dark && run.zone.bg === 'void' ? '#ffd0ff' : '#c8fff0'), 26, 16, 1.2); this.scene.add(this.lamp); }
    // monde : le décor évite les points d'intérêt (coffres, autels, totems, autel du boss, centre)
    const avoid = [...run.chests, ...run.shrines, ...(run.totems || []), ...run.pickups.filter(i => i.type === 'loot'), { x: 0, y: 0, r: 170 }, ...(run.altar ? [{ x: run.altar.x, y: run.altar.y, r: 200 }] : [])];
    this.world = new World3D(this.scene, run.zone, avoid);
    this.fx = new Fx(this);
    this.obj = new Objects(this);
    // héros, familier, monstres
    const p = run.p;
    this.heroEvo = Math.max(0, Math.min(4, p.evo | 0));
    this.hero = M.heroModel(run.cls.id, this.heroEvo);
    this.scene.add(this.hero.root);
    this.layer(this.hero.root);
    // silhouette du héros quand le décor le cache (repère le pochoir des pixels où il est visible, puis
    // dessine le reste de sa silhouette en bleu là où il est derrière quelque chose)
    this.markMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthFunc: THREE.LessEqualDepth, fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    this.xrayMat = new THREE.MeshBasicMaterial({ color: col('#6ab8ff'), transparent: true, opacity: 0.6, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    this.hs = { hurt: 0, atk: 0, atkA: 0, face: -Math.PI / 2 };
    this.pet = null;
    if (run.pet) { try { this.pet = M.petModel(run.pet.id, PETS[run.pet.id]); this.scene.add(this.pet.root); } catch (e) { this.pet = null; } }
    this.pools = new Map();
    this.pops = [];
    for (const d of run.zone.monsters) { this.pool(d, 'n'); if (d.elite) this.pool(d, 'e'); }
    if (run.gigaLevel) for (const d of GIGA_FORMS) this.pool(d, 'b'); // giga boss : ses 3 formes construites d'avance (pas d'à-coup)
    for (const P of this.pools.values()) if (P.v === 'n' && !P.extra) P.loBatch?.(); // modèles allégés prêts avant la première foule
    this.ms = { x: 0, y: 0, z: 0, rot: 0, scale: 1, flash: 0, freeze: false, mad: false, anim: 0, sq: 0, alpha: 1 };
    // caméra
    this.cam = { x: p.x, y: p.y, lx: 0, ly: 0, z: 1 };
    this.v3 = new THREE.Vector3(); this.v3b = new THREE.Vector3();
    this.overlay = new Overlay(this, canvas);
    this.resize();
    if (qLite) this.setLite(true); else { this.setFull(true); this.resize(); }
    this.world.refresh(p.x, p.y);
  }

  // groupe d'instances d'un type de monstre (créé une fois par monde)
  pool(def, v) {
    const key = def.name + v;
    let P = this.pools.get(key);
    if (!P) { P = new M.MonsterPool(this.scene, def, v, v === 'b' ? 3 : v === 'e' ? 40 : 280); this.pools.set(key, P); }
    return P;
  }

  resize() {
    const cv = this.cv;
    const vw = cv.clientWidth || window.innerWidth, vh = cv.clientHeight || window.innerHeight;
    this.vw = vw; this.vh = vh;
    const dpr = window.devicePixelRatio || 1;
    // image complète : ~67 % des pixels de l'écran, lissée ; mode allégé : ~55 %, agrandie sans lissage (effet pixel)
    this.pr = (this.lite ? clamp(dpr * 0.55, 0.7, 1.6) : clamp(dpr * 0.67, 1, 2)) * this.quality;
    this.c3.style.imageRendering = this.lite ? 'pixelated' : 'auto';
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(vw, vh, false);
    if (this.post) { this.post.resize(this.c3.width, this.c3.height, qLevel <= 1 ? 4 : 0); if (this.post.bad) { this.noPost = true; this.setLite(true); return; } }
    const sm = qLevel <= 1 ? 2048 : 1024, sh = this.sun.shadow;
    if (sh.mapSize.x !== sm) { sh.mapSize.set(sm, sm); sh.map?.dispose(); sh.map = null; }
    const cam = this.camera, asp = vw / Math.max(1, vh);
    cam.aspect = asp; cam.updateProjectionMatrix();
    this.D = VIEW_W / (2 * Math.tan(FOV / 2 * Math.PI / 180) * Math.min(asp, 1));
    this.scene.fog.near = this.D * 0.92; this.scene.fog.far = this.D * (this.look.dark ? 2.0 : 2.6) / (this.look.fogK || 1);
    this.overlay.resize(vw, vh);
  }

  // qualité automatique par paliers : résolution de la 3D (l'interface reste nette), puis mode allégé (moins de
  // détails au sol et de particules). On remonte d'un palier quand l'appareil a de la marge un bon moment, mais
  // jamais vers un palier qui a ramé il y a peu (pas de va-et-vient). Le palier est gardé d'un monde à l'autre.
  perf(dt) {
    if (!dt || dt > 0.25) return; // à-coup isolé (onglet en arrière-plan…) : ignoré
    this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
    const n = QSTEPS.length, step = q => { qLevel = q; this.quality = QSTEPS[q]; this.resize(); };
    if (this.frameMs > (cap30 ? 40 : 24)) {
      this.slowT += dt; this.fastT = 0;
      if (this.slowT > 2.5) {
        const ms = this.frameMs; this.slowT = 0; this.frameMs = cap30 ? 33 : 18;
        if (this.lite) {
          // tout est déjà au plus bas et on reste calé pile sur 30 images/s : c'est le téléphone qui bride, on rend la belle image
          if (!cap30 && !litePref() && !soft && ms > 31 && ms < 36) { cap30 = true; this.frameMs = 33; qLevel = 1; this.quality = QSTEPS[1]; this.setLite(false); }
          return;
        }
        if (qLevel < n - 1) { failed(qLevel); step(qLevel + 1); } else { failed(n); this.setLite(true); }
        keepQ();
      }
    } else if (this.frameMs < 17.5) {
      this.slowT = 0; this.fastT += dt; cap30 = false;
      if (this.fastT > 8) {
        this.fastT = 0;
        if (litePref() || soft) return; // graphismes légers : on reste bas
        if (this.lite) { if (!canTry(n)) return; this.setLite(false); } else if (qLevel > 0 && canTry(qLevel - 1)) step(qLevel - 1); else return;
        keepQ();
      }
    } else { this.slowT = 0; this.fastT = 0; }
  }
  setLite(on) { if (this.noPost) on = true; this.lite = qLite = on; this.world.setLite(on); this.setFull(!on); this.resize(); }
  // image complète (ombres, halo, étalonnage) ou rendu direct
  setFull(on) {
    this.full = on;
    this.renderer.shadowMap.enabled = on; this.sun.castShadow = on;
    if (on && !this.post) this.post = new Post(this.renderer, this.run.zone.bg);
    if (!on && this.post) { this.post.dispose(); this.post = null; }
  }
  // le soleil suit la caméra, calé sur la grille de la carte d'ombres (les ombres ne scintillent pas en marchant)
  updateSun() {
    const c = this.cam, k = Math.max(1, c.z), sh = this.sun.shadow, cam = sh.camera, t = this.sun.target.position.set(c.x * S, 0, c.y * S - 5 * k);
    const w = SH_X * k, h = SH_Y * k;
    if (cam.right !== w) { cam.left = -w; cam.right = w; cam.top = h; cam.bottom = -h; cam.updateProjectionMatrix(); }
    const tx = 2 * w / sh.mapSize.x, ty = 2 * h / sh.mapSize.y, a = t.dot(this.sunR), b = t.dot(this.sunU);
    t.addScaledVector(this.sunR, Math.round(a / tx) * tx - a).addScaledVector(this.sunU, Math.round(b / ty) * ty - b);
    this.sun.position.copy(t).addScaledVector(SUN_DIR, 62);
  }

  // caméra haute fixe : suit le héros en douceur avec un peu d'avance, ne tourne jamais
  updateCamera(dt) {
    const run = this.run, p = run.p, c = this.cam, d = dt || 0.016;
    const k = 1 - Math.exp(-d * 2.4), lt = p.moving ? 38 : 0;
    c.lx += (p.face.x * lt - c.lx) * k; c.ly += (p.face.y * lt * 0.8 - c.ly) * k;
    const f = 1 - Math.exp(-d * 6.5);
    if (Math.abs(p.x - c.x) > 600 || Math.abs(p.y - c.y) > 600) { c.x = p.x; c.y = p.y; c.lx = c.ly = 0; } // téléporté
    // cinématique du giga boss (run.cine) : la caméra glisse vers lui le temps de son arrivée
    // arrivée d'un boss, ou coup fatal (run.killcam, pendant le ralenti de victoire)
    const kc = run.celebT > 0 && run.killcam ? run.killcam : null, ct = kc ? run.celebT : run.cineT;
    const cn = kc || (run.cine && !run.cine.dead && run.cineT > 0 ? run.cine : null), ck = cn ? Math.min(1, ct / 0.8) * 0.62 : 0;
    const fx0 = p.x + c.lx + (cn ? (cn.x - p.x) * ck : 0), fy0 = p.y + c.ly + (cn ? (cn.y - p.y) * ck : 0), fk = cn ? 1 - Math.exp(-d * 3.2) : f;
    c.x += (fx0 - c.x) * fk; c.y += (fy0 - c.y) * fk;
    // très léger recul pendant le combat de boss (l'arène est grande), lent : jamais de pompage ; plus large pour le giga boss
    const zt = kc ? 0.8 : cn && !cn.giga ? 0.86 : run.boss && !run.boss.dead ? (run.boss.giga ? 1.42 : 1.12) : 1;
    c.z += (zt - c.z) * (1 - Math.exp(-d * (cn ? 3 : zt > 1.2 ? 1.6 : 0.8)));
    // début de partie : la caméra descend du ciel vers le héros (on peut déjà courir)
    if (this.intro > 0) { this.intro = Math.max(0, this.intro - Math.min(d, 0.034) / 1.5); const q = this.intro; c.z = zt + q * q * (3 - 2 * q) * 0.75; }
    const sm = [0, 0.5, 1][save.settings?.shake ?? 2] ?? 1;
    if (this.kick > 0) this.kick = Math.max(0, this.kick - d * 14);
    const shk = Math.min(6, ((run.shake || 0) + (this.kick || 0)) * 0.45) * sm * S;
    const sx = shk ? Math.sin(this.t * 61) * shk : 0, sz = shk ? Math.cos(this.t * 47) * shk : 0;
    const D = this.D * c.z, cam = this.camera;
    cam.position.set(c.x * S + sx, Math.sin(PITCH) * D + sz * 0.5, c.y * S + Math.cos(PITCH) * D + sz);
    cam.updateMatrixWorld();
  }

  // pixels d'écran (CSS) par pixel du jeu, au niveau du héros
  ppu() { const D = this.D * this.cam.z, w = 2 * D * Math.tan(FOV / 2 * Math.PI / 180) * this.camera.aspect; return this.vw * S / w; }

  // monde → écran (px CSS) ; h = hauteur au-dessus du sol (px du jeu)
  ws(x, y, h = 0) {
    const v = this.v3.set(x * S, h * S, y * S).project(this.camera);
    return [(v.x + 1) * 0.5 * this.vw, (1 - v.y) * 0.5 * this.vh, v.z < 1];
  }

  render(dt) {
    const run = this.run;
    this.t += dt; this.dt = dt;
    this.perf(dt);
    const events = run.events.splice(0);
    for (const ev of events) { this.onEvent(ev); this.fx.onEvent(ev); this.obj.onEvent?.(ev); this.overlay.onEvent(ev); }
    this.updateCamera(dt);
    this.viewBox();
    this.seeThrough();
    this.world.follow(this.cam.x, this.cam.y);
    this.world.update(dt, this.t, this.cam.x * S, this.cam.y * S);
    this.mood(dt);
    this.fx.begin();
    this.drawHero(dt);
    this.drawMonsters(dt);
    this.obj.update(dt);
    this.fx.update(dt);
    this.fx.end();
    const R = this.renderer;
    R.info.reset();
    if (this.full) { this.updateSun(); this.post.begin(); }
    R.clear();
    R.render(this.scene, this.camera);
    this.xray();
    if (this.full) this.post.end(this.screen(dt));
    this.overlay.render(dt);
  }

  // rectangle de sol visible (px du jeu), à la hauteur du héros : les monstres n'attaquent que s'ils sont dedans (run.inView)
  viewBox() {
    const cam = this.camera, o = cam.position, v = this.v3, P = this.run.p, [hx, hy] = this.ws(P.x, P.y);
    const ground = (sx, sy, far) => {
      v.set(sx / this.vw * 2 - 1, 1 - sy / this.vh * 2, 0.5).unproject(cam).sub(o);
      if (v.y > -1e-4) return far; // rayon au-dessus de l'horizon : très loin
      const t = -o.y / v.y; return [(o.x + v.x * t) / S, (o.z + v.z * t) / S];
    };
    const L = ground(0, hy, [P.x - 2000, P.y]), R = ground(this.vw, hy, [P.x + 2000, P.y]);
    const T = ground(hx, 0, [P.x, P.y - 2000]), B = ground(hx, this.vh, [P.x, P.y + 2000]);
    this.run.view = { x0: L[0] - P.x, x1: R[0] - P.x, y0: T[1] - P.y, y1: B[1] - P.y }; // par rapport au héros
  }

  // décor qui laisse voir le héros (world.js, SEE) : position du héros dans le tampon WebGL, rayon (~21 % de la hauteur de
  // l'écran : le héros et les monstres qui l'entourent), profondeur (seul le décor plus proche de la caméra s'efface)
  seeThrough() {
    const run = this.run, p = run.p, cv = this.renderer.domElement;
    if (run.dying) { SEE.v.z = 0; return; }
    const v = this.v3.set(p.x * S, 24 * S, p.y * S).project(this.camera);
    const z = -this.v3b.set(p.x * S, 0, p.y * S).applyMatrix4(this.camera.matrixWorldInverse).z;
    SEE.v.set((v.x + 1) * 0.5 * cv.width, (v.y + 1) * 0.5 * cv.height, cv.height * 0.21, z + 1.2);
  }

  // effets d'écran : bord rouge (coup reçu, puis pouls quand les PV sont bas), éclair blanc, bandes de cinéma
  screen(dt) {
    const run = this.run, p = run.p, o = this.scr;
    const low = p.hp < p.maxHp * 0.3 && !run.dying ? 0.24 + 0.14 * Math.sin(this.t * 5.5) : 0;
    const want = Math.max(low, run.dying ? 0.6 : 0, Math.min(0.62, (run.hurtFlash || 0) * 3));
    o.hurt += (want - o.hurt) * Math.min(1, dt * (want > o.hurt ? 22 : 6));
    o.bars += ((run.cineT > 0.25 || (run.celebT > 0.4 && run.killcam) ? 0.085 : 0) - o.bars) * Math.min(1, (dt || 0.016) * 7); if (o.bars < 0.002) o.bars = 0;
    o.flash = Math.max(0, o.flash - dt * 2.6);
    return o;
  }

  // le héros est aussi sur le calque 1 (passes de la silhouette) : seulement ses pièces opaques (l'aura, son halo
  // au sol et ses étincelles, transparents, dessineraient sinon un grand rectangle bleu derrière le chemin)
  layer(o) { o.traverse(c => { if (c.isMesh && !c.material?.transparent) c.layers.enable(1); else c.layers.disable(1); }); }
  xray() {
    const R = this.renderer, sc = this.scene, cam = this.camera, run = this.run;
    if (run.dying || !this.hero.root.visible) return;
    const bg = sc.background;
    sc.background = null;
    R.clearStencil();
    cam.layers.set(1);
    sc.overrideMaterial = this.markMat; R.render(sc, cam);
    sc.overrideMaterial = this.xrayMat; R.render(sc, cam);
    sc.overrideMaterial = null; cam.layers.set(0);
    sc.background = bg;
  }

  onEvent(ev) {
    const hs = this.hs;
    if (ev.type === 'hurt') hs.hurt = 0.16;
    else if (ev.type === 'hit') ev.e.g_sq = 1;
    else if (ev.type === 'kill') this.pops.push({ e: ev.e, t: 0, max: ev.e.boss ? 0.5 : 0.16, x: ev.e.x, y: ev.e.y });
    else if (ev.type === 'elite' && ev.e) ev.e.g_new = 1;
    else if (ev.type === 'enemyDash' || ev.type === 'bossDash') ev.e.g_trail = 0.5;
    else if (ev.type === 'director') this.phase = ev.phase;
  }

  // ambiance : la folie (chrono écoulé) rougit le ciel et la brume ; lampe du héros dans les mondes sombres
  // pic de la horde (rythme des vagues) : lumière un peu plus chaude et plus sombre, le temps du pic
  mood(dt) {
    const run = this.run, L = this.look, ot = run.overtime > 0 ? Math.min(1, 0.35 + (run.otLevel || 1) * 0.09) : 0;
    this.otK = (this.otK || 0) + (ot - (this.otK || 0)) * Math.min(1, dt * 2);
    const sp = this.phase === 'spike' && !ot ? 1 : 0;
    this.spK = (this.spK || 0) + (sp - (this.spK || 0)) * Math.min(1, dt * 1.5);
    const k = this.otK, s = this.spK;
    const fogT = col(L.fog), red = col('#5a0a10');
    this.scene.fog.color.copy(fogT).lerp(red, k * 0.75 + s * 0.12);
    this.scene.background.copy(this.scene.fog.color);
    this.hemi.color.copy(col(L.sky)).lerp(col('#ff7a5a'), k * 0.55 + s * 0.15);
    const F = this.full ? 1 : 0; // avec les ombres : moins de lumière du ciel, plus de soleil (relief)
    this.hemi.intensity = L.hemi * (1 - k * 0.22 - s * 0.06) * (F ? 0.78 : 1);
    this.sun.color.copy(col(L.sun)).lerp(col('#ff6a4a'), k * 0.6 + s * 0.15);
    this.sun.intensity = L.sunI * (1 - k * 0.1) * (F ? (L.dark ? 1.5 : 1.42) : 1);
    // folie : le brouillard se resserre, le bord des monstres rougeoie
    const f = this.scene.fog, far = this.D * (L.dark ? 2.0 : 2.6) / (L.fogK || 1);
    f.far = far * (1 - k * 0.22); f.near = this.D * 0.92 * (1 - k * 0.2);
    RIM.c.value.copy(col(L.rim || '#fff4e0')).lerp(col('#ff4a2a'), k * 0.8);
    RIM.w.value = (L.rimW ?? 0.35) + k * 0.3;
    if (this.lamp) { const p = run.p; this.lamp.position.set(p.x * S, 5, p.y * S + 2.5); }
  }

  // ---------- Héros et familier ----------
  drawHero(dt) {
    const run = this.run, p = run.p, hs = this.hs, H = this.hero, fx = this.fx;
    const evo = Math.max(0, Math.min(4, p.evo | 0));
    if (evo !== this.heroEvo) { this.heroEvo = evo; H.setEvo?.(evo); this.layer(H.root); }
    // attaque : repérée sur les effets et les tirs du héros
    for (const f of run.fx) if (!f.g_seen) { f.g_seen = 1; if (f.type === 'slash' || f.type === 'beam') { hs.atk = 1; hs.atkA = f.a; } }
    for (const s of run.shots) if (!s.g_seen) { s.g_seen = 1; if ((s.type === 'arrow' || s.type === 'crystal' || s.type === this.hero.atkShot) && hs.atk < 0.9) { hs.atk = 1; hs.atkA = Math.atan2(s.vy, s.vx); } }
    const cls = run.cls.id;
    if (hs.atk > 0) hs.atk = Math.max(0, hs.atk - dt * (cls === 'archer' ? 3 : cls === 'mage' ? 4 : 5));
    if (p.moving || Math.hypot(p.face.x, p.face.y) > 0.1) hs.face = Math.atan2(p.face.y, p.face.x);
    if (hs.hurt > 0) hs.hurt -= dt;
    const blink = p.inv > 0 && p.inv <= 0.5 && run.hurtFlash > 0 && Math.floor(this.t * 20) % 2;
    H.root.visible = !blink;
    H.root.position.set(p.x * S, 0, p.y * S); // le modèle gère lui-même la hauteur du saut (pose.air)
    H.update(dt, {
      t: this.t, moving: p.moving && !run.dying, speed01: Math.max(0.4, p.speed01 ?? 1), air: p.h, vy: p.vh, atk: hs.atk, atkA: hs.atkA, dirA: hs.face,
      hurt: hs.hurt > 0 ? Math.min(1, hs.hurt / 0.1) : 0, inv: p.inv > 0.5, dead: !!run.dying,
    });
    // ombre, anneau d'équipe bleu
    const sh = 1 - Math.min(0.45, p.h / 200);
    if (!run.dying) {
      fx.shadow(p.x, p.y, 34 * sh, 0.42);
      fx.ringAt(p.x, p.y, 21, '#4aa8ff', 0.9, 0.18, 0.2, 1, 0, 0, 0, 0.7);
    }
    const pet = run.pet;
    if (pet && this.pet) {
      this.pet.root.position.set(pet.x * S, 0, pet.y * S);
      const dx = p.x - pet.x, dy = p.y - pet.y;
      this.pet.update(dt, { t: this.t, moving: Math.hypot(dx, dy) > 30, dirA: Math.atan2(dy, dx) });
      fx.shadow(pet.x, pet.y, 20, 0.3);
    }
  }

  // ---------- Monstres (instanciés par type) ----------
  drawMonsters(dt) {
    const run = this.run, t = this.t, s = this.ms, fx = this.fx, cx = this.cam.x, cy = this.cam.y;
    // foule (beaucoup de monstres à l'écran) : modèles allégés, avec hystérésis pour ne pas clignoter
    const lod = this.lodOn = this.nVis > 120 ? true : this.nVis < 85 ? false : !!this.lodOn;
    for (const P of this.pools.values()) { P.begin(); P.useLo = lod; }
    const ot = run.overtime > 0;
    let nVis = 0;
    for (const e of run.enemies) {
      if (e.dead) continue;
      const ex = e.x - cx, ey = e.y - cy;
      if (ex < -400 || ex > 400 || ey < -900 || ey > 640) continue; // hors du champ
      nVis++;
      if (e.burrowed && e.jumpH < -40) { fx.mound(e); continue; }
      const P = this.pool(e.mdl || e.def, e.boss ? 'b' : e.elite ? 'e' : 'n'); // mdl : forme du giga boss selon sa phase
      const body = e.def.body, age = run.time - e.born;
      let up = e.fly * 0.9, sq = e.g_sq || 0;
      if (e.fly) up += Math.sin(e.bob * 0.45) * 3;
      if (e.jumpH > 0) up += e.jumpH; else if (e.jumpH < 0) up += e.jumpH * 0.12;
      if (e.g_mini > 0) { // le champion tombe du ciel puis fend le sol
        e.g_mini -= dt * 2.4;
        if (e.g_mini <= 0) fx.miniLand(e); else up += e.g_mini * e.g_mini * 320;
      }
      if (sq > 0) e.g_sq = Math.max(0, sq - dt * 9);
      let k = e.r / 16;
      if (age < 0.3) { k *= backOut(clamp(age / 0.3, 0, 1)); if (!e.g_sp) { e.g_sp = 1; fx.puff(e.x, e.y, 3, e.r * 0.5, 0.45); } }
      const a = e.act;
      if (a && a.stage === 0 && (a.kind === 'dash' || a.kind === 'strafe' || a.kind === 'stomp')) sq = Math.max(sq, 0.35 + Math.sin(t * 40) * 0.25);
      const big = e.boss || e.elite;
      s.x = e.x * S; s.y = Math.max(0, up) * S; s.z = e.y * S;
      s.rot = Math.PI / 2 - e.ang; s.scale = k; s.anim = e.bob; s.sq = sq * (e.boss ? 0.25 : e.elite ? 0.5 : 1);
      s.flash = e.flash > 0 ? 1 : 0; // les gros monstres atténuent eux-mêmes le flash
      if (e.g_new > 0) { e.g_new -= dt * 1.5; s.flash = Math.max(s.flash, e.g_new); }
      s.freeze = e.freeze > 0; s.mad = !!(e.mad || (ot && !e.boss)); s.alpha = body === 'ghost' ? 0.88 : 1;
      P.add(e, s);
      // traînée de charge : images fantômes
      if (e.g_trail > 0) {
        e.g_trail -= dt;
        const vx = (a ? a.dx : e.dashX) || 0, vy = (a ? a.dy : e.dashY) || 0, x0 = s.x, z0 = s.z, f0 = s.flash;
        for (let i = 1; i <= 2; i++) { s.x = x0 - vx * i * e.r * 0.8 * S; s.z = z0 - vy * i * e.r * 0.8 * S; s.alpha = 0.3 / i; s.flash = 0.6; P.add(e, s); }
        s.x = x0; s.z = z0; s.flash = f0; s.alpha = 1;
      }
      fx.enemyDeco(e, up);
    }
    // morts : le monstre gonfle en blanc et disparaît
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const d = this.pops[i], e = d.e;
      d.t += dt;
      const kk = d.t / d.max;
      if (kk >= 1) { this.pops.splice(i, 1); continue; }
      const P = this.pool(e.mdl || e.def, e.boss ? 'b' : e.elite ? 'e' : 'n');
      s.x = d.x * S; s.y = Math.max(0, e.fly * 0.9) * S; s.z = d.y * S; s.rot = Math.PI / 2 - e.ang;
      s.scale = e.r / 16 * (1 + kk * 0.35); s.sq = kk; s.flash = 1; s.freeze = false; s.mad = false; s.anim = e.bob; s.alpha = 1 - kk;
      P.add(e, s);
    }
    for (const P of this.pools.values()) P.end();
    this.nVis = nVis;
  }

  dispose() {
    try {
      this.overlay.dispose();
      for (const P of this.pools.values()) P.dispose();
      this.hero.dispose?.(); this.pet?.dispose?.();
      this.fx.dispose(); this.obj.dispose();
      this.world.dispose();
      this.markMat.dispose(); this.xrayMat.dispose(); this.post?.dispose(); this.sun.shadow.map?.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
    } catch (e) { /* rien */ }
    RIM.c.value.set('#fff4e0'); RIM.w.value = 0.35; RIM.d.value = 0; // menus : reflet neutre
    SEE.v.set(0, 0, 0, 0); // menus (bandeaux des mondes) : décor entier
    this.c3.remove();
  }
}
