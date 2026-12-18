# Faire évoluer « Réviser en jouant »

## Étape 1 — Analyse effectuée

- La rubrique actuelle `/jeux` est réservée aux comptes connectés.
- **Cinq jeux sont opérationnels dans le code** : Quiz Battle, Vrai ou Faux, Relie-moi, Schéma intelligent et Évasion pédagogique. Ils utilisent un lecteur commun, les services de génération existants et une correction côté serveur.
- **Trois éléments sont seulement annoncés « Bientôt »** : Le survivant, Coffre mystérieux et Mission scientifique. Aucun jeu correspondant ne sera supprimé.
- Les résultats actuels utilisent `learning_games`, `game_plays` et `game_profiles`. Les réponses sont masquées côté joueur et les récompenses calculées côté serveur. Les politiques consultées limitent les lectures aux comptes autorisés ; elles ne permettent pas un catalogue public de missions.
- L’administration existante vérifie le rôle protégé `user_roles`. Aucun changement d’authentification ou de rôle n’est nécessaire.
- Aucun diplôme de mission ni intégration Vercel n’a été trouvé dans le code local. Les diplômes annoncés sont donc à examiner dans les jeux externes avant toute adaptation.
- **Vérification initiale : 21 tests existants réussis** sur les scores, les contenus et la génération. Cela ne remplace pas les essais de jeu dans le navigateur.

## Étape 2 — Réalisation proposée

### Une seule rubrique, trois catégories

Rendre le catalogue de la rubrique existante public, au même point d’entrée, avec **Jeux pédagogiques**, **Missions scientifiques** et **Mes réussites**. Conserver les cinq jeux, les jeux du professeur et leurs services protégés ; leurs liens partagés existants doivent continuer à fonctionner. La gratuité sans compte s’applique à toutes les missions externes, sans rendre publics les cours ou les réponses des anciens jeux.

Ajouter les fiches **Mission Génome** et **Mission Évolution**, avec les matières, niveaux, chapitres, contenus et titres de diplômes demandés. Prévoir des champs génériques pour les futures disciplines. Respecter les couleurs et le logo actuels ; aucune nouvelle entrée au menu principal.

### Jouer dans DjibEduc

- Page publique intégrée pour chaque mission, adaptée aux téléphones Android et ordinateurs.
- Cadre de jeu avec chargement, délai d’attente explicite, nouvelle tentative, plein écran, ouverture de secours et retour au catalogue.
- Ne pas considérer un simple événement de chargement du cadre comme la preuve que le jeu fonctionne : vérifier les en-têtes d’intégration et prévoir un message `ready` envoyé par le jeu.
- Ne pas modifier un jeu existant ou son diplôme sans examiner ses fichiers ou son fonctionnement.

### Résultats, diplômes et partage

- Recevoir uniquement des messages provenant de l’origine exacte de la mission et de son cadre ; valider le type, l’identifiant, le score, les tentatives, la date et le statut.
- Les visiteurs conservent temporairement leurs résultats dans le navigateur, jouent sans inscription et peuvent partager sur WhatsApp sans données personnelles.
- Pour les comptes connectés, sauvegarder l’historique privé avec une mention explicite **résultat déclaré, non certifié** tant qu’aucune vérification fiable côté serveur n’existe. Ne pas modifier les XP, pièces ou classements certifiés des anciens jeux.
- Conserver l’affichage et le téléchargement des diplômes du jeu. Vérifier logo, pseudonyme, score, titre et date ; prévoir une adaptation du jeu uniquement si nécessaire.
- Ajouter le partage « PARTAGER MON EXPLOIT SUR WHATSAPP », avec mission, score, diplôme et lien public, ainsi que l’invitation discrète à créer un compte après la partie.

### Administration

Ajouter un onglet dans l’administration actuelle : création, modification, activation, désactivation, couverture, informations pédagogiques, difficulté, durée, URL Vercel et titre du diplôme. Suppression avec confirmation, sans effacer l’historique. Les missions désactivées ne sont pas jouables publiquement ; l’administrateur garde un accès de gestion.

## Détails techniques

- Réutiliser les boutons, en-tête, cache de requêtes, lecteur et services des jeux ; isoler le nouveau catalogue public des fonctions exigeant une connexion.
- Ajouter seulement deux tables : catalogue des missions et historique privé des participations, avec un instantané des informations du diplôme pour conserver l’historique après suppression. Réutiliser `game_plays` pour afficher l’historique des jeux actuels.
- Catalogue actif : lecture publique limitée aux données pédagogiques. Gestion : administrateur vérifié. Historique : lecture par son propriétaire et écritures par service authentifié, avec statut de vérification non modifiable par l’élève. Accorder explicitement les droits nécessaires et activer les politiques de sécurité dans la même migration.
- URL de jeu : HTTPS Vercel uniquement, sans identifiants, sans accès réseau arbitraire. Messages strictement validés des deux côtés ; aucun jeton de connexion DjibEduc envoyé au jeu.
- Définir un protocole documenté `ready` / `result` que les jeux Vercel doivent implémenter. Si leur code n’est pas accessible ici, fournir le petit module d’intégration et signaler ce qui attend son déploiement.
- Aucun appel IA nécessaire pour les missions ou leurs résultats.

## Informations indispensables et risques

1. **Les deux URL Vercel sont attendues.** Sans elles, impossible de vérifier l’intégration et les diplômes, ou d’annoncer les missions opérationnelles.
2. **Le code des jeux peut nécessiter une modification** pour envoyer les résultats et le signal de disponibilité. Une iframe seule ne permet pas à DjibEduc de lire un jeu externe.
3. **Vercel peut interdire l’intégration** par ses en-têtes ou une protection de déploiement. Cela devra être corrigé sur le jeu externe si les essais le confirment.
4. **Un score envoyé par le navigateur n’est pas certifié.** La première version conservera cette distinction explicitement ; une certification exige un mécanisme de validation externe fiable.
5. Le plein écran et le partage de fichiers dépendent du navigateur ; conserver les solutions de secours.

## Vérifications avant de déclarer la réalisation terminée

- Rejouer chacun des cinq jeux et vérifier les liens des jeux du professeur.
- Tester le catalogue et les deux missions sans connexion, puis sur téléphone Android simulé et ordinateur.
- Vérifier chargement réel Vercel, refus d’intégration, plein écran et ouverture de secours.
- Tester messages valides, mauvaises origines, mauvais cadre, données invalides et identifiants incohérents.
- Vérifier diplôme accessible, téléchargement, partage WhatsApp et invitation non bloquante.
- Tester l’historique avec un compte d’essai, sa lecture après reconnexion et l’isolation entre comptes.
- Tester création/modification/activation/suppression par un administrateur autorisé et refus pour un autre compte ; vérifier la conservation de l’historique.
- Exécuter les tests concernés et contrôler les erreurs de l’application ; signaler toute vérification bloquée par les jeux externes.

## Demande précédente conservée

Les **rappels de révision** restent au programme : activation et horaire dans l’espace élève. L’envoi hors de l’application attend une connexion Firebase avec notifications web ; aucune connexion n’a été finalisée. Ce travail n’est ni terminé ni supprimé par ce plan.

**Aucune publication automatique : le site actuel reste inchangé.**