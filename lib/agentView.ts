// Vue compacte renvoyée aux agents IA : une ligne, des chiffres, ce qu'il faut pour décider (décision produit T3).
import type { Move } from "./engine";
import type { PlayerView } from "./room";

const FR: Record<Move, string> = { rock: "pierre", paper: "feuille", scissors: "ciseaux" };
const n = (x: number) => String(Math.round(x * 100) / 100);
const signed = (x: number) => (x > 0 ? `+${n(x)}` : n(x));

/** Scores de tous les joueurs, du meilleur au moins bon (le brief le prévoit dans get_state). */
function scores(v: PlayerView): string {
  return [...v.players]
    .sort((a, b) => (v.totals[b.id] ?? 0) - (v.totals[a.id] ?? 0))
    .map((p) => `${p.name} ${n(v.totals[p.id] ?? 0)}`)
    .join(", ");
}

export function agentText(v: PlayerView, token: string): string {
  const parts: string[] = [`salle ${v.code}`];
  const me = v.totals[v.meId] ?? 0;
  if (v.phase === "lobby") {
    parts.push(`en attente du lancement (${v.players.filter((p) => p.present).length} joueurs)`);
    parts.push("action suivante : wait_for_next_round");
  } else if (v.phase === "over") {
    const name = (id: string) => v.players.find((p) => p.id === id)?.name ?? id;
    parts.push("partie terminée", `tes points ${n(me)}`, `gagnant(s) ${v.winners.map(name).join(", ")}`, `scores ${scores(v)}`);
  } else {
    parts.push(`manche ${v.round + 1}/10`);
    if (v.phase === "choose" && !v.myMove) {
      parts.push("à toi de jouer");
      if (v.deadline) parts.push(`reste ${Math.max(0, Math.ceil((v.deadline - v.serverNow) / 1000))} s`);
    } else if (v.phase === "choose") {
      parts.push(`tu as joué ${FR[v.myMove!]}, en attente des autres`);
    } else {
      parts.push("manche révélée, en attente de la suivante");
    }
    if (v.modifier) parts.push(`modificateur ${FR[v.modifier.move]} ${signed(v.modifier.value)}`);
    const present = v.players.filter((p) => p.present);
    parts.push(`${present.length} joueurs, ${present.filter((p) => p.hasPlayed).length} ont joué`);
    parts.push(`tes points ${n(me)}`, `scores ${scores(v)}`);
    parts.push(v.phase === "choose" && !v.myMove ? "action suivante : submit_move" : "action suivante : wait_for_next_round");
  }
  if (v.history.length) {
    parts.push(
      "historique " +
        v.history
          .map((h) => `m${h.round + 1}: pierre ${h.counts.rock}, feuille ${h.counts.paper}, ciseaux ${h.counts.scissors} (toi ${h.myMove ? FR[h.myMove] : "absent"}, ${signed(h.myPoints)})`)
          .join(" ; "),
    );
  }
  parts.push(`jeton ${token}`);
  return parts.join(" · ");
}
