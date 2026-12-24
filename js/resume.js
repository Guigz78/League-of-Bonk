// Partie en cours gardée sur l'appareil : l'iPhone ferme les pages en arrière-plan quand il manque de mémoire, et la partie
// était perdue. Une photo de la partie est prise toutes les SNAP s et quand on quitte l'écran ; l'accueil propose ensuite de
// reprendre (même monde, même niveau, mêmes armes) ou de terminer et prendre le butin. Les monstres présents ne sont pas
// gardés : on repart avec 3 s d'invulnérabilité. Un boss commencé est à refaire (l'autel est de nouveau libre).
// Pas pour les parties spéciales (défi de la semaine, mode infini). Rangé à part de la sauvegarde : jamais envoyé en ligne.
import { ZONES, CLASSES, WEAPONS, TOMES, BOONS } from './data.js';
import { save } from './save.js';

const KEY = 'lob_run_v1';
export const SNAP = 4;
const P_KEYS = ['x', 'y', 'hp', 'level', 'xp', 'xpNext', 'ult', 'aegis', 'shieldHit', 'evo', 'tomes', 'boons', 'tv', 'bv', 'tr'];
const R_KEYS = ['stage', 'runTime', 'kills', 'gold', 'comboBest', 'heat', 'lootLuck', 'runHp', 'revived', 'phoenix', 'rerolls', 'skips', 'pending', 'lsX', 'bonk', 'nextElite', 'swarmN', 'chestCost', 'called'];

export function savedRun() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s && s.v === 1 && ZONES[s.z] && ZONES[s.sz] && CLASSES[s.cls] && s.p?.weapons?.length && s.p.weapons.every(w => WEAPONS[w.id])
      && Object.keys(s.p.tomes || {}).every(k => TOMES[k]) && Object.keys(s.p.boons || {}).every(k => BOONS[k]) ? s : null;
  } catch (e) { return null; }
}
export function clearRun() { try { localStorage.removeItem(KEY); } catch (e) { /* stockage indisponible */ } }
// K.O. : la partie n'est plus à reprendre, mais son butin reste à prendre si l'appli se ferme avant le bilan
export function koRun() { const s = savedRun(); if (s) { s.ko = 1; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* plein */ } } }

export function saveRun(r) {
  if (r.special || r.over || r.dying || r.entering) return false;
  const p = r.p, won = !!r.portal; // boss battu : le portail est ouvert
  const s = { v: 1, at: Date.now(), seed: r.seed, cls: r.cls.id, z: r.zone.id, sz: r.startZone, diff: r.diffId, abyss: r.abyss, boosts: r.boosts, easy: r.easy,
    route: r.route, cleared: r.cleared, track: r.track, wm: r.wm, sk: r.sk, won, giga: !!r.gigaWon, time: won || r.bossSpawned ? Math.min(r.time, r.duration - 20) : r.time, swarms: r.swarms,
    mini: r.miniDone && !(r.mini && !r.mini.dead), totems: r.totems.map(t => +!!t.used), chests: r.chests.map(c => +!!c.open), shrines: r.shrines.map(c => +!!c.used),
    drops: r.dropChests.filter(c => !c.open).map(c => [Math.round(c.x), Math.round(c.y)]) };
  for (const k of R_KEYS) s[k] = r[k];
  s.p = {}; for (const k of P_KEYS) s.p[k] = p[k];
  s.p.weapons = p.weapons.map(w => ({ id: w.id, lv: w.lv, rb: w.rb || 0, r: w.r || 0, evo: !!w.evo, told: !!w.told }));
  // au sol : le butin du boss est déjà gagné, les autres coffres restent à leur place, les gemmes font une seule grosse gemme
  s.loot = r.loot.slice(); s.ground = []; s.gems = 0;
  for (const it of r.pickups) {
    if (it.taken) continue;
    if (it.type === 'loot') { if (it.boss) s.loot.push({ tier: it.tier, zone: r.zone.id, ...(it.giga ? { giga: 1 } : {}) }); else s.ground.push([Math.round(it.x), Math.round(it.y), it.tier, +!!it.hidden]); }
    else if (it.type === 'xp') s.gems += it.v;
    else if (it.type === 'gold' && won) s.gold += it.v;
  }
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
}

// remet une partie toute neuve (new Run avec les mêmes réglages, pas encore commencée) dans l'état de la photo
export function restoreRun(r, s) {
  const p = r.p;
  r.startZone = s.sz; r.stage = s.stage; r.runTime = s.runTime; r.runHp = s.runHp;
  r.setupWorld();
  for (const k of R_KEYS) if (s[k] !== undefined) r[k] = s[k];
  r.route = s.route.slice(); r.cleared = s.cleared.slice(); r.loot = s.loot.slice();
  Object.assign(r.track, s.track); r.track.route = r.route;
  Object.assign(r.wm, s.wm); Object.assign(r.sk, s.sk);
  for (const k of P_KEYS) if (s.p[k] !== undefined) p[k] = s.p[k];
  p.weapons = s.p.weapons.map(w => ({ ...w, t: 0.4, a: 0 }));
  r.recalc();
  p.hp = Math.max(1, Math.min(p.maxHp, s.p.hp)); p.inv = 3;
  r.time = Math.max(0, s.time); r.openAt = r.time; r.swarms = s.swarms.filter(t => t > r.time + 5); r.nextElite = Math.max(r.nextElite, r.time + 6);
  r.miniDone = s.mini; r.miniAt = Math.max(r.miniAt, r.time + 8);
  s.totems.forEach((u, i) => { if (r.totems[i]) { r.totems[i].used = !!u; if (u) r.totems[i].charge = 1; } });
  s.chests.forEach((u, i) => { if (r.chests[i]) r.chests[i].open = !!u; });
  s.shrines.forEach((u, i) => { if (r.shrines[i]) { r.shrines[i].used = !!u; if (u) r.shrines[i].charge = 1; } });
  r.dropChests = s.drops.map(([x, y]) => ({ x, y, open: false }));
  r.pickups = s.ground.map(([x, y, tier, hidden]) => ({ type: 'loot', x, y, tier, hidden: !!hidden, t0: r.time }));
  if (s.gems > 0) r.pickups.push({ type: 'xp', x: p.x + 90, y: p.y, v: s.gems, spin: 0 });
  if (s.won) { // boss déjà battu : portail ouvert (celui du giga boss ramène à l'accueil)
    r.altar.used = true; r.altar.charge = 1; r.bossSpawned = true; r.gigaWon = s.giga;
    r.portal = { x: s.giga ? p.x : 0, y: s.giga ? p.y - 160 : 0, R: s.giga ? 70 : 60, charge: 0, t: 0, ...(s.giga ? { home: true } : {}) };
  }
  r.resumed = true;
  if (save.cls !== s.cls) save.cls = s.cls;
}
