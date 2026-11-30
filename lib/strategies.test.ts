// Tests des stratégies toutes prêtes (levier B : premiers coups variés).
import { describe, expect, it } from "vitest";
import { PRESETS } from "./strategies";

describe("PRESETS", () => {
  it("ont des identifiants et des noms uniques", () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
  });
  it("les stratégies réactives ne commencent pas toutes par le même coup", () => {
    const firsts = PRESETS.map((p) => /Première manche : ([a-z]+)/.exec(p.skill)?.[1]).filter(Boolean);
    expect(new Set(firsts).size).toBeGreaterThan(1);
  });
});
