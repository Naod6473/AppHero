// Les voitures au choix. Chacune a son habitacle (couleurs, capot, volant, hauteur d'assise),
// son gabarit (largeur = collisions et frôlements) et son caractère (vivacité, accélération, vitesse max).
import type { Model } from "./traffic";
import { sedan, mini, pickup, sport } from "./traffic";

/** Le pilote qu'on voit dans le rétroviseur : chaque voiture a le sien. */
export type DriverStyle = {
  skin: string;
  hair: string;
  top: string; // le haut qu'il porte
  hat: "bandeau" | "bonnet" | "casquette" | "casque";
  hatColor: string;
  accent: string;
};

export type CarSpec = {
  id: string;
  name: string;
  blurb: string;
  body: string; // carrosserie : capot, montants, rétroviseur
  stripe: string | null; // bandes sur le capot
  dash: string;
  dashTop: string;
  trim: string;
  frame: string;
  glove: string;
  sleeve: string;
  needle: string;
  width: number; // m, pour les collisions
  eyeY: number; // hauteur des yeux au-dessus de la route
  hood: { len: number; yNear: number; yFar: number; w: number; bulge: number };
  spokes: 2 | 3;
  grip: number; // vivacité latérale (1 = normal)
  accel: number; // rapidité de la montée en vitesse (1 = normal)
  vmax: number; // km/h
  engine: number; // hauteur du son moteur (1 = normal)
  model: () => Model;
  stats: { vitesse: number; agilite: number; gabarit: number }; // sur 5, pour l'écran de choix
  driver: DriverStyle;
};

export const CARS: CarSpec[] = [
  {
    id: "coupe",
    name: "La Rouge",
    blurb: "Coupé des années 80. Équilibrée, elle pardonne.",
    body: "#c23a40",
    stripe: null,
    dash: "#575070",
    dashTop: "#3a3546",
    trim: "#6a6480",
    frame: "#2a2632",
    glove: "#3a2a22",
    sleeve: "#c98d68",
    needle: "#ff5a2a",
    width: 1.82,
    eyeY: 1.2,
    hood: { len: 1.25, yNear: -0.385, yFar: -0.49, w: 1.7, bulge: 0 },
    spokes: 3,
    grip: 1,
    accel: 1,
    vmax: 265,
    engine: 1,
    model: sedan,
    stats: { vitesse: 3, agilite: 3, gabarit: 3 },
    driver: { skin: "#c98d68", hair: "#4a2f22", top: "#efe6d2", hat: "bandeau", hatColor: "#e0483e", accent: "#ffcf5a" },
  },
  {
    id: "puce",
    name: "La Puce",
    blurb: "Citadine étroite et vive. Elle se faufile partout, mais plafonne vite.",
    body: "#f2c230",
    stripe: null,
    dash: "#3f5560",
    dashTop: "#2c3c44",
    trim: "#587480",
    frame: "#22292e",
    glove: "#c98d68",
    sleeve: "#4f7d9a",
    needle: "#ffe14a",
    width: 1.62,
    eyeY: 1.26,
    hood: { len: 0.75, yNear: -0.385, yFar: -0.425, w: 1.5, bulge: 0 },
    spokes: 2,
    grip: 1.22,
    accel: 0.85,
    vmax: 225,
    engine: 1.25,
    model: mini,
    stats: { vitesse: 2, agilite: 5, gabarit: 5 },
    driver: { skin: "#c98d68", hair: "#2a2030", top: "#4f7d9a", hat: "bonnet", hatColor: "#f2c230", accent: "#fff6dc" },
  },
  {
    id: "pickup",
    name: "Le Costaud",
    blurb: "Pick-up large et haut perché. On voit loin, mais ça passe juste : chaque frôlement vient plus vite.",
    body: "#2f8f83",
    stripe: null,
    dash: "#5c5248",
    dashTop: "#3e372f",
    trim: "#7a6c5c",
    frame: "#2b2622",
    glove: "#5a3a26",
    sleeve: "#b0473a",
    needle: "#ff7a2a",
    width: 2.02,
    eyeY: 1.62,
    hood: { len: 1.5, yNear: -0.37, yFar: -0.43, w: 1.9, bulge: 0.05 },
    spokes: 3,
    grip: 0.84,
    accel: 0.95,
    vmax: 240,
    engine: 0.7,
    model: pickup,
    stats: { vitesse: 2, agilite: 2, gabarit: 1 },
    driver: { skin: "#9a6444", hair: "#1e1a1c", top: "#b0473a", hat: "casquette", hatColor: "#2f8f83", accent: "#f4efe2" },
  },
  {
    id: "sportive",
    name: "La Flèche",
    blurb: "Sportive au ras du bitume. Elle monte très vite en régime : ça rapporte gros, ça pardonne peu.",
    body: "#f0641c",
    stripe: "#1c1c22",
    dash: "#3a3a44",
    dashTop: "#22222a",
    trim: "#ff7a2a",
    frame: "#18181e",
    glove: "#18181e",
    sleeve: "#e8e2d4",
    needle: "#ff2a3c",
    width: 1.9,
    eyeY: 1.02,
    hood: { len: 1.2, yNear: -0.39, yFar: -0.5, w: 1.78, bulge: 0 },
    spokes: 2,
    grip: 1.1,
    accel: 1.4,
    vmax: 300,
    engine: 1.15,
    model: sport,
    stats: { vitesse: 5, agilite: 4, gabarit: 2 },
    driver: { skin: "#e3b08c", hair: "#5a3a26", top: "#e8e2d4", hat: "casque", hatColor: "#f4f1ea", accent: "#f0641c" },
  },
];
