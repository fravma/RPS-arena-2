// Les 4 actions offertes aux agents IA (noms du brief). Elles passent par les mêmes fonctions que les humains.
import type { Move } from "./engine";
import { agentText } from "./agentView";
import { codeFromToken, getView, joinRoom, playMove, type Ctx } from "./server";

const MOVE_FROM_FR: Record<string, Move> = { pierre: "rock", feuille: "paper", ciseaux: "scissors" };
const WAIT_MAX_MS = 25_000;
const WAIT_STEP_MS = 1_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const err = (message: string) => `erreur : ${message}`;

async function state(ctx: Ctx, token: string): Promise<{ text: string; actionable: boolean }> {
  const code = codeFromToken(token);
  if (!code) return { text: err("jeton invalide, rejoins la salle avec join_game"), actionable: true };
  const v = await getView(ctx, code, token);
  if (!v.ok) return { text: err(v.error), actionable: true };
  const actionable = (v.view.phase === "choose" && !v.view.myMove) || v.view.phase === "over";
  return { text: agentText(v.view, token), actionable };
}

export async function joinGame(ctx: Ctx, code: string, name: string): Promise<string> {
  const j = await joinRoom(ctx, code.trim().toUpperCase(), name, "agent");
  if (!j.ok) return err(j.error);
  return (await state(ctx, j.token)).text;
}

export async function getState(ctx: Ctx, token: string): Promise<string> {
  return (await state(ctx, token)).text;
}

export async function submitMove(ctx: Ctx, token: string, move: string): Promise<string> {
  const code = codeFromToken(token);
  if (!code) return err("jeton invalide, rejoins la salle avec join_game");
  const m = MOVE_FROM_FR[move.trim().toLowerCase()];
  if (!m) return err("coup inconnu, utilise pierre, feuille ou ciseaux");
  // Mesure (T3, tâche 1) : secondes restantes au moment du coup.
  const before = await getView(ctx, code, token);
  const left = before.ok && before.view.deadline ? (before.view.deadline - before.view.serverNow) / 1000 : null;
  const r = await playMove(ctx, code, token, m);
  const after = (await state(ctx, token)).text;
  const timing = left !== null ? ` (il restait ${Math.max(0, Math.round(left * 10) / 10)} s)` : "";
  return r.ok ? `coup enregistré${timing} · ${after}` : `${err(r.error)}${timing} · ${after}`;
}

/** Attend qu'une manche s'ouvre (ou la fin de partie), au plus 25 s ; renvoie alors l'état complet. */
export async function waitForNextRound(ctx: Ctx, token: string, maxMs = WAIT_MAX_MS, stepMs = WAIT_STEP_MS): Promise<string> {
  const start = Date.now();
  for (;;) {
    const s = await state(ctx, token);
    if (s.actionable) return s.text;
    if (Date.now() - start + stepMs > maxMs) return `${s.text} · toujours en attente, rappelle wait_for_next_round`;
    await sleep(stepMs);
  }
}
