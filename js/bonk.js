// Le BONK, le geste du jeu : courir charge la massue, lever le doigt frappe. Les monstres proches s'envolent, retombent plus
// loin et bousculent ceux qu'ils touchent. Plus il y a de monstres dans le cercle, mieux c'est (« MÉGA BONK », « BONKOMANIA ») :
// on rassemble la horde, puis on lâche. Jamais de coup gâché : sans monstre à portée, la massue reste chargée.
// Mélangé à Run (Object.assign) comme giga.js. Accroches dans run.js : constructor (initBonk), update (bonkTick),
// updateEnemies (tossStep), bindInput (bonkRelease quand le doigt se lève). Rendu : événements 'bonkReady', 'bonk', 'bonkLand'.
import { save } from './save.js';
import { HALF } from './data.js';
import { sfx, buzz } from './audio.js';
import { esc } from './ui.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// BK (exporté : le simulateur d'équilibrage peut le modifier) : run = secondes de course pour charger ; R = rayon ; k = dégâts
// (× attaque du héros), evo = en plus par stade d'évolution, boss / elite = multiplicateur ; vz, g, push = envol des monstres ;
// land / landK = rayon et part des dégâts quand ils retombent sur d'autres ; mega / mania = nombre de monstres des paliers ;
// inv = invulnérabilité (s) ; gems = rayon où les gemmes sont aspirées
export const BK = { run: 2.6, runMin: 1.5, R: 135, k: 3, evo: 0.12, boss: 1.4, elite: 1.2, vz: 640, g: 2200, push: 330, land: 46, landK: 0.35, mega: 10, mania: 25, inv: 0.4, gems: 230 };

