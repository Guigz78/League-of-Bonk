// Commentaires de Pompon pendant une partie spéciale (défi de la semaine, mode infini) : une bulle courte en haut de
// l'écran, sans pause, 5 s, une à la fois. Événements : run.onMission (js/mission.js, js/run.js).
import { PETS } from './data.js';
import { creatureURL } from './visuals.js';
import { sfx } from './audio.js';
import { $, esc } from './ui.js';

// typographie française : espace insécable avant ! ? : ;
const say = t => esc(t).replace(/ ([!?:;»])/g, '\u00a0$1').replace(/([«]) /g, '$1\u00a0');

let bubbleT = 0;
function bubble(text, tries = 0) {
  const hud = $('.run .hud'), P = PETS.poro; if (!hud) return;
  hud.querySelector('.pom-say')?.remove(); // l'ancienne bulle s'efface tout de suite
  // une grande bannière est affichée (mission accomplie) : la bulle attend qu'elle parte (4 s au plus)
  if ($('#banner.show') && tries < 16) return void setTimeout(() => bubble(text, tries + 1), 250);
  const el = document.createElement('div');
  el.className = 'pom-say';
  el.innerHTML = `<img src="${creatureURL('pet-poro', P.body, P.pal)}" alt=""><span><b>${esc(P.name)}</b>${say(text)}</span>`;
  hud.appendChild(el);
  const run = $('.run'); run?.classList.add('taunting'); // le guide de la première partie s'efface le temps de la bulle
  sfx('talkHi');
  requestAnimationFrame(() => el.classList.add('in'));
  clearTimeout(bubbleT);
  bubbleT = setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); run?.classList.remove('taunting'); }, 500); }, 5000);
}

// m : mission de la partie ; ev : événement ; au plus un commentaire toutes les 9 s (sauf ceux de la mission)
let lastChat = 0;
const said = new Set();
export function missionChatter(m, ev, d = {}) {
  const now = performance.now();
  if (!m || ($('.run .coach') && ev !== 'done')) return; // pas pendant le guide de la première partie
  if (ev === 'start') said.clear();
  const key = ev + (ev === 'lowhp' ? Math.floor(now / 20000) : '');
  if (said.has(key) && ev !== 'item' && ev !== 'guard') return;
  const urgent = ev === 'item' || ev === 'guard' || ev === 'done' || ev === 'half' || ev === 'potLow';
  if (!urgent && now - lastChat < 9000) return;
  let t = '';
  if (ev === 'start') t = m.type === 'collect' ? `Suis les flèches vers les ${m.icon} ! Chacun est gardé : sois prêt.`
    : m.type === 'survive' ? `Tiens ${m.t} secondes ! Une horde va arriver : bouge sans arrêt.`
    : m.type === 'defend' ? 'Ils veulent la marmite ! Reste dans son cercle : quand tu es là, elle encaisse 4 fois moins.'
    : m.type === 'endless' ? 'Pas de boss, pas de portail : on tient le plus longtemps possible !'
    : 'Les gardes sont marqués d\'une 🎯. Va les chercher !';
  else if (ev === 'item') t = d.k >= d.n ? '' : d.n - d.k === 1 ? `Plus qu'un ${m.icon} ! Tu y es presque !` : d.k === 1 ? `Et d'un ! Encore ${d.n - d.k}.` : `${d.k}/${d.n} ! On tient le bon bout.`;
  else if (ev === 'guard') t = d.k >= d.n ? '' : `Un garde de moins ! Encore ${d.n - d.k}.`;
  else if (ev === 'half') t = 'À mi-chemin ! Courage, ils fatiguent !';
  else if (ev === 'lowhp') t = 'Aïe aïe aïe ! Fais attention, tu n\'as presque plus de PV !';
  else if (ev === 'potLow') t = 'La marmite ne tient plus qu\'à un fil ! Reviens vite !';
  else if (ev === 'done') t = 'C\'est gagné ! Le portail s\'ouvre, file dedans !';
  if (!t) return;
  said.add(key); lastChat = now;
  bubble(t);
}
