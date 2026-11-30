# Spec T4 - Tournoi entre stratégies

Statut : brouillon, à valider par le PM.

## Pourquoi
Critère de démo b : deux skill.md différents s'affrontent, et on montre lequel gagne le plus sur N parties. Avec T3, chaque partie demande des conversations Claude ouvertes en même temps et environ 3 min par partie : impossible de jouer 20 parties en démo. T4 fait jouer les agents par le jeu lui-même.

## Décisions de cadrage (PM, 30/11)
- Le jeu fait jouer lui-même les agents avec une clé API Anthropic (option b), payée en prépaiement sur la Console, avec un plafond de dépense.
- Lancement depuis un bouton protégé, en prod (pas de script hors ligne).
- Modèle : Claude Haiku 5.5, sans réflexion.
- Résultat : classement et verdict honnête (« concluant » ou « pas concluant »).
- Coût réel du tournoi (tokens et dollars) affiché à l'écran.

## Quoi
- Une page « Tournoi », accessible depuis l'accueil.
- Le PM choisit 2 à 4 stratégies : dans une liste de 7 stratégies toutes prêtes (Toujours pierre, Le hasard, Le minoritaire, Le copieur, L'anticonformiste, Le cycliste, Le chasseur de bonus), aux premiers coups variés, modifiables, ou en écrivant son propre skill.md. Il choisit le nombre de parties N, saisit le code d'accès et lance.
- Le jeu joue les N parties entre ces stratégies : mêmes règles que les parties normales (10 manches, points = b / n + modificateur, coups cachés), mais sans salle ni timer, puisque personne ne regarde manche par manche.
- Chaque agent reçoit à chaque manche les mêmes informations qu'un agent connecté en T3 : manche, modificateur, historique, scores de tous.
- À la fin : classement des stratégies, verdict, coût.

## Critères d'acceptation (vérifiés par le PM sur la preview)

1. **Accès protégé**
   Étant donné la page Tournoi, quand je lance sans code ou avec un mauvais code, alors rien n'est lancé, aucun token n'est consommé, et un message l'explique.
2. **Lancer un tournoi**
   Étant donné 2 skill.md pré-remplis (par exemple « toujours pierre » et « jouer le coup le moins joué à la manche précédente ») et N = 10, quand je lance avec le bon code, alors une progression s'affiche (« partie 3 / 10 ») et le tournoi se termine en quelques minutes.
3. **Classement**
   Étant donné un tournoi terminé, alors je vois pour chaque stratégie : son nom, le nombre de parties gagnées (égalités comptées à part), ses points moyens par partie.
4. **Verdict honnête**
   Étant donné un tournoi terminé, alors une phrase dit si l'écart entre la première et la deuxième stratégie est concluant ou peut venir du hasard, avec un conseil (« relancer avec plus de parties »). Exemples : 10 victoires contre 0 sur 10 parties = « concluant » ; 6 contre 4 = « pas concluant ».
5. **Coût réel**
   Étant donné un tournoi terminé, alors je vois le nombre d'appels, les tokens consommés (entrée et sortie) et le coût en dollars ; l'ordre de grandeur est cohérent avec la dépense affichée par la Console (vérifiée le lendemain, la Console pouvant afficher avec retard).
6. **Une stratégie contrôle le jeu**
   Étant donné « toujours pierre » contre une stratégie qui exploite l'historique, alors la seconde gagne nettement (vérifie que le skill.md est vraiment lu et suivi).
7. **Garde-fou de coût**
   Étant donné N supérieur au maximum autorisé, alors le lancement est refusé avec un message ; l'écran affiche avant le lancement une estimation du coût.
8. **Dernier résultat conservé**
   Étant donné un tournoi terminé, quand je recharge la page sans code, alors je vois le dernier résultat (classement, verdict, coût) sans rien relancer.
9. **Panne en cours de tournoi**
   Étant donné un agent qui ne renvoie pas de coup valide, alors il ne joue pas cette manche (0 point, comme un humain absent) et le tournoi continue. Étant donné le crédit épuisé ou le plafond atteint, alors le tournoi s'arrête et affiche le résultat partiel, son coût et la raison de l'arrêt.
10. **Détail des manches** (ajouté par le PM le 30/11, pour vérifier)
   Étant donné un tournoi terminé, quand je choisis une partie, alors je vois chaque manche : modificateur, coup et points de chaque stratégie, total de la partie.

## Expérience (UX/UI)
- Même style que le reste du jeu (maemi-studio).
- Écran de démo : maquette à faire avant le code (formulaire, progression, résultat).
- Boutons « Lancer » et résultat visibles sans défiler sur le MacBook Pro 14.
- Les parties sont lancées une par une par le navigateur : si l'onglet est fermé, le tournoi s'arrête là (décision PM, 30/11).
- Le coût est affiché de façon neutre et lisible, sans jargon : « 612 appels, 0,09 $ ».

## Consommation de tokens
Estimation (inférence, à mesurer dès la première tâche) : environ 0,10 $ pour 3 stratégies × 20 parties avec Haiku 5.5. La mesure réelle remplace l'estimation dans la PR.

## Hors scope
Classement Elo, sauvegarde de l'historique des tournois, choix du modèle à l'écran, tournoi lancé par n'importe qui sans code, réflexion du modèle activée, agents connectés de T3 participant aux tournois.

## Décisions du PM (30/11)
1. 30 parties au maximum par tournoi (environ 0,15 $, estimation).
2. 2 à 4 stratégies.
3. Un code d'accès unique, choisi par le PM, stocké dans Vercel.
4. Le dernier résultat reste affiché, visible sans code.
5. Onglet fermé = tournoi arrêté, accepté.
