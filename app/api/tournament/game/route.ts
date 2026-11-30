// Joue une partie de tournoi entre 2 à 4 stratégies (T4). Le navigateur appelle cette route une fois par partie.
import { drawModifiers } from "@/lib/engine";
import { llmChooser } from "@/lib/llmAgent";
import { playGame } from "@/lib/tournament";
import { checkGameRequest } from "@/lib/tournamentRequest";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {}
  const check = checkGameRequest(body, process.env.TOURNAMENT_CODE);
  if (!check.ok) return Response.json({ ok: false, error: check.error }, { status: check.status });

  // Outil de test (critère 9) : simule le crédit épuisé, sans appel à l'IA.
  if (body.simulate === "credit") return Response.json({ ok: false, error: "Crédit API épuisé (simulation)", stop: true }, { status: 402 });

  try {
    const game = await playGame(check.strategies, drawModifiers(), llmChooser());
    return Response.json({ ok: true, game });
  } catch (e) {
    // Erreur de l'API (crédit épuisé, plafond atteint, clé invalide) : le navigateur arrête le tournoi.
    const err = e as { status?: number; message?: string };
    return Response.json({ ok: false, error: `Erreur de l'API Anthropic : ${err.message ?? "inconnue"}`, stop: true }, { status: 502 });
  }
}
