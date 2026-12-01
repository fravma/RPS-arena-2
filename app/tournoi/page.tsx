"use client";

// Page Tournoi (T4) : écrans « Lancer », « En cours » et « Résultat » (maquette validée le 30/11).
import { useEffect, useRef, useState } from "react";
import { PRESETS } from "@/lib/strategies";
import { type GameResult, type Strategy, type TournamentSummary, costUsd, estimate, ranking, summarize } from "@/lib/tournament";
import { MAX_GAMES, MAX_SKILL_CHARS, MAX_STRATEGIES } from "@/lib/tournamentRequest";

interface Draft {
  key: number;
  presetId?: string;
  name: string;
  skill: string;
}

const COLORS = ["var(--rock)", "var(--paper)", "var(--scissors)", "#e6efe3"];
const usd = (x: number) => `${x.toFixed(2).replace(".", ",")} $`;
const usd3 = (x: number) => (x < 0.01 ? `${x.toFixed(3).replace(".", ",")} $` : usd(x));
const pts = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
const thousands = (n: number) => n.toLocaleString("fr-FR");
const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
};
const BATCH = 5; // parties lancées en même temps (mesure du 30/11 : 10 parties en 13 s)

interface Run {
  strategies: Strategy[];
  planned: number;
  games: GameResult[];
  startedAt: number;
}
const minutes = (games: number) => Math.max(1, Math.round((Math.ceil(games / 5) * 13) / 60)); // paquets de 5 parties, 13 s par paquet (mesure du 30/11)

let nextKey = 1;
const fromPreset = (id: string): Draft => {
  const p = PRESETS.find((x) => x.id === id)!;
  return { key: nextKey++, presetId: p.id, name: p.name, skill: p.skill };
};

