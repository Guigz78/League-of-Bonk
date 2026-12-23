// « Soutenir le jeu » : partager le jeu (toujours) et faire un don (lien SUPPORT_URL de config.js).
// Un don n'achète rien dans le jeu. Dans l'app iPhone, le lien de don est caché : Apple impose l'achat intégré.
import { modal, toast, esc } from './ui.js';
import { iconImg } from './art.js';
import { isNative } from './native.js';
import { SUPPORT_URL } from './config.js';

const GAME_URL = 'https://guigz78.github.io/League-of-Bonk/';
export const tipLink = () => (!isNative && /^https:\/\/[^\s"'<>]+$/.test(SUPPORT_URL) ? SUPPORT_URL : '');
export const supportLabel = () => (tipLink() ? 'Soutenir le jeu' : 'Partager le jeu');

export async function shareGame() {
  const d = { title: 'Bonkomania', text: 'Des hordes de monstres, une grosse massue et… BONK ! Viens jouer, c\'est gratuit.', url: GAME_URL };
  try {
    if (navigator.share) { await navigator.share(d); return; }
    await navigator.clipboard.writeText(GAME_URL);
    toast(`${iconImg('check', 18)} Lien du jeu copié`);
  } catch (e) { if (e?.name !== 'AbortError') toast(`Lien du jeu : <b>${GAME_URL.replace('https://', '')}</b>`, 5000); }
}

export async function supportSheet() {
  const tip = tipLink();
  if (!tip) return shareGame();
  const v = await modal({
    title: 'Soutenir le jeu',
    cls: 'support-modal',
    body: `<p class="sup-t">Le jeu est gratuit, sans publicité. Si vous vous amusez, vous pouvez aider :</p>
      <a class="btn primary big sup-tip" href="${esc(tip)}" target="_blank" rel="noopener noreferrer">${iconImg('heart', 20)} Faire un don</a>
      <p class="muted sup-n">Le don est libre et n'achète rien dans le jeu. Le paiement se fait sur un site extérieur sécurisé.</p>`,
    buttons: [{ label: 'Fermer', cls: 'ghost', value: false }, { label: `${iconImg('swap', 16)} Partager`, cls: 'ghost', value: 'share' }],
    dismissable: true,
  });
  if (v === 'share') await shareGame();
}

// carte en bas de la boutique
export const supportCard = () => `<button class="sup-card" data-act="support">${iconImg('heart', 26)}<span><b>${supportLabel()}</b><small>${tipLink() ? 'Un petit don ou un partage fait grandir le jeu' : 'Invitez un ami à venir jouer'}</small></span><i>›</i></button>`;
