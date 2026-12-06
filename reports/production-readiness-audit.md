# MIZAN — Audit de préparation à la production (6 décembre 2026)

## Verdict : NON PRÊT POUR LA PRODUCTION

L'application est fonctionnellement riche et largement vérifiée sur émulateur Android, mais plusieurs conditions de production manquent :
- **plateformes :** aucun test sur iOS ni sur un téléphone réel, aucun build de production ;
- **services externes :** aucun prestataire de paiement réel ni fournisseur d'e-mail de production branché ;
- **configuration de publication :** 4 points bloquants relevés par `release-check` ;
- **décisions commerciales :** 5 sont bloquantes (`reports/business-decisions-required.md`).

## Méthode et preuves

| Source | Contenu |
|---|---|
| Code au 6 décembre 2026 | 54 modules d'API, 115 écrans mobiles, 22 migrations, puis 0022 ajoutée aujourd'hui |
| Régression complète (`scripts/run-all-tests-testdb.sh`, base `syndycat_test`) | 58/59 suites, 4 352/4 353 contrôles avant les corrections du jour ; seule `election-audit` S7 échoue (décision 11) |
| `reports/full-user-testing-report.md` | Cycles 5.a à 5.s : essais à l'écran par rôle, Android uniquement, Expo Go |
| `reports/real-world-acceptance-testing.md` | Missions 2 et 3 : parcours entre plusieurs comptes, faux SMTP |
| `reports/emulator-test-log.md` | Journal horodaté de chaque essai à l'écran |
| `scripts/src/release-check.ts` | Contrôle de pré-publication Google Play, exécuté le 6 décembre |
| `pnpm audit --prod` | Exécuté le 6 décembre (voir `reports/security-audit.md`) |

**Signification des statuts :**
- **COMPLETE :** vérifié à l'écran sur émulateur Android et par l'API ou la base. Cela ne vaut pas validation sur téléphone réel ni sur iOS.
- **PRODUCTION_READY :** n'est attribué à **aucune** ligne, faute de build de production, de téléphone réel et d'environnement de production.
- **NEEDS_VALIDATION :** implémenté, mais une vérification manque (téléphone réel, service externe, écran non revu).
- **BLOCKED :** dépend d'un service externe ou d'une autorisation.
- **INCOMPLETE / MISSING / BROKEN :** au sens habituel.

## Inventaire

