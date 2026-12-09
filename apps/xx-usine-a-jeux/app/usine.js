// L'usine à jeux Python (Apphéro, app 23) : choisir un jeu, le régler, lire le code, y jouer avec Pyodide + pygame-ce.
{
const $ = s => document.querySelector(s);
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';

const ICO = {
  snake:'<rect x="4" y="18" width="8" height="8" fill="currentColor"/><rect x="12" y="18" width="8" height="8" fill="currentColor"/><rect x="20" y="18" width="8" height="8" fill="currentColor"/><rect x="20" y="10" width="8" height="8" fill="currentColor"/><circle cx="34" cy="32" r="4" fill="#e84a5f"/>',
  '2048':'<rect x="4" y="4" width="15" height="15" rx="3" fill="currentColor"/><rect x="21" y="4" width="15" height="15" rx="3" fill="#e84a5f"/><rect x="4" y="21" width="15" height="15" rx="3" fill="#e84a5f" opacity=".6"/><rect x="21" y="21" width="15" height="15" rx="3" fill="currentColor" opacity=".4"/>',
  morpion:'<path d="M14 4v32M26 4v32M4 14h32M4 26h32" stroke="currentColor" stroke-width="2.5"/><path d="M6 6l6 6M12 6l-6 6" stroke="currentColor" stroke-width="2.5"/><circle cx="20" cy="20" r="3.5" fill="none" stroke="#e84a5f" stroke-width="2.5"/>',
  tetris:'<rect x="6" y="6" width="9" height="9" fill="currentColor"/><rect x="15" y="6" width="9" height="9" fill="currentColor"/><rect x="24" y="6" width="9" height="9" fill="currentColor"/><rect x="15" y="15" width="9" height="9" fill="currentColor"/><rect x="6" y="27" width="27" height="9" fill="#e84a5f"/>',
  pong:'<rect x="4" y="8" width="4" height="14" fill="currentColor"/><rect x="32" y="18" width="4" height="14" fill="currentColor"/><circle cx="20" cy="17" r="3" fill="#e84a5f"/><path d="M20 2v36" stroke="currentColor" stroke-dasharray="3 3"/>',
  briques:'<rect x="4" y="5" width="10" height="5" fill="#e84a5f"/><rect x="15" y="5" width="10" height="5" fill="currentColor"/><rect x="26" y="5" width="10" height="5" fill="#e84a5f"/><rect x="9" y="11" width="10" height="5" fill="currentColor"/><rect x="20" y="11" width="10" height="5" fill="currentColor"/><circle cx="22" cy="26" r="3" fill="currentColor"/><rect x="12" y="33" width="16" height="4" fill="currentColor"/>',
  demineur:'<circle cx="20" cy="21" r="9" fill="currentColor"/><path d="M20 6v6M20 30v6M5 21h6M29 21h6M10 11l4 4M26 27l4 4M30 11l-4 4M14 27l-4 4" stroke="currentColor" stroke-width="2.5"/><circle cx="17" cy="18" r="2.5" fill="#fff"/>',
  p4:'<rect x="4" y="6" width="32" height="28" rx="4" fill="currentColor" opacity=".35"/><circle cx="12" cy="28" r="4" fill="#e84a5f"/><circle cx="20" cy="28" r="4" fill="currentColor"/><circle cx="28" cy="28" r="4" fill="#e84a5f"/><circle cx="20" cy="18" r="4" fill="#e84a5f"/>',
  pendu:'<path d="M8 36h20M12 36V5h14v5" stroke="currentColor" stroke-width="2.5" fill="none"/><circle cx="26" cy="14" r="4" fill="none" stroke="#e84a5f" stroke-width="2.5"/><path d="M26 18v9M26 21l-4 4M26 21l4 4" stroke="#e84a5f" stroke-width="2.5"/>',
  echecs:'<path d="M14 34h14l-2-5h-10zM16 29l1-10h8l1 10M17 19c-3-2-2-8 4-8s7 6 4 8" fill="currentColor"/><path d="M21 5v5M18.5 7.5h5" stroke="currentColor" stroke-width="2.5"/>'
};
const ORDI = [['True', "L'ordinateur"], ['False', 'Un ami (même écran)']];
const JEUX = [
  {id:'snake', nom:'Snake', fichier:'snake.py', pad:'fleches', touches:'Flèches · Espace pour rejouer', reg:[
    {k:'VITESSE', t:'Vitesse', min:3, max:20, u:' cases/s'},
    {k:'CASES', t:'Taille de la grille', min:10, max:30, u:' × même'},
    {k:'MURS', t:'Les bords tuent', opts:[['False','Non, on traverse'],['True','Oui']]},
    {k:'TAILLE_CASE', t:'Taille des cases', min:14, max:36, step:2, u:' px'}]},
  {id:'2048', nom:'2048', fichier:'2048.py', pad:'fleches', touches:'Flèches · Espace pour rejouer', reg:[
    {k:'TAILLE', t:'Taille de la grille', min:3, max:6, u:' × même'},
    {k:'OBJECTIF', t:'Tuile à atteindre', opts:[['256','256 (rapide)'],['512','512'],['1024','1024'],['2048','2048'],['4096','4096 (long)']]},
    {k:'TAILLE_CASE', t:'Taille des cases', min:60, max:120, step:10, u:' px'}]},
  {id:'morpion', nom:'Morpion', fichier:'morpion.py', pad:null, touches:'Souris ou doigt · clic pour rejouer', reg:[
    {k:'TAILLE', t:'Taille de la grille', min:3, max:7, u:' × même'},
    {k:'ALIGNER', t:'À aligner pour gagner', min:3, max:5, u:''},
    {k:'CONTRE_ORDI', t:'Adversaire', opts:ORDI},
    {k:'TAILLE_CASE', t:'Taille des cases', min:60, max:140, step:10, u:' px'}]},
  {id:'tetris', nom:'Tetris', fichier:'tetris.py', pad:'fleches', touches:'◀ ▶ bouger · ▲ tourner · ▼ descendre · Espace lâcher', reg:[
    {k:'VITESSE', t:'Vitesse de départ', min:1, max:10, u:' lignes/s'},
    {k:'COLONNES', t:'Largeur du puits', min:6, max:16, u:' cases'},
    {k:'LIGNES', t:'Hauteur du puits', min:12, max:26, u:' cases'},
    {k:'TAILLE_CASE', t:'Taille des cases', min:16, max:34, step:2, u:' px'}]},
  {id:'pong', nom:'Pong', fichier:'pong.py', pad:'fleches', touches:'▲ ▼ (ou Z / S) · Espace pour rejouer', reg:[
    {k:'VITESSE_BALLE', t:'Vitesse de la balle', min:3, max:12, u:''},
    {k:'NIVEAU_ORDI', t:"Niveau de l'ordinateur", min:1, max:10, u:' / 10'},
    {k:'POINTS_GAGNANTS', t:'Points pour gagner', min:3, max:21, u:''},
    {k:'CONTRE_ORDI', t:'Adversaire', opts:[['True', "L'ordinateur"], ['False', 'Un ami (Z/S contre ▲▼)']]}]},
  {id:'briques', nom:'Casse-briques', fichier:'casse_briques.py', pad:'fleches', touches:'◀ ▶ ou souris · Espace pour lancer', reg:[
    {k:'VITESSE_BALLE', t:'Vitesse de la balle', min:3, max:12, u:''},
    {k:'LIGNES_BRIQUES', t:'Rangées de briques', min:1, max:10, u:''},
    {k:'LARGEUR_RAQUETTE', t:'Largeur de la raquette', min:40, max:200, step:10, u:' px'},
    {k:'VIES', t:'Vies', min:1, max:9, u:''}]},
  {id:'demineur', nom:'Démineur', fichier:'demineur.py', pad:'espace', touches:'Clic : creuser · clic droit ou Espace : drapeau', reg:[
    {k:'COLONNES', t:'Colonnes', min:6, max:24, u:''},
    {k:'LIGNES', t:'Lignes', min:6, max:20, u:''},
    {k:'MINES', t:'Mines', min:5, max:80, u:''},
    {k:'TAILLE_CASE', t:'Taille des cases', min:24, max:44, step:2, u:' px'}]},
  {id:'p4', nom:'Puissance 4', fichier:'puissance4.py', pad:null, touches:'Clic sur une colonne · clic pour rejouer', reg:[
    {k:'COLONNES', t:'Colonnes', min:4, max:10, u:''},
    {k:'LIGNES', t:'Lignes', min:4, max:9, u:''},
    {k:'ALIGNER', t:'À aligner pour gagner', min:3, max:5, u:''},
    {k:'CONTRE_ORDI', t:'Adversaire', opts:ORDI},
    {k:'NIVEAU_ORDI', t:"Niveau de l'ordinateur", min:1, max:5, u:' / 5'}]},
  {id:'pendu', nom:'Pendu', fichier:'pendu.py', pad:null, touches:'Clavier ou lettres à l\'écran · Espace pour rejouer', reg:[
    {k:'ERREURS_MAX', t:'Erreurs permises', min:3, max:10, u:''},
    {k:'LONGUEUR_MIN', t:'Mots d\'au moins', min:3, max:8, u:' lettres'}]},
  {id:'echecs', nom:'Échecs', fichier:'echecs.py', pad:null, touches:'Clic sur une pièce, puis sur sa case d\'arrivée', reg:[
    {k:'CONTRE_ORDI', t:'Adversaire', opts:ORDI},
    {k:'NIVEAU_ORDI', t:"Niveau de l'ordinateur", min:1, max:3, u:' / 3'},
    {k:'TAILLE_CASE', t:'Taille des cases', min:40, max:80, step:4, u:' px'}]},
];
const PALETTES = {
  'Nuit':{FOND:[18,20,32], JOUEUR:[88,214,120], CIBLE:[240,84,96], TEXTE:[245,245,245]},
  'Python':{FOND:[31,74,110], JOUEUR:[255,212,59], CIBLE:[255,120,120], TEXTE:[255,255,255]},
  'Game Boy':{FOND:[155,188,15], JOUEUR:[15,56,15], CIBLE:[48,98,48], TEXTE:[15,56,15]},
  'Papier':{FOND:[246,241,227], JOUEUR:[30,30,36], CIBLE:[220,60,60], TEXTE:[30,30,36]},
  'Bonbon':{FOND:[43,20,64], JOUEUR:[255,61,154], CIBLE:[37,208,232], TEXTE:[255,248,225]}
};

const sources = {}, valeurs = {};
let jeu = JEUX[0], palette = 'Nuit', lignesAvant = [], py = null, enCours = false, relance = null;
const memo = (() => { try { return JSON.parse(localStorage.getItem('usine23') || '{}'); } catch { return {}; } })();
const garder = () => { try { localStorage.setItem('usine23', JSON.stringify({jeu: jeu.id, palette, valeurs})); } catch {} };
if (memo.valeurs) Object.assign(valeurs, memo.valeurs);
if (PALETTES[memo.palette]) palette = memo.palette;

// Coloration du Python, ligne par ligne
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const RX = /(#.*$)|(f?"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(import|from|def|async|await|return|while|for|in|if|elif|else|not|and|or|True|False|None|break|continue|lambda|is|global|try|except|del|yield|pass)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)(?=\()/g;
const colore = l => { let o = '', i = 0; l.replace(RX, (m, c, s, k, n, f, pos) => { o += esc(l.slice(i, pos)) + `<span class="${c ? 'c' : s ? 's' : k ? 'k' : n ? 'n' : 'f'}">${esc(m)}</span>`; i = pos + m.length; return m; }); return o + esc(l.slice(i)); };

// Le générateur : on réécrit les constantes du bloc « Réglages »
function source() {
  let s = sources[jeu.id] || '';
  const v = {...(valeurs[jeu.id] || {})};
  for (const [k, c] of Object.entries(PALETTES[palette])) v[k] = `(${c.join(', ')})`;
  for (const [k, val] of Object.entries(v)) {
    s = s.replace(new RegExp(`^(${k} = )([^#\\n]*?)( *)(#.*)?$`, 'm'), (m, a, b, sp, c) => {
      if (!c) return a + val;
      const col = (a + b + sp).length;
      return a + val + ' '.repeat(Math.max(1, col - (a + val).length)) + c;
    });
  }
  return s;
}
function lireDefauts() {
  const s = sources[jeu.id], v = valeurs[jeu.id] = valeurs[jeu.id] || {};
  for (const p of jeu.reg) {
    if (v[p.k] !== undefined) continue;
    const m = s.match(new RegExp(`^${p.k} = ([^#\\n]*?)\\s*(#|$)`, 'm'));
    if (m) v[p.k] = m[1];
  }
}
function afficher() {
  const s = source(), lignes = s.split('\n');
  if (lignes[lignes.length - 1] === '') lignes.pop();
  $('#listing').innerHTML = lignes.map((l, i) => `<span class="l${lignesAvant.length && lignesAvant[i] !== undefined && lignesAvant[i] !== l ? ' flash' : ''}">${colore(l) || ' '}</span>`).join('');
  lignesAvant = lignes;
  $('#nomfichier').textContent = jeu.fichier;
  $('#cmd').textContent = 'python ' + jeu.fichier;
  $('#infos').textContent = `${lignes.length} lignes · Python 3 + pygame-ce`;
  return s;
}
function dessinerReglages() {
  const v = valeurs[jeu.id];
  $('#reglages').innerHTML = '<h2>Réglages</h2>' + jeu.reg.map(p => p.opts
    ? `<label>${p.t}<select data-k="${p.k}">${p.opts.map(([o, t]) => `<option value="${o}"${v[p.k] === o ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
    : `<label>${p.t} <output>${v[p.k]}${p.u}</output><input type="range" data-k="${p.k}" min="${p.min}" max="${p.max}" step="${p.step || 1}" value="${v[p.k]}"></label>`).join('')
    + `<label>Couleurs<span class="palettes">${Object.entries(PALETTES).map(([n, c]) => `<button type="button" class="pal" data-p="${n}" aria-pressed="${n === palette}" title="${n}" aria-label="Palette ${n}">${[c.FOND, c.JOUEUR, c.CIBLE].map(x => `<span style="background:rgb(${x})"></span>`).join('')}</button>`).join('')}</span></label>`;
}
function dessinerCartouches() {
  $('#carts').innerHTML = JEUX.map(j => `<button type="button" class="cart" data-id="${j.id}" aria-pressed="${j === jeu}"><svg viewBox="0 0 40 40" aria-hidden="true">${ICO[j.id]}</svg>${j.nom}</button>`).join('');
}
async function chargerSource(j) {
  if (!sources[j.id]) sources[j.id] = await (await fetch('jeux/' + j.fichier)).text();
}
async function choisir(id, lancerSiPret = true) {
  const j = JEUX.find(x => x.id === id) || JEUX[0];
  await chargerSource(j);
  jeu = j; lignesAvant = [];
  lireDefauts(); dessinerCartouches(); dessinerReglages(); afficher(); garder();
  $('#etat').textContent = jeu.touches;
  $('#pad').classList.toggle('actif', !!jeu.pad);
  for (const b of $('#pad').querySelectorAll('button')) b.hidden = jeu.pad === 'espace' && b.dataset.k !== 'Space';
  $('#pad-esp').textContent = jeu.pad === 'espace' ? 'Drapeau' : 'Espace';
  if (location.hash !== '#' + jeu.id) history.replaceState(null, '', '#' + jeu.id);
  if (lancerSiPret && py) lancer();
}
function changer(k, val) {
  const v = valeurs[jeu.id]; v[k] = val;
  // garde-fou : on ne peut pas aligner plus de symboles que la grille n'en contient
  if (jeu.id === 'morpion' && +v.ALIGNER > +v.TAILLE) v.ALIGNER = v.TAILLE;
  dessinerReglages(); afficher(); garder();
  clearTimeout(relance);
  if (py && enCours) relance = setTimeout(lancer, 400);
}

// Python dans le navigateur
function progres(t, p) { $('#msg').textContent = t; $('#jauge').hidden = false; $('#jauge-i').style.width = p + '%'; }
async function chargerPython() {
  $('#jouer').hidden = true;
  progres('Chargement de Python…', 10);
  await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = PYODIDE + 'pyodide.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  progres('Démarrage de Python…', 35);
  const p = await loadPyodide({indexURL: PYODIDE});
  progres('Chargement de pygame…', 75);
  await p.loadPackage('pygame-ce');
  p.canvas.setCanvas2D($('#canvas'));
  progres('C\'est parti !', 100);
  py = p;
}
async function lancer() {
  clearTimeout(relance);
  try {
    if (!py) await chargerPython();
    py.runPython('import asyncio\ntry:\n    _partie.cancel()\nexcept NameError:\n    pass');
    await new Promise(r => setTimeout(r, 60));
    const code = source().replace(/^asyncio\.run\(main\(\)\)\s*$/m,
      '_partie = asyncio.ensure_future(main())\n_partie.add_done_callback(lambda t: None if t.cancelled() or not t.exception() else print("ERREUR", repr(t.exception())))');
    $('#attente').hidden = true; enCours = true;
    await py.runPythonAsync(code);
    $('#canvas').focus({preventScroll: true});
  } catch (e) {
    console.error(e);
    $('#attente').hidden = false; $('#jouer').hidden = false; $('#jauge').hidden = true;
    $('#msg').textContent = 'Oups, le jeu n\'a pas pu démarrer. Vérifie ta connexion puis réessaie.';
  }
}

// Manette tactile : on appuie, on maintient, on relâche
const appui = (b, type) => {
  const c = +b.dataset.c, k = b.dataset.k;
  document.dispatchEvent(new KeyboardEvent(type, {key: k === 'Space' ? ' ' : k, code: k, keyCode: c, which: c, bubbles: true}));
  b.classList.toggle('on', type === 'keydown');
};
$('#pad').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); appui(b, 'keydown'); });
for (const t of ['pointerup', 'pointercancel']) $('#pad').addEventListener(t, e => { const b = e.target.closest('button'); if (b && b.classList.contains('on')) appui(b, 'keyup'); });
$('#pad').addEventListener('contextmenu', e => e.preventDefault());

