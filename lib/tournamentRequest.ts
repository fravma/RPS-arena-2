// Contrôle d'une demande de partie de tournoi, avant tout appel à l'IA (critères 1 et 7 de la spec T4).
import type { Strategy } from "./tournament";

export const MAX_STRATEGIES = 4;
export const MAX_GAMES = 30;
export const MAX_SKILL_CHARS = 2000;

type Check = { ok: true; strategies: Strategy[] } | { ok: false; status: number; error: string };

export function checkGameRequest(body: unknown, expectedCode: string | undefined): Check {
  const b = (body ?? {}) as { code?: unknown; strategies?: unknown };
  if (!expectedCode || b.code !== expectedCode) return { ok: false, status: 401, error: "Code d'accès incorrect" };
  if (!Array.isArray(b.strategies) || b.strategies.length < 2 || b.strategies.length > MAX_STRATEGIES)
    return { ok: false, status: 400, error: `Choisis de 2 à ${MAX_STRATEGIES} stratégies` };
  const strategies: Strategy[] = [];
  for (const [i, raw] of b.strategies.entries()) {
    const x = (raw ?? {}) as Record<string, unknown>;
    const skill = typeof x.skill === "string" ? x.skill.trim() : "";
    const name = typeof x.name === "string" && x.name.trim() ? x.name.trim().slice(0, 40) : `Stratégie ${i + 1}`;
    if (!skill) return { ok: false, status: 400, error: `Le skill.md de « ${name} » est vide` };
    if (skill.length > MAX_SKILL_CHARS) return { ok: false, status: 400, error: `Le skill.md de « ${name} » dépasse ${MAX_SKILL_CHARS} caractères` };
    strategies.push({ id: `s${i + 1}`, name, skill });
  }
  return { ok: true, strategies };
}
