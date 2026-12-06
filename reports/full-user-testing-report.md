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

### 5.e 15 novembre : super admin, suite (abonnements, tableau national, modération, modèles)

| Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Abonnements | Tuiles | TESTED_FAIL | « Actifs 49 » comptait aussi l'essai déjà compté à part ; « Expirés 13 » mêlait expirés et suspendus et oubliait les 4 résiliés (49 + 1 + 13 ≠ 66) | Actifs / Essais / Inactifs (expirés, suspendus, résiliés) : la somme fait le total | PASS (66 = 48 + 1 + 17 ; revenu mensuel 32 152 MAD → « 32k », vérifié en base) |
| Abonnements | Suspendre puis réactiver (Zaytoune) | TESTED_FAIL | L'action marchait mais n'était pas inscrite au journal d'audit | L'API journalise statut, plan et renouvellement auto, avec le nom de la copropriété | PASS (2 entrées « (suspended) », « (active) » ; statut revenu à actif) |
| Abonnements | Changer de plan (super admin) | TESTED_FAIL | Échouait toujours : l'écran appelait la création d'un paiement (clé d'idempotence exigée) au lieu de la modification ; message générique | Modification du plan sur place (route prévue pour le super admin) ; motif réel en cas d'erreur | PASS : Basique → Pro (revenu mensuel 33k, journalisé) puis retour à Basique |
| Abonnements | Libellés | TESTED_FAIL | Onglet « Facturation : » ; action « Annuler » (résilier) confondue avec le bouton « ANNULER » de sa confirmation | « Facturation » ; « Résilier » | PASS |
| Abonnements → Plans | Choisir un plan (syndic) | TESTED_FAIL | Même appel sans mode de paiement ni clé d'idempotence : échec à chaque fois. Pour le super admin, bouton sans copropriété cible | Le syndic passe par l'écran de paiement ; bouton masqué pour le super admin (il change le plan depuis « Gérer ») | PASS (syndic : écran de paiement Premium ouvert, rien payé ; « Payer plus tard » revient aux abonnements) |
| Abonnements, tarifs publics, paiement | Option annuelle | TESTED_FAIL | « Annuel (−15%) » et « -20% » affichés alors qu'aucun plan n'a de prix annuel en base ; les tarifs montraient le prix mensuel suivi de « / an », le paiement 0 MAD | Option annuelle affichée seulement si un prix annuel existe ; remises inventées retirées (la vraie économie reste calculée plan par plan) | PASS |
| Paiement | Changement de plan | TESTED_FAIL | « Abonnement actif dès aujourd'hui » alors qu'il n'est activé qu'après confirmation du paiement ; « Étape 2 sur 3 » et « Payer plus tard » → invitation de l'équipe (parcours d'inscription) | « Activé dès la confirmation du paiement » ; en changement de plan : « Changement de plan » et retour | PASS |
| Abonnements → Facturation | Vue super admin | TESTED_FAIL | Onglet toujours vide pour le super admin (19 factures attendaient une confirmation ; bouton « Marquer comme payée » inaccessible) | Liste des factures de la plateforme en lecture (nouvelle route réservée au super admin, ouvertes d'abord, copropriété nommée) ; confirmation demandée, puis envoi en supervision de la copropriété de la facture | PASS (« 484 factures · 19 à confirmer » ; confirmation **annulée** : 19 toujours ouvertes ; un syndic reçoit 403) |
| Tableau national | Cartes et santé | TESTED_FAIL | Taux de recouvrement lu dans l'ancienne table `cotisations` (7 lignes, 2 copropriétés) : moyenne 2 %, presque toutes « Critique » ; « 0 immeuble » et « — » partout ; « N/A » pour le syndic (65 copropriétés sans `admin_id`) | Taux calculé comme ailleurs (payé ÷ appelé, appels non annulés) ; sans appel de fonds, pas de taux au lieu de 0 % ; immeubles, n° d'enregistrement, ville ; syndic de la copropriété | PASS (54 saines / 10 / 2 ; moyenne 83 % ; Yasmine Souissi 21 : 80 % recoupé en SQL, 4 immeubles, RC-47351, Omar Raiss) |
| Tableau national | Alertes | TESTED_FAIL | « Ahmed Benali (president) » ; date « 11-15 » ; copropriété jamais nommée | Rôle traduit (texte recomposé à la lecture, anciennes alertes comprises) ; date localisée ; nom de la copropriété | PASS (« (président) », « 15 nov. », « Résidence Al Andalous ») |
| Tableau national | Finances, statistiques | TESTED_PASS | Membres par région : total 3 702 | — | — |
| Modération marketplace | File d'attente | TESTED_FAIL | « En attente · 20 produit(s) » pour 47 (première page de l'API seulement) | Vrai total, 50 par page, suite au défilement | PASS (approbation de « Vélo enfant 20 pouces » : 46 en base et à l'écran) |
| Studio des modèles | Compteurs | TESTED_PASS | 4 publiés, 1 brouillon, 2 demandes à traiter : conformes à la base | — | — |
| Studio des modèles → Demandes | Décision | TESTED_FAIL | Fenêtre de décision vide (zone de défilement réduite à 0 px) : ni statut, ni notes ; refus possible sans motif alors que le champ est « (requis) » ; catégorie et priorité en codes ; 3 libellés en français dans toutes les langues | Fenêtre dimensionnée ; motif obligatoire pour un refus ; libellés traduits | PASS (refus sans motif bloqué ; « En cours d'examen » enregistré en base) |
| Organigramme | Lecture | TESTED_PASS | Santé de la **gouvernance** (postes vacants), distincte de la santé financière du tableau national : deux mesures différentes, pas une erreur | — | — |

**Observation non corrigée :** les plans ont des limites vides (illimitées) alors que les avantages de Basique annoncent « 1 bâtiment » : données des plans à arrêter.

**Données de test modifiées :** abonnement de Résidence Zaytoune suspendu, réactivé, passé Pro puis remis Basique ; produit « Vélo enfant 20 pouces » approuvé ; demande « Formulaire d'état des lieux contradictoire » passée en cours d'examen. Aucune facture confirmée, aucun paiement lancé.

**Tests :** `emulator-pass3` 81/81. Régression complète sur `syndycat_test` : 57 suites sur 58 sans échec ; `election-audit` 33/34, même échec antérieur.

### 5.f 21 novembre : propriétaire simple et première connexion (émulateur Android, Expo Go)

Comptes : Jamal Ziani (copropriétaire, Résidence Les Arcades Agdal 34, 2 lots, 10 appels impayés, 1 vote ouvert) ; « Nadia Creation QA » (compte de test créé le 15 novembre, sans lot) pour la première connexion.

| Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Accueil propriétaire | Solde et priorités | TESTED_FAIL | Réglé 3 615,67 / reste 9 557,70 MAD : conformes à la base. Mais « 5 appel(s) en retard » pour 10 appels échus : seuls ceux au statut « en retard » étaient comptés, pas les appels partiellement payés ou en validation dont l'échéance est passée | Un appel est en retard s'il reste un montant dû après l'échéance, quel que soit son statut | Contrôle automatique (le compte a 10 appels échus) |
| Charges (propriétaire) | Résumé | TESTED_FAIL | « En attente 4 110,33 » / « En retard 5 447,37 » : les reliquats des appels partiellement payés échus classés « en attente » ; en-tête « Taux de recouvrement : 27 % » et « Recouvré » (vocabulaire du syndic) | API : le retard suit l'échéance (même définition que les indicateurs financiers) ; pour le propriétaire : « Réglé », sans taux de recouvrement | PASS (en retard 9 557,70 MAD, en attente 0) |
| Charges | Montant d'un versement | TESTED_FAIL | Montant supérieur au reste dû signalé seulement après l'ajout du justificatif (bouton grisé sans explication) | Message sous le champ dès la saisie | PASS (2 000 MAD → « Montant invalide… ») |
| Charges | Déclarer un versement | TESTED_PASS | Virement de 100 MAD avec justificatif (image de test, stockage local de l'API) : paiement « en attente », appel « en validation », carte « 100,00 MAD déclarés ». Aucun paiement réel, RIB de test | — | — |
| Élections | Procuration puis vote | TESTED_PASS | Révocation de la procuration (enregistrée « revoked »), vote pour un candidat avec confirmation, « Déjà voté ✓ » ; second vote refusé par l'API (`ALREADY_VOTED`) | — | — |
| Première connexion | Changement imposé | TESTED_PASS | Impossible d'en sortir (lien direct, touche Retour) ; confirmation différente signalée | — | — |
| Première connexion | Règles du mot de passe | TESTED_FAIL | Mot de passe trop court : bouton grisé sans raison ; nouveau = temporaire : refus du serveur remplacé par un message générique ; mot de passe actuel faux : idem | Règles affichées sous les champs ; motif du serveur affiché | PASS (« au moins 8 caractères », « différent du mot de passe temporaire », « Mot de passe actuel incorrect ») ; changement valide, ancien mot de passe refusé, nouveau accepté |

**Points à décider (non modifiés) :**
- Un compte rattaché à la copropriété sans aucun lot (Nadia) peut voter à une élection générale, avec 0 voix : à confirmer.
- L'élection testée a 3 sièges avec un seul choix par électeur (mode « single » choisi à la création) ; le mode à plusieurs choix existe et l'application le gère.

**Données de test modifiées :** Jamal Ziani : procuration révoquée, vote enregistré, déclaration de virement de 100 MAD en attente (lot B301, 2026-Q4). « Nadia Creation QA » : mot de passe de test attribué en base puis changé à l'écran.

**Incident sans conséquence :** pendant une connexion automatique, l'application avait quitté le premier plan et la saisie est allée dans la barre de recherche Google de l'émulateur (mot de passe de test, recherche non lancée, champ effacé). Le script de connexion vérifie désormais que l'écran de MIZAN est affiché avant de saisir.

**Tests :** `emulator-pass3` 86/86. Régression complète sur `syndycat_test` : 57 suites sur 58 sans échec ; `governance-rules` avait cessé de trouver sa copropriété de test (la date a fait expirer des abonnements et mes comptes de test sans lot comptaient comme copropriétaires) : sélection corrigée, 46/46 ; `election-audit` 33/34, même échec antérieur.

### 5.g 21 novembre : président, trésorière et locataire (émulateur Android, Expo Go)

Comptes : Anas Lazrak (président), Salma Ouahbi (trésorière), Mohammed Sqalli (locataire), tous à Résidence Les Arcades Agdal 34. Chaque test est aussi inscrit, avec son heure, dans `reports/emulator-test-log.md`.

**Balayage président (français, 93 écrans) :** 3 signalés, tous faux positifs (filtres « Erreur » et « Refusés », date dans un titre de document généré).

| Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Charges (président, secrétaire, membre du conseil) | Voir et payer ses propres charges | TESTED_FAIL — CRITIQUE | Écran et API refusés à ces rôles alors qu'ils sont copropriétaires : 76 comptes avec des impayés (24 présidents, 18 secrétaires, 34 membres du conseil) ne pouvaient ni voir ni payer leurs charges. La trésorière ne pouvait pas non plus déclarer le paiement des siennes | API : ces rôles lisent et paient leurs propres appels, comme un copropriétaire (liste, paiement, détail, reçu) ; la trésorière déclare ses propres paiements ; validation et gestion inchangées | PASS (Anas : 5 appels, 2 082,81 MAD, conforme à la base ; payer l'appel d'un autre, valider, reçu d'un autre : refusés) |
| Accueil (président) | Alerte « Paiement à valider » | TESTED_FAIL | « attend votre validation » envoyé au président et au conseil, qui ne peuvent pas valider (réservé au syndic et au trésorier) | Le texte désigne qui valide (recomposé à la lecture, anciennes alertes comprises) | PASS |
| Trésorerie → Dépenses (président) | Rejeter sans motif ; approuver | TESTED_PASS | Motif exigé (3 caractères) ; dépense de 370 MAD soumise par la trésorière approuvée, approbateur enregistré | — | — |
| Trésorerie → Dépenses | Catégories | TESTED_FAIL | Codes affichés (`entretien_general`, `electricite`), y compris dans le formulaire | Libellés traduits pour toutes les catégories présentes | PASS |
| Circuits d'approbation | Ouverture (président) | TESTED_FAIL | Compteurs et filtres à 0 affichés à côté de « Accès réservé aux administrateurs » (écran réservé au super admin, absent des menus) | Compteurs et filtres masqués sans accès | PASS |
| Réunions (président) | Date passée | TESTED_FAIL | Réunion datée de janvier 2025 acceptée puis affichée « Prochaine réunion » et comptée « à venir » | « À venir » et « Prochaine réunion » suivent la date ; une date passée demande confirmation (pas d'interdiction : enregistrer une réunion tenue peut être voulu, règle non définie) | PASS (la prochaine redevient celle du 23 nov.) |
| Réunions (président) | Créer une réunion du bureau | TESTED_PASS | 5 déc. 2026 à 18:30, enregistrée | — | — |
| Charges (trésorière) | Valider le versement déclaré par Jamal | TESTED_PASS | Confirmation avec montant ; reçu REC-2026-000138 ; appel réglé 538,03 → 638,03 MAD ; écriture de 100 MAD au journal | — | — |
| Accueil (locataire) | Tuile « Mon statut » | TESTED_FAIL | « En attente » pour un compte actif : la liste des copropriétaires lui est refusée, aucune fiche trouvée | Statut du compte utilisé à défaut ; comparaison des e-mails sans casse | PASS (« Actif ») |
| Charges, élections (locataire) | Lien direct | TESTED_PASS | Renvoyé à l'accueil (écrans absents de son menu ; vote des locataires désactivé pour cette élection) | — | — |
| Documents (locataire) | Lecture | TESTED_PASS | 7 documents visibles, contre 77 pour le président | — | — |

**Points à décider (non modifiés) :**
- Types de réunion : « Assemblée Générale » et « AG Ordinaire » coexistent ; le président peut choisir les types d'AG.
- Approbation d'une dépense sans confirmation (déjà en attente).
- Données de test visibles : alerte « Notification de test. » pour le locataire ; 14 documents datés dans le futur (données générées).

**Régression :** `governance-rules` ne trouvait plus sa copropriété de test (date et comptes de test sans lot) : sélection corrigée dans la suite, 46/46.

**Données de test modifiées :** dépense DEP-2025-0004 soumise puis approuvée ; réunions « Reunion QA president » (10 janv. 2025) et « Reunion QA bureau decembre » (5 déc. 2026) ; versement de Jamal validé (reçu REC-2026-000138, écriture au journal).

**Suite de la séance :**

| Écran | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Charges (secrétaire) | Voir et payer ses propres charges | TESTED_PASS | Reste 1 337,69 MAD conforme à la base | — | — |
| Accueil (bureau débiteur) | Solde de charges | TESTED_FAIL | Carte « Mon solde » et priorité « en retard » absentes pour président, secrétaire et membres du conseil | Affichées quand ils ont des appels de fonds | PASS (secrétaire : réglé 3 566,13, reste 1 337,69 MAD) |
| Réclamations (propriétaire) | Formulaire vide, création, message | TESTED_PASS | Refus clair ; RCL-2026-000022 « Reçue », échéance J+7 ; message dans le fil | — | — |
| Notifications (propriétaire) | Avis de validation, tout marquer lu | TESTED_PASS | « Paiement validé… REC-2026-000138 » reçu ; 0 non lue côté API. Bouton « Tout marquer comme lu » présent deux fois (doublon mineur) | — | — |
| Profil (propriétaire) | Téléphone invalide | TESTED_PASS | Refusé avec exemple de format ; numéro intact en base | — | — |
| Charges → Reçu (propriétaire) | Reçu PDF | TESTED_PASS | Montants justes (reste 856,49 MAD). Milliers « 1.494,52 » sur le reçu contre « 1 494,52 » à l'écran (à harmoniser) | — | — |
| Attestation de paiement (propriétaire, 2 lots) | Demande avec impayés | TESTED_FAIL | Bloquée à juste titre, mais « 5 impayées, 5 447,37 MAD » : un seul lot lu sur deux ; montant avec une décimale (« 9.457,7 ») | Tous les appels dont la personne est débitrice ; calcul en centimes, 2 décimales | PASS (« 10 appel(s) impayé(s) • 9.457,70 MAD »). Le remplissage automatique n'affiche qu'un lot (A501) |

**Tests :** `emulator-pass3` 96/96. Régression complète sur `syndycat_test` : 57 suites sur 58 sans échec ; `election-audit` 33/34, même échec antérieur.

### 5.h 22 novembre : membre du conseil, sécurité, base de données, performance

Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Accueil (membre du conseil, Adil Haddad) | Solde de charges | TESTED_PASS | Reste 3 572,78 MAD, conforme à la base | — | — |
| Balayage membre du conseil | 93 écrans (français) et 8 écrans clés (arabe) | TESTED_PASS | 1 faux positif (filtre « Refusés ») ; en arabe, seuls des contenus saisis en français ressortent | — | — |
| Mon lot (membre du conseil) | Voir son lot | TESTED_FAIL | « Aucun logement lié » alors qu'il possède A202 : les lots possédés n'étaient lus que pour le rôle `member` (`getUserLotIds`) | Lots possédés lus pour tous les rôles sauf locataire et super admin ; chaque appelant n'ouvre que les lots de la personne | PASS (A202 affiché) |
| API charges (abonnement expiré) | Message de refus à un copropriétaire | TESTED_FAIL | « Veuillez renouveler votre abonnement » adressé à un copropriétaire, qui ne peut pas renouveler | Message propre aux non-syndics : seul le syndic renouvelle, la consultation reste possible | PASS |
| API charges (abonnement expiré) | Déclarer le paiement de ses charges | À DÉCIDER | Refusé (lecture seule) pour 180 copropriétaires et membres du bureau de copropriétés à l'abonnement expiré | — (règle métier) | — |
| Sécurité API | 32 sondes (sans jeton, jeton modifié ou `alg=none`, accès inter-copropriétés sur 7 types d'objets en lecture et 2 en écriture, injections SQL, rôle par le profil, secrets dans les réponses, traversée de chemin, corps volumineux et mal formé, limitation des connexions) | TESTED_FAIL → PASS | Corps de 12 Mo → 500 (le gestionnaire d'erreurs ignorait le statut du lecteur de corps) ; la limitation des connexions est relevée exprès sur l'API de test (production : 60/IP et 10/compte) | 413 « Requête trop volumineuse », 400 « Corps de requête JSON invalide » | PASS ; nouvelle suite `security-probes` (30 contrôles) |
| Base de données | 23 contrôles d'intégrité en lecture seule | TESTED_PASS | Aucune incohérence réelle : 4 appels anciens sans historique de paiement (cas prévu), reçus numérotés par copropriété (voulu), 3 abonnements « actifs » échus traités selon la date, 13 documents datés dans le futur (données générées) | — | — |
| Performance | 17 routes principales × 10 appels | TESTED_PASS | Médiane 21 à 118 ms, maximum 293 ms (statistiques plateforme). La liste des appels de fonds du syndic n'est pas paginée (102 Ko pour une copropriété) | — | À surveiller |
| `election-audit` S7 | Analyse | À DÉCIDER | Fonction absente : élection de remplacement automatique après démission, décision métier en attente depuis le 7 novembre (`docs/architecture/GOVERNANCE_RULES.md`) | — | — |

**Tests :** `emulator-pass3` 100/100 ; nouvelle suite `security-probes` 30/30. Régression complète sur `syndycat_test` : 58 suites sur 59 sans échec (4 235 contrôles sur 4 236 parmi les suites qui les comptent) ; seul `election-audit` S7 échoue, décision métier en attente.

### 5.i 22 novembre (après-midi) : syndic — assemblées générales, copropriétaires, appels de fonds

Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Appels de fonds (API) | Émettre « 2026-01 » puis « 2026 » alors que les 4 trimestres 2026 sont émis | TESTED_FAIL (P0) | Acceptés : 20 appels de 7 530 MAD puis 20 de 90 360 MAD au total, mêmes mois facturés 2 à 3 fois ; seule une période identique était refusée | Périodes qui se recouvrent refusées (`PERIOD_OVERLAP`) au point d'émission commun (`finalizeAllocation`), y compris entre le budget global et ses propres lignes | PASS (API) ; les 2 répartitions de test annulées par la route normale, historique conservé |
| Appels de fonds (code) | Budget global puis lignes du même budget sur des périodes qui se recouvrent | Corrigé, non reproduit | Aucune répartition par ligne dans les données de test (clé requise) | Même protection | Non vérifié par un cas réel |
| AG : votes (API) | Majorité absolue, 600 pour / 100 contre sur 2 011 tantièmes | TESTED_FAIL (P1) | « Adoptée » : le serveur divisait par un total saisi dans l'application (1 000 par défaut) ; 50 000 tantièmes acceptés | Total calculé à partir des lots ; votes au-delà du total refusés ; aucun vote sur une AG annulée | PASS |
| AG : écran des votes | Total de base, vote trop élevé | TESTED_FAIL → PASS | Total « 1000 » modifiable ; l'erreur s'affichait derrière la fenêtre (invisible) | Total réel en lecture seule ; message dans la fenêtre | PASS (émulateur) |
| AG : statuts (API) | Annulée → terminée, terminée → planifiée, planifiée → terminée | TESTED_FAIL (P2) | Tous acceptés | L'API suit le parcours de l'écran ; 409 sinon | PASS |
| AG : liste | Prochaine AG, sous-titre | TESTED_FAIL (P3) | La « prochaine AG » était la plus lointaine ; « 5 assemblée générale » | Plus proche à venir ; pluriel | PASS (émulateur) |
| AG : droits | Copropriétaire : créer, voter ; présence | TESTED_PASS | 403 / 403 ; présence aller-retour | — | — |
| Copropriétaires (API) | Modifier vers une adresse déjà prise ; noms vides | TESTED_FAIL (P2) | 500 (index unique) ; noms faits d'espaces acceptés | 409 `MEMBER_EMAIL_EXISTS`, adresse en minuscules ; noms vides refusés | PASS (API et émulateur) |
| Annuaire (grande copropriété) | Syndic de 144 copropriétaires | TESTED_FAIL (P1) | L'application ne chargeait que les 50 premiers (35 copropriétés concernées) | Toutes les pages chargées | PASS : « 144 sur 144 », membre de la page 3 ouvert |

**Données de test créées :**
- 3 AG « QA » (une annulée) dans Résidence Al Manar Narjiss 22.
- 1 copropriétaire « QA Membre Test ».
- Les 40 appels émis pour reproduire le défaut ont été annulés, et leurs 2 répartitions aussi (route normale, historique conservé). Leurs avis internes sont restés dans la base de test, sans envoi externe.

**Tests :** `emulator-pass3` 106/106 (6 contrôles ajoutés) ; `allocation` 59/59, `finance-workflow` 89/89, `finance-integrity` 35/35, `budget-totals` 19/19. Régression complète : 58 suites sur 59 sans échec (4 243 contrôles sur 4 244 parmi les suites qui les comptent) ; seul `election-audit` S7 échoue, décision métier en attente (`server-errors-i18n` corrigé : un texte anglais contenait un accent, 14/14 au nouveau passage).

### 5.j 28 novembre : syndic — budget prévisionnel, dépenses, réclamations

Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`. L'application mobile ne crée ni n'approuve de budget : les défauts de budget ne sont atteignables que par un appel direct à l'API (syndic connecté).

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Budgets (API) | Second budget 2026 pour le même immeuble, approuvé avec une AG annulée, puis émission « 2026 » | TESTED_FAIL (P1) | 20 appels émis pour 2026 en plus des trimestres du premier budget ; la protection des périodes ne comparait que les appels d'un même budget | Protection étendue à tous les budgets de l'immeuble (`PERIOD_OVERLAP`) | PASS ; répartition de test ALC-2026-000008 annulée par la route normale |
| Budgets (API) | Approbation avec une AG annulée, une réunion du conseil, une AG à venir | TESTED_FAIL (P1) | Acceptée | Approbation par une assemblée générale qui a eu lieu seulement (en cours, terminée, ou planifiée à une date passée) | PASS |
| Budgets (API) | Budget approuvé repassé en brouillon, puis montants modifiés ; changement de l'AG | TESTED_FAIL (P1) | Acceptés : le verrou des montants votés se contournait | Parcours brouillon/soumis → approuvé → clôturé ; AG figée après approbation | PASS |
| Budgets (API) | Ligne de 1 000 avec quatre trimestres de 900 | TESTED_FAIL (P3) | Acceptée (trimestres affichés seulement sur le PDF) | Les quatre trimestres doivent faire le montant annuel | PASS |
| Dépenses (API) | Saisir une facture déjà payée (même fournisseur, même numéro, même fichier) | TESTED_FAIL (P1) | Acceptée : elle pouvait être approuvée et payée deux fois | Refus `EXPENSE_DUPLICATE_INVOICE` (casse et espaces ignorés), à la création et à la modification ; ressaisie possible après annulation ou rejet | PASS ; aucun doublon dans les données existantes |
| Dépenses (API) | Parcours complet : président approuve, paiement daté dans le futur, paiement, double paiement, annulation et rejet après paiement, copropriétaire | TESTED_PASS | Messages avec statut brut (« paid ») | — | — |
| Réclamations (API) | Planifier une intervention en 2020 | TESTED_FAIL (P2) | Acceptée, le résident avisé d'une visite « prévue » en 2020 | Date passée refusée (`SCHEDULE_IN_PAST`) | PASS |
| Réclamations (écran) | Dates 30 février, 25:99, date passée, date valide | TESTED_FAIL (P2) | Le 30 février devenait silencieusement le 2 mars | Date inexistante ou passée refusée dans l'écran avec un message ; date valide planifiée | PASS (émulateur) |
| Réclamations (historique) | Date planifiée, changements de statut | TESTED_FAIL (P3) | « 2026-12-02T09:30:00.000Z » montré au résident ; « status_changed » brut (données générées) | « Intervention prévue le 2 déc. 2026, 09:30 » ; « Statut » ; générateur corrigé | PASS (émulateur) |

**Règle appliquée, à valider :** un budget n'est approuvé que par une assemblée générale (type « ag… » ou « general ») qui a eu lieu : en cours, terminée, ou planifiée à une date déjà passée (le statut n'est pas toujours mis à jour). Une AG annulée ou à venir et une réunion du conseil sont refusées. Les réunions « urgence » ne comptent pas comme des AG, comme dans le module AG. Une première version exigeait le statut « en cours » ou « terminée » : elle bloquait le parcours `journeys-test` (AG passée restée « planifiée ») et a été assouplie.

**Données de test créées :**
- Deux budgets « QA » dans Résidence Al Manar Narjiss : un budget 2026 en double (clôturé, ses 20 appels annulés) et un brouillon 2031. Il n'existe pas de route pour supprimer un budget.
- Dépenses DEP-2026-0008, 0010 et 0011 annulées. DEP-2026-0009 (10 MAD) est payée : écriture JRN-2026-000098 dans la base de test.
- RCL-2026-000009 et RCL-2026-000011 planifiées au 2 et au 3 décembre. Avis internes au résident, sans envoi externe.

**Émulateur :** relancé après un plantage graphique (rendu logiciel). Les données de l'appareil ont été remises à zéro : Expo Go réinstallé, tutoriel stylet du clavier désactivé.

**Tests :** `emulator-pass3` 114/114 (8 contrôles ajoutés) ; `finance-integrity` 35/35 (la suite crée maintenant sa propre AG terminée, elle prenait la première réunion venue, parfois une réunion du conseil). Régression complète : 58 suites sur 59 sans échec (4 239 contrôles sur 4 240) ; seul `election-audit` S7 échoue (décision métier en attente). Au premier passage, `journeys-test` échouait sur l'approbation de budget (règle trop stricte, assouplie) : 135/135 au nouveau passage.

### 5.k 28 novembre (suite) : trésorier — rapprochement bancaire, journal, relances

Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`. Comptes : Rim Tahiri (Les Citronniers Agdal 13) et Said Lamrani (Yasmine Souissi 21), trésoriers.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Rapprochement (écran) | Ligne non rapprochée au-delà de la 100e (115 lignes sur le compte) | TESTED_FAIL (P2) | L'écran ne chargeait que les 100 premières lignes : la ligne était inatteignable (4 comptes concernés) | Toutes les pages chargées | PASS (émulateur) : ligne visible, bonne écriture proposée en tête |
| Rapprochement (écran) | Défaire un rapprochement | TESTED_FAIL (P2) | Impossible dans l'application ; impasse, car l'extourne d'une écriture rapprochée exige d'annuler d'abord le rapprochement | Ligne rapprochée touchable ; ses rapprochements listés avec « Dissocier » (confirmation) ; l'API renvoie ces rapprochements | PASS (émulateur et API) |
| Rapprochement (écran) | Ligne en anomalie ou ignorée | TESTED_FAIL (P2) | Impossible à remettre à rapprocher depuis l'écran ; la note d'anomalie restait affichée après une remise | « Remettre à rapprocher » ; note effacée à la remise (conservée dans le journal d'audit) | PASS (émulateur) |
| Journal (écran) | Journal de 837 et 871 écritures | TESTED_FAIL (P3) | Seules les 100 dernières étaient visibles, sans le signaler (58 copropriétés ont plus de 100 écritures) | « N écritures affichées sur T » et « Afficher plus » | PASS (émulateur) : 100 puis 200 sur 837 |
| Relances (API et écran) | Relancer un appel en retard dont aucun copropriétaire n'a de compte | TESTED_FAIL (P2) | Accepté avec 0 destinataire ; l'application affichait « Rappel envoyé ». 1 584 relances automatiques de l'historique n'ont atteint personne | Relance manuelle refusée avec un message clair ; historique « personne n'a été prévenu (aucun compte MIZAN) » ; 5 motifs de refus traduits | PASS (émulateur et API) |
| Copropriété suspendue | Rapprocher alors que la société de syndic est suspendue | Identifié (P3) | Refus clair (423), mais rien n'indique la consultation seule et les boutons restent affichés (8 copropriétés) | — | — |
| Rapprochement (code) | Extourner une écriture rapprochée ; virement vers le même compte | NON TESTÉ | Protections présentes dans le code (refus avec message), non exécutées dans ce cycle | — | — |

**Données de test :** la ligne REC-2026-000260 (Yasmine Souissi 21) a été rapprochée, dissociée, signalée puis remise : elle est dans son état d'origine (non rapprochée, sans note). Une relance manuelle sans destinataire a été enregistrée sur l'appel P1-01 2025-Q4, avant la correction ; aucun envoi externe.

**Tests :** `emulator-pass3` 119/119 (5 contrôles ajoutés : rapprochements listés, dissociation, note effacée, nouveau rapprochement, relance sans destinataire). Régression complète : 58 suites sur 59 sans échec (4 247 contrôles sur 4 248) ; seul `election-audit` S7 échoue (décision métier en attente).

### 5.l 28 novembre (fin) : président et secrétaire — procès-verbaux, attestations, signatures

Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`. Comptes : Hicham Naciri (secrétaire), Douae Amrani (présidente), Asmae Ziani (syndic), Al Manar Narjiss 22.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Procès-verbal d'AG (texte) | Générer le PV d'une AG terminée, puis d'une AG planifiée | TESTED_FAIL (P2) | « Statut : completed », « Majorité requise : absolute », « tantiemes », dates ISO ; pouvoirs ignorés ; total des tantièmes absent ; « la séance est levée » même pour une AG planifiée | Libellés, accents, dates en toutes lettres ; présents, pouvoirs acceptés et total des tantièmes ; « PROJET DE PROCÈS-VERBAL » tant que l'AG n'est pas terminée | PASS (émulateur et API) |
| Attestation de propriété (PDF) | Quote-part du lot A501 (156 tantièmes, total 2 011) | TESTED_FAIL (P1) | « 156 / 10 000 ‰ » : dénominateur fixe faux sur un document officiel | Quote-part sur le total réel de la copropriété (« 156 / 2011 ») | PASS (PDF rendu en image) |
| Attestation de propriété (PDF) | Texte et mise en page | TESTED_FAIL (P2) | La phrase « … atteste que … » était construite mais jamais imprimée : le document n'attestait rien. Aussi « 166.4 m² m² », « Fès, Fès, Fès », « appartement », référence coupée sur deux lignes, puce qui chevauche « GÉNÉRÉ » | Phrase imprimée (sans « résidence Résidence ») ; unité, adresse, type de lot, référence et puce corrigés | PASS (PDF rendu en image) |
| Attestations (code) | Même quote-part dans les deux autres sources de données des attestations (depuis un appel de fonds, attestation de paiement) | Corrigé, non vérifié par un PDF | Même dénominateur fixe « / 10 000 » | Même correction | Non rendu |
| Signature (API) | Présidente, double signature, copropriétaire, SVG contenant un script | TESTED_FAIL (P3) | Le SVG avec `<script>` était accepté (utilisé seulement dans les PDF, risque faible) | SVG avec script, attributs d'événement ou `javascript:` refusés | PASS |
| Documents (présidente) | Liste des documents | TESTED_PASS | « 0 document(s) » : l'écran liste les documents générés ; les 67 documents téléversés sont dans la Bibliothèque (voulu) | — | — |

**Défaut de méthode, corrigé :** un de mes scripts d'édition a d'abord écrit `0x08` comme un caractère de contrôle invisible dans une expression régulière ; repéré au rendu du PDF, corrigé, et aucun autre fichier modifié n'en contient.

**Dépôt Git :** deux fichiers d'archive de l'historique manquent dans `.git/objects/pack` (`pack-880fe36….pack`, `pack-a0913ed….pack`, seuls leurs index restent) ; Git ne relit plus certaines versions commitées. Les fichiers de travail sont intacts. Rien n'a été modifié dans `.git`.

**Données de test :** 7 documents de test (6 attestations, 1 PV signé) mis à la corbeille par la route normale (conservés pour archivage légal).

**Tests :** `emulator-pass3` 123/123 (4 contrôles ajoutés). Régression complète : 58 suites sur 59 sans échec (4 251 contrôles sur 4 252) ; seul `election-audit` S7 échoue (décision métier en attente).

### 5.m 28 novembre (après-midi) : dépôt Git, bannière « consultation seule », recettes de l'accueil

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Dépôt Git | Archives de l'historique manquantes | Réparé (accord de l'utilisateur) | Deux fichiers `.pack` absents, `git diff` impossible sur plusieurs fichiers | `git fetch --refetch origin` | PASS : historique de `main` lisible, `git diff` sur 58 fichiers ; refs locales `replit-agent` et `refs/replit/agent-ledger` toujours cassées (jamais poussées, non supprimées) |
| Copropriété suspendue (écran) | Trésorière d'une copropriété dont la société est suspendue (arabe) | TESTED_FAIL → PASS (P3) | Rien n'indiquait la consultation seule | `/auth/me` renvoie le statut effectif ; bannière « consultation seule » pour tous les rôles (4 langues) | PASS (émulateur, arabe) ; copropriété active : vérifié par l'API seulement |
| Accueil trésorier (arabe) | Tuile « الإيرادات » (recettes) | TESTED_FAIL (P2) | 0 MAD : la tuile additionnait l'ancien registre (13 lignes sur 5 copropriétés) | Recettes du journal fournies par le serveur | PASS : 691.040 MAD = 691 040,25 de paiements encaissés (solde d'ouverture exclu) |

**Tests :** `emulator-pass3` 127/127 (4 contrôles ajoutés). Régression complète : 58 suites sur 59 sans échec (4 257 contrôles sur 4 258) ; seul `election-audit` S7 échoue (décision métier en attente).

### 5.n 28 novembre (fin d'après-midi) : copropriétaire et locataire en arabe

Comptes : Badr Lahlou et Tarik Saidi (copropriétaires), Karim Ouahbi (locataire), Al Manar Narjiss 22. Interface en arabe sur l'émulateur Android.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Écrans copropriétaire et locataire | Accueil, Charges, Réclamations, Bibliothèque | TESTED_PASS | Seuls les contenus saisis restent en français (titres, lieux, documents) ; locataire sans accès aux charges ; chacun ne voit que ses réclamations | — | — |
| Réclamation (formulaire) | Envoi vide, description trop courte, puis valide | TESTED_FAIL (P3) | En ar/en/es le message disait seulement « champs obligatoires » (le français précisait 10 caractères et le lot) ; le seul lot (A501) n'était pas présélectionné | Message complet dans les 4 langues ; lot unique présélectionné | PASS (émulateur) : RCL-2026-000022 créée, détail en arabe |
| Paiement déclaré | Montant supérieur au reste dû, sans justificatif, puis déclaration avec photo | TESTED_PASS | Messages arabes corrects, bouton grisé sans justificatif, déclaration enregistrée en attente de validation | — | — |
| Charges (en-tête) | Totaux après la déclaration | TESTED_FAIL (P3) | « بانتظار » (En attente) restait à 0 : ce total est le reste à échoir ; un paiement déclaré sur un appel échu reste « en retard » jusqu'à validation | Libellé « À échoir » / « غير مستحق بعد » (clé dédiée, l'ancienne sert ailleurs) | PASS (émulateur) |
| Données de test | Carte « Rappel : échéance — Notification de test » en français | Non applicable | Alertes créées par le générateur de données avec des titres français en dur (les vraies alertes sont traduites) | — | — |

**Données de test :** réclamation RCL-2026-000022 (Badr Lahlou) ; paiement déclaré par Tarik Saidi sur 2025-Q4 puis rejeté par le syndic (appel au statut « rejeté », toujours dû) ; image de justificatif copiée dans `Download` de l'émulateur.

**Tests :** `emulator-pass3` 130/130 (3 contrôles ajoutés). Régression complète : 57 suites sur 59 au premier passage (4 259 contrôles sur 4 261) : `election-audit` S7 (décision en attente) et `password-reset`, dont un contrôle de temps de réponse a mesuré 101 ms pour un seuil de 100 ms ; relancée seule, `password-reset` passe 33/33.

### 5.o 28 novembre (soir) : super administrateur — abonnements, statut des copropriétés

Émulateur Android uniquement (interface en arabe). Comptes de test : super admin `anas.el.amrani.1`, trésorier de Résidence Yasmine Souissi 21. Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Abonnements (API) | Modifier avec renouvellement « oui » ou une note objet | TESTED_FAIL (P2) | « oui » enregistré `false`, objet enregistré « [object Object] » | Corps validé : 400 `INVALID_SUBSCRIPTION_UPDATE` (fr/en/ar) | PASS ; abonnement remis à l'état initial |
| Abonnements (API) | Réactiver un abonnement dont la période est terminée | TESTED_FAIL (P2) | 200 « Mis à jour » alors que la copropriété restait expirée, en lecture seule | 409 `SUBSCRIPTION_PERIOD_OVER` : enregistrer le paiement de la facture ; aucune prolongation gratuite inventée | PASS (API) ; message à l'écran non vérifié |
| Abonnement suspendu | Trésorier : écriture, lecture, bandeau | TESTED_FAIL (P2) | API correcte (402, lecture possible), mais bandeau réservé au syndic : les autres rôles l'apprenaient par une erreur | Bandeau « consultation seule » pour tous les rôles, sans bouton Renouveler hors syndic ; texte syndic « expiré ou suspendu » | PASS (émulateur, ar) ; disparaît après réactivation |
| Écran Abonnements | Compteurs, dates, fenêtre Gérer | TESTED_FAIL (P3) | Dates « 09 nov. 2027 » en arabe ; « Réactiver » proposé sur un abonnement actif | Dates dans la langue du lecteur ; action identique au statut masquée | PASS (émulateur) |
| Statut copropriété (API) | Suspendre sans motif, motif d'espaces, syndic, même statut | TESTED_PASS / P3 | Contrôles corrects ; message « Passage active → active impossible » (statuts bruts) | Phrases fixes traduites (fr/ar vérifiés) | PASS |
| Copropriété suspendue | Trésorier : écriture, bandeau | TESTED_PASS | 423 en écriture ; bandeau affiché puis absent une fois réactivée | — | PASS (émulateur) |
| Notifications | « Nouveau document généré » en arabe | TESTED_FAIL (P3) | Catégorie brute « attestation » | Libellés des 6 catégories de génération | PASS (« شهادة » à l'écran) |

**Non testé :**
- Suspendre une société de syndic : aucune route ni aucun écran ne le permet (statut présent seulement dans les données).
- Statut d'une copropriété : testé par l'API pour le super admin. Rectificatif (29 novembre) : l'écran Portefeuille de l'administrateur de société appelle bien cette route (ma recherche l'avait manquée) ; testé à l'écran au cycle 5.p.
- iOS ; appareil physique.

**Données de test :** l'abonnement et la copropriété Yasmine Souissi 21 ont été suspendus puis réactivés, revenus à leur état initial. Seuls la date du dernier changement de statut et le journal d'audit gardent la trace du test.

**Tests :** `emulator-pass3` 136/136 (7 contrôles ajoutés) ; `acceptance-subscriptions` 23/23, `subscriptions-access` 31/31, `condominiums` 62/62. Régression complète : 58/59 suites, 4 265/4 266 contrôles (seul `election-audit` S7 échoue, décision en attente).

### 5.p 29 novembre : administrateur de société de syndic — portefeuille, statuts, affectations

Émulateur Android uniquement (interface en arabe). Comptes de test : `othmane.saidi.1105` (administrateur d'« Al Amane Syndic »), `meryem.ziani.1867` (équipe de la société). Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Portefeuille (API + écran) | Totaux et ligne d'Achakar 17 recoupés en base | TESTED_PASS | Reste dû 139 375,43 = somme des 5 lignes ; 176 copropriétaires ; Achakar 17 : 9 appels en retard, 8 421,85 | — | — |
| Portefeuille (écran) | Ligne de copropriété | TESTED_FAIL (P3) | « 1 المباني », « 1 immeubles » | Format « libellé : nombre » dans toutes les langues | PASS (émulateur) |
| Changer le statut (écran) | Motif vide, suspendre, réactiver Achakar 17 | TESTED_FAIL (P3) → PASS | Fonctionne ; libellé arabe « motif obligatoire » même pour réactiver ; 3 textes ar/es tronqués | Libellés arabe et espagnol complétés | PASS ; copropriété revenue à l'état initial |
| Affectations (écran) | Email invalide ; affecter Meryem secrétaire puis retirer l'accès | TESTED_PASS | Message arabe ; affectation visible ; après retrait, sa session ouverte est refusée (401 `SESSION_CONTEXT_REVOKED`) | — | — |
| Détails (écran) | Impayés et incidents d'Achakar 17 | TESTED_PASS | 10 impayés = 8 421,85 ; 13 incidents | — | — |
| Travailler dans une copropriété | Bascule vers Dar Essalam El Alia 41 puis retour | TESTED_PASS | Abonnement échu : bandeau du syndic « expiré ou suspendu » + Renouveler, comme prévu | — | — |
| Équipe de la société (API) | Email invalide, rôle inconnu, compte inconnu, doublon, retrait du dernier administrateur ; accès équipe, autre société, locataire | TESTED_PASS | 400/400/404/409/409 ; 403 ; 404 ; 404 | — | — |
| Création de copropriété (API) | Adresse vide, devise invalide, mois 13, équipe, nom en double (casse et espaces) | TESTED_PASS | 400/400/400/403/409 | — | — |
| Périmètre de l'équipe (API) | Portefeuille de Meryem | TESTED_PASS | 2 copropriétés affectées seulement ; Achakar 17 refusée après retrait | — | — |

**Identifié mais non corrigé :**
- Le trésorier s'appelle « أمين المال » dans les affectations et « أمين الصندوق » à l'accueil (P3, vocabulaire à harmoniser).
- Le refus du motif vide répète le libellé « السبب (إلزامي) » au lieu d'une phrase d'erreur (P3).

**Question métier (non tranchée) :** une copropriété peut avoir deux secrétaires (un dans l'équipe de base, un autre par affectation). Aucune règle ne l'interdit aujourd'hui.

**Non testé :**
- Équipe de la société : aucun écran mobile, testée par l'API seulement.
- iOS ; appareil physique.

**Incident de test :** un nom mal encodé par mon terminal a créé par erreur un brouillon « R�sidence Al Manar Achakar 17 » dans la société de test. Il a été archivé par la route normale avec un motif ; rien n'a été supprimé. L'affectation de Meryem a été retirée, et Achakar 17 a été suspendue puis réactivée.

**Tests :** `emulator-pass3` 139/139 (3 contrôles ajoutés) ; `condominiums` 62/62. Régression complète : 58/59 suites, 4 269/4 270 contrôles (seul `election-audit` S7 échoue, décision en attente).

### 5.q 29 novembre : syndic — prestataires et contrats

Il n'existe pas de compte prestataire : les fiches et les contrats sont gérés par le syndic (`asmae.ziani.1464`, Al Manar Narjiss 22). Émulateur Android uniquement (interface en arabe). Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Prestataires (API) | Modifier : nom vide, statut « banni », email invalide, justificatif retiré, objet | TESTED_FAIL (P1) | Tout était enregistré tel quel | Corps validé comme à la création (400, messages fr/en/ar, champ inconnu refusé) | PASS ; fiche restaurée à l'identique |
| Contrats (API) | Modifier : fin avant début, montant négatif, « pas une date », PDF retiré, reconduction « oui » ; créer avec fin avant début | TESTED_FAIL (P1) | Tout était enregistré | Mêmes règles qu'à la création ; dates contrôlées à la création et à la modification | PASS ; contrat restauré à l'identique |
| Renouvellement (API) | Date libre, date avant ou égale à la fin actuelle ; second renouvellement | TESTED_FAIL (P2) | Date non contrôlée ; un contrat déjà renouvelé pouvait l'être encore (deux successeurs) | Date réelle après la fin actuelle ; 409 si déjà renouvelé | PASS pour les dates ; double renouvellement corrigé, non vérifié par un cas réel |
| Nouveau contrat (écran) | Choisir l'immeuble | TESTED_FAIL (P2) | Champ « ID Bâtiment » : il fallait taper un identifiant technique | Choix parmi les immeubles, l'unique présélectionné | PASS (émulateur) |
| Nouveau contrat (écran) | Joindre le PDF | TESTED_FAIL (P1, Expo Go Android) | PDF jamais joint : lecture refusée (« Missing 'READ' permission ») sur la copie en cache, erreur non interceptée, le formulaire disait seulement « champs obligatoires » | Sur Android, l'URI du sélecteur est gardée (sans copie) ; l'échec est affiché | PASS : PDF joint, nom affiché ; refus serveur des dates affiché en arabe ; aucun contrat créé |
| Liste et fiche (écran) | Compteur, statut, type, carte de contrat | TESTED_FAIL (P3) | « 0 عقود » ne comptait que les actifs ; suspendu affiché « inactif » ; menuiserie et sécurité affichés « autre » (53 prestataires) ; inactif affiché « suspendu » dans la liste ; « MAD/mois » et date brute en arabe | Libellés corrigés et traduits | PASS (émulateur) |

**Corrigé mais non vérifié :**
- L'envoi de fichiers par le sélecteur concerne aussi les factures, la trésorerie, la messagerie et la bibliothèque : même correction, non retestée écran par écran.
- Le comportement dans une application compilée et sur iOS n'est pas vérifié (iOS garde la copie en cache).

**Question métier :** peut-on renouveler un contrat résilié ? Rien ne l'interdit aujourd'hui.

**Données de test :** Plomberie Bouzidi Services et son contrat ont été restaurés à l'identique. Un PDF de test (`contrat-test.pdf`) reste dans le dossier `Download` de l'émulateur, et sa copie envoyée reste dans le stockage de test (aucun contrat ne la référence).

**Tests :** `emulator-pass3` 147/147 (8 contrôles ajoutés). Régression complète : 58/59 suites, 4 278/4 279 contrôles (seul `election-audit` S7 échoue, décision en attente).

### 5.r 29 novembre (midi) : envois de fichiers sur les autres écrans, factures, profil

Comptes : syndic `asmae.ziani.1464` et copropriétaire `tarik.saidi.1476` (Al Manar Narjiss 22). Émulateur Android uniquement, interface en arabe, Expo Go. Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

L'émulateur était figé depuis la veille (horloge interne bloquée, `adb reboot` sans effet). Il a été fermé puis relancé à froid en rendu logiciel ; ses données sont conservées.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Trésorerie › dépense | Joindre une facture PDF puis enregistrer en brouillon | PASS | — | — | Fichier relu par l'API : 769 octets, identique à l'original |
| Trésorerie › dépenses | Annuler une dépense saisie par erreur | TESTED_FAIL (P2) | Aucune action sur mobile alors que l'API le permet | Bouton « Annuler » avec motif (brouillon, soumise, approuvée) ; motif vide refusé | PASS : DEP-2026-0012 annulée avec motif |
| Trésorerie › dépenses | Catégorie d'une dépense | TESTED_FAIL (P3) | « securite » affichée en code brut | Libellé ajouté (Sécurité / الأمن) | PASS |
| Messagerie | Envoyer un PDF | PASS (envoi) / TESTED_FAIL (P3, affichage) | La bulle ne montrait ni le nom du fichier ni « ouvrir » (colonne de largeur nulle) | Largeur de la colonne corrigée | PASS : nom et « فتح » visibles ; lien avec jeton 200, sans jeton 401 |
| Bibliothèque | Choisir un PDF, attendre 30 s, enregistrer | PASS | — | — | Document créé puis archivé avec motif |
| Bibliothèque | Taille du fichier | TESTED_FAIL (P3) | « 1 Ko » en interface arabe (la liste disait « ك.ب ») | Unités selon la langue | PASS |
| Devis et factures › fiche | Justificatif PDF | TESTED_FAIL (P2) | Affiché comme une image : case grise vide | PDF : carte « ouvrir » avec lien signé ; image : aperçu avec jeton | PASS (lien 200) |
| Devis et factures | Total « en attente » | TESTED_FAIL (P2) | 0 MAD alors qu'une facture de 13 930 MAD est en attente (statut `pending` ignoré) | Tous les statuts impayés comptés | PASS : 13 930 MAD |
| Devis et factures › ajout | Justificatif enregistré | TESTED_FAIL (P2) | Adresse complète de l'API du téléphone enregistrée (lien cassé sur tout autre environnement) | Chemin de stockage `/objects/…` enregistré | PASS (FAC-2026-F7DB5BB3) |
| Devis et factures › ajout | Consigne du justificatif | TESTED_FAIL (P3) | « JPEG, PNG, max 10 Mo » alors que le PDF est accepté et la limite réelle est 50 Mo | Consigne alignée sur la règle appliquée | PASS |
| Devis et factures › fiche | Annuler un brouillon créé par erreur | TESTED_FAIL (P2) | Aucune action possible | Bouton « Annuler le brouillon » avec confirmation, brouillons seulement | PASS : FAC-2026-D07FD3CB annulée |
| Fiches du bas d'écran (67 écrans) | Position de la fiche | TESTED_FAIL (P3) | Fiche collée en haut avec une bande grise dessous | Défilement « sensible au clavier » en mode « layout » (l'autre mode enveloppait la fiche dans une vue qui remplissait l'écran) | PASS : fiche ancrée en bas, champ visible au-dessus du clavier ; écran de connexion vérifié |
| Libellés arabes courts (toute l'application) | Libellés de deux mots | TESTED_FAIL (P3) | Coupés au premier mot (« في » pour « في انتظار », « قيد » pour « قيد الانتظار », « عرض » pour « عرض سعر ») : Android mesure avec Inter puis dessine avec une police plus large | Espaces insécables dans les libellés arabes de 24 caractères au plus (Android) ; mêmes réglages dans les factures | PASS (factures, profil). Les tables de libellés propres à certains écrans ne passent pas par cette règle |
| Réclamations (copropriétaire) | Signaler un problème avec une photo de la galerie | PASS | — | — | RCL-2026-000023 et sa photo enregistrées |
| Charges › déclarer un paiement | Preuve de paiement en PDF | TESTED_FAIL (P1) | Échec avec un message technique en anglais (« Call to function 'FileSystemFile.bytes' has been rejected ») : même cause que les contrats (copie en cache) | URI du sélecteur gardée sur Android ; message traduit si le fichier est illisible | PASS : déclaration de 1 MAD enregistrée avec sa preuve, puis refusée par le syndic |
| Profil | Changer la photo | PASS | — | — | — |
| Profil | « Membre depuis » | TESTED_FAIL (P3) | Date brute 2024-07-21 | Date selon la langue | PASS : « 21 يوليوز 2024 » |
| Profil | Retirer sa photo | TESTED_FAIL (P3) | Impossible (l'API refusait une valeur vide) | API : `avatar: null` accepté ; appli : « Changer » ou « Retirer » | PASS : avatar remis à vide (état d'origine) |

| Prestataire › contrats | Contrat expiré | TESTED_FAIL (P3) | Il proposait encore « résilier », et l'API acceptait de résilier un contrat expiré ou déjà résilié | API : 409 `CONTRACT_ALREADY_ENDED` (fr/en/ar) ; bouton masqué | PASS : refus en arabe, statut inchangé |
| Prestataire › contrats | Date de fin | TESTED_FAIL (P3) | Intitulée « تاريخ الاستحقاق » (échéance) | « تاريخ الانتهاء » | PASS |
| Travaux | Consulter rapport, photos et facture avant de valider | TESTED_FAIL (P2) | Aucun moyen de les ouvrir : le syndic validait à l'aveugle (la validation crée la dépense) | Liens Rapport / Photo / Facture et montant sur la carte | PASS : rapport ouvert (200, PDF) |
| Montants (toute l'application) | Unité en arabe | TESTED_FAIL (P3) | « MAD » sur certains écrans, « د.م. » ailleurs | « د.م. » en arabe | PASS (travaux) |
| Élections | Photo du candidat | TESTED_FAIL (P3, code) | Affichée depuis le chemin privé brut : cercle vide | Passage par le jeton | Corrigé mais non vérifié : aucune élection ouverte aux candidatures hors données réservées à `election-audit` |
| Création de copropriété | Logo sur l'écran de réussite | TESTED_FAIL (P3, code) | Même chemin privé brut | Passage par le jeton | Corrigé mais non vérifié (création non rejouée) |
| Assemblée générale | Compte à rebours | TESTED_FAIL (P3) | « J-22 » en interface arabe | « بعد 22 يوم » (et en, es) | PASS |
| Assemblée générale › détail | Titre de l'en-tête | TESTED_FAIL (P3) | Coupé en hauteur (`flex: 1` dans une colonne) | Style corrigé | PASS |
| Documents | Liste vide | PASS | 0 affiché : les 7 documents générés sont dans la corbeille depuis le nettoyage des tests précédents | — | — |
| Balayage (32 écrans, syndic) | Textes bruts : undefined, NaN, null, clés, dates invalides | PASS | Aucun ; le détail d'un membre ouvert sans identifiant n'affiche que « خطأ » (non accessible normalement) | — | — |
| Transparence financière | Carte d'une dépense contestée | TESTED_FAIL (P3) | La note d'avis consultatif passait sous les boutons de vote | Note sur sa ligne, boutons dessous | PASS |
| Transparence financière | Boutons voter / contester | TESTED_FAIL (P3) | Montrés à l'équipe du syndic alors que l'API les réserve aux copropriétaires (refus 403) | Réservés au rôle copropriétaire | PASS pour le syndic ; vue copropriétaire non revérifiée à l'écran |

**Questions métier ajoutées :**
- Transparence financière : l'écran dit que le syndic clôt la contestation, mais aucune route ne le permet (le statut « résolu » est inatteignable). Comment une contestation doit-elle se clore ?
- Un copropriétaire voit le détail des prestataires de son immeuble : ICE, RC, montants et PDF des contrats, factures des travaux. Le locataire n'y a pas accès (403). Ce niveau de transparence est-il voulu ?
- « Démarrer l'AG » est proposé 22 jours avant la date prévue : faut-il l'interdire avant le jour de l'assemblée ?

**Identifié mais non corrigé :**
- Les nouvelles factures reçoivent une référence aléatoire (FAC-2026-F7DB5BB3) alors que les factures existantes sont numérotées dans l'ordre (FAC-2026-0002). Je ne change pas la numérotation sans votre décision : une règle de numérotation continue peut être une obligation comptable, que je ne veux pas supposer.
- Une facture « en attente » dont l'échéance est dépassée (FAC-2025-0004, échéance 15 octobre 2025) n'est pas comptée en retard. C'est le statut enregistré qui compte ; changer cela est une règle métier.
- Juste après le refus d'une déclaration de paiement, l'appel de fonds est passé à « rejeté » ; il est ensuite revenu de lui-même à « en retard » (recalcul du serveur). Aucune correction nécessaire, constat noté.
- Un contrat expiré (« منتهي ») propose encore « résilier ».
- Le fournisseur de DEP-2026-0008 est enregistré corrompu (« S�curit� Kabbaj Maroc »), une ancienne saisie de test faite avec curl ; la dépense est annulée.

**Corrigé mais non vérifié :** la règle des libellés courts n'a été vérifiée à l'écran que sur les factures et le profil ; le mode « layout » a été vérifié sur deux fiches (factures) et l'écran de connexion, pas sur les 67 écrans.

**Non testé :** appareil photo (l'émulateur n'a pas de caméra réelle) ; photo dans les élections, le parking et les travaux ; application compilée ; iOS.

**Données de test :** brouillons et pièces créés pendant les tests, tous dans la base de test : DEP-2026-0012 annulée ; document de bibliothèque archivé ; FAC-2026-F7DB5BB3 et FAC-2026-D07FD3CB annulées ; RCL-2026-000023 reste ouverte ; déclaration de 1 MAD refusée (appel 2026-Q3 du lot A403, revenu à « en retard ») ; message PDF dans la conversation Asmae–Tarik ; avatar de Tarik remis à vide. Les fichiers envoyés restent dans le stockage de test.

**Tests :** `emulator-pass3` 176/176 (29 contrôles ajoutés, dont 4 appels réels à l'API : profil et résiliation). Régression complète : 58/59 suites, 4 305/4 306 contrôles (seul `election-audit` S7 échoue, décision en attente).

### 5.s 5 décembre : transparence (copropriétaire), marché, reçus, sinistres, idées, locataire

Comptes : copropriétaire `tarik.saidi.1476`, locataire `karim.ouahbi.1486`, syndic `asmae.ziani.1464` (API). Émulateur Android uniquement, interface en arabe, Expo Go. L'émulateur, l'API de test et Metro étaient arrêtés depuis la session précédente : relancés, données conservées. Chaque test est inscrit avec son heure dans `reports/emulator-test-log.md`.

| Domaine | Scénario | Résultat | Problème | Correction | Retest |
|---|---|---|---|---|---|
| Transparence (copropriétaire) | Boutons de vote | PASS | — | — | Retest de la correction du cycle 5.r : visibles pour le copropriétaire |
| Transparence (copropriétaire) | Redonner le même avis | TESTED_FAIL (P3) | Message « impossible de charger les justificatifs » ; l'avis déjà donné n'était pas signalé ; « Vous avez déjà voté » non traduit | Bouton « رأيك : … » désactivé ; raison du serveur affichée ; messages traduits | PASS (API en arabe vérifiée) |
| Transparence | Libellés | TESTED_FAIL (P3) | « بواسطة الطاعن » maladroit ; montant « MAD » | « اعترض عليه » ; « د.م. » | PASS |
| Marché › fiche, panier, commandes, boutique | Unité monétaire | TESTED_FAIL (P3) | « 5.890 MAD » en arabe (la liste disait « د.م. ») ; « MAD/j » | Utilitaire commun `currencyUnit` / `perDayUnit` | PASS (fiche produit) |
| Marché | Réserver puis annuler | PASS | — | — | Aucun produit resté réservé |
| Commandes / support | Titres | TESTED_FAIL (P3) | Deux écrans différents intitulés « طلباتي » | « مشترياتي » (commandes) et « طلبات الدعم » (support) | PASS |
| Historique des paiements | Ouvrir un reçu | TESTED_FAIL (P2) | Page blanche : le lien renvoie bien le PDF (pièce jointe) mais le navigateur n'affichait rien | Reçu ouvert dans le lecteur PDF intégré | PASS : REC-2026-000072 affiché |
| Sinistres (API) | Type inconnu, description d'espaces, date future, montant négatif, urgence inconnue, photo locale | TESTED_FAIL (P2) | Tout était accepté | Validation, 400 `INVALID_SINISTRE` (fr/en/ar) ; valeurs anciennes encore acceptées | PASS : 6 refus en arabe, rien créé |
| Sinistres (écran) | Déclaration valide puis date future | PASS / TESTED_FAIL (P3) | Le refus s'affichait « impossible d'enregistrer » sans raison | Raison du serveur affichée | PASS |
| Idées (API) | Titre non textuel, catégorie inconnue, date limite illisible ou passée, longueurs | TESTED_FAIL (P3) | Accepté, et un titre non textuel provoquait une erreur 500 | Validation, 400 `INVALID_IDEA` traduit | PASS |
| Fonds de réserve (API) | Seuil « abc », 999999, 0 | TESTED_FAIL (P3) | Valeur utilisée telle quelle (une valeur énorme crée une alerte pour chaque budget à chaque appel) | Seuil de 1 à 24 mois | PASS |
| Locataire | Balayage de 13 écrans | PASS | Aucun texte brut ; les écrans du propriétaire renvoient à l'accueil ; il ne voit que ses sinistres | — | — |
| Locataire › mon bail | Titre, type, montants | TESTED_FAIL (P3) | « عقد إيجاري & الإيجار », « appartement » brut, « MAD », « غير متوفر MAD » | « عقد إيجاري », « شقة », « د.م. », libellé seul si absent | PASS |
| États des lieux | Écran | Fonctionnalité absente | L'écran indique que les états des lieux numériques ne sont pas encore disponibles | — | — |

| « MAD » sur 14 autres écrans | Unité et format en arabe | TESTED_FAIL (P3) | « MAD » en dur ; relevés et recouvrement toujours au format français ; calendrier « Échéance: date brute — n MAD » ; abonnement « MAD/mois » | Unité et format selon la langue ; ligne du calendrier traduite | PASS sur 4 écrans (tableau de bord financier 6×, statistiques 2×) ; les autres non revus à l'écran |
| Fonds de réserve › alerte | Texte et nombre d'alertes | TESTED_FAIL (P3) | Alerte en dur en français ; un appel créait une alerte par budget (passés, brouillon, clôturé, futur) : 4 pour une résidence | Modèle traduit `reserve.low` (sans push ajouté) ; seul le budget en vigueur de chaque immeuble | PASS : 1 alerte, relue en arabe |
| Sinistres (écran) | Date future, montant 0 | TESTED_FAIL (P3) | L'écran acceptait une date future et un montant de 0 (refusés par le serveur) | Mêmes règles côté téléphone, message précis | PASS : refus immédiat, rien créé |

**Régression trouvée et corrigée pendant le cycle :** `i18n-test` a détecté une clé de traduction inexistante (`receipt`) introduite dans les reçus ; remplacée par la clé existante.

**Identifié mais non corrigé :**
- Le contrôle du fonds de réserve crée une nouvelle alerte à chaque appel, même identique à la précédente.
- Les montants de secours (quand le format de la langue échoue) écrivent encore « MAD ».
- Le formulaire de sinistre fait taper la date en texte libre (AAAA-MM-JJ) ; le serveur la contrôle maintenant.
- Sur un reçu, la date est celle de la validation, alors que l'historique affiche la date de déclaration : ce n'est pas une erreur, mais les deux peuvent différer d'un jour.

**Questions métier :**
- Un bail dont la fin est passée (2 octobre 2026) reste affiché « actif ». Faut-il le marquer échu, ou existe-t-il une reconduction tacite ?

**Non testé :** téléchargement d'un reçu dans le navigateur en HTTPS (impossible en local HTTP) ; iOS ; application compilée.

**Données de test :** sinistre « QA test fuite au plafond du garage » (1 500 MAD) créé au nom de Tarik et laissé ouvert ; réservation du vélo annulée ; avis de Tarik inchangé (« justifiée »).

**Tests :** `emulator-pass3` 197/197 (21 contrôles ajoutés, dont 8 appels réels à l'API ; l'un crée une alerte de fonds de réserve dans la base de test à chaque exécution). Régression complète : 58/59 suites, 4 324/4 325 contrôles (seul `election-audit` S7, décision en attente).
