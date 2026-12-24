// Lance les tests du jeu dans un vrai Chromium (Playwright), téléphone iPhone 13 ou iPhone SE simulé.
// Chaque test est un script autonome : on le lance, on lit ce qu'il affiche et on vérifie les résultats attendus (ok) et
// l'absence de signes de problème (bad, plus les erreurs JavaScript). Captures et journaux : tests/out/.
// Usage : node tests/run.mjs            (tous les tests, ~20 à 40 min)
//         node tests/run.mjs --rapide   (les tests courts, ~5 min)
//         node tests/run.mjs première mythic   (seulement ceux dont le nom contient un de ces mots)
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { serve } from './server.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(DIR, 'out');
// name : nom affiché ; f : script ; env : variables (VP = 13 ou se) ; ok : à trouver ; bad : à ne pas trouver ; rapide : test court
const TESTS = [
  { name: 'données', f: 'data-audit.mjs', ok: [/données cohérentes/], rapide: true },
  { name: 'logique', f: 'logic.mjs', ok: [/(\d+)\/\1 OK/], rapide: true },
  { name: 'saison', f: 'season-units.mjs', ok: [/tous les tests passent/], rapide: true },
  { name: 'ancienne sauvegarde', f: 'old-save.mjs', ok: [/overflow 0/, /chargée : or true \| parties true \| objets true \| secours non/, /noms : crabe true \| armure true/], rapide: true },
  { name: 'joystick tactile', f: 'joystick.mjs', ok: [/doigt posé : avance .* doigt levé : arrêté .* scroll page : 0/], rapide: true },
  { name: 'barre du haut 13', f: 'topbar.mjs', env: { VP: '13' }, ok: [/^barre : .*déborde false/m], bad: [/déborde true/, /:(?!40h)\d+h /], rapide: true },
  { name: 'barre du haut SE', f: 'topbar.mjs', env: { VP: 'se' }, ok: [/^barre : .*déborde false/m], bad: [/déborde true/, /:(?!40h)\d+h /], rapide: true },
  { name: 'connexion', f: 'login.mjs', env: { VP: '13' }, rapide: true,
    ok: [/Google \(web\) : \/auth\/v1\/authorize provider google/, /app Google : fenêtre ouverte true \| provider google \| retour com\.guigz78\.leagueofbonk:\/\/login \| PKCE true/, /app après retour : .*"status":"synced".*bande false \| bouton compte connecté true/,
      /conflit : fenêtre true .*Deux sauvegardes/i, /conflit : choix en ligne → or 77[0-9 ]{3} \| état (synced|syncing)/] },
  { name: 'première partie', f: 'first-run.mjs', env: { VP: 'se' }, rapide: true,
    ok: [/titre : BONKO ?MANIA/i, /accueil : jouer true \| histoire false/, /lancée : niveau 1\/3 .*\| facile true \| guide true/i, /portail : menu true/, /niveau 2 : stage 1 \| guide fini true \| PV monstres ×0\.80/,
      /anciens titres : joueur nouveau 0 \| joueur ancien 2, affiché « Héros de la Soupe »/, /familier Plume gardé : true/, /no errors/] },
  { name: 'soutenir le jeu', f: 'support.mjs', rapide: true,
    ok: [/avec lien : fiche https:\/\/exemple\.fr\/don _blank noopener noreferrer \| partage https:\/\/guigz78\.github\.io\/League-of-Bonk\//, /sans lien : fiche aucune \| partages 1 \| options Partager le jeu/,
      /lien refusé : fiche aucune/, /app iPhone : fiche aucune/, /deuxième chance sans pub : true \| écran de pub 0/, /no errors/] },
  { name: 'forge, coffres, options', f: 'screens-split.mjs', env: { VP: 'se' }, rapide: true,
    ok: [/fabrication : objets (\d+) → (?!\1)\d+ \| pièces arme commune 4 \| animation fermée true/, /fusion : pièces arme commune 0, peu commune 2 \| forge affichée true/,
      /case choisie : weapon 1/, /coffres : restants 0 \| accueil true/, /graphismes : lite/, /compte : .+ \| 6 chiffres/, /bande « Plus tard » : (cachée true \| mémorisée true|pas de bande)/, /no errors/] },
  { name: 'équité et lisibilité', f: 'fairplay.mjs', env: { VP: 'se' }, rapide: true,
    ok: [/tireur hors de l'écran : 0 salve\(s\) \| à l'écran : [1-9] salve\(s\)/, /tireurs en même temps au plus : [12]$/m, /coup reçu : foule à ([6-9]\d|1\d\d) px/,
      /décor transparent devant le héros : true/, /bandeau : sous le haut de l'écran true, au-dessus du héros true/, /no errors/] },
  { name: 'BONK 13', f: 'bonk.mjs', env: { VP: '13' }, rapide: true, ok: [/charge partielle : true \| coup 0/, /personne : coup 0 \| massue gardée true/, /en pause : coup 0/,
      /BONK : coup 1 \| frappés 1[0-9] \| envol true \| repoussés true \| blessés 12\/12 \| massue vide true/, /paliers : 0,1,2 \| massue ×1\.40 rayon ×1\.08/, /boss : coup true \| blessé true \| au sol true/, /début : premier monstre proche true/, /no errors/] },
  { name: 'reprise de partie', f: 'resume.mjs', env: { VP: 'se' }, rapide: true, ok: [/fenêtre : .*PARTIE EN COURS.*Terminer Reprendre/i, /accueil : bouton Reprendre/i, /débordement : false/, /reprise identique : true/, /temps : true \| protégé true \| parties comptées 10/,
      /après le boss : portail true \| pas de 2e boss true \| mondes battus 0,1 \| butin true/, /terminer : or true \| coffres true \| monde 2 battu true \| reste null/, /K\.O\. : .*PARTIE TERMINÉE.*Prendre le butin/i, /butin pris : bilan true \| reste null/, /no errors/] },
  { name: 'son en arrière-plan', f: 'audio.mjs', rapide: true,
    ok: [/en jeu : running zone0/, /page cachée : suspended \| après un bruit : suspended/, /retour : running zone0/, /après un calage : sons en cours ([0-9]|1[0-9])$/m, /no errors/] },
  { name: 'hors connexion', f: 'offline.mjs', rapide: true,
    ok: [/cache : lob-v\d+ : \d+ fichiers/, /réseau coupé : oui/, /accueil hors ligne : true \| jouer : true/, /partie hors ligne : true \| 3D : true/, /sons : complet true \| (\d+) fichiers \| attendus \1$/m, /musique hors ligne : zone\d \| bruitages true/, /no errors/] },
  { name: 'image complète', f: 'hq.mjs', ok: [/image : complète true \| ombres true \| halo true/, /erreurs WebGL : 0/, /boss : bandes de cinéma true \| caméra rapprochée true/, /mode léger : direct true \| retour complet true/, /image complète gardée true \| appareil lent : léger true \| allers-retours 0 \| niveau gardé 4/, /no errors/], bad: [/THREE\.WebGLProgram/], rapide: true },
  { name: 'défilement 13', f: 'screens-scroll.mjs', env: { VP: '13', SCROLL: '1' }, ok: [/défilement season-screen/], bad: [/BLOQUÉ/, / ERREUR /] },
  { name: 'défilement SE', f: 'screens-scroll.mjs', env: { VP: 'se', SCROLL: '1' }, ok: [/défilement season-screen/], bad: [/BLOQUÉ/, / ERREUR /] },
  { name: 'objets mythiques', f: 'mythic.mjs', env: { VP: '13' },
    ok: [/faucheuse : mort true/, /renaissance : PV \d+\/\d+, dying undefined, utilisée true/, /2e coup fatal : dying true/, /titan : perdu \d+ PV/, /étoile : lancée 1/] },
  { name: 'modes spéciaux', f: 'modes.mjs', env: { VP: '13' },
    ok: [/liste : .*DÉFI DE LA SEMAINE.*MODE INFINI/i, /partie : \{"kind":"weekly","type":"defend","pot":true/, /défense : marmite [1-9]\d* % /, /bilan : DÉFI RÉUSSI\s!/i,
      /semaine : \{"weekChal":\{"key":"\d{4}-W\d{2}","done":true\},"quêtesSemaine":true,"shards":1\}/, /abandon : marmite tombée après \d+ s \(échec\)/, /échec : DÉFI RATÉ/i,
      /"type":"endless","altar":false,"boss":false/, /bilan infini : (NOUVEAU RECORD|MODE INFINI)/i], bad: [/pas de portail/] },
  { name: 'familiers', f: 'pets.mjs', env: { VP: 'se' },
    ok: [/Tenez 5:00 en mode infini 1:35 \/ 5:00/, /Ouvrez 40 coffres de butin 17 \/ 40/, /titre : FAMILIER 1\/12/i, /annonce : Nouveau familier : Cocotte, Givret, Grigou, Zip, Plume, Gorgothin/,
      /obtenus : poro,cocotte,givret,grigou,zip,plume,gorgothin/, /givret : .*gelés (1[0-9]|[5-9])/, /grigou : .*pièce de 10 → 12 or/, /zip : .*éclairs [1-9]/, /plume : .*XP ×1\.15/,
      /gorgothin : .*élite → 120/, /no errors/] },
  { name: 'partie 3D', f: 'smoke.mjs', ok: [/no errors/] },
  { name: 'expédition et giga boss', f: 'giga.mjs', ok: [/"gigaKills":1/] },
  { name: 'chasse aux bugs 13', f: 'bugs-tour.mjs', env: { VP: '13' }, ok: [/aucun problème/] },
  { name: 'chasse aux bugs SE', f: 'bugs-tour.mjs', env: { VP: 'se' }, ok: [/aucun problème/] },
];
const BAD = [/PAGEERR/, /^CONSOLE /m, /^\s*at .*\.mjs:\d+/m, /triggerUncaughtException/];

const args = process.argv.slice(2), rapide = args.includes('--rapide'), words = args.filter(a => !a.startsWith('--'));
const list = TESTS.filter(t => (!rapide || t.rapide) && (!words.length || words.some(w => (t.name + ' ' + t.f).includes(w))));
fs.mkdirSync(OUT, { recursive: true });
const { port, close } = await serve(0);
console.log(`${list.length} test${list.length > 1 ? 's' : ''} · jeu servi sur le port ${port}\n`);

const run = t => new Promise(resolve => {
  const slug = (t.f.replace('.mjs', '') + (t.env?.VP ? '-' + t.env.VP : '')), out = path.join(OUT, slug);
  const env = { ...process.env, PORT: String(port), OUT: out, ...(t.env || {}) };
  const t0 = Date.now(), ch = spawn(process.execPath, [path.join(DIR, t.f)], { env, cwd: path.resolve(DIR, '..') });
  let log = '';
  ch.stdout.on('data', d => { log += d; }); ch.stderr.on('data', d => { log += d; });
  const kill = setTimeout(() => { log += '\nDÉLAI DÉPASSÉ'; ch.kill('SIGKILL'); }, 25 * 60000);
  ch.on('close', code => {
    clearTimeout(kill);
    fs.writeFileSync(out + '.log', log);
    const missing = (t.ok || []).filter(r => !r.test(log)), found = [...(t.bad || []), ...BAD].filter(r => r.test(log));
    const pass = code === 0 && !missing.length && !found.length && !/DÉLAI DÉPASSÉ/.test(log);
    resolve({ t, pass, code, secs: Math.round((Date.now() - t0) / 1000), missing, found, log, slug });
  });
});

const results = [];
for (const t of list) {
  const tty = process.stdout.isTTY;
  if (tty) process.stdout.write(`… ${t.name}`);
  const r = await run(t); results.push(r);
  process.stdout.write(`${tty ? '\r' : ''}${r.pass ? '✔' : '✘'} ${t.name} (${r.secs} s)\n`);
  if (!r.pass) {
    if (r.code) console.log(`    sortie ${r.code}`);
    for (const m of r.missing) console.log(`    attendu, pas trouvé : ${m}`);
    for (const f of r.found) console.log(`    problème : ${(r.log.match(f) || [''])[0].slice(0, 160)}`);
    console.log(`    journal : tests/out/${r.slug}.log`);
    // sur GitHub, la fin du journal s'affiche directement (les captures sont dans l'artefact « tests-captures »)
    if (process.env.CI) console.log(r.log.trim().split('\n').slice(-15).map(l => '    | ' + l.slice(0, 220)).join('\n'));
  }
}
close();
const ko = results.filter(r => !r.pass);
console.log(`\n${results.length - ko.length}/${results.length} tests réussis${ko.length ? ` · échecs : ${ko.map(r => r.t.name).join(', ')}` : ''}`);
process.exit(ko.length ? 1 : 0);