| Module | Fonctionnalité | État actuel | Problème | Action nécessaire | Priorité |
|---|---|---|---|---|---|
| Authentification | Connexion, déconnexion | COMPLETE | — | Rejouer sur téléphone réel | Critique |
| Authentification | Inscription avec code e-mail | NEEDS_VALIDATION | Validée avec le faux SMTP local seulement ; étape SMS simulée en base | Fournisseur d'e-mail de production (décision 7), essai réel vers une adresse contrôlée | Critique |
| Authentification | Mot de passe oublié, réinitialisation | NEEDS_VALIDATION | Faux SMTP : code reçu, réutilisation refusée, ancien mot de passe 401 ; les sessions sont fermées (`password_changed_at`) | Idem | Critique |
| Authentification | Invitations | INCOMPLETE | Pas d'expiration ; mot de passe provisoire permanent | Décision 9 | Haute |
| Authentification | Session révoquée (suspension, rôle retiré, mot de passe changé) | COMPLETE | — | — | Critique |
| Authentification | Limitation des tentatives | COMPLETE | 10 tentatives par compte, 60 par IP en 15 minutes | Décision 10 (CGNAT) pour la limite générale | Haute |
| Comptes | Profil, photo, suppression de compte | COMPLETE | — | — | Moyenne |
| Comptes | Suspension et réactivation par le syndic | COMPLETE | Raison affichée à la déconnexion forcée | — | Haute |
| Sociétés de syndic | Portefeuille, changement de copropriété, isolation | COMPLETE | Gestionnaire (org_staff) vérifié à l'écran en mission 3 | — | Haute |
| Copropriétés | Assistant de création, immeubles, lots, membres | COMPLETE | Lot à 0 tantième accepté | Décision 13 | Haute |
| Copropriétés | Statut de la copropriété (lecture seule, suspension) | COMPLETE | Cycle 5.o | — | Haute |
| Rôles | 10 rôles, matrice des droits | COMPLETE | Président sans budget ; équipe et écrans d'administration | Décisions 1 et 2 | Haute |
| Rôles | Unicité du président | INCOMPLETE | L'API accepte deux présidents | Décision 8 | Moyenne |
| Rôles | Organigramme, affectations, démissions | COMPLETE | Élection de remplacement absente | Décision 11 | Moyenne |
| Finance | Appels de fonds, allocation par tantièmes | COMPLETE | Cycles 5.i et 5.j ; suites `allocation`, `finance-workflow` | — | Critique |
| Finance | Paiement résident avec preuve, validation, refus, reçu | COMPLETE | Paiement partiel vérifié en base (une écriture par paiement) | — | Critique |
| Finance | Double soumission d'un paiement | COMPLETE | Un seul paiement créé | — | Critique |
| Finance | Reçus PDF | COMPLETE | Lecteur intégré depuis le cycle 5.s ; ordre des mots arabes dans pdfmake | Mise en forme bidirectionnelle des PDF | Moyenne |
| Finance | Factures | INCOMPLETE | Numérotation aléatoire des nouvelles factures | Décision 12 | Haute |
| Finance | Dépenses (création, annulation motivée) | COMPLETE | Cycles 5.j et 5.r | — | Haute |
| Finance | Budget prévisionnel, fonds de réserve | COMPLETE | Alerte de réserve recréée à chaque contrôle | Décision 15 | Moyenne |
| Finance | Trésorerie, rapprochement bancaire, journal | COMPLETE | Cycle 5.k | — | Haute |
| Finance | Relances, recouvrement, escalade | COMPLETE | Unité « د.م. » en arabe non revue à l'écran sur l'escalade | Revue à l'écran | Basse |
| Finance | Comptes bancaires, RIB | NEEDS_VALIDATION | Données de test seulement ; aucun vrai RIB utilisé | Revue de sécurité du masquage à l'écran sur téléphone réel | Haute |
| Abonnements | Formules, souscription par virement, confirmation par la plateforme | COMPLETE | Simulation ; `acceptance-subscriptions` 23/23 | — | Haute |
| Abonnements | Paiement en ligne (Stripe) | BLOCKED | Intégration présente dans le code, jamais exécutée ; aucun compte de test fourni | Clés de test Stripe, avec votre accord | Critique |
| Abonnements | Annulation | NEEDS_VALIDATION | Coupure immédiate même si la période est payée | Décision 3 | Critique |
| Abonnements | Changement de formule | NEEDS_VALIDATION | Sans paiement ni prorata | Décision 4 | Haute |
| Abonnements | Limites des formules | MISSING | Colonnes vides, aucun contrôle | Décision 5 | Haute |
| Abonnements | Renouvellement automatique, expiration | MISSING | `autoRenew` sans traitement planifié ; l'accès se ferme par la date | Décisions 3 et 4 | Haute |
| Documents | Envoi, consultation, téléchargement par lien temporaire | COMPLETE | Contrôle de signature des fichiers (`lib/file-signature.ts`) | — | Haute |
| Documents | Bibliothèque, archivage, signatures, attestations | COMPLETE | Cycles 5.l et 5.r | — | Moyenne |
| Documents | Preuve de paiement dans un lecteur intégré | COMPLETE | Corrigé au cycle 5.r | — | Basse |
| Communication | Annonces avec accusé de lecture | COMPLETE | — | — | Haute |
| Communication | Notifications dans l'application | COMPLETE | Modèles traduits (clé et paramètres) | — | Haute |
| Communication | Notifications push | BLOCKED | Indisponibles dans Expo Go et sur émulateur | Build de développement et téléphone réel | Haute |
| Communication | Messagerie, pièces jointes | COMPLETE | — | — | Moyenne |
| Communication | E-mails transactionnels | BLOCKED | Faux SMTP seulement | Décision 7 | Critique |
| Gouvernance | Assemblées générales, convocations, présences, votes, procès-verbaux | COMPLETE | AG démarrable avant sa date | Décision 16 | Haute |
| Gouvernance | Procurations | COMPLETE | Suite `governance` | — | Moyenne |
| Gouvernance | Élections, candidatures, résultats | COMPLETE | Élection de remplacement absente | Décision 11 | Moyenne |
| Gouvernance | Transparence (avis, contestation) | INCOMPLETE | Une contestation ne peut pas être close | Décision 17 | Basse |
| Gouvernance | Idées | COMPLETE | Une idée par an | Décision 6 | Basse |
| Maintenance | Réclamations (création, affectation, résolution, confirmation) | COMPLETE | — | — | Haute |
| Maintenance | Sinistres | COMPLETE | Contrôles côté serveur ajoutés au cycle 5.s | — | Haute |
| Maintenance | Travaux, interventions, documents et photos | COMPLETE | Cycle 5.r | — | Moyenne |
| Prestataires | Fiches, contrats, résiliation | COMPLETE | Visibilité pour les copropriétaires | Décision 18 | Moyenne |
| Locataires | Bail, écrans du locataire | INCOMPLETE | Bail échu affiché actif | Décision 14 | Basse |
| Locataires | États des lieux | MISSING | Fonction annoncée par l'écran, non implémentée | Spécifier, ou exclure explicitement de la version 1 | Moyenne |
| Journal d'activité | Libellés, catégories, heure relative | COMPLETE | **Corrigé le 6 décembre** : codes bruts (`PAYMENT_SUBMITTED`, `appel_de_fonds`), appels et dépenses classés « Système », « à l'instant » sur chaque événement (`Intl.RelativeTimeFormat` absent de Hermes) | — | Moyenne |
| Partenaires | Liste, création, activation, expiration | COMPLETE | **Corrigé le 6 décembre** : changement de statut en 500 (colonne absente), statut ignoré à la création, identifiant local gardé | Appliquer la migration 0022 en production | Moyenne |
| Marché | Annonces, réservation, panier, commandes, boutique | COMPLETE | Cycle 5.s | — | Basse |
| Super admin | Plateforme, abonnements, modération, modèles, tableau national | COMPLETE | Cycles 5.d, 5.e, 5.o | — | Haute |
| Traductions | Français, anglais, arabe | COMPLETE | Messages d'erreur du serveur traduits par catalogues ; une dizaine d'écrans en arabe non revus à l'écran après le changement d'unité monétaire | Revue à l'écran | Moyenne |
| Traductions | Espagnol | COMPLETE | Balayage textuel des 102 écrans sans paramètre (6 décembre) : un seul défaut (journal d'activité), corrigé. Textes juridiques volontairement en français, avec un avis traduit | Revue visuelle sur téléphone réel | Basse |
| UX | Thème sombre | COMPLETE | 18 écrans revus sur émulateur le 6 décembre ; barre d'état corrigée ; aucun défaut de contraste | Revue sur téléphone réel | Moyenne |
| Infrastructure | Contrôle de disponibilité | COMPLETE | **Ajouté le 6 décembre** : `/readyz` vérifie la base (503 si indisponible) ; `/healthz` répondait « ok » base arrêtée | Brancher la supervision sur `/readyz` | Haute |
| Infrastructure | Sauvegarde et restauration | NEEDS_VALIDATION | `scripts/src/restore-check.ts` prouve la restauration en local ; aucune sauvegarde planifiée en production | Planifier `pg_dump` chez l'hébergeur et tester une restauration | Critique |
| Infrastructure | Environnement de production (API HTTPS, base, secrets) | MISSING | Aucune adresse d'API de production (`release-check`) | Hébergement, domaine, HTTPS, variables | Critique |
| Publication | Android (projet EAS, signature, fiche Play) | BLOCKED | Projet EAS absent ; entité légale et e-mail de confidentialité absents | Informations du propriétaire | Critique |
| Publication | iOS | BLOCKED | Pas de macOS ni d'iPhone | Mac avec Xcode, compte Apple Developer | Critique |

## Corrections du 6 décembre 2026

| Problème | Cause | Correction | Vérification |
|---|---|---|---|
| `/healthz` disait « ok » alors que PostgreSQL était arrêté | Contrôle de vie sans accès à la base | Nouvelle route `/readyz` (`modules/health/health.routes.ts`) : `select 1` avec un délai maximal de 3 s ; aucun détail d'erreur renvoyé | 200 avec la base ; 503 avec une copie isolée de l'API pointée vers une base injoignable |
| Changement de statut d'un partenaire : 500 | Colonne `status` absente ; un `as any` masquait l'erreur de typage | Migration additive `lib/db/drizzle/0022_partner_status.sql` (défaut `active`, réversible), colonne dans le schéma, `as any` retiré. Appliquée à `syndycat_test` uniquement | PUT 200 ; copropriétaire 403 ; 30 partenaires existants passés à « active », aucune ligne supprimée |
| Partenaire créé « en attente » enregistré actif | `status` absent du schéma de validation de `POST /partners` | Statut facultatif accepté | Création « pending » par l'API et à l'écran, vérifiée en base |
| Activation d'un partenaire juste créé : 404 | L'application gardait l'identifiant local `p…` | L'identifiant du serveur est repris (`context/DataContext.tsx`) | À l'écran : création puis activation sans recharger, statut `active` en base |
| Dépendance `qs` vulnérable (déni de service) | Version 6.15.1 tirée par Express | Override `qs: ^6.17.1` dans `pnpm-workspace.yaml` | `pnpm audit` : plus aucune alerte sur `qs` (vulnérabilités modérées : 15 → 11) |
| Jeton vérifié deux fois par requête, clé HMAC recréée à chaque fois | `softAuth` global puis `requireAuth` de la route | Clé construite une fois, résultat gardé pour la requête (`middleware/auth.ts`) | −6 % de calcul par requête (A/B) ; `auth-security` 44/44 |
| Tableau de bord financier : « Appel de fonds 2025-Q4 » en français en arabe | Libellé composé par le serveur | Type renvoyé, libellé composé par l'application | À l'écran : « طلب المساهمة 2025-Q4 » |
| Thème sombre : bande blanche sous la barre d'état | Fenêtre native jamais peinte | `SystemUI.setBackgroundColorAsync` aux couleurs du thème (`app/_layout.tsx`) | Captures avant et après |

**Tests ajoutés :** 8 contrôles dans `emulator-pass3`, qui passe à 205/205 (régression finale 58/59, 4 360/4 361) :
- `/readyz` ;
- statut d'un partenaire, avec le refus opposé au copropriétaire ;
- présence de la migration ;
- identifiant du serveur repris ;
- libellé traduit, fond de la fenêtre en sombre, vérification unique du jeton.

## Chemin vers la production

1. **Décisions bloquantes :** 3, 4, 5, 7 et 12 (`reports/business-decisions-required.md`).
2. **Environnement de recette distant :** API en HTTPS et base dédiée, puis un APK `preview` installé sur un téléphone Android réel.
3. **Services en mode bac à sable :** paiement (Stripe, mode test) et e-mail, avec votre accord.
4. **iOS :** Mac, Xcode, simulateur puis iPhone.
5. **Production :**
   - sauvegardes planifiées et restauration testée ;
   - supervision sur `/readyz` ;
   - migrations 0000 à 0022 appliquées ;
   - checklist complète : `reports/production-deployment-checklist.md`.
