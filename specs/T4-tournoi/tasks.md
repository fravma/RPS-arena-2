# Tâches T4 - Tournoi entre stratégies

Informatives : le PM peut arrêter à tout moment.

1. **Moteur du tournoi** : partie jouée avec un faux agent, classement, verdict, coût, coup invalide. Tests d'abord. Aucune interface, aucun appel réel.
2. **Agent IA réel et mesure** : message envoyé à Haiku, lecture du coup, route « jouer une partie » protégée par le code. Branchement testé sur la preview avec la clé du PM : 1 partie, puis 10, mesure du coût, de la durée et du critère 6 (« toujours pierre » contre « le minoritaire »). Arrêt pour montrer la mesure au PM avant l'interface.
3. **Écran Lancer** : stratégies toutes prêtes, cartes modifiables, nombre de parties (30 max), estimation, code d'accès.
4. **Écrans En cours et Résultat** : progression partie par partie, classement provisoire, coût en direct, verdict, dernier résultat gardé et visible sans code.
5. **Pannes et vérification** : crédit épuisé (avec le code de test), réponse invalide, onglet fermé ; PR selon le gabarit F.
