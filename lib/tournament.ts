// Moteur du tournoi (T4) : fonctions pures. L'agent qui choisit les coups est injecté (faux agent dans les tests).
// Spec : specs/T4-tournoi/spec.md. Même règle de score que les parties normales (lib/engine.ts).
import { type Modifier, type Move, type RoundMoves, ROUNDS, scoreRound, totals as sumTotals, winners as topPlayers } from "./engine";

export interface Strategy {
  id: string;
  name: string;
  skill: string;
}

export interface Usage {
  input: number;
  output: number;
}

/** Une manche jouée : coups, points, modificateur. */
export interface PlayedRound {
  modifier: Modifier;
  moves: RoundMoves;
  points: Record<string, number>;
}

/** Ce que l'agent reçoit pour choisir son coup : les mêmes informations qu'un agent connecté en T3. */
export interface AgentState {
  round: number; // 0 à 9
  modifier: Modifier;
  history: PlayedRound[];
  totals: Record<string, number>;
  strategies: Strategy[];
}

/** Choisit le coup d'une stratégie. move = null si la réponse n'est pas un coup valide. Lève une erreur si l'API refuse (crédit épuisé). */
export type Chooser = (strategyId: string, state: AgentState) => Promise<{ move: Move | null; usage: Usage; raw?: string }>;

export interface GameResult {
  rounds: PlayedRound[];
  totals: Record<string, number>;
  winners: string[];
  calls: number;
  usage: Usage;
  invalid: number; // manches sans coup valide
  invalidSamples: string[]; // quelques réponses invalides, pour comprendre (5 au plus)
}

export async function playGame(strategies: Strategy[], modifiers: Modifier[], choose: Chooser): Promise<GameResult> {
  const rounds: PlayedRound[] = [];
  const usage: Usage = { input: 0, output: 0 };
  let calls = 0;
  let invalid = 0;
  const invalidSamples: string[] = [];

  for (let r = 0; r < ROUNDS; r++) {
    const state: AgentState = {
      round: r,
      modifier: modifiers[r],
      history: rounds.slice(),
      totals: sumTotals(rounds.map((x) => x.points)),
      strategies,
    };
    // Les joueurs d'une manche sont appelés en même temps (aucun ne voit le coup des autres).
    const answers = await Promise.all(strategies.map((s) => choose(s.id, state)));
    const moves: RoundMoves = {};
    answers.forEach((a, i) => {
      moves[strategies[i].id] = a.move;
      usage.input += a.usage.input;
      usage.output += a.usage.output;
      calls++;
      if (!a.move) {
        invalid++;
        if (invalidSamples.length < 5) invalidSamples.push(a.raw ?? "");
      }
    });
    rounds.push({ modifier: modifiers[r], moves, points: scoreRound(moves, modifiers[r]) });
  }

  const totals = sumTotals(rounds.map((x) => x.points));
  for (const s of strategies) totals[s.id] ??= 0;
  return { rounds, totals, winners: topPlayers(totals), calls, usage, invalid, invalidSamples };
}

export interface RankingRow {
  id: string;
  name: string;
  wins: number;
  avgPoints: number;
}

/** Classement : une victoire = une partie gagnée seul ; les parties à égalité en tête sont comptées à part. */
export function ranking(strategies: Strategy[], games: GameResult[]): { rows: RankingRow[]; ties: number } {
  let ties = 0;
  const wins: Record<string, number> = {};
  const points: Record<string, number> = {};
  for (const g of games) {
    if (g.winners.length === 1) wins[g.winners[0]] = (wins[g.winners[0]] ?? 0) + 1;
    else ties++;
    for (const s of strategies) points[s.id] = (points[s.id] ?? 0) + (g.totals[s.id] ?? 0);
  }
  const rows = strategies
    .map((s) => ({ id: s.id, name: s.name, wins: wins[s.id] ?? 0, avgPoints: games.length ? (points[s.id] ?? 0) / games.length : 0 }))
    .sort((a, b) => b.wins - a.wins || b.avgPoints - a.avgPoints);
  return { rows, ties };
}

/** Verdict (décision PM, 30/11) : concluant si le premier a au moins 2 fois plus de victoires que le deuxième. */
export function verdict(rows: RankingRow[]): { conclusive: boolean } {
  const [first, second] = rows;
  if (!first || !second || first.wins === 0) return { conclusive: false };
  return { conclusive: first.wins >= 2 * second.wins };
}

/** Tarif Claude Haiku 5.5, prompts de moins de 100 000 tokens (doc Anthropic, octobre 2026). */
export const PRICE_PER_MILLION = { input: 0.1, output: 0.5 };

export function costUsd(u: Usage): number {
  return (u.input * PRICE_PER_MILLION.input + u.output * PRICE_PER_MILLION.output) / 1_000_000;
}

/** Mesure réelle du 30/11 avec réponse structurée (300 appels sur la preview) : environ 820 tokens lus et 13 écrits par appel. Arrondi au-dessus. */
export const ESTIMATED_USAGE_PER_CALL: Usage = { input: 850, output: 15 };

/** Estimation affichée avant lancement. */
export function estimate(strategyCount: number, gameCount: number): { calls: number; usd: number } {
  const calls = strategyCount * ROUNDS * gameCount;
  return { calls, usd: costUsd({ input: calls * ESTIMATED_USAGE_PER_CALL.input, output: calls * ESTIMATED_USAGE_PER_CALL.output }) };
}

/** Résultat d'un tournoi, affiché à la fin et gardé comme « dernier tournoi » (visible sans code). */
export interface TournamentSummary {
  at: string;
  strategies: { name: string; skill: string }[];
  planned: number;
  played: number;
  rows: RankingRow[];
  ties: number;
  conclusive: boolean | null; // null = tournoi arrêté, pas de verdict
  stopReason: string | null;
  calls: number;
  usage: Usage;
  usd: number;
  invalid: number;
  durationMs: number;
  /** Détail de chaque partie, dans l'ordre des stratégies, pour vérifier les manches. */
  details: { rounds: { modifier: Modifier; moves: (Move | null)[]; points: number[] }[]; totals: number[] }[];
}

export function summarize(
  strategies: Strategy[],
  games: GameResult[],
  planned: number,
  durationMs: number,
  stopReason: string | null,
  at: string = new Date().toISOString(),
): TournamentSummary {
  const { rows, ties } = ranking(strategies, games);
  const usage = games.reduce((u, g) => ({ input: u.input + g.usage.input, output: u.output + g.usage.output }), { input: 0, output: 0 });
  return {
    at,
    strategies: strategies.map((s) => ({ name: s.name, skill: s.skill })),
    planned,
    played: games.length,
    rows,
    ties,
    conclusive: stopReason ? null : verdict(rows).conclusive,
    stopReason,
    calls: games.reduce((n, g) => n + g.calls, 0),
    usage,
    usd: costUsd(usage),
    invalid: games.reduce((n, g) => n + g.invalid, 0),
    durationMs,
    details: games.map((g) => ({
      rounds: g.rounds.map((r) => ({
        modifier: r.modifier,
        moves: strategies.map((x) => r.moves[x.id] ?? null),
        points: strategies.map((x) => Math.round((r.points[x.id] ?? 0) * 100) / 100),
      })),
      totals: strategies.map((x) => Math.round((g.totals[x.id] ?? 0) * 100) / 100),
    })),
  };
}
