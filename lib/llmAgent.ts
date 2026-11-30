// Agent IA du tournoi (T4) : construit le message envoyé à Claude Haiku 5.5 et lit le coup répondu.
// La clé API reste côté serveur (variable ANTHROPIC_API_KEY), jamais envoyée au navigateur.
import Anthropic from "@anthropic-ai/sdk";
import type { Move } from "./engine";
import type { AgentState, Chooser } from "./tournament";

export const MODEL = "claude-haiku-5-5";

const FR: Record<Move, string> = { rock: "pierre", paper: "feuille", scissors: "ciseaux" };
const num = (x: number) => {
  const r = Math.round(x * 100) / 100;
  return (r === 0 ? "0" : String(r)).replace(".", ",");
};
const signed = (x: number) => (x > 0 ? `+${num(x)}` : num(x));

const RULES =
  "Jeu : Pierre-Feuille-Ciseaux à plusieurs, 10 manches. Pierre bat ciseaux, ciseaux bat feuille, feuille bat pierre. " +
  "Points d'une manche = nombre de joueurs battus ÷ nombre de joueurs ayant fait le même coup (toi compris), plus le modificateur si tu as joué le coup concerné. " +
  "Si tout le monde joue pareil, personne ne marque. La minorité est donc avantagée. Les coups sont cachés jusqu'à la fin de la manche.";

export function buildPrompt(strategyId: string, s: AgentState): { system: string; user: string } {
  const me = s.strategies.find((x) => x.id === strategyId)!;
  const name = (id: string) => (id === strategyId ? "toi" : s.strategies.find((x) => x.id === id)?.name ?? id);
  const system = `${RULES}\n\nTa stratégie (skill.md) :\n${me.skill}\n\nRéponds par un seul mot : pierre, feuille ou ciseaux. Aucune explication, aucune ponctuation.`;
  const lines = [`manche ${s.round + 1}/10`, `modificateur ${FR[s.modifier.move]} ${signed(s.modifier.value)}`];
  lines.push(
    "scores " +
      s.strategies
        .map((x) => `${name(x.id)} ${num(s.totals[x.id] ?? 0)}`)
        .join(", "),
  );
  s.history.forEach((h, i) => {
    const moves = s.strategies.map((x) => `${name(x.id)} ${h.moves[x.id] ? FR[h.moves[x.id]!] : "absent"} (${signed(h.points[x.id] ?? 0)})`).join(", ");
    lines.push(`m${i + 1} [modificateur ${FR[h.modifier.move]} ${signed(h.modifier.value)}] : ${moves}`);
  });
  return { system, user: lines.join("\n") };
}

/** Lit le coup dans la réponse : le premier coup cité (« feuille, qui bat pierre » = feuille) ; null si aucun. */
export function parseMove(text: string): Move | null {
  const m = /(pierre|feuille|ciseau)/.exec(text.toLowerCase());
  if (!m) return null;
  return m[1] === "pierre" ? "rock" : m[1] === "feuille" ? "paper" : "scissors";
}

/** Agent réel : un appel à l'API par coup. Une erreur de l'API (crédit épuisé, clé invalide) remonte telle quelle. */
export function llmChooser(client: Anthropic = new Anthropic()): Chooser {
  return async (strategyId, state) => {
    const p = buildPrompt(strategyId, state);
    const res = await client.messages.create({
      model: MODEL,
      // Haiku 5.5 réfléchit par défaut et la réflexion compte dans max_tokens (doc Anthropic) : on la coupe (choix « sans réflexion »).
      thinking: { type: "disabled" },
      max_tokens: 20,
      // Réponse structurée imposée : l'IA ne peut répondre que par un des 3 coups (sinon elle commençait parfois à raisonner et était coupée).
      output_config: {
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: { coup: { type: "string", enum: ["pierre", "feuille", "ciseaux"] } },
            required: ["coup"],
            additionalProperties: false,
          },
        },
      },
      system: p.system,
      messages: [{ role: "user", content: p.user }],
    });
    const text = res.content.map((c) => (c.type === "text" ? c.text : "")).join(" ");
    return { move: parseMove(text), raw: text.slice(0, 120), usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } };
  };
}
