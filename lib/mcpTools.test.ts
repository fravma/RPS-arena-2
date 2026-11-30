import { describe, expect, it } from "vitest";
import { MemoryHashStore } from "./hashStore";
import { getState, joinGame, submitMove, waitForNextRound } from "./mcpTools";
import { createRoom, playMove, startGame } from "./server";

function ctxAt() {
  const store = new MemoryHashStore();
  return { store, now: () => Date.now(), rng: Math.random };
}
const tokenIn = (t: string) => /jeton (\S+)/.exec(t)![1];

describe("T3 tâche 1 - actions MCP (faux stockage)", () => {
  it("Critère 2 - join_game : l'agent rejoint et reçoit son jeton dans la réponse", async () => {
    const ctx = ctxAt();
    const room = await createRoom(ctx, "Matthieu");
    if (!room.ok) throw new Error();
    const t = await joinGame(ctx, room.code.toLowerCase(), "Agent Prudent");
    expect(t).toContain("en attente du lancement (2 joueurs)");
    expect(tokenIn(t).startsWith(room.code + "-")).toBe(true);
  });

  it("Critères 3 et 4 - wait_for_next_round répond dès l'ouverture ; submit_move accepté puis refusé la 2e fois", async () => {
    const ctx = ctxAt();
    const room = await createRoom(ctx, "Matthieu");
    if (!room.ok) throw new Error();
    const tok = tokenIn(await joinGame(ctx, room.code, "Agent"));
    setTimeout(() => startGame(ctx, room.code, room.token), 50);
    const opened = await waitForNextRound(ctx, tok, 2000, 20);
    expect(opened).toContain("manche 1/10 · à toi de jouer");
    expect(await submitMove(ctx, tok, "Feuille")).toContain("coup enregistré");
    expect(await submitMove(ctx, tok, "pierre")).toContain("erreur : Coup déjà joué");
    await playMove(ctx, room.code, room.token, "rock");
    expect(await getState(ctx, tok)).toContain("manche révélée");
  });

  it("Critère 4 - l'agent ne voit pas le coup de l'humain avant la révélation", async () => {
    const ctx = ctxAt();
    const room = await createRoom(ctx, "Matthieu");
    if (!room.ok) throw new Error();
    const tok = tokenIn(await joinGame(ctx, room.code, "Agent"));
    await startGame(ctx, room.code, room.token);
    await playMove(ctx, room.code, room.token, "scissors");
    const t = await getState(ctx, tok);
    expect(t).toContain("1 ont joué");
    expect(t).not.toContain("ciseaux 1");
  });

  it("coup inconnu et jeton invalide : messages clairs", async () => {
    const ctx = ctxAt();
    expect(await submitMove(ctx, "KQZT-ab", "lézard")).toContain("coup inconnu");
    expect(await getState(ctx, "n'importe quoi")).toContain("jeton invalide");
  });
});
