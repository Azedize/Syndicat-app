# MIZAN — Résultats des essais de préparation à la production (6 décembre 2026)

Ce rapport fait suite aux cycles 5.a à 5.s de `reports/full-user-testing-report.md`. Les essais déjà réussis n'ont pas été refaits.

**Environnement :**
- émulateur Android Pixel 10 Pro, application dans Expo Go ;
- API de test sur le port 5056 (`OUTBOUND_DELIVERY=off`), base `syndycat_test`.

**Non couvert :**
- **aucun test iOS ;**
- **aucun test sur téléphone réel ;**
- aucun build de production ;
- aucun paiement réel ;
- aucun e-mail ni SMS réel.

Journal horodaté : `reports/emulator-test-log.md`.

## 1. Synthèse

| Mesure | Résultat |
|---|---|
| Régression complète, avant les corrections du jour | 58/59 suites, 4 352/4 353 contrôles |
| Régression complète, après les corrections du jour | 58/59 suites, 4 360/4 361 contrôles |
| Seul échec | `election-audit` S7 : fonction absente (élection de remplacement), décision 11 en attente. Le test n'est pas modifié |
| Défauts trouvés aujourd'hui | 8 |
| Corrigés et vérifiés | 8 |
| Décisions métier en attente | 18 (`reports/business-decisions-required.md`), dont 5 bloquantes |

## 2. Défauts trouvés et corrigés

| # | Défaut | Gravité | Correction | Vérification |
|---|---|---|---|---|
| 1 | `/healthz` répondait « ok » alors que PostgreSQL était arrêté (constaté au démarrage de la session) | HAUTE (supervision) | Nouvelle route `/readyz` qui interroge la base | 200 avec la base ; 503 avec une copie isolée de l'API vers une base injoignable |
| 2 | Changement de statut d'un partenaire : erreur 500 | MOYENNE | Migration additive 0022 et colonne au schéma | API 200 ; copropriétaire 403 ; base |
| 3 | Partenaire créé « en attente » enregistré actif | BASSE | Statut accepté à la création | API et écran, puis base |
| 4 | Activation d'un partenaire juste créé : 404 (identifiant local) | MOYENNE | Identifiant du serveur repris par l'application | Écran : création puis activation sans recharger ; `active` en base |
| 5 | Dépendance `qs` vulnérable (déni de service) | MOYENNE | Override vers 6.17.1 | `pnpm audit` ; régression complète |
| 6 | Jeton vérifié deux fois par requête, clé HMAC recréée à chaque fois | BASSE (performance) | Clé construite une fois ; résultat gardé pour la requête | A/B : 5,37 → 5,03 ms de calcul par requête ; `auth-security` 44/44 ; `security-probes` 30/30 |
| 7 | Tableau de bord financier : « Appel de fonds 2025-Q4 » en français dans l'interface arabe | BASSE | Le serveur renvoie le type, l'application compose le libellé | Écran : « طلب المساهمة 2025-Q4 » |
| 8 | Thème sombre : bande blanche sous la barre d'état, icônes invisibles | MOYENNE | Fond de la fenêtre native aux couleurs du thème | Captures avant et après |

## 3. Parcours et contrôles exécutés

| Rôle | Domaine | Essai | Résultat | Preuve |
|---|---|---|---|---|
| Syndic | Partenaires | Créer « en attente », activer, expirer ; refus au copropriétaire | PASS après correction | Réponses de l'API, état de la base, relevé de l'écran |
| Copropriétaire → syndic | Finances | 20 déclarations simultanées d'un acompte | PASS | 1 réponse 200, 19 réponses 409 ; un seul paiement en attente |
| Syndic | Finances | 20 validations simultanées du même paiement | PASS | 1 réponse 200, 19 réponses 409 ; une seule écriture au grand livre ; reçu REC-2026-000074, unique dans la copropriété ; appel « partiellement payé » 1,00 |
| Syndic | Isolation | 8 accès par identifiant à des ressources d'une autre copropriété | PASS | 404 partout ; aucune modification en base |
| Syndic, arabe | Montants | 9 écrans | PASS | « د.م. » partout, aucun « MAD ». 3 écrans sans montant pour ce compte : non vérifiables |
| Syndic, arabe, sombre | Thème sombre | Tableau de bord, formulaire partenaire | PASS après correction | Captures |
| — | Pré-publication | `release-check` | 4 BLOQUANTS | Projet EAS, entité légale, e-mail de confidentialité, API de production |
| — | Dépendances | `pnpm audit --prod` | 1 critique et 5 hautes restantes | Détail dans `reports/security-audit.md` |
| — | Performance | Charge locale, profil processeur, A/B | Mesuré | Détail dans `reports/performance-audit.md` |

## 4. Rôles

