# MIZAN — Registre des essais utilisateur

Environnement : émulateur Android (Pixel 10 Pro, API 37), application dans Expo Go 58.0.5, API de test sur le port 5056, base `syndycat_test`. Aucun essai sur téléphone réel ni sur iOS.

Comptes : comptes générés de la « Résidence Riad Salam Anfa 22 » (domaine réservé `.test` : aucun e-mail ne peut partir). Mot de passe commun des comptes générés, non reproduit ici.

Statuts : `TESTED_PASS`, `TESTED_FAIL` (corrigé ensuite, voir colonne Retest), `NEEDS_RETEST`, `NOT_TESTED`, `BLOCKED`.

## 1. Déjà validé avant cette mission (non refait)

Source : `docs/PROJECT_PROGRESS.md`.

| Module | Parcours déjà vérifié sur émulateur |
|---|---|
| Premier lancement | Choix de la langue, présentation, connexion |
| Réclamations | Création avec photo, jusqu'en base |
| Paiements | Déclaration partielle avec preuve, validation, reçu, écriture ; rejet avec motif |
| Élections | Vote, second vote refusé, résultats masqués, clôture, publication, mandats |
| Organisation | Assistant, tableau de bord, comités, tâches, recommandations |
| Démission du syndic | Fenêtre officielle, écran des démissions, notification |
| Formulaires | 12 formulaires clavier ouvert (dernier champ visible) |

## 2. Essais de cette mission

