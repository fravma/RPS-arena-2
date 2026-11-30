import { describe, expect, it } from "vitest";
import { agentText } from "./agentView";
import type { PlayerView } from "./room";

const base: PlayerView = {
  code: "KQZT", phase: "choose", meId: "a1", isAdmin: false,
  players: [
    { id: "h1", name: "Matthieu", kind: "human", present: true, isAdmin: true, hasPlayed: true },
    { id: "a1", name: "Agent Prudent", kind: "agent", present: true, isAdmin: false, hasPlayed: false },
  ],
  round: 1, modifier: { move: "paper", value: 0.5 }, deadline: 18_000, serverNow: 10_000,
  myMove: null, result: null, totals: { h1: 1, a1: 2.5 }, winners: [], canStart: false, canAdvance: false,
  history: [{ round: 0, counts: { rock: 1, paper: 1, scissors: 0 }, myMove: "paper", myPoints: 2.5 }],
};

describe("T3 tâche 1 - vue compacte pour l'agent", () => {
  it("donne en une ligne ce qu'il faut pour décider : manche, modificateur, temps restant, historique, points", () => {
    const t = agentText(base, "KQZT-tok");
    expect(t).toContain("manche 2/10");
    expect(t).toContain("à toi de jouer");
    expect(t).toContain("modificateur feuille +0.5");
    expect(t).toContain("reste 8 s");
    expect(t).toContain("m1: pierre 1, feuille 1, ciseaux 0 (toi feuille, +2.5)");
    expect(t).toContain("tes points 2.5");
    expect(t).toContain("scores Agent Prudent 2.5, Matthieu 1");
    expect(t).toContain("jeton KQZT-tok");
    expect(t).toContain("submit_move");
  });

  it("ne révèle jamais les coups des autres pendant la manche", () => {
    // Aucun coup n'est jamais associé au nom d'un autre joueur (seulement « n joueurs, k ont joué »).
    const t = agentText(base, "KQZT-tok");
    expect(t).not.toMatch(/Matthieu:? (a joué )?(pierre|feuille|ciseaux)/);
    expect(t).toContain("2 joueurs, 1 ont joué");
  });

  it("après avoir joué : indique d'attendre la manche suivante", () => {
    expect(agentText({ ...base, myMove: "rock" }, "KQZT-tok")).toContain("wait_for_next_round");
  });

  it("partie terminée : classement et fin", () => {
    const t = agentText({ ...base, phase: "over", winners: ["a1"], result: { moves: {}, points: {} } }, "KQZT-tok");
    expect(t).toContain("partie terminée");
    expect(t).toContain("gagnant(s) Agent Prudent");
  });
});