Aujourd'hui, j'ai testé le syndic, le copropriétaire (par l'API) et l'isolation entre copropriétés.

Les 10 rôles avaient été testés à l'écran et par l'API lors des missions et cycles précédents :
- super_admin, syndic, président, trésorier, secrétaire, membre du conseil, copropriétaire et locataire, à l'écran et par l'API ;
- administrateur et gestionnaire de société de syndic, à l'écran en mission 3.

## 5. Plateformes

| Plateforme | État |
|---|---|
| Android, émulateur, Expo Go | Testé |
| Android, téléphone réel | **NON TESTÉ** |
| Android, build de production | **NON TESTÉ** (projet EAS absent) |
| iOS, simulateur ou iPhone | **NON TESTÉ** (pas de macOS) |

## 6. Régression finale

`bash scripts/run-all-tests-testdb.sh`, exécutée après toutes les corrections du jour : **58/59 suites, 4 360/4 361 contrôles**. Seule `election-audit` S7 échoue (décision 11). La même régression avait été jouée deux fois en cours de journée, après la mise à jour de `qs` puis après la modification d'authentification : 58/59 et 4 357/4 358 à chaque fois.

## 7. Données laissées dans `syndycat_test`

- **Partenaires de la résidence Al Manar Narjiss 22 :**
  - « QA Partenaire statut » (expiré) ;
  - « QA Partenaire en attente » (actif) ;
  - « QA Partenaire UI » (actif).
- **Paiement de Tarik :** acompte de 1,00 MAD validé sur l'appel 2025-Q4 du lot A403, reçu REC-2026-000074, avec un justificatif fictif (`/objects/uploads/qa-concurrency-1206-tarik.pdf`, ligne `storage_objects` sans fichier réel).
- **Migration 0022 appliquée :** colonne `partners.status`, 30 lignes existantes passées à « active ».
- Rien n'a été supprimé.

## 8. Fichiers modifiés aujourd'hui

**API :**
- `modules/health/health.routes.ts` ;
- `modules/content/content.routes.ts` ;
- `middleware/auth.ts` ;
- `modules/statistics/statistics.routes.ts`.

**Base :**
- `lib/db/drizzle/0022_partner_status.sql` ;
- `lib/db/drizzle/meta/_journal.json` ;
- `lib/db/src/schema.ts`.

**Mobile :**
- `context/DataContext.tsx` ;
- `app/partenaires.tsx` ;
- `app/tableau-bord-financier.tsx` ;
- `app/_layout.tsx`.

**Dépendances :**
- `pnpm-workspace.yaml` (override `qs`) ;
- `pnpm-lock.yaml`.

**Tests :** `scripts/src/emulator-pass3-test.ts`, qui passe à 205 contrôles.

**Rapports :**
- `reports/production-readiness-audit.md` ;
- `reports/business-decisions-required.md` ;
- `reports/security-audit.md` ;
- `reports/performance-audit.md` ;
- `reports/production-deployment-checklist.md` ;
- ce fichier ;
- `docs/PROJECT_PROGRESS.md`.

Aucun commit n'a été fait.

## 9. Suite du 6 décembre (après-midi)

| # | Défaut | Gravité | Correction | Vérification |
|---|---|---|---|---|
| 9 | Journal d'activité : codes techniques affichés bruts dans toutes les langues (`PAYMENT_SUBMITTED`, `payment_approved`, `appel_de_fonds #9a99b332`) | MOYENNE | `lib/auditLabels.ts` : 45 actions et 37 entités traduites (fr, en, ar, es), repli lisible pour les autres codes | Écran en espagnol (« Organigrama activado ») et en arabe (« تفعيل الهيكل التنظيمي ») |
| 10 | Journal d'activité : appels de fonds, dépenses, relevés bancaires et organigramme classés « Système » | BASSE | Catégories finance et gouvernance | Filtre « Finanzas » : 4 → 15 événements ; « Gobernanza » : 25 |
| 11 | Journal d'activité : « à l'instant » sur chaque événement | MOYENNE | `Intl.RelativeTimeFormat` n'existe pas dans Hermes ; heure locale et repli sur les traductions ; nouvelle règle `native-rules` qui interdit ces API | « Hace 52 min », conforme à la base (événement de 12:57, lecture à 13:49) |
| 12 | Alerte de fonds de réserve : montant brut « 10040.00 » | BASSE | Paramètres `reserve` et `threshold` formatés comme des montants | Écran : « 10.040,00 د.م. » |
| — | Metro (développement) surveillait l'API et `scripts` (~150 000 fichiers) | — | Dossiers exclus de la carte de fichiers (`metro.config.js`) ; l'application n'importe aucun des deux | 0,12 → 0,01 cœur pendant l'écriture de 3 000 fichiers ; bundle complet (2 485 modules) |

**Balayage de l'espagnol :**
- 102 écrans sans paramètre, avec le compte syndic ;
- recherche des clés brutes et des mots français ;
- français restant : données saisies (titres de réunions, messages, annonces) et textes juridiques, volontairement en français avec l'avis `legalFrenchOnly` traduit.

**Tests :**
- `emulator-pass3` : 211 contrôles ;
- `native-rules` : 177/177 ;
- `i18n-test` : 9/9 ;
- régression complète après ces corrections : **58/59 suites, 4 366/4 367 contrôles** (seule `election-audit` S7, décision 11).

## 10. Thème sombre et écran des documents (6 décembre, fin d'après-midi)

| # | Constat | Gravité | Traitement | Vérification |
|---|---|---|---|---|
| — | Thème sombre sur 16 écrans (deux planches de captures) | — | Aucun défaut de contraste ni zone blanche | Captures |
| 13 | Documents : « aucun document » et « les documents publiés apparaîtront ici », alors que 66 documents publiés existent | MOYENNE (compréhension) | Pas de perte de données : l'écran liste les documents générés depuis un modèle, et les 68 fichiers de la résidence sont des envois, rangés dans la bibliothèque. Message exact et bouton vers la bibliothèque (sauf super admin, sans accès) | Écran : bouton « مكتبة الوثائق », qui ouvre la bibliothèque (66 documents) |
| 14 | Budget prévisionnel : « 70.455,14 MAD » en arabe | BASSE | Format et unité selon la langue | Écran : « 70.455,14 د.م. » |
| 15 | Modération du marché (super admin) : « MAD » en dur | BASSE | Unité selon la langue | **Non vérifié à l'écran** (compte super admin non utilisé) |

**Restes observés :**
- Alertes « fonds de réserve insuffisant » identiques chez la syndic : elles avaient été créées par `emulator-pass3`, une à chaque exécution depuis le 5 décembre. Le test supprime désormais l'alerte qu'il crée. Les 15 doublons qu'il avait laissés ont été supprimés de la base de test ; une alerte est conservée. Dans l'application, un contrôle répété crée toujours une nouvelle alerte : décision 15.
- Une AG de test « QA AG test majorit�s » au titre mal encodé : donnée saisie lors d'un essai précédent, pas un défaut de l'application.

**Tests :**
- `emulator-pass3` : 213/213 ;
- `i18n-test` : 9/9 ;
- `native-rules` : 177/177 ;
- `menu-guards` : 112/112.

## 11. Super administrateur en arabe (6 décembre, soir)

Compte super admin de test (Ayoub Kettani) ; 15 écrans de son menu balayés (clés brutes, mots français, « MAD »).

| # | Constat | Gravité | Traitement | Vérification |
|---|---|---|---|---|
| 15 | Modération du marché : « MAD » en dur (corrigé plus tôt sans vérification) | BASSE | — | **Vérifié** : « 3.475 د.م. » |
| 16 | Modération du marché : catégorie affichée telle qu'enregistrée (« Vêtements ») | BASSE | Traduite par la clé du catalogue existante | Écran |
| 17 | Tableau national : cartes des copropriétés en français (« Sain », « Immeubles », « Membres », « N° Enreg. ») | MOYENNE | Les clés de traduction existaient, le composant ne les utilisait pas | Écran : « جيد », « المباني » |
| 18 | CGU : consigne « Lisez jusqu'en bas pour pouvoir accepter les CGU » en français (texte d'interface, pas juridique) | BASSE | Clé `cguReadToAccept` (fr, en, ar, es) | Écran : « اقرأ حتى النهاية لتتمكن من قبول الشروط » |
| 19 | Éditeur de modèles : champ « اسم القالب en Français » | BASSE | Séparateur neutre (« اسم القالب · Français ») | Écran |