| Module | Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|---|
| Tous | 107 écrans (membre, syndic) | Ouverture de chaque écran, lecture du texte affiché | TESTED_FAIL | Dates ISO brutes sur 8 écrans ; identifiant technique dans le journal d'audit ; écran Workflow en erreur réseau pour les rôles non autorisés | Dates localisées ; libellé d'audit ; état « accès réservé » | PASS |
| Annonces | Annonces | Filtres par priorité | TESTED_PASS | — | — | — |
| Annonces | Création | Formulaire vide | TESTED_PASS | Bouton désactivé | — | — |
| Annonces | Création | Double appui sur « Publier » | TESTED_FAIL | 2 annonces identiques créées | Garde dans `Button` + requête d'écriture identique ignorée tant que la première est en cours (`lib/singleFlight.ts`) | PASS (1 annonce) |
| Annonces | Détail | Suppression : annuler puis confirmer | TESTED_PASS | Ponctuation française « ? » dans la question arabe (mineur) | — | — |
| Réunions | Création | Date inexistante `2026-13-45` | TESTED_FAIL | Enregistrée telle quelle, affichée « 14 février 2027 » | Validation de date côté API (27 champs de date) et côté écran | PASS |
| Réunions | Création | Message d'erreur dans le formulaire | TESTED_FAIL | Toast invisible derrière la fenêtre modale | `AppModal` affiche ses propres toasts ; titres par défaut traduits | PASS |
| Réunions | Création | Double appui sur « Enregistrer » | TESTED_FAIL | 2 réunions créées | `lib/singleFlight.ts` | PASS |
| Réunions | Modification | Date invalide puis valide, titre modifié | TESTED_PASS (après correction) | — | — | PASS |
| Réunions | Détail | Confirmer ma présence | TESTED_FAIL | Enregistrée en base, compteur resté à 0 | La fiche suit la liste | PASS |
| Réunions | Détail | « Télécharger le PV » | TESTED_FAIL | Ouvrait la liste générale des documents | Ouvre le PV de la réunion | PASS |
| PV | Liste | Types de réunion | TESTED_FAIL | Réunions du conseil, commissions et urgences étiquetées « Assemblée générale » ou absentes | Correspondance des types ; `?scope=minutes` | PASS |
| PV | Détail | « Télécharger PDF » | TESTED_FAIL | Message « téléchargé » sans aucun fichier | Ouvre le PV généré pour la réunion, ou le génère (syndic) | PASS |
| PV | PDF | Contenu du procès-verbal | TESTED_FAIL — CRITIQUE | Participants, ordre du jour, horaires, quorum et votes inventés (modèle d'entreprise en anglais) | Modèle refait avec les seules données de la réunion | PASS |
| Documents | Liste et fiche | Dates | TESTED_FAIL | Horodatage brut `2026-11-07T17:31:27.634Z` | Date localisée | PASS |
| Documents | Fiche | Suppression | TESTED_PASS | Bouton « SUPPRIMER » en français dans l'interface arabe | Traduit (+ « Restaurer », « Approuver », suggestions des favoris) | NEEDS_RETEST |
| Portefeuille | Détail d'une copropriété | Codes affichés | TESTED_FAIL (lecture du code) | Statuts, types et dates bruts | Libellés traduits | NOT_TESTED à l'écran (compte de société de syndic requis) |

## 3. Problèmes restants

| Problème | Gravité | Conséquence | Cause | Action recommandée |
|---|---|---|---|---|
| Ordre des mots arabes parfois inversé dans les PDF générés par le moteur pdfmake | MOYENNE | PDF arabe difficile à lire | Pas de mise en forme bidirectionnelle dans ce moteur | Appliquer la même mise en forme que `PdfSpec.rtl` |
| Titres d'annonces, de réunions, de documents saisis en français | — | Normal : ce sont des données | — | — |

## 4. Non testé / bloqué

À compléter en fin de mission.

## 5. Passe du 14 novembre 2026 (émulateur Android, Expo Go)

Comptes : super admin, syndic de « Résidence Riad Salam Anfa 26 » (base `syndycat_test` regénérée le 9 novembre ; les comptes utilisés avant cette date n'existent plus).

Constat préalable : plusieurs corrections annoncées lors de la passe précédente n'étaient pas dans le code (écran Actions, agenda, élections, transparence). Elles ont été refaites et revérifiées à l'écran ci-dessous.

| Module | Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|---|
| Tous | 93 écrans, syndic, arabe | Ouverture de chaque écran | TESTED_PASS | Aucun plantage, aucune date ISO brute, aucun code technique | — | — |
| Tous | 93 écrans, syndic, espagnol | Ouverture de chaque écran | TESTED_FAIL | Date à l'anglaise (« Nov 9, 2026 ») : locale `es-MA` inconnue du moteur JavaScript, 7 écrans | `es` | PASS (« 9 nov 2026 ») |
| Actions syndicales | Liste | Ouverture (super admin) | TESTED_FAIL — CRITIQUE | Plantage : types et statut des données de démonstration inconnus | Libellés de repli, dates localisées | PASS |
| Transparence | Liste | Ouverture (super admin) | TESTED_FAIL | L'écran d'erreur plantait ; il accusait la connexion alors que le mode supervision est requis | Libellé « Réessayer » ; motif réel affiché | PASS |
| Organigramme | Tableau de bord | Alertes de gouvernance | TESTED_FAIL | Phrase française dans l'interface arabe (rédigée par l'API) | Alertes construites dans la langue du lecteur | PASS |
| Agenda | Liste | Jours relatifs | TESTED_FAIL | « ago 515 days » | Phrases complètes par langue | PASS (« Hace 399 días ») |
| Élections | Liste | Compteurs | TESTED_FAIL | « 1 Scrutins ouverts », « 3 Liste des candidats » | Singulier / pluriel | PASS (« 1 اقتراع مفتوح ») |
| Bâtiments | Ajout | Ajouter un immeuble | TESTED_FAIL | « Ajouter » ouvrait la création d'une nouvelle copropriété, dont l'écran final renvoyait ici : aucun moyen d'ajouter un immeuble | Formulaire d'ajout (nom, adresse, ville, type, étages, lots, année) ; lien conservé vers la nouvelle copropriété | PASS |
| Bâtiments | Ajout | 412 étages, année 1700 | TESTED_PASS (après correction) | — | Erreurs sous les champs, bouton désactivé | PASS |
| Bâtiments | Ajout | Double appui | TESTED_PASS | 1 seul immeuble en base, journal d'audit écrit | — | — |
| Bâtiments | API | Trésorier crée ou modifie un immeuble | TESTED_FAIL — SÉCURITÉ | Accepté (seule la validation l'arrêtait) alors que le code le réservait au syndic | Réservé au syndic et au super admin en supervision ; champs validés | PASS (test automatisé) |
| Lots | Création | Types de lot | TESTED_FAIL | 6 types en code brut (duplex, studio, villa, box, terrain, autre) ; « Mon lot » appelait un duplex « Logement » | Libellés partagés (`lib/lotType.ts`) | PASS |
| Lots | Création | Lot avec 0 tantième | TESTED_PASS (accepté) | Un lot sans quote-part ne paierait aucune charge | Aucune : règle juridique à décider | NEEDS_DECISION |
| Lots | Création | Choix du propriétaire | TESTED_PASS | Tous les membres en pastilles, sans recherche (long à faire défiler) | — | Amélioration proposée |
| Membres | Ajout | E-mail invalide | TESTED_FAIL | Message générique « données invalides » | Erreur sous le champ e-mail, bouton désactivé | PASS |
| Membres | Ajout | Membre sans profession | TESTED_FAIL | Le texte français « Non spécifié » était enregistré en base | Champ laissé vide | PASS (test automatisé) |
| Membres | Ajout | Membre avec invitation (domaine `.test`) | TESTED_PASS | Compte créé, mot de passe à changer ; l'application signale que l'invitation n'est pas partie (envois coupés sur l'API de test) | — | — |

Données de test créées dans `syndycat_test` : immeuble « Batiment C QA », lot « C-101 », membre « Karim Test QA ».

Non vérifié : locale `en-MA` (même motif que `es-MA`) ; parcours des autres rôles en espagnol ; iOS ; téléphone réel.