export const BONK_METHODS = {
  initBonk() { this.bonk = 0; this.bonkTold = false; this.bonkKey = false; Object.assign(this.track, { bonks: 0, bonkBest: 0 }); },
  bonkR() { return BK.R * Math.min(1.6, this.p.area) * (this.p.bonkArea || 1); },
  // monstres que le coup toucherait maintenant
  bonkTargets() {
    const p = this.p, R = this.bonkR(), out = [];
    for (const e of this.enemies) {
      if (e.dead || e.burrowed || e.toss || e.invuln > 0) continue;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (R + e.r * 0.6) ** 2) out.push(e);
    }
    return out;
  },
  // joueur qui n'a encore presque jamais frappé : l'écran lui montre quoi faire
  bonkNew() { return (save.stats.bonks | 0) + this.track.bonks < 5; },

  bonkTick(dt) {
    const p = this.p;
    if (this.entering || this.dying) return;
    if (this.bonk < 1 && p.moving) {
      this.bonk = Math.min(1, this.bonk + dt * p.speed01 / Math.max(BK.runMin, BK.run * Math.min(1, p.haste)));
      if (this.bonk >= 1) { this.emit('bonkReady', { x: p.x, y: p.y }); sfx('bonkReady'); }
    }
    // joueur qui connaît déjà le jeu : le nouveau geste est expliqué une fois, quand il sert
    if (this.bonk >= 1 && !this.bonkTold && !this.coachOn && this.bonkNew() && this.bonkTargets().length >= 3) {
      this.bonkTold = true;
      this.banner('<small>Massue chargée !</small>Levez le doigt : BONK !', 3000, 'small');
    }
    // clavier : relâcher les flèches frappe aussi
    if (!this.joy) { const k = p.moving && this.keys.size > 0; if (this.bonkKey && !this.keys.size) this.bonkRelease(); this.bonkKey = k; }
  },

  // le doigt se lève : si la massue est chargée et qu'il y a quelqu'un à frapper, BONK !
  bonkRelease() {
    if (this.bonk < 1 || this.paused || this.over || this.dying || this.entering) return false;
    const L = this.bonkTargets(), n = L.length;
    if (!n) return false;
    const p = this.p, R = this.bonkR(), T = this.track, tier = n >= BK.mania ? 2 : n >= BK.mega ? 1 : 0;
    const dmg = p.atk * p.dmgMul * BK.k * (1 + BK.evo * p.evo) * (p.bonkMul || 1);
    this.bonk = 0; this.bonkTold = true; this.curW = null;
    T.bonks++; T.bonkBest = Math.max(T.bonkBest, n);
    p.inv = Math.max(p.inv, BK.inv);
    for (const e of L) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      if (e.boss) { this.hitEnemy(e, dmg * BK.boss, { legend: true, color: '#ffd54a' }); continue; }
      if (e.elite) { // trop lourd pour s'envoler : il recule, sonné, et son attaque est coupée
        e.act = null; e.jumpH = 0; e.slow = Math.max(e.slow, 1.4);
        this.hitEnemy(e, dmg * BK.elite, { legend: true, color: '#ffd54a', knock: 900, kx: nx, ky: ny });
        continue;
      }
      const w = clamp(e.knockMul || 1, 0.35, 1.15), pu = BK.push * w * (1.25 - 0.5 * Math.min(1, d / R)) * (0.85 + Math.random() * 0.3);
      e.act = null; e.freeze = 0;
      e.toss = { vx: nx * pu, vy: ny * pu, vz: BK.vz * (0.65 + 0.35 * w) * (0.85 + Math.random() * 0.3), h: Math.max(0, e.jumpH), dmg, spin: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 8) };
      e.flash = 0.12;
    }
    // la massue balaie les tirs et ramène les gemmes
    this.eshots = this.eshots.filter(s => (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > (R * 1.1) ** 2);
    const G2 = (BK.gems * (p.magnet > 0 ? Math.max(1, p.magnet / 112) : 1)) ** 2;
    for (const it of this.pickups) if ((it.type === 'xp' || it.type === 'gold') && (it.x - p.x) ** 2 + (it.y - p.y) ** 2 < G2) it.pull = true;
    if (tier) p.ult = Math.min(100, p.ult + (tier > 1 ? 20 : 8));
    if (tier > 1) {
      const g = Math.max(2, Math.round((4 + this.zone.id * 2) * this.diff.gold * this.base.gold * this.wm.gold));
      this.gold += g; this.text(p.x, p.y, 40, `+${g} or`, '#ffd54a', 1.1);
    }
    this.emit('bonk', { x: p.x, y: p.y, R, n, tier });
    this.hitStop = Math.max(this.hitStop, [0.06, 0.09, 0.15][tier]);
    this.shake = Math.max(this.shake, [7, 11, 17][tier]);
    sfx('bonk'); sfx(['stomp', 'boom', 'gigaBonk'][tier]); buzz([30, 50, 90][tier]);
    return true;
  },

  // monstre en l'air : il tournoie, retombe, prend le coup à l'atterrissage et bouscule ses voisins
  tossStep(e, dt) {
    const t = e.toss, A = this.arena, lim = HALF - 30;
    e.x = clamp(e.x + t.vx * dt, -lim, lim); e.y = clamp(e.y + t.vy * dt, -lim, lim);
    if (A) { // l'arène reste fermée dans les deux sens
      const ax = e.x - A.x, ay = e.y - A.y, ad = Math.hypot(ax, ay) || 1, m = e.inArena ? A.R - e.r * 0.6 : A.R + e.r * 0.8 + 6;
      if (e.inArena ? ad > m : ad < m) { e.x = A.x + ax / ad * m; e.y = A.y + ay / ad * m; }
    }
    t.h += t.vz * dt; t.vz -= BK.g * dt;
    e.jumpH = Math.max(0, t.h); e.ang = (e.ang + t.spin * dt) % TAU;
    if (t.h > 0 || t.vz > 0) return;
    e.toss = null; e.jumpH = 0; e.kx = e.ky = 0; e.slow = Math.max(e.slow, 0.5);
    this.emit('bonkLand', { x: e.x, y: e.y, r: e.r });
    for (const o of this.grid.query(e.x, e.y, BK.land + 24)) {
      if (o === e || o.dead || o.toss || o.burrowed) continue;
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d < BK.land + o.r * 0.5) this.hitEnemy(o, t.dmg * BK.landK, { legend: true, quiet: true, noCrit: true, knock: 170, kx: dx / d, ky: dy / d });
    }
    this.hitEnemy(e, t.dmg, { legend: true, color: '#ffd54a' });
  },
};