**Restant (non corrigé) :** les détails du journal d'audit sont du texte libre rédigé en français par le serveur (« Titre: … », « Candidature de … »). Les traduire suppose d'enregistrer une clé et des paramètres dans chaque module, comme pour les notifications. C'est un chantier à planifier.

**Faux positif écarté :** le drapeau « 🇫🇷 » apparaît sous la forme `&#127467;&#127479;` dans le relevé de l'outil Android ; l'écran affiche bien le drapeau.

**Tests :** `emulator-pass3` 217/217 ; `i18n-test` 9/9 ; `native-rules` 177/177.

## 12. Balayage affiné de l'arabe sur 102 écrans (6 décembre, soir)

La recherche de texte français a été affinée : lettres propres au français (è, ê, à, ç, ù…) et mots outils (les, des, du, pour…). Les balayages précédents ne repéraient qu'une liste de mots.

| # | Constat | Gravité | Traitement | Vérification |
|---|---|---|---|---|
| 20 | Portefeuille de la société de syndic : « 206.337,37 MAD » en arabe | BASSE | `useFormat().money` : une devise « MAD » explicite s'écrit « د.م. » en arabe ; les autres devises gardent leur code | Écran : « 206.337,37 د.م. » |
| 21 | Registre des paiements : « Appel de fonds 2025-Q4 — Reçu REC-2026-000074 » en français (libellé enregistré par le serveur) | BASSE | `lib/ledgerLabels.ts` réécrit ce libellé connu à l'affichage ; la donnée en base n'est pas modifiée | Écran : « طلب المساهمة 2025-Q4 — إيصال REC-2026-000074 » |
| — | Répertoire juridique : fiches de droit du travail (ancien produit), écran sans lien | — | **Décision 19**, aucune modification | — |
| — | Fonctionnalités des formules en une seule langue | — | **Décision 20** | — |