export default function Tournoi() {
  const [drafts, setDrafts] = useState<Draft[]>(() => ["minoritaire", "anticonformiste", "copieur"].map(fromPreset));
  const [games, setGames] = useState(20);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"form" | "running" | "result">("form");
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<TournamentSummary | null>(null);
  const [last, setLast] = useState<TournamentSummary | null>(null);
  const [fromRun, setFromRun] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    fetch("/api/tournament/last")
      .then((r) => r.json())
      .then((d) => d.ok && d.last && setLast(d.last))
      .catch(() => {});
  }, []);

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

  async function launch(planned: number = games) {
    if (problem) return setError(problem);
    setError(null);
    const strategies: Strategy[] = drafts.map((d, i) => ({ id: `s${i + 1}`, name: d.name.trim() || `Stratégie ${i + 1}`, skill: d.skill.trim() }));
    const payload = { code, strategies: strategies.map(({ name, skill }) => ({ name, skill })) };
    // Outil de test du critère 9 : /tournoi?panne=credit simule le crédit épuisé après le premier paquet de parties.
    const simulateCredit = new URLSearchParams(window.location.search).get("panne") === "credit";
    const current: Run = { strategies, planned, games: [], startedAt: Date.now() };
    stopRef.current = false;
    setRun({ ...current });
    setPhase("running");
    let stopReason: string | null = null;

    while (current.games.length < planned && !stopReason) {
      if (stopRef.current) {
        stopReason = "Arrêté à ta demande";
        break;
      }
      const n = Math.min(BATCH, planned - current.games.length);
      const answers = await Promise.all(
        Array.from({ length: n }, () =>
          fetch("/api/tournament/game", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(simulateCredit && current.games.length > 0 ? { ...payload, simulate: "credit" } : payload) })
            .then(async (r) => ({ status: r.status, data: await r.json() }))
            .catch(() => ({ status: 0, data: { ok: false, error: "Erreur réseau" } })),
        ),
      );
      for (const a of answers) {
        if (a.data.ok) current.games.push(a.data.game);
        else if (a.status === 401 || (a.status === 400 && current.games.length === 0)) {
          setPhase("form");
          setError(a.data.error);
          return;
        } else stopReason ??= a.data.error ?? "Erreur inconnue";
      }
      setRun({ ...current, games: [...current.games] });
    }

    const summary = summarize(strategies, current.games, planned, Date.now() - current.startedAt, stopReason);
    setResult(summary);
    setFromRun(true);
    setSimulated(simulateCredit);
    if (!simulateCredit) setLast(summary);
    setPhase("result");
    // Un tournoi de test (panne simulée) ne remplace pas le dernier vrai résultat.
    if (current.games.length > 0 && !simulateCredit)
      fetch("/api/tournament/last", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, summary }) }).catch(() => {});
  }

  if (phase === "running" && run) return <Running run={run} onStop={() => (stopRef.current = true)} />;
  if (phase === "result" && result)
    return (
      <Result
        s={result}
        onNew={() => setPhase("form")}
        onRelaunch={fromRun && !simulated ? (n) => launch(n) : undefined}
        simulated={simulated}
      />
    );

  return (
    <main style={{ maxWidth: 1120 }}>
      <header className="topbar">
        <span className="chips" style={{ alignItems: "baseline" }}>
          <a href="/" className="brand">RPS Arena</a>
          <span className="muted">Tournoi entre stratégies</span>
        </span>
        {last && (
          <button type="button" className="link-btn" onClick={() => { setResult(last); setFromRun(false); setSimulated(false); setPhase("result"); }}>
            Voir le dernier tournoi →
          </button>
        )}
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
                  <button
                    key={p.id}
                    type="button"
                    className={`preset${used ? " used" : ""}${!used && full ? " blocked" : ""}`}
                    title={used ? "Déjà dans le tournoi" : full ? `${MAX_STRATEGIES} stratégies au maximum : retire-en une pour ajouter celle-ci` : p.skill}
                    aria-disabled={used || full}
                    onClick={() => !used && !full && add(fromPreset(p.id))}
                  >
                    {used ? "✓" : "+"} {p.name}
                  </button>
                );
              })}
            </div>
            {full && <div className="muted" style={{ fontSize: 12 }}>{MAX_STRATEGIES} stratégies au maximum : retire-en une (×) pour en ajouter une autre.</div>}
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

          <button className="primary" style={{ height: 48, fontSize: 16, fontWeight: 700 }} onClick={() => launch()}>Lancer le tournoi</button>
          {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>Garde l&apos;onglet ouvert pendant le tournoi : le fermer l&apos;arrête.</p>
        </aside>
      </div>
    </main>
  );
}

function Running({ run, onStop }: { run: Run; onStop: () => void }) {
  const done = run.games.length;
  const { rows } = ranking(run.strategies, run.games);
  const max = Math.max(1, ...rows.map((r) => r.wins));
  const usage = run.games.reduce((u, g) => ({ input: u.input + g.usage.input, output: u.output + g.usage.output }), { input: 0, output: 0 });
  const calls = run.games.reduce((n, g) => n + g.calls, 0);
  const invalid = run.games.reduce((n, g) => n + g.invalid, 0);
  const est = estimate(run.strategies.length, run.planned);
  return (
    <main style={{ maxWidth: 1120 }}>
      <header className="topbar">
        <span className="chips" style={{ alignItems: "baseline" }}>
          <span className="brand">RPS Arena</span>
          <span className="muted">Tournoi entre stratégies · en cours</span>
        </span>
        <button type="button" className="secondary" onClick={onStop}>Arrêter le tournoi</button>
      </header>

      <section className="card" style={{ gap: 10 }}>
        <div className="row">
          <h1 style={{ fontSize: 26 }}>{done < run.planned ? `Parties ${done + 1} à ${Math.min(done + BATCH, run.planned)} / ${run.planned}` : "Fin du tournoi…"}</h1>
          <span className="muted" style={{ fontSize: 14 }}>{done} terminées</span>
        </div>
        <div className="bar"><div style={{ width: `${(done / run.planned) * 100}%` }} /></div>
        <p className="muted" style={{ margin: 0 }}>Garde cet onglet ouvert : le fermer arrête le tournoi. Les parties terminées restent comptées.</p>
      </section>

      <div className="wrap">
        <section className="card grow" style={{ gap: 10 }}>
          <h2>Classement provisoire <span className="muted" style={{ fontWeight: 400 }}>après {done} parties</span></h2>
          {rows.map((r) => (
            <div key={r.id} className="lane">
              <span className="lane-name">{r.name}</span>
              <div className="lane-track"><div style={{ width: `${Math.max(2, (r.wins / max) * 100)}%`, background: COLORS[run.strategies.findIndex((s) => s.id === r.id) % COLORS.length] }} /></div>
              <span className="lane-value"><strong>{r.wins}</strong> victoires</span>
            </div>
          ))}
        </section>
        <aside className="card side" style={{ flexBasis: 300, gap: 8 }}>
          <h2>Consommation en direct</h2>
          <div className="estimate-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            <div><strong>{calls}</strong><span>appels sur {est.calls} estimés</span></div>
            <div><strong>{usd3(costUsd(usage))}</strong><span>sur {usd(est.usd)} estimés</span></div>
          </div>
          {invalid > 0 && <div className="muted">{invalid} manches sans coup valide (0 point, comme un joueur absent).</div>}
        </aside>
      </div>
    </main>
  );
}

