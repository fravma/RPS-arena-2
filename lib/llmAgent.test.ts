// Tests de l'agent IA du tournoi (T4, tâche 2), sans réseau : message envoyé et lecture de la réponse.
import { describe, expect, it } from "vitest";
import { buildPrompt, llmChooser, parseMove } from "./llmAgent";
import type { AgentState, Strategy } from "./tournament";

const strategies: Strategy[] = [
  { id: "a", name: "Toujours pierre", skill: "Joue toujours pierre." },
  { id: "b", name: "Le copieur", skill: "Copie le meilleur coup." },
];

const state: AgentState = {
  round: 1,
  modifier: { move: "paper", value: 0.5 },
  history: [{ modifier: { move: "rock", value: -0.5 }, moves: { a: "rock", b: "paper" }, points: { a: -0.5, b: 1 } }],
  totals: { a: -0.5, b: 1 },
  strategies,
};

describe("buildPrompt", () => {
  const p = buildPrompt("a", state);
  it("met le skill.md de la stratégie dans les consignes, pas celui des autres", () => {
    expect(p.system).toContain("Joue toujours pierre.");
    expect(p.system).not.toContain("Copie le meilleur coup.");
  });
  it("donne la manche, le modificateur, l'historique et les scores", () => {
    expect(p.user).toContain("manche 2/10");
    expect(p.user).toContain("feuille +0,5");
    expect(p.user).toContain("m1");
    expect(p.user).toContain("Le copieur");
    expect(p.user).toContain("toi");
  });
  it("demande une réponse d'un seul mot, sans explication", () => {
    expect(p.system).toMatch(/un seul mot/);
    expect(p.system).toMatch(/aucune explication/i);
  });
});

describe("parseMove", () => {
  it.each([
    ["pierre", "rock"],
    ["Feuille", "paper"],
    ["ciseaux.", "scissors"],
    ["  CISEAU ", "scissors"],
    ["Je joue feuille", "paper"],
    ["feuille, qui bat pierre", "paper"],
    ["Ciseaux (pierre a été trop jouée)", "scissors"],
  ])("« %s » donne %s", (text, move) => {
    expect(parseMove(text)).toBe(move);
  });
  it.each(["", "je ne sais pas", "joker"])("« %s » n'est pas un coup valide", (text) => {
    expect(parseMove(text)).toBeNull();
  });
});

describe("llmChooser (client simulé, sans réseau)", () => {
  it("impose une réponse structurée (pierre, feuille ou ciseaux) et lit le coup", async () => {
    let sent: Record<string, unknown> = {};
    const fake = {
      messages: {
        create: async (req: Record<string, unknown>) => {
          sent = req;
          return { content: [{ type: "text", text: '{"coup":"ciseaux"}' }], usage: { input_tokens: 500, output_tokens: 8 } };
        },
      },
    };
    const choose = llmChooser(fake as never);
    const r = await choose("a", state);
    expect(r.move).toBe("scissors");
    expect(r.usage).toEqual({ input: 500, output: 8 });
    expect(JSON.stringify(sent.output_config)).toContain('"enum":["pierre","feuille","ciseaux"]');
  });
});
