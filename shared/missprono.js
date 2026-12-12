// Miss Prono (app 25) : les candidates, les paris et le calcul des points.
// Partagé par le Worker (worker/src/missprono.js). Les candidates sont désignées par leur numéro (0 à 30).
// Les résultats officiels sont dans shared/missprono-resultats.json, mis à jour pendant l'émission.

export const CANDIDATES = [
  ["Alsace", "Chiara Blazevic"], ["Aquitaine", "Solène Videau"], ["Auvergne", "Lina Berthelier"],
  ["Bourgogne", "Ilona Perrot"], ["Bretagne", "Margot Ferré-Bernard"], ["Centre-Val de Loire", "Justine Bourrelier"],
  ["Champagne-Ardenne", "Céline Leduc"], ["Corse", "Satine Nomary"], ["Côte d'Azur", "May Haoues"],
  ["Franche-Comté", "Emma Ninot"], ["Guadeloupe", "Julia Désirée"], ["Guyane", "Sandra Justine"],
  ["Île-de-France", "Camilla Alash"], ["Languedoc", "Candice Gauch"], ["Limousin", "Élise Escuriol"],
  ["Lorraine", "Léane Froment"], ["Martinique", "Maureen Lucea-Merlin"], ["Mayotte", "Emma Saïd Issouf"],
  ["Midi-Pyrénées", "Carla Rachaïl"], ["Nord-Pas-de-Calais", "Shana Mendes"], ["Normandie", "Pauline Gourlez"],
  ["Nouvelle-Calédonie", "Lana Prost"], ["Pays de la Loire", "Maëlle Hamon"], ["Picardie", "Marie Villez"],
  ["Poitou-Charentes", "Mandy Goudal"], ["Provence", "Ophélie Vitalbo"], ["Réunion", "Laëtitia Roguet"],
  ["Rhône-Alpes", "Julia Grid-Costantino"], ["Roussillon", "Juliette Gauthier"],
  ["Saint-Martin et Saint-Barthélemy", "Naïla Parotte"], ["Tahiti", "Leia Diard"],
].map(([region, name], id) => ({ id, region, name }));

export const FORMATS = [10]; // un seul format depuis le 12/12 (Simon) : le top 10

// Début de l'émission : les pronostics et les paris bonus sont verrouillés.
export const LOCK_AT = "2026-12-12T21:10:00+01:00";

// Paris bonus : validés par l'hôte de chaque salon (aucune source officielle ne les publie).
export const BONUS = [
  ["chute", "Une candidate trébuche ou tombe sur scène", 8],
  ["prenom", "Jean-Pierre Foucault se trompe de prénom ou de région", 6],
  ["larmes15", "Une candidate pleure à l'annonce du top 15", 3],
  ["adieux", "Miss France 2026 pleure en rendant sa couronne", 4],
  ["couronne", "La couronne glisse ou tombe", 15],
  ["traine", "Une robe ou une traîne reste coincée", 10],
  ["micro", "Un micro coupe ou un bug à l'antenne", 6],
  ["meteo", "Évelyne Dhéliat glisse un mot sur la météo", 7],
  ["outremer", "La gagnante vient d'outre-mer", 3],
  ["minuit", "La nouvelle Miss est annoncée après 0 h 30", 5],
  ["boude", "Une dauphine ne cache pas sa déception", 5],
  ["chanson", "Jean-Pierre Foucault chante ou fredonne", 6],
].map(([id, label, pts]) => ({ id, label, pts }));

export const POINTS = { top15: 2, top5: 5, miss: 20, place: 5 };

// Points d'un pronostic (liste ordonnée de numéros) face aux résultats connus à cet instant.
export function score(picks, res) {
  let pts = 0;
  const detail = { top15: 0, top5: 0, miss: false, places: 0 };
  (picks || []).forEach((c, i) => {
    if (res.top15 && res.top15.includes(c)) { pts += POINTS.top15; detail.top15++; }
    if (res.top5 && res.top5.includes(c)) { pts += POINTS.top5; detail.top5++; }
    if (res.final) {
      if (i === 0 && res.final[0] === c) { pts += POINTS.miss; detail.miss = true; }
      else if (i > 0 && i < res.final.length && res.final[i] === c) { pts += POINTS.place; detail.places++; }
    }
  });
  return { pts, detail };
}

export function bonusScore(bets, outcome) {
  let pts = 0;
  for (const b of BONUS) {
    if (outcome?.[b.id] === undefined || outcome[b.id] === null) continue;
    if (bets?.[b.id] !== undefined && bets[b.id] === outcome[b.id]) pts += b.pts;
  }
  return pts;
}

// Une candidate encore en lice ? (null = on ne sait pas encore)
export function stage(res) {
  if (res.final) return "couronne";
  if (res.top5) return "top5";
  if (res.top15) return "top15";
  return "avant";
}
