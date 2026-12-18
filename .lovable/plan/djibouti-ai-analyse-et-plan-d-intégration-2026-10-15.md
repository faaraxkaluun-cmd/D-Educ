# DJIBOUTI AI — Analyse et plan d'intégration

## 1. Ce qui fonctionne déjà (à conserver tel quel)

- Page d'accueil, tarifs, connexion e-mail/Google.
- Espace enseignant : création de classes, code d'accès, ajout d'élèves par e-mail, génération IA de ressources (cours, QCM, exercices, fiches, sujets Bac) à partir de texte, PDF ou image, rattachées à une classe.
- Cloisonnement : un élève ne voit que les ressources de ses classes (règles d'accès en base).
- Espace élève : rejoindre une classe, suivi de progression, QCM noté, tuteur IA, exercices supplémentaires.
- Suivi de classe par l'enseignant (progression par élève).
- Abonnement individuel : Gratuit 5 ressources/mois, Pro 1000 FDJ/30 jours, demande de paiement Waafi/D-Money, validation manuelle par l'administrateur.
- Rôle administrateur et page de validation des paiements.
- Tests des règles de forfait.

## 2. Ce qui manque

| Besoin | Manque actuel |
|---|---|
| Correction de copies | Aucun envoi de photo par l'élève, aucun stockage de fichiers, aucune note/correction enregistrée, aucune relecture enseignant |
| Abonnements élèves et établissements | Un seul forfait « Pro » pensé pour l'enseignant ; pas de notion d'école, de licence par nombre d'élèves, ni de quota pour les fonctions IA élève (tuteur, correction) |
| Administration commerciale | La page admin ne liste que les paiements ; pas de gestion des écoles, des utilisateurs, des rôles, de recherche, ni de tableau de bord (revenus, abonnés actifs) |

Points de fragilité repérés :
- La validation admin modifie l'abonnement directement depuis le navigateur ; à déplacer côté serveur avec contrôle du rôle.
- Le tuteur IA et les exercices élève ne sont limités par aucun quota (risque de consommation de crédits IA).

## 3. Plan d'intégration (par étapes indépendantes, testables une à une)

### Étape A — Fondations communes (1 migration)
- Table `schools` (nom, ville, contact, statut, nombre de places).
- Table `school_members` (école, utilisateur, rôle : directeur/enseignant/élève).
- Généraliser `subscriptions` : ajout de `plan` (eleve_pro, enseignant_pro, etablissement) et `school_id` facultatif, sans casser `pro_until` existant.
- Ajout de `plan` et `school_id` sur `payment_requests`.
- Table `usage_events` (utilisateur, type : generation/tuteur/correction, date) pour les quotas IA.

### Étape B — Abonnements
- `src/lib/plans.ts` étendu : forfaits Élève, Enseignant, Établissement ; quotas par type d'usage ; un membre d'école active couverte hérite du statut Pro.
- Page Tarifs et Abonnement : choix du forfait avant la demande Waafi/D-Money.
- Quota appliqué au tuteur et aux exercices élève.
- Tests ajoutés pour chaque nouvelle règle.

### Étape C — Correction des copies manuscrites
- Espace de stockage privé « copies » (accès : l'élève et l'enseignant de la classe).
- Table `submissions` (élève, ressource/devoir, photos, transcription, note, commentaires IA, statut, note finale enseignant).
- Fonction serveur : photos envoyées au modèle multimodal avec l'énoncé et le corrigé de la ressource → transcription, note sur 20, erreurs, conseils (réponse structurée).
- Élève : bouton « Envoyer ma copie » sur la page ressource (1 à 4 photos), affichage de la correction.
- Enseignant : onglet « Copies » dans le suivi de classe, validation ou ajustement de la note.

### Étape D — Administration commerciale
- `/admin` réorganisé en onglets : Tableau de bord (revenus du mois, abonnés actifs, demandes en attente), Paiements (existant, conservé), Écoles (créer, places, renouveler), Utilisateurs (recherche par e-mail, rôle, forfait, prolonger/suspendre).
- Toutes les actions admin passent par des fonctions serveur vérifiant le rôle administrateur.

## 4. Économie de crédits
- Ordre recommandé : A + B ensemble, puis C, puis D — chaque étape en un seul passage.
- Réutilisation des composants et du style existants, pas de refonte visuelle.
- Correction IA : un seul appel par copie, images compressées côté navigateur, quota mensuel par forfait.
- Pas de nouveaux paiements automatiques : Waafi/D-Money restent manuels (aucune intégration payante).

## 5. Décisions à confirmer avant de coder
- Prix : forfait Élève (ex. 500 FDJ/mois ?) et Établissement (prix par élève ou forfait annuel ?).
- Quota de corrections par mois (Gratuit / Pro).
- La note IA est-elle visible directement par l'élève, ou après validation enseignant ?

## Détails techniques
- Modèle multimodal : `openai/gpt-6-astra` via Responses API (entrées image), comme le tuteur.
- Migrations Drizzle numérotées 0004+ ; RLS + GRANT sur chaque nouvelle table ; rôles via `has_role`.
- Fonctions serveur avec `requireSupabaseAuth` ; client admin chargé uniquement après vérification du rôle.
