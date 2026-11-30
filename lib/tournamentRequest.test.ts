// Tests du contrôle d'une demande de partie de tournoi (code d'accès, nombre de stratégies, taille des skill.md).
import { describe, expect, it } from "vitest";
import { MAX_SKILL_CHARS, checkGameRequest } from "./tournamentRequest";

const s = (id: string) => ({ id, name: id, skill: "Joue pierre." });

describe("checkGameRequest", () => {
  it("refuse sans code ou avec un mauvais code (critère 1 : aucun token consommé)", () => {
    expect(checkGameRequest({ strategies: [s("a"), s("b")] }, "secret")).toEqual({ ok: false, status: 401, error: "Code d'accès incorrect" });
    expect(checkGameRequest({ code: "faux", strategies: [s("a"), s("b")] }, "secret").ok).toBe(false);
  });
  it("refuse si aucun code n'est configuré côté serveur", () => {
    expect(checkGameRequest({ code: "", strategies: [s("a"), s("b")] }, undefined).ok).toBe(false);
  });
  it("exige 2 à 4 stratégies", () => {
    expect(checkGameRequest({ code: "secret", strategies: [s("a")] }, "secret").ok).toBe(false);
    expect(checkGameRequest({ code: "secret", strategies: [s("a"), s("b"), s("c"), s("d"), s("e")] }, "secret").ok).toBe(false);
  });
  it("refuse un skill.md vide ou trop long (garde-fou de coût)", () => {
    expect(checkGameRequest({ code: "secret", strategies: [s("a"), { id: "b", name: "b", skill: "" }] }, "secret").ok).toBe(false);
    expect(checkGameRequest({ code: "secret", strategies: [s("a"), { id: "b", name: "b", skill: "x".repeat(MAX_SKILL_CHARS + 1) }] }, "secret").ok).toBe(false);
  });
  it("accepte une demande valide et renvoie les stratégies nettoyées", () => {
    const r = checkGameRequest({ code: "secret", strategies: [s("a"), s("b")] }, "secret");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.strategies).toHaveLength(2);
  });
});
