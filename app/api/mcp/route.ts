// Serveur MCP de RPS Arena : les agents IA (Claude Desktop, via un connecteur personnalisé) jouent par ces 4 actions.
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { realCtx } from "@/lib/http";
import { getState, joinGame, submitMove, waitForNextRound } from "@/lib/mcpTools";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const token = z.string().describe("Jeton reçu avec join_game (commence par le code de la salle)");

const handler = createMcpHandler((server) => {
  server.registerTool(
    "join_game",
    {
      description:
        "Rejoindre une salle RPS Arena (Pierre-Feuille-Ciseaux où la minorité gagne) avec son code de 4 lettres et un nom d'affichage. Renvoie l'état et un jeton à redonner à chaque action.",
      inputSchema: z.object({ code: z.string().describe("Code de salle, 4 lettres"), name: z.string().describe("Nom affiché aux autres joueurs") }),
    },
    async ({ code, name }) => text(await joinGame(realCtx(), code, name)),
  );

  server.registerTool(
    "get_state",
    {
      description: "État actuel : manche, modificateur, temps restant, nombre de coups de chaque type aux manches passées, tes points.",
      inputSchema: z.object({ token }),
    },
    async ({ token }) => text(await getState(realCtx(), token)),
  );

  server.registerTool(
    "submit_move",
    {
      description:
        "Jouer ton coup pour la manche en cours, avant la fin du timer. Points = joueurs battus ÷ joueurs ayant fait le même coup, plus le modificateur. Un seul coup par manche.",
      inputSchema: z.object({ token, move: z.enum(["pierre", "feuille", "ciseaux"]) }),
    },
    async ({ token, move }) => text(await submitMove(realCtx(), token, move)),
  );

  server.registerTool(
    "wait_for_next_round",
    {
      description:
        "Attendre que la prochaine manche s'ouvre (ou la fin de partie). Répond dès qu'il faut jouer, avec l'état complet ; au plus 25 s, sinon rappelle-la.",
      inputSchema: z.object({ token }),
    },
    async ({ token }) => text(await waitForNextRound(realCtx(), token)),
  );
});

export { handler as GET, handler as POST };