$('#carts').addEventListener('click', e => { const b = e.target.closest('.cart'); if (b) choisir(b.dataset.id); });
$('#reglages').addEventListener('input', e => { const k = e.target.dataset.k; if (k) changer(k, e.target.value); });
$('#reglages').addEventListener('click', e => { const b = e.target.closest('.pal'); if (!b) return; palette = b.dataset.p; dessinerReglages(); afficher(); garder(); if (py && enCours) lancer(); });
$('#jouer').addEventListener('click', lancer);
$('#relancer').addEventListener('click', lancer);
$('#ecran').addEventListener('contextmenu', e => e.preventDefault());
$('#copier').addEventListener('click', async () => {
  const b = $('#copier');
  try { await navigator.clipboard.writeText(source()); b.textContent = 'Copié !'; }
  catch { getSelection().selectAllChildren($('#listing')); b.textContent = 'Sélectionné, fais Ctrl+C'; }
  setTimeout(() => b.textContent = 'Copier le code', 1800);
});
$('#telecharger').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([source()], {type: 'text/x-python'}));
  a.download = jeu.fichier; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== jeu.id && JEUX.some(j => j.id === id)) choisir(id); });

choisir(JEUX.some(j => j.id === location.hash.slice(1)) ? location.hash.slice(1) : (memo.jeu || 'snake'), false);
}