function Result({ s, onNew, onRelaunch, simulated = false }: { s: TournamentSummary; onNew: () => void; onRelaunch?: (games: number) => void; simulated?: boolean }) {
  const [first, second] = s.rows;
  const max = Math.max(1, ...s.rows.map((r) => r.wins));
  const colorOf = (name: string) => COLORS[Math.max(0, s.strategies.findIndex((x) => x.name === name)) % COLORS.length];
  const v =
    s.conclusive === null
      ? { tag: `Arrêté après ${s.played} parties sur ${s.planned}`, bg: "var(--scissors)", title: s.stopReason ?? "Tournoi arrêté", text: "Les parties jouées sont comptées. Verdict non calculé : tournoi incomplet." }
      : s.conclusive
        ? { tag: "Concluant", bg: "#d8f0df", title: `${first.name} gagne nettement.`, text: `${first.wins} victoires contre ${second.wins} pour ${second.name}, sur ${s.played} parties. Au moins 2 fois plus de victoires que la deuxième stratégie.` }
        : { tag: "Pas concluant", bg: "#fcebc8", title: `${first.name} est devant, mais ça peut être de la chance.`, text: `${first.wins} victoires contre ${second.wins} pour ${second.name}, sur ${s.played} parties. Relance avec plus de parties pour trancher.` };
  const relaunchGames = s.conclusive === false ? MAX_GAMES : s.planned;
  return (
    <main style={{ maxWidth: 1120 }}>
      <header className="topbar">
        <span className="chips" style={{ alignItems: "baseline" }}>
          <a href="/" className="brand">RPS Arena</a>
          <span className="muted">{simulated ? "Test de panne · non enregistré" : `Dernier tournoi · ${new Date(s.at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}`}</span>
        </span>
        <span className="chips">
          <button type="button" className="secondary" onClick={onNew}>Nouveau tournoi</button>
          {onRelaunch && (
            <button type="button" className="primary" onClick={() => onRelaunch(relaunchGames)}>
              {s.conclusive === false ? `Relancer avec ${MAX_GAMES} parties` : "Relancer les mêmes"}
            </button>
          )}
        </span>
      </header>

      <section className="verdict" style={{ background: v.bg }}>
        <div className="eyebrow">{v.tag}</div>
        <h1>{v.title}</h1>
        <p>{v.text}</p>
      </section>

      <div className="wrap">
        <section className="card grow table-box" style={{ gap: 8 }}>
          <table>
            <thead>
              <tr><th style={{ width: 28 }}>#</th><th>Stratégie</th><th style={{ width: "40%" }}>Parties gagnées</th><th className="num">Points moyens</th></tr>
            </thead>
            <tbody>
              {s.rows.map((r, i) => (
                <tr key={r.id}>
                  <td><strong>{i + 1}</strong></td>
                  <td><strong>{r.name}</strong></td>
                  <td>
                    <div className="lane" style={{ gap: 8 }}>
                      <div className="lane-track" style={{ height: 22 }}><div style={{ width: `${Math.max(2, (r.wins / max) * 100)}%`, background: colorOf(r.name) }} /></div>
                      <strong style={{ width: 24, textAlign: "right" }}>{r.wins}</strong>
                    </div>
                  </td>
                  <td className="num">{pts(r.avgPoints)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            {s.ties > 0 ? `${s.ties} partie${s.ties > 1 ? "s" : ""} à égalité en tête, comptée${s.ties > 1 ? "s" : ""} à part. ` : ""}
            {s.invalid > 0 ? `${s.invalid} manches sans coup valide (0 point).` : ""}
          </p>
        </section>
        <aside className="card side" style={{ flexBasis: 300, gap: 10 }}>
          <h2>Ce que ça a coûté</h2>
          <div style={{ fontFamily: "var(--display)", fontSize: 34, lineHeight: 1 }}>{usd3(s.usd)}</div>
          <div className="estimate-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            <div><strong>{s.calls}</strong><span>appels IA</span></div>
            <div><strong>{duration(s.durationMs)}</strong><span>durée</span></div>
            <div><strong>{thousands(s.usage.input)}</strong><span>tokens lus</span></div>
            <div><strong>{thousands(s.usage.output)}</strong><span>tokens écrits</span></div>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            Claude Haiku 5.5. Un appel = un agent qui choisit son coup pour une manche. La Console Anthropic peut afficher la dépense avec du retard.
          </p>
        </aside>
      </div>

      {s.details?.length > 0 && <Details s={s} />}
    </main>
  );
}

const MOVE_FR = { rock: "Pierre", paper: "Feuille", scissors: "Ciseaux" } as const;
const MOVE_BG = { rock: "var(--rock)", paper: "var(--paper)", scissors: "var(--scissors)" } as const;
const signed = (x: number) => (x > 0 ? `+${pts(x)}` : pts(x));

/** Détail des manches d'une partie, pour vérifier le calcul des points. */
function Details({ s }: { s: TournamentSummary }) {
  const [i, setI] = useState(0);
  const g = s.details[Math.min(i, s.details.length - 1)];
  const best = Math.max(...g.totals);
  return (
    <section className="card" style={{ gap: 10 }}>
      <div className="row">
        <h2>Détail des manches</h2>
        <label className="chips" style={{ fontSize: 14, fontWeight: 600 }}>
          Partie
          <select value={i} onChange={(e) => setI(Number(e.target.value))} className="select">
            {s.details.map((d, k) => (
              <option key={k} value={k}>{k + 1}</option>
            ))}
          </select>
          <span className="muted">sur {s.details.length}</span>
        </label>
      </div>
      <div className="table-box">
        <table>
          <thead>
            <tr>
              <th>Manche</th>
              <th>Modificateur</th>
              {s.strategies.map((x) => <th key={x.name}>{x.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {g.rounds.map((r, k) => (
              <tr key={k}>
                <td>{k + 1}</td>
                <td className="muted">{MOVE_FR[r.modifier.move]} {signed(r.modifier.value)}</td>
                {r.moves.map((m, j) => (
                  <td key={j}>
                    {m ? (
                      <span className="pill" style={{ background: MOVE_BG[m] }}>{MOVE_FR[m]} · {pts(r.points[j])}</span>
                    ) : (
                      <span className="muted">absent · 0</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td colSpan={2}><strong>Total</strong></td>
              {g.totals.map((t, j) => <td key={j}><strong>{pts(t)}</strong>{t === best ? " ★" : ""}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 12 }}>
        Points d&apos;une manche = joueurs battus ÷ joueurs ayant fait le même coup, plus le modificateur si on a joué ce coup. Perdre ne retire pas de point.
      </p>
    </section>
  );
}
