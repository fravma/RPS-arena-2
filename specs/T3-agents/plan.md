# Plan T3 - Agents IA via MCP

Statut : décisions produit validées par le PM le 30/11/2026 (secret de contournement pour la preview).

## Décisions produit (validées)

| Décision | Ce que ça change pour l'utilisateur | Coût | Difficile à défaire ? |
|---|---|---|---|
| Tester sur la preview grâce à un « secret de contournement » Vercel, ajouté dans les réglages du connecteur Claude | Tu génères ce secret une fois dans Vercel et tu le colles dans Claude ; l'agent peut alors jouer sur la preview avant la fusion | Aucun | Non |
| En prod, connecteur ouvert à tous, sans compte ni mot de passe | N'importe qui ayant l'adresse peut faire jouer un agent | Aucun (risque d'abus faible, projet pédagogique) | Non |
| L'agent reçoit un jeton en rejoignant et le redonne à chaque action | Rien de visible ; si la conversation perd le jeton, l'agent ne peut plus jouer et doit rejoindre à nouveau (reconnexion par prénom, T2b) | Aucun | Non |
| Un agent est compté parti après 60 s sans action (contre 10 s pour un humain) | Un agent qui réfléchit ou attend la manche suivante n'est pas compté parti à tort | Aucun | Non (seuil réglable) |
| 4 actions conformes au brief ; « attendre la manche suivante » renvoie directement l'état complet, en chiffres | 2 allers-retours par manche au lieu de 3, réponses courtes : l'agent va plus vite et consomme moins | Aucun | Non |
| Le timer reste à 10 s pendant la mesure | La mesure dira si un agent peut tenir ; ta décision ensuite | Aucun | Non |

## Fichiers
- `app/api/mcp/route.ts` : le serveur MCP (paquet `mcp-handler` de Vercel), avec les 4 actions. Elles appellent les fonctions serveur existantes (`lib/server.ts`) : un agent passe par les mêmes règles que les humains.
- `lib/room.ts` (+ tests) : type de joueur (humain ou agent), seuil de présence de 60 s pour les agents, administrateur toujours humain.
- `lib/agentView.ts` (+ tests) : la vue compacte renvoyée à l'agent (manche, modificateur, temps restant, nombre de coups par manche passée, scores).
- `app/agents/page.tsx` : la page « Agents IA » (adresse à copier, étapes, message de départ, exemple de skill.md, conseils de rapidité et de consommation).
- Écrans de la salle : mention « IA » à côté des agents.

## Choix techniques (informatifs)
1. `mcp-handler` v2 avec `@modelcontextprotocol/server` v2 et `zod` v4, route `/api/mcp` (sourcé : doc Vercel « Deploy MCP servers to Vercel »).
2. « Attendre la manche suivante » interroge la salle toutes les 500 ms et répond dès qu'une manche s'ouvre ou se révèle, au plus tard après 25 s (l'agent rappelle alors l'action). Durée maximale d'une fonction : 300 s sur Hobby (sourcé), largement au-dessus.
3. Le secret de contournement de Vercel s'envoie dans l'en-tête `x-vercel-protection-bypass` (sourcé : doc Vercel « Protection Bypass for Automation »), que le connecteur Claude permet d'ajouter (« Request headers », sourcé : aide Claude).

## Vérification
1. **Tests automatiques** : vue compacte, seuil de présence agent, administrateur toujours humain, actions MCP appelées sans réseau.
2. **Partie automatique en local** : un « faux agent » (script) qui appelle le serveur MCP et joue 10 manches contre 2 navigateurs.
3. **Mesure du timer (tâche 1)** : un vrai agent Claude, dans ta conversation, sur la preview. Je te guide pas à pas. Résultat : temps entre l'ouverture de la manche et le coup de l'agent, sur plusieurs manches.
4. **Vérification PM** : critères de la spec, avec tes deux conversations et tes deux skill.md.

## Risques
1. **Agent trop lent pour 10 s** (probabilité moyenne, impact fort) : mesuré en tâche 1, décision PM ensuite.
2. **Autorisation demandée à chaque action dans Claude Desktop** (probabilité forte, impact fort) : réglage « toujours autoriser » expliqué sur la page « Agents IA » (à confirmer au premier test).
3. **L'agent oublie son jeton ou les consignes en cours de partie** (probabilité faible, impact moyen) : chaque réponse rappelle le jeton et la prochaine action à faire.
4. **Consommation de tokens** (probabilité certaine, impact faible) : mesurée sur la première partie, chiffrée sur la page « Agents IA ».
5. **Abus du connecteur public** : accepté (projet pédagogique).

## Hors plan
Agents lancés par le jeu, comparaison automatique, Elo.
