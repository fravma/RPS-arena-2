"use client";

// Page Tournoi (T4) : écran « Lancer » (tâche 3). Les écrans « En cours » et « Résultat » arrivent à la tâche 4.
import { useState } from "react";
import { PRESETS } from "@/lib/strategies";
import { estimate } from "@/lib/tournament";
import { MAX_GAMES, MAX_SKILL_CHARS, MAX_STRATEGIES } from "@/lib/tournamentRequest";

interface Draft {
  key: number;
  presetId?: string;
  name: string;
  skill: string;
}

const COLORS = ["var(--rock)", "var(--paper)", "var(--scissors)", "#e6efe3"];
const usd = (x: number) => `${x.toFixed(2).replace(".", ",")} $`;
const minutes = (games: number) => Math.max(1, Math.round((Math.ceil(games / 5) * 13) / 60)); // paquets de 5 parties, 13 s par paquet (mesure du 30/11)

let nextKey = 1;
const fromPreset = (id: string): Draft => {
  const p = PRESETS.find((x) => x.id === id)!;
  return { key: nextKey++, presetId: p.id, name: p.name, skill: p.skill };
};

export default function Tournoi() {
  const [drafts, setDrafts] = useState<Draft[]>(() => ["pierre", "minoritaire", "copieur"].map(fromPreset));
  const [games, setGames] = useState(20);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const full = drafts.length >= MAX_STRATEGIES;
  const add = (d: Draft) => !full && setDrafts([...drafts, d]);
  const update = (key: number, patch: Partial<Draft>) => setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const remove = (key: number) => setDrafts(drafts.filter((d) => d.key !== key));

  const gamesOk = Number.isInteger(games) && games >= 2 && games <= MAX_GAMES;
  const est = estimate(drafts.length, gamesOk ? games : 0);
  const problem =
    drafts.length < 2 ? "Choisis au moins 2 stratégies." :
    drafts.some((d) => !d.skill.trim()) ? "Un skill.md est vide." :
    !gamesOk ? `Le nombre de parties doit aller de 2 à ${MAX_GAMES}.` :
    !code.trim() ? "Saisis le code d'accès." : null;

  function launch() {
    setError(problem ?? "Lancement : disponible à la prochaine étape (tâche 4).");
  }

  return (
    <main style={{ maxWidth: 1120 }}>
      <header className="topbar">
        <span className="chips" style={{ alignItems: "baseline" }}>
          <a href="/" className="brand">RPS Arena</a>
          <span className="muted">Tournoi entre stratégies</span>
        </span>
      </header>

      <div className="wrap">
        <section className="grow" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 22 }}>Quelle stratégie gagne le plus ?</h1>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
              Choisis 2 à {MAX_STRATEGIES} skill.md. Le jeu fait jouer des agents IA entre eux, avec les mêmes règles que les parties normales.
            </p>
          </div>

          <div className="card" style={{ padding: "12px 14px", gap: 8, borderRadius: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              Stratégies toutes prêtes <span className="muted" style={{ fontWeight: 400 }}>· clique pour l&apos;ajouter, puis modifie-la si tu veux</span>
            </div>
            <div className="presets">
              {PRESETS.map((p) => {
                const used = drafts.some((d) => d.presetId === p.id);
                return (
                  <button key={p.id} type="button" className={`preset${used ? " used" : ""}`} title={p.skill} disabled={used || full} onClick={() => add(fromPreset(p.id))}>
                    {used ? "✓" : "+"} {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="strat-grid">
            {drafts.map((d, i) => (
              <div key={d.key} className="strat" style={{ background: COLORS[i % COLORS.length] }}>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <label className="field" style={{ flex: 1, fontSize: 12 }}>
                    Nom
                    <input type="text" value={d.name} maxLength={40} onChange={(e) => update(d.key, { name: e.target.value })} />
                  </label>
                  <button type="button" className="icon-btn" aria-label={`Retirer ${d.name}`} onClick={() => remove(d.key)}>×</button>
                </div>
                <label className="field" style={{ fontSize: 12 }}>
                  skill.md
                  <textarea rows={4} value={d.skill} maxLength={MAX_SKILL_CHARS} onChange={(e) => update(d.key, { skill: e.target.value, presetId: d.presetId })} />
                </label>
              </div>
            ))}
            {!full && (
              <button type="button" className="add-strat" onClick={() => add({ key: nextKey++, name: `Ma stratégie ${drafts.length + 1}`, skill: "" })}>
                + Écrire ma stratégie
                <span style={{ fontSize: 12, fontWeight: 400 }}>skill.md vierge · {MAX_STRATEGIES} au maximum</span>
              </button>
            )}
          </div>
        </section>

        <aside className="card side" style={{ flexBasis: 300, gap: 14 }}>
          <label className="field">
            Nombre de parties
            <input type="number" min={2} max={MAX_GAMES} value={Number.isNaN(games) ? "" : games} onChange={(e) => setGames(parseInt(e.target.value, 10))} style={{ fontSize: 18, fontWeight: 700 }} />
            <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{MAX_GAMES} au maximum. Plus de parties = verdict plus fiable.</span>
          </label>

          <div className="estimate">
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>Estimation avant lancement</div>
            <div className="estimate-grid">
              <div><strong>{est.calls}</strong><span>appels IA</span></div>
              <div><strong>{usd(est.usd)}</strong><span>environ</span></div>
              <div><strong>{gamesOk ? `${minutes(games)} min` : "-"}</strong><span>environ</span></div>
            </div>
            <div className="muted" style={{ fontSize: 12 }}>
              {drafts.length} stratégies × 10 manches × {gamesOk ? games : "?"} parties. Modèle : Claude Haiku 5.5.
            </div>
          </div>

          <label className="field">
            Code d&apos;accès
            <input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </label>

          <button className="primary" style={{ height: 48, fontSize: 16, fontWeight: 700 }} onClick={launch}>Lancer le tournoi</button>
          {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>Garde l&apos;onglet ouvert pendant le tournoi : le fermer l&apos;arrête.</p>
        </aside>
      </div>
    </main>
  );
}
