# Plan T4 - Tournoi entre stratégies

Statut : décision produit à valider par le PM.

Maquette validée le 30/11 : https://claude.ai/artifact/DcX5qUNkLtL626cVdGWnQL (lancer, en cours, résultat).

## Décision produit (à valider)

**Verdict** : « concluant » si la première stratégie a au moins 2 fois plus de victoires que la deuxième. Sinon « pas concluant, relance avec plus de parties ». Exemples : 10 contre 0 ou 13 contre 5 = concluant ; 6 contre 4 ou 9 contre 8 = pas concluant. Règle simple, lisible en démo ; pas un calcul statistique.

## Choix par défaut (informatifs, modifiables plus tard)
- Un joueur par stratégie dans chaque partie.
- L'agent reçoit à chaque manche son skill.md, les règles et l'état de la partie (pas de mémoire de conversation : moins cher).
- Coût calculé avec le tarif de Haiku 5.5 écrit dans le code.
- Le dernier résultat est gardé et visible sans code.
- Une requête par partie ; onglet fermé = tournoi arrêté (décidé le 30/11).

## Ce que tu dois faire (comptes)
1. Console Anthropic (platform.claude.com) : crédit prépayé de 5 $, plafond de dépense, création d'une clé API. Je te guide pas à pas au moment de la tâche 2.
2. Vercel, variables d'environnement : `ANTHROPIC_API_KEY` (la clé) et `TOURNAMENT_CODE` (le code d'accès que tu choisis), pour la preview et la prod.

## Fichiers
- `lib/tournament.ts` (+ tests) : fonctions pures. Jouer une partie avec un « choisisseur de coup » injecté (un faux agent dans les tests), classement, verdict, coût. Réutilise `lib/engine.ts` (même règle de score).
- `lib/strategies.ts` : les 6 stratégies toutes prêtes (nom, skill.md).
- `lib/llmAgent.ts` (+ tests sans réseau) : construit le message envoyé à l'IA et lit sa réponse (un mot : pierre, feuille ou ciseaux ; sinon pas de coup).
- `app/api/tournament/game/route.ts` : vérifie le code, joue une partie, renvoie résultat et tokens.
- `app/api/tournament/last/route.ts` : lit (sans code) et enregistre (avec code) le dernier résultat.
- `app/tournoi/page.tsx` : les 3 écrans de la maquette. Lien depuis l'accueil.

## Choix techniques (informatifs)
1. SDK officiel `@anthropic-ai/sdk`, modèle `claude-haiku-5-5`, sans réflexion, réponse limitée à quelques tokens (identifiant du modèle sourcé : doc Anthropic).
2. Les joueurs d'une manche sont appelés en même temps ; une partie prend environ 15 à 20 s (estimation), sous les 300 s maximum d'une fonction Vercel Hobby (sourcé).
3. Limite d'appels de l'API : au moins 1 000 requêtes par minute pour Haiku 5.5 au premier palier (sourcé : doc Anthropic, chiffres différents selon les pages, tous au-dessus de 1 000). Un tournoi en fait environ 120 par minute (estimation).
4. Crédit épuisé ou plafond atteint : l'API renvoie une erreur ; le navigateur arrête le tournoi et affiche le résultat partiel.

## Testabilité
- Faux agent dans les tests : chaque critère de calcul (classement, verdict, coût, coup invalide) testé sans dépenser.
- Crédit épuisé (critère 9) : difficile à provoquer pour de vrai. Outil prévu : un code de test qui simule l'erreur de l'API sur la preview, sans dépense.

## Vérification (qui vérifie quoi)
- Tests automatiques : moteur du tournoi, verdict (exemples ci-dessus), coût, lecture de la réponse de l'IA.
- Agent sur la preview (navigateur intégré) : un tournoi réel de 10 parties, mesure du coût et de la durée.
- PM sur la preview : les 9 critères de la spec, avec la Console ouverte pour le coût.

## Risques
1. Haiku ne suit pas bien un skill.md (critère 6). Mesuré dès la tâche 2 ; si besoin, consigne plus stricte ou modèle plus gros (décision PM).
2. Coût réel supérieur à l'estimation. Mesuré dès la tâche 2, avant de construire l'interface.
3. Prix du modèle changé par Anthropic (coût affiché faux). Accepté.
4. Clé API exposée : elle reste côté serveur, jamais envoyée au navigateur ; lancement protégé par le code.
