// Les stratégies toutes prêtes de la page Tournoi (spec T4). Modifiables par l'utilisateur avant le lancement.
// Levier B (30/11) : premiers coups différents et réactions variées, pour éviter que les agents jouent tous pareil.
import type { Strategy } from "./tournament";

export const PRESETS: Strategy[] = [
  {
    id: "pierre",
    name: "Toujours pierre",
    skill: "Joue toujours pierre, à chaque manche, quoi qu'il arrive.",
  },
  {
    id: "hasard",
    name: "Le hasard",
    skill: "Choisis un coup au hasard à chaque manche, sans tenir compte de l'historique. Évite de répéter un motif.",
  },
  {
    id: "minoritaire",
    name: "Le minoritaire",
    skill:
      "Regarde la manche précédente et repère le coup le plus joué. Joue le coup qui le bat : la majorité risque de recommencer. Première manche : ciseaux.",
  },
  {
    id: "copieur",
    name: "Le copieur",
    skill: "Joue le coup qui a rapporté le plus de points à la manche précédente. Première manche : pierre.",
  },
  {
    id: "anticonformiste",
    name: "L'anticonformiste",
    skill:
      "Joue le coup qui a été le moins joué à la manche précédente, pour être seul sur ton coup. En cas d'égalité, choisis celui qui a rapporté le moins de points. Première manche : feuille.",
  },
  {
    id: "cycliste",
    name: "Le cycliste",
    skill: "Manche 1 : ciseaux. Manche 2 : pierre. Manche 3 : feuille. Puis recommence dans le même ordre.",
  },
  {
    id: "bonus",
    name: "Le chasseur de bonus",
    skill: "Si le modificateur de la manche est positif, joue ce coup. S'il est négatif, joue le coup qui bat ce coup.",
  },
];
