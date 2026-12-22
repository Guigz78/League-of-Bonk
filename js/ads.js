// Publicité récompensée (volontaire) : seulement si une vraie régie est branchée.
// App iPhone : window.LoBNative.showRewardedAd() (AdMob), à brancher avec le compte développeur Apple.
// Navigateur : aucune publicité, la deuxième chance est offerte.
export const hasAds = () => typeof window.LoBNative?.showRewardedAd === 'function';

// true = le joueur a droit à sa récompense
export async function showRewardedAd() {
  if (!hasAds()) return true;
  try { return !!(await window.LoBNative.showRewardedAd()); } catch (e) { return false; }
}
