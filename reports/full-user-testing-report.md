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

### 5.b Suite du 14–15 novembre : scénarios fonctionnels par rôle

Constat d'environnement : jusqu'au rechargement forcé, Expo Go exécutait un bundle en cache. Les observations faites avant ont été refaites avec le code à jour. Au démarrage, le code actuel affiche deux erreurs propres à Expo Go (module natif `ExpoApplication` absent, `Haptics.notificationAsync` indisponible) : l'application fonctionne derrière ; une vraie version compilée n'est pas concernée, mais cela n'a pas été vérifié.

| Rôle | Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|---|
| Syndic | Lot | Propriétaires 60 % / 30 % | TESTED_PASS | Refusé (total ≠ 100 %) | — | — |
| Syndic | Lot | Propriétaires 60 % / 40 % sans motif | TESTED_FAIL | Message « total des quotes-parts = 100 % » alors que seul le motif manquait | Message propre à chaque champ | PASS |
| Syndic | Lot | Dates des propriétaires et du bail ; montants en anglais | TESTED_FAIL | « since 2026-11-14 », « 0,00 MAD » | Dates localisées ; format de montant par langue | PASS |
| Syndic | Lot | Installer un locataire (loyer −500, 30 février) | TESTED_FAIL | Message générique « champs invalides » | Message propre à chaque champ ; virgule décimale acceptée | PASS ; lot passé à « loué » |
| Syndic | E-mails | Invitation à une réunion, convocation AG | TESTED_FAIL | Date brute « 2026-12-01 » | « 1 décembre 2026 » | Test automatisé (aucun e-mail envoyé : domaine réservé) |
| Trésorier | 93 écrans, anglais | Ouverture de chaque écran | TESTED_PASS | Aucun plantage | — | — |
| Trésorier | Charges | Liste de 445 appels | TESTED_FAIL | Environ 13 s avant affichage (toutes les cartes rendues d'un coup) | Liste virtualisée | PASS (5 à 7 s, capture comprise) |
| Trésorier | Charges | Rejet sans motif, puis validation | TESTED_PASS | Rejet bloqué ; validation : reçu REC-2026-000343, taux 85 % → 86 % | — | — |
| Trésorier | Finances | Raccourcis « dépenses à approuver / à payer », « lignes à rapprocher » | TESTED_FAIL | Ouvraient l'onglet Comptes | Ouvrent le bon onglet | PASS |
| Trésorier | Trésorerie | Payer une dépense | TESTED_FAIL puis PASS | Moyens de paiement en français dans l'interface anglaise | Traduits | PASS : DEP-2026-0007 payée, solde −770 MAD |
| Trésorier | Trésorerie | Rapprocher une ligne de relevé | TESTED_PASS | Dates brutes dans le journal, le rapprochement et les suggestions | Dates localisées | PASS |
| Trésorier | Trésorerie | Approuver une dépense | TESTED_PASS | Aucun bouton : réservé au syndic et au président (règle de l'API) | — | — |
| Président | Trésorerie | Approuver une dépense | TESTED_PASS | Approuvée en un appui, sans confirmation | — | À décider |
| Président | Trésorerie | Rejeter sans motif, puis avec motif | TESTED_FAIL puis PASS | Libellé « motif de l'extourne » ; message générique | « Motif du refus » ; message précis | PASS : DEP-2025-0013 rejetée |
| Locataire | 93 écrans, français | Ouverture de chaque écran | TESTED_PASS | — | — | — |
| Locataire | Finances de la copropriété | Ouverture par lien | TESTED_FAIL | « Chargement impossible » alors que le refus est voulu | « Accès réservé » et explication | PASS |
| Locataire | Réclamations | Description trop courte, puis complète | TESTED_PASS | Refus clair ; RCL-2026-000012 créée | — | — |

Données de test ajoutées : propriétaires et locataire « Salma Locataire QA » sur le lot C-101 ; réclamation RCL-2026-000012 ; paiement C402 validé ; dépenses DEP-2026-0007 payée, DEP-2025-0004 approuvée, DEP-2025-0013 rejetée ; une ligne de relevé rapprochée.

### 5.c 15 novembre : secrétaire et membre du conseil (émulateur Android, Expo Go)

**Vérifié à l'écran et en base de test :**
- **Réunions (secrétaire)** : création d'une réunion de bureau, refus d'une date impossible (30 février), confirmation de présence (0 → 1), modification de l'heure (19:00 en base).
- **Procès-verbaux** : rédaction d'un PV de bureau avec deux résolutions, puis publication après confirmation (réunion passée à « terminée » en base).
- **Publications** : bouton désactivé tant que les champs sont vides ; communiqué publié.
- **Actes administratifs** : numéro de référence en double refusé avec un message précis, puis acte créé en brouillon.
- **Portefeuille** : affiche « Vous n'êtes membre d'aucune société de syndic » pour la secrétaire, comme prévu.

**Corrigé :**
- « Prochaine réunion » montrait la réunion la plus lointaine (5 décembre) au lieu de la plus proche (30 novembre).
- Un PV de bureau, de commission ou d'urgence était refusé (« Données invalides ») : l'écran passait par la route des AG, qui n'accepte que les assemblées générales.
- Les résolutions saisies dans un PV n'étaient jamais affichées ; elles le sont maintenant sous « Résolutions », sans être présentées comme adoptées par un vote.
- « Télécharger PDF » répondait « Accès refusé » à la secrétaire et au président (l'API réserve la génération au syndic) ; ils voient maintenant « Le procès-verbal … n'a pas encore été établi par le syndic ».
- « 1 présences » → « 1 présence » ; bouton de fermeture du formulaire de PV collé au titre ; « Confirmer? » et « personnalisé? » sans espace.
- Actes administratifs : les rangées de filtres occupaient la moitié de l'écran ; un numéro de référence déjà utilisé, une date impossible, un type ou un statut inconnu étaient acceptés par l'API (désormais refusés, codes `ACTE_NUMBER_TAKEN` et `INVALID_ACTE`) ; le message d'erreur était générique ; les boutons « changer le statut » et « supprimer » étaient proposés à la secrétaire et au président, que l'API refuse.

**Questions ouvertes (règles métier, non modifiées) :**
- **Droit de vote** : seuls les comptes de rôle « membre » peuvent voter. Les six membres du bureau et du conseil possèdent chacun un lot mais sont « non éligibles » à l'élection du conseil.
- **Annonces** : l'API réserve la publication au syndic, alors que le menu indique que la secrétaire publie les annonces.
- **Actes administratifs** : le code indique que la secrétaire archive les actes, mais l'API réserve le changement de statut au syndic.

**Données de test laissées en base de test :** réunion « Reunion bureau QA secretaire », PV « PV bureau QA 15 novembre », communiqué « Communique QA secretariat », actes « Decision QA entretien hall » (créé en double ACT-2026-001 avant la correction) et « Decision QA doublon » (DEC-2026-QA1).

**Balayage membre du conseil (français, 93 écrans) :** aucun défaut ; seul signalement, le filtre « Refusés » de « Travaux privatifs » (faux positif).

**Tests :** `emulator-pass3` 49/49 ; `server-errors-i18n` 14/14.

### 5.d 15 novembre : super admin (émulateur Android, Expo Go)

**Balayage super admin (français, 93 écrans) :** 7 écrans signalés. « Modération des annonces » et « Travaux privatifs » : filtre « Refusé(e)s » (faux positifs). Élections, Publications, Réclamations, Travaux privatifs et Équipe syndic affichent une erreur de chargement (refus voulu sans supervision) en accusant la connexion ; la transparence donne déjà le vrai motif. Ces écrans ne figurent pas dans le menu du super admin : non corrigé, à reprendre si on veut un message propre partout.

| Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Connexion, accueil, bienvenue, découverte, démarrage | Android avec « supprimer les animations » | TESTED_FAIL — CRITIQUE | Formulaire de connexion et blocs de l'accueil invisibles (animation d'entrée bloquée), écran vide | Animations d'entrée ignorées quand le système demande moins de mouvement | PASS (animations coupées puis rétablies) |
| Toutes les fenêtres (38) | Touche Retour d'Android | TESTED_FAIL | Retour sans effet : il fallait trouver la croix | Fermeture par Retour sur les 38 fenêtres | PASS (fiche utilisateur) ; les autres par contrôle automatique |
| Utilisateurs | Compteurs, recherche | TESTED_FAIL | « 50 au total » pour 1 083 comptes ; recherche limitée aux 50 premiers ; « Global » au lieu de la copropriété ; « Jamais connecté » inventé (aucune date de connexion n'est enregistrée) | Compteurs, recherche (nom, e-mail, copropriété) et filtres demandés au serveur ; liste chargée au défilement ; copropriété et date d'inscription affichées | PASS (1 083 / 940 / 86 / 20 ; « Riad » → 83 comptes) |
| Utilisateurs | Suspendre, changer le rôle, supprimer | TESTED_FAIL — CRITIQUE | Toutes ces actions échouaient (l'API exige la supervision de la copropriété du compte) ; l'écran affichait le changement puis revenait en arrière | Supervision de la copropriété du compte envoyée ; message du serveur affiché | PASS : suspendu puis réactivé, membre → locataire → membre (base de test) |
| Utilisateurs | Rôle « Super Admin », suspension | TESTED_FAIL | Un seul appui donnait les droits de super admin ou suspendait | Confirmation demandée | PASS (annulation : rôle inchangé en base) |
| Utilisateurs | Créer un compte | TESTED_FAIL | Impossible pour un rôle autre que super admin (copropriété exigée, aucun choix) ; message « ajouté en attente de validation » alors que le compte est actif | Choix de la copropriété avec recherche ; message exact | PASS : compte créé dans « Riad Salam Anfa 26 » |
| Utilisateurs | Réinitialiser le mot de passe | TESTED_FAIL (lecture du code) | « E-mail envoyé » affiché même en cas d'échec | Message d'erreur en cas d'échec | Non retesté à l'écran (envois coupés sur l'API de test) |
| Utilisateurs | Compte de la plateforme (super admin) | TESTED_PASS | L'API refuse de le modifier sans copropriété | Boutons remplacés par une explication | PASS |
| Journal d'audit | Lecture | TESTED_FAIL | « 50 entrées » pour 5 408 ; filtres limités aux 50 chargées ; codes bruts (`acte.create`, `update role`, `building`, `member`) ; « Syndicat 42f91e08 » ; compte visé jamais nommé | Total réel, chargement au défilement, filtres côté serveur ; actions, entités, rôles et statuts traduits ; nom de la copropriété ; l'API écrit l'e-mail du compte visé | PASS (« 1 308 entrées » pour Membre ; « karim.qa…@qa.mizan.test (Actif) ») |
| Statistiques | Mois / Trimestre / Année | TESTED_FAIL | Les boutons coupaient la même série de 6 mois (4, 3 ou 6 barres) ; « 6 derniers mois » sous 4 barres ; mois en français dans toutes les langues ; « 3,702 » à l'anglaise ; 0 ticket ouvert au lieu de 47 | 6 mois, 4 trimestres, 12 mois réellement calculés (paramètre `months` de l'API) ; légende exacte ; mois dans la langue du lecteur ; nombres localisés ; tickets de l'API | PASS (T4 26 = oct. + nov. = 3 063 k) |
| Support plateforme | Lecture | TESTED_PASS | 0 ticket remonté à la plateforme (les 47 tickets ouverts sont traités par les syndics) | — | — |
| Créer une copropriété | Étape 1 vide | TESTED_PASS | Nom et sigle signalés obligatoires | — | — |
| Créer une copropriété | Vérification du téléphone (étape 2) | TESTED_FAIL | Échec d'envoi toujours attribué au numéro ; compte à rebours « code valide 9:55 » alors qu'aucun code n'est parti | Motif du serveur affiché ; plus de compte à rebours ni de « code expiré » après un échec | PASS (« Envoi désactivé… environnement de test ») |
| Créer une copropriété | Étapes 3 et 4, création | BLOCKED | La vérification SMS est obligatoire et les envois sont coupés en test : impossible d'aller plus loin | — | À décider : mode de test ou validation par un autre moyen pour le super admin |

**Observations non corrigées :**
- L'accueil du super admin compte 3 305 membres (somme par copropriété), les statistiques 3 702 (table des membres) : deux définitions différentes affichées sous le même nom.
- Le changement de rôle vers « Super Admin » garde le rattachement du compte à sa copropriété, alors que la création refuse un super admin rattaché : règle à décider.

**Données de test ajoutées :** compte « Nadia Creation QA » (nadia.creation.qa@qa.mizan.test, Riad Salam Anfa 26) ; « Karim Test QA » suspendu puis réactivé, passé locataire puis remis membre (entrées au journal d'audit).

**Tests :** `emulator-pass3` 67/67. Régression complète sur `syndycat_test` : 57 suites sur 58 sans échec ; `election-audit` 33/34, échec déjà présent avant ce passage (aucune élection de remplacement créée automatiquement après une démission).
