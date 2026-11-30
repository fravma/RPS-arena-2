// Tests du moteur de tournoi (T4, tâche 1) : aucun appel réel, un faux agent choisit les coups.
import { describe, expect, it } from "vitest";
import type { Modifier, Move } from "./engine";
import {
  type Chooser,
  type GameResult,
  type Strategy,
  estimate,
  costUsd,
  playGame,
  ranking,
  summarize,
  verdict,
} from "./tournament";

const S = (id: string): Strategy => ({ id, name: id, skill: `skill ${id}` });
const noMod: Modifier[] = Array.from({ length: 10 }, () => ({ move: "scissors", value: 0 }));
const usage = { input: 1000, output: 10 };

/** Faux agent : chaque stratégie joue un coup fixe. */
const fixed = (moves: Record<string, Move | null>): Chooser => async (id) => ({ move: moves[id], usage });

describe("playGame", () => {
  it("joue 10 manches et applique la règle de score du jeu", async () => {
    // Feuille bat pierre à chaque manche : 1 / 1 = 1 point par manche.
    const g = await playGame([S("a"), S("b")], noMod, fixed({ a: "paper", b: "rock" }));
    expect(g.rounds).toHaveLength(10);
    expect(g.totals).toEqual({ a: 10, b: 0 });
    expect(g.winners).toEqual(["a"]);
  });

  it("compte les appels et les tokens", async () => {
    const g = await playGame([S("a"), S("b"), S("c")], noMod, fixed({ a: "paper", b: "rock", c: "rock" }));
    expect(g.calls).toBe(30);
    expect(g.usage).toEqual({ input: 30000, output: 300 });
  });

  it("donne à l'agent l'historique et les scores des manches passées", async () => {
    const seen: number[] = [];
    const chooser: Chooser = async (id, state) => {
      if (id === "a") seen.push(state.history.length);
      return { move: id === "a" ? "paper" : "rock", usage };
    };
    await playGame([S("a"), S("b")], noMod, chooser);
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("une réponse invalide = pas de coup pour cette manche (0 point), la partie continue", async () => {
    const g = await playGame([S("a"), S("b"), S("c")], noMod, fixed({ a: null, b: "paper", c: "rock" }));
    expect(g.totals.a).toBe(0);
    expect(g.totals.b).toBe(10);
    expect(g.invalid).toBe(10);
  });

  it("garde quelques réponses invalides pour comprendre (5 au plus)", async () => {
    const chooser: Chooser = async (id) => ({ move: id === "a" ? null : "rock", usage, raw: "je réfléchis" });
    const g = await playGame([S("a"), S("b")], noMod, chooser);
    expect(g.invalidSamples).toEqual(Array(5).fill("je réfléchis"));
  });

  it("une erreur de l'API (crédit épuisé) arrête la partie avec cette erreur", async () => {
    const chooser: Chooser = async () => {
      throw new Error("credit");
    };
    await expect(playGame([S("a"), S("b")], noMod, chooser)).rejects.toThrow("credit");
  });
});

const game = (winnersIds: string[], totals: Record<string, number>): GameResult => ({
  rounds: [], totals, winners: winnersIds, calls: 0, usage: { input: 0, output: 0 }, invalid: 0, invalidSamples: [],
});

describe("ranking", () => {
  it("classe par victoires puis par points moyens, égalités comptées à part", () => {
    const games = [
      game(["a"], { a: 6, b: 2, c: 1 }),
      game(["a"], { a: 5, b: 3, c: 1 }),
      game(["b"], { a: 1, b: 4, c: 2 }),
      game(["a", "b"], { a: 3, b: 3, c: 0 }),
    ];
    const r = ranking([S("a"), S("b"), S("c")], games);
    expect(r.rows.map((x) => [x.id, x.wins])).toEqual([["a", 2], ["b", 1], ["c", 0]]);
    expect(r.rows[0].avgPoints).toBeCloseTo(15 / 4);
    expect(r.ties).toBe(1);
  });
});

describe("verdict (décision PM : au moins 2 fois plus de victoires)", () => {
  const rows = (w1: number, w2: number) => [
    { id: "a", name: "a", wins: w1, avgPoints: 0 },
    { id: "b", name: "b", wins: w2, avgPoints: 0 },
  ];
  it.each([
    [10, 0, true],
    [13, 5, true],
    [14, 4, true],
    [6, 4, false],
    [9, 8, false],
    [0, 0, false],
  ])("%i contre %i : concluant = %s", (w1, w2, expected) => {
    expect(verdict(rows(w1, w2)).conclusive).toBe(expected);
  });
});

describe("coût (tarif Haiku 5.5 : 0,10 $ / 0,50 $ par million)", () => {
  it("calcule le coût en dollars depuis les tokens", () => {
    expect(costUsd({ input: 1_000_000, output: 1_000_000 })).toBeCloseTo(0.6);
    expect(costUsd({ input: 912_000, output: 31_000 })).toBeCloseTo(0.1067, 4);
  });
  it("estime avant lancement avec la mesure du 30/11 : 3 stratégies x 20 parties = 600 appels, environ 0,06 $", () => {
    const e = estimate(3, 20);
    expect(e.calls).toBe(600);
    expect(e.usd).toBeGreaterThan(0.05);
    expect(e.usd).toBeLessThan(0.07);
  });
});

describe("summarize (résultat affiché et gardé comme dernier tournoi)", () => {
  const strategies = [S("a"), S("b")];
  const g1 = { ...game(["a"], { a: 5, b: 1 }), calls: 20, usage: { input: 16000, output: 260 }, invalid: 1 };
  const g2 = { ...game(["a"], { a: 4, b: 2 }), calls: 20, usage: { input: 16000, output: 260 }, invalid: 0 };

  it("rassemble classement, verdict et coût d'un tournoi complet", () => {
    const s = summarize(strategies, [g1, g2], 2, 30000, null, "2026-11-30T16:00:00Z");
    expect(s.played).toBe(2);
    expect(s.planned).toBe(2);
    expect(s.rows[0].name).toBe("a");
    expect(s.conclusive).toBe(true);
    expect(s.calls).toBe(40);
    expect(s.usage).toEqual({ input: 32000, output: 520 });
    expect(s.usd).toBeCloseTo(costUsd({ input: 32000, output: 520 }));
    expect(s.invalid).toBe(1);
  });

  it("garde le détail des manches de chaque partie, pour vérifier (coups, points, modificateur)", async () => {
    const real = await playGame(strategies, noMod, fixed({ a: "paper", b: "rock" }));
    const s = summarize(strategies, [real], 1, 1000, null, "2026-11-30T16:00:00Z");
    expect(s.details).toHaveLength(1);
    expect(s.details[0].rounds).toHaveLength(10);
    expect(s.details[0].rounds[0]).toEqual({ modifier: { move: "scissors", value: 0 }, moves: ["paper", "rock"], points: [1, 0] });
    expect(s.details[0].totals).toEqual([10, 0]);
  });

  it("tournoi arrêté : résultat partiel, pas de verdict, raison gardée", () => {
    const s = summarize(strategies, [g1], 2, 15000, "Crédit API épuisé", "2026-11-30T16:00:00Z");
    expect(s.played).toBe(1);
    expect(s.conclusive).toBeNull();
    expect(s.stopReason).toBe("Crédit API épuisé");
  });
});
