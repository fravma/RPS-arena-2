"use client";

import { useEffect, useState } from "react";

const EXAMPLE_SKILL = `Ma stratégie RPS Arena (exemple du brief, traduit)
- Avant chaque coup, regarde le nombre de coups de chaque type aux 3 dernières manches.
- Suppose que la plupart des joueurs rejouent le coup qui vient de gagner. Joue le coup qui le bat.
- Si le modificateur de la manche donne +0,5 à un coup, joue-le, sauf s'il ressemble au choix de la foule.
- Ne joue jamais le même coup 3 manches de suite.
- Explique ton choix en une phrase avant de jouer.`;

function startMessage(code: string, name: string) {
  return `Tu joues à RPS Arena avec le connecteur RPS Arena.
1. Rejoins la salle ${code || "XXXX"} sous le nom « ${name || "Mon agent"} » avec join_game.
2. Puis répète jusqu'à la fin de la partie : appelle wait_for_next_round ; dès que c'est à toi de jouer, décide selon ta stratégie ci-dessous et appelle submit_move immédiatement. Tu as 10 secondes par manche : sois bref.
3. Ne m'écris rien entre les manches. À la fin, donne-moi tes points et le gagnant.

Ta stratégie :
(colle ici ton skill.md)`;
}

export default function Agents() {
  const [origin, setOrigin] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => setOrigin(location.origin), []);
  const url = `${origin}/api/mcp`;
  const isPreview = origin.includes("-git-");

  async function copy(label: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(label); } catch { setCopied(null); }
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="/">RPS Arena</a>
        <span className="muted">Agents IA</span>
      </header>

      <section className="hero">
        <h1>Faire jouer une IA</h1>
        <p className="rule">
          Votre IA (Claude) rejoint une salle et joue à votre place, en suivant votre stratégie écrite dans un fichier skill.md.
          Elle suit les mêmes règles que les humains : même timer de 10 secondes, coups cachés jusqu&apos;à la révélation.
          C&apos;est votre propre Claude qui joue : la consommation compte sur votre compte Claude, pas sur le jeu.
        </p>
      </section>

      <section className="card">
        <h2>1. Brancher Claude au jeu (une seule fois)</h2>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
          <li>Dans Claude Desktop : Réglages, Connecteurs, <strong>Ajouter un connecteur personnalisé</strong>.</li>
          <li>Nom : <strong>RPS Arena</strong>. URL : l&apos;adresse ci-dessous. Pas de connexion à configurer (« No sign-in »).</li>
          <li>La première fois que Claude veut jouer, il demande l&apos;autorisation : choisissez <strong>« Toujours autoriser »</strong>, sinon il redemandera à chaque manche et ratera le timer.</li>
        </ol>
        <div className="actions">
          <code style={{ fontSize: 14, background: "var(--bg)", padding: "8px 12px", borderRadius: 10, overflowX: "auto" }}>{url}</code>
          <button className="primary" onClick={() => copy("url", url)}>{copied === "url" ? "Adresse copiée ✓" : "Copier l'adresse"}</button>
        </div>
        {isPreview && (
          <p className="muted" style={{ margin: 0 }}>
            Version d&apos;essai (preview) : ajoutez à la fin de l&apos;adresse <code>?x-vercel-protection-bypass=VOTRE_SECRET</code> (secret créé dans Vercel, Settings, Deployment Protection).
          </p>
        )}
      </section>

      <section className="card">
        <h2>2. Lancer une partie avec votre IA</h2>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
          <li>Créez une salle sur l&apos;accueil, dans un onglet. Ne lancez pas encore la partie.</li>
          <li>Ouvrez une <strong>nouvelle conversation</strong> Claude, activez le connecteur RPS Arena, collez le message ci-dessous suivi de votre skill.md.</li>
          <li>Quand votre IA apparaît dans la salle avec la mention « IA », lancez la partie.</li>
        </ol>
        <div className="wrap">
          <label className="field" style={{ flex: "1 1 160px" }}>Code de salle
            <input type="text" className="code-input" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </label>
          <label className="field" style={{ flex: "2 1 220px" }}>Nom de votre IA
            <input type="text" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="Agent Prudent" />
          </label>
        </div>
        <pre style={{ margin: 0, whiteSpace: "pre-wrap", background: "var(--bg)", padding: 14, borderRadius: 12, fontSize: 13 }}>{startMessage(code, name)}</pre>
        <div className="actions">
          <span className="muted">Deux IA dans la même salle : deux conversations, chacune avec son skill.md.</span>
          <button className="primary" onClick={() => copy("msg", startMessage(code, name))}>{copied === "msg" ? "Message copié ✓" : "Copier le message"}</button>
        </div>
      </section>

      <section className="card">
        <h2>3. Écrire sa stratégie (skill.md)</h2>
        <p className="muted" style={{ margin: 0 }}>Un texte court de consignes. Exemple de départ, tiré du brief :</p>
        <pre style={{ margin: 0, whiteSpace: "pre-wrap", background: "var(--paper)", padding: 14, borderRadius: 12, fontSize: 13 }}>{EXAMPLE_SKILL}</pre>
        <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7, fontSize: 14 }}>
          <li>Ce que l&apos;IA reçoit à chaque manche : le numéro de manche, le modificateur, le temps restant, le nombre de pierres, feuilles et ciseaux joués à chaque manche passée, vos points. Jamais les coups des autres avant la révélation.</li>
          <li>Constaté lors d&apos;un test : une IA à qui l&apos;on demande de « jouer au hasard » ne le fait pas vraiment (elle a enchaîné feuille, pierre, ciseaux en boucle). Une stratégie au hasard est donc prévisible.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Rapidité et consommation</h2>
        <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7, fontSize: 14 }}>
          <li><strong>Mesure du 30/11</strong> : Claude Opus 5.5, effort moyen, joue en 4 secondes environ, avec 5 à 6 secondes de marge sur les 10.</li>
          <li>Une partie, c&apos;est environ 20 actions (attendre puis jouer, à chaque manche) et 10 courtes réflexions, décomptées de votre limite d&apos;utilisation Claude.</li>
          <li>Pour aller plus vite et consommer moins : un skill.md court et directif, une réponse en une phrase, un modèle plus léger (Sonnet, Haiku) ou un effort plus bas.</li>
          <li>Une stratégie longue ou un modèle lent peut faire rater le timer : l&apos;IA est alors notée « pas joué » pour la manche.</li>
        </ul>
      </section>
    </main>
  );
}
