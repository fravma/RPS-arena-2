// Dernier tournoi (T4, décision : gardé sans expiration, visible sans code ; enregistré avec le code).
import { getStore } from "@/lib/hashStore";

export const dynamic = "force-dynamic";

const KEY = "tournament:last";
const MAX_BYTES = 50_000;

export async function GET() {
  try {
    const h = await getStore().getAll(KEY);
    return Response.json({ ok: true, last: h?.data ? JSON.parse(h.data) : null });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: { code?: unknown; summary?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const expected = process.env.TOURNAMENT_CODE;
  if (!expected || body.code !== expected) return Response.json({ ok: false, error: "Code d'accès incorrect" }, { status: 401 });
  const data = JSON.stringify(body.summary ?? null);
  if (!body.summary || data.length > MAX_BYTES) return Response.json({ ok: false, error: "Résultat invalide" }, { status: 400 });
  try {
    await getStore().set(KEY, { data });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