**Le reste des textes en français relève des données saisies** (réunions, annonces, messages, réclamations, travaux, lignes de budget, titres de documents) ou des textes juridiques en français volontairement.

**Correction d'un contrôle existant :** l'ancien contrôle « money: Arabic amounts use د.م. » comparait le texte exact de la ligne modifiée. Il vérifie maintenant la nouvelle écriture ; le comportement reste le même pour un montant sans devise.

**Tests :**
- `emulator-pass3` 219/219 ;
- `i18n-test` 9/9 ;
- `native-rules` 177/177 ;
- régression complète en fin de journée : **58/59 suites, 4 375/4 376 contrôles** (seule `election-audit` S7, décision 11).

## 13. Anglais (syndic) et arabe (copropriétaire), balayage affiné (6 décembre, soir)

| # | Constat | Gravité | Traitement | Vérification |
|---|---|---|---|---|
| 22 | Accueil de la syndic : « Revenue (MAD): 94,432 MAD », unité répétée (même chose en arabe : « الإيرادات (درهم) » au-dessus de « 94.432 د.م. ») | BASSE | Libellé sans unité, puisque la valeur la porte (fr, en, ar, es) | Écran : « Revenue: 94,432 MAD » |
| 23 | Journal d'audit : « Accès réservé aux administrateurs » écrit en dur | BASSE | Clé existante `accessRestricted` | **Non vérifié à l'écran** : le copropriétaire est redirigé avant d'y arriver ; le message ne s'affiche qu'à certains rôles d'équipe |

- **Anglais, 102 écrans (syndic) :** aucun autre défaut. Les « MAD » y sont normaux ; le reste relève des données saisies et des textes juridiques.
- **Arabe, 102 écrans (copropriétaire) :** aucun texte d'interface en français. Les seuls textes français sont des motifs saisis (« Test QA du 29 novembre… », « Chèque revenu impayé » des données générées) et des contenus.
- **Recherche statique :** aucune alerte ni notification toast avec un texte français en dur ; les textes indicatifs littéraux sont des noms propres (« Casablanca », « Samsung »).

**Tests :** `emulator-pass3` 221/221 ; `i18n-test` 9/9.

## 14. Détails du journal d'audit (6 décembre, nuit)

**Constat :** le serveur rédige les détails des entrées d'audit en français, en texte libre. Mesure sur la base de test : 12 360 entrées sur 13 304 ont un détail ; en dehors des données générées (« Généré par seedgen »), une vingtaine de formes couvrent l'essentiel (votes, candidatures, appels générés, budgets, documents, import bancaire, organigramme…).

**Traitement :**
- `lib/auditDetails.ts` traduit à l'affichage 21 formes fréquentes (fr, en, ar, es), dans le journal d'audit et dans le détail du journal d'activité ;
- les noms, titres et numéros sont conservés ; un texte non reconnu s'affiche tel qu'enregistré ;
- la base n'est pas modifiée ;
- le journal d'audit retombe sur la liste partagée des entités (« org structure » devient « الهيكل التنظيمي »).

**Vérification :** à l'écran, en arabe : « نموذج صغير — الهيئات القانونية فقط », « استيراد 1 سطر، تجاهل 0 مكرر ». Un rechargement complet d'Expo Go a été nécessaire : le rechargement à chaud ne s'était pas appliqué.

**Tests :** 6 contrôles de comportement dans `emulator-pass3` appellent les fonctions de traduction (détails, registre, codes d'action) au lieu de chercher du texte dans le code. `emulator-pass3` passe à 227/227. Régression complète : **58/59 suites, 4 383/4 384 contrôles** (seule `election-audit` S7, décision 11).

**Restant :** les formes rares restent en français. La solution durable reste d'enregistrer une clé et des paramètres côté serveur, comme pour les notifications.
