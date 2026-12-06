# MIZAN — Décisions métier requises (6 décembre 2026)

**Statut :** toutes les décisions ci-dessous sont **PENDING**. Aucune règle n'a été modifiée sans votre validation.

Ce document reprend et met à jour `reports/business-decisions-pending.md` (8 novembre). L'état du code a été revérifié le 6 décembre :

- `middleware/auth.ts` : `requireFinanceAccess` autorise toujours le syndic et le trésorier seuls ;
- aucune colonne `cancel_at_period_end` dans la table des abonnements ;
- aucun contrôle `PLAN_LIMIT_REACHED` dans les routes de création ;
- `IDEA_YEARLY_LIMIT` toujours présent dans `ideas.routes.ts`.

Cadre juridique cité : loi 18-00 modifiée par la loi 106-12, et loi 09-08 pour les données personnelles. Quand ces textes ne tranchent pas, c'est indiqué ; aucune règle n'est inventée.

---

## Synthèse

| # | Sujet | Recommandation | Bloquant pour la production ? |
|---|---|---|---|
| 1 | Président : budget et appels de fonds | Budget en lecture ; appels de fonds en agrégats seulement | Non |
| 2 | Équipe : support, alertes juridiques, modèles | Resserrer le serveur au syndic, sauf les alertes juridiques | Non (incohérence sans fuite) |
| 3 | Annulation d'abonnement | Annulation à la fin de la période payée | **Oui** (conditions générales de vente) |
| 4 | Changement de formule | Prorata à la montée en gamme ; baisse à la fin de la période | **Oui** si la vente en ligne est ouverte |
| 5 | Limites des formules | Chiffres à fixer commercialement, contrôle côté serveur | **Oui** (sinon les formules ne diffèrent que par le prix) |
| 6 | Une idée par an | Une seule idée en attente à la fois | Non |
| 7 | SMTP de test | Garder le faux SMTP local pour la recette ; SMTP de production distinct | **Oui** : un fournisseur de production est à choisir |
| 8 | Unicité du président | Unicité imposée côté serveur | Non |
| 9 | Expiration des invitations | 7 jours, renvoi possible | Non, mais recommandé |
| 10 | Limite de requêtes par IP (CGNAT) | Limite par compte en plus de la limite par IP | Non |
| 11 | Élection de remplacement (`election-audit` S7) | À définir dans le règlement | Non |
| 12 | Numérotation des factures | Numérotation continue par copropriété et par année | **Oui** si les factures ont une valeur comptable |
| 13 | Lot à 0 tantième | Refuser, sauf parties privatives sans charges | Non |
| 14 | Bail échu affiché actif | Statut « échu », sauf reconduction tacite saisie | Non |
| 15 | Alerte de fonds de réserve répétée | Ne pas recréer une alerte encore non lue | Non |
| 16 | Démarrer une AG avant sa date | Interdire avant la date prévue | Non |
| 17 | Clôture d'une contestation (transparence) | Route de clôture réservée au syndic, avec motif | Non |
| 18 | Fiche prestataire visible des copropriétaires | Lecture du nom et du contrat, sans montants ni RIB | Non |
| 19 | Répertoire juridique : fiches de droit du travail | Retirer l'écran, ou le remplir de fiches de copropriété validées par un juriste | Non (écran sans lien), mais à trancher avant publication |
| 20 | Fonctionnalités des formules en une seule langue | Champs multilingues, ou textes fixés dans l'application | Non |

---

## Décision 1 — Droits du président en finances

**Situation actuelle :**

| Lecture | Rôles autorisés |
|---|---|
| Trésorerie, dépenses | syndic, trésorier, président, membre du conseil |
| Budget | syndic, trésorier (`requireFinanceAccess`) |
| Appels de fonds de toute la copropriété | super admin, syndic, trésorier |
| Ses propres appels de fonds | copropriétaire, président, secrétaire, membre du conseil (`PERSONAL_CHARGE_ROLES`, corrigé en novembre) |

**Problème :** le président voit le compte en banque et les dépenses, mais pas le budget voté en assemblée qui les explique. L'entrée de menu du budget lui a été retirée pour ne plus afficher d'erreur.

**Solution recommandée (C) :**
- budget en lecture pour le président et le conseil ;
- une vue agrégée des appels de fonds : total appelé, total encaissé, taux de recouvrement, sans détail nominatif.

**Autres possibilités :**
- A. Statu quo.
- B. Budget en lecture seulement.
- D. Appels de fonds nominatifs : expose la dette de chaque voisin (loi 09-08).

**Impact utilisateur :** le président et le conseil peuvent suivre l'exécution du budget.

**Impact base de données :** aucun.

**Impact API :**
- ouvrir `GET /budgets*` en lecture à `president` et `committee_member` ;
- nouvelle route `GET /appels/summary` (agrégats).

**Impact sécurité :** aucune donnée nominative nouvelle exposée avec l'option C.

**Tests nécessaires :** `acceptance-roles` (matrice mise à jour), `menu-guards`, un test d'écriture refusée pour le président.

---

## Décision 2 — Support plateforme, alertes juridiques, demandes de modèles

**Situation actuelle :** le serveur laisse toute l'équipe lire ces trois sources ; les écrans sont réservés au syndic.

**Problème :** le serveur est plus ouvert que l'interface. Ce n'est pas une fuite vers l'extérieur de la copropriété, mais la règle n'est écrite nulle part.

**Solution recommandée :**
- support plateforme et demandes de modèles : réservés au syndic côté serveur aussi (option C) ;
- alertes juridiques : lecture ouverte au président, au secrétaire et au conseil (option B).

**Autres possibilités :** A (statu quo) ; B pour les trois écrans.

**Impact utilisateur :** le conseil voit les alertes juridiques qui le concernent.

**Impact base de données :** aucun.

**Impact API :** contrôle de rôle des routes de `content` et de `documents.requests`.

**Impact sécurité :** réduit la surface de lecture.

**Tests nécessaires :** `acceptance-roles`, `menu-guards`, `rbac-regression`.

---

## Décision 3 — Annulation d'un abonnement

**Situation actuelle (vérifiée par `acceptance-subscriptions`) :** l'annulation passe le statut à `cancelled`. L'écriture est refusée immédiatement (402), même si la période en cours a été payée.

Le webhook Stripe (`integrations/stripe/stripeWebhook.ts`) lit déjà `cancel_at_period_end` côté Stripe. Ce champ n'existe pas dans la base MIZAN, et le parcours par virement ne le connaît pas.

**Problème :** un client qui annule perd immédiatement un service qu'il a payé. C'est contestable au regard des conditions générales de vente.

**Solution recommandée :**
- par défaut, l'annulation prend effet à la fin de la période payée ;
- la plateforme garde la possibilité d'une annulation immédiate, avec motif ;
- aucun renouvellement automatique tant que la décision 4 n'est pas prise.

**Autres possibilités :**
- annulation immédiate avec remboursement au prorata ;
- annulation immédiate sans remboursement (état actuel), à écrire dans les conditions générales.

**Impact utilisateur :** accès complet jusqu'à `current_period_end`, puis lecture seule. Les données restent consultables et exportables.

**Impact base de données :** migration additive d'une colonne (`cancel_at_period_end boolean default false`). Aucune donnée existante n'est modifiée.

**Impact API :**
- `PUT /subscriptions/:id` (annulation programmée) ;
- `isWritableSubscription` : un abonnement annulé reste inscriptible jusqu'à sa date de fin.

**Impact sécurité :** aucun.

**Tests nécessaires :** `acceptance-subscriptions` et `subscriptions-access` (annulation programmée, puis fin de période, puis 402).

---

## Décision 4 — Changement de formule

**Situation actuelle :** seule la plateforme change la formule. Le changement s'applique immédiatement, sans paiement ni prorata. La base ne dit pas si `price` est mensuel ; `yearly_price` existe à côté.

**Problème :** une montée en gamme gratuite ou une baisse remboursée ne sont pas tracées comme telles.

**Solution recommandée :**
- montée en gamme : prorata (différence × jours restants ÷ jours de la période), activée à la confirmation du paiement ;
- baisse de gamme : à la fin de la période, sans remboursement ;
- geste commercial : réservé à la plateforme, avec un motif obligatoire inscrit au journal d'audit.

**Autres possibilités :** changement immédiat sans prorata (état actuel), à écrire dans les conditions générales.

**Impact utilisateur :** le syndic peut demander une formule ; un paiement est créé si nécessaire.

**Impact base de données :** une colonne `scheduled_plan_id` (additive) et une facture de prorata dans la table existante.

**Impact API :** route de demande de changement ; calcul du prorata ; branchement sur le circuit de paiement existant (en attente, confirmé, refusé).

**Impact sécurité :** le syndic ne doit jamais pouvoir confirmer son propre paiement. Ce contrôle existe déjà et est testé.

**Tests nécessaires :** calcul du prorata (unitaire), parcours complet, double soumission.

**Préalable :** confirmer que `price` est un prix mensuel.

---

## Décision 5 — Limites des formules

**Situation actuelle :** les colonnes `max_buildings`, `max_lots`, `max_members`, `max_users`, `max_documents` et `max_storage_gb` sont vides pour les formules en base, et aucune route de création ne les applique. Le script `scripts/seed-plans.ts` contient des valeurs (10, 50, 200, 1 000 lots, puis illimité), mais elles ne sont pas en base de test.

**Problème :** les formules ne diffèrent que par le prix.

**Solution recommandée :** des chiffres à fixer commercialement, avec un contrôle unique côté serveur dans les routes de création (lot, immeuble, compte) : refus 402 `PLAN_LIMIT_REACHED` avec un message qui propose la formule supérieure. Après une baisse de gamme, rien n'est supprimé : les créations sont bloquées tant que le nombre dépasse la limite.

| Formule | Immeubles | Lots | Comptes | Source |
|---|---|---|---|---|
| Valeurs de `seed-plans.ts` | — | 10 / 50 / 200 / 1 000 / illimité | — | Script du dépôt, jamais appliqué |
| Proposition du 8 novembre | 1 / 5 / illimité | 50 / 250 / illimité | 75 / 400 / illimité | À valider |

**Autres possibilités :** pas de limite (formules différenciées par les fonctionnalités seulement).

**Impact utilisateur :** un syndic au plafond est invité à changer de formule.

**Impact base de données :** renseigner les colonnes existantes, sans migration.

**Impact API :** contrôle dans `lots`, `buildings` et `members`.

**Impact sécurité :** aucun.

**Tests nécessaires :** création à la limite, au-delà de la limite, après une baisse de gamme.

---

## Décision 6 — Une idée par personne et par an

**Situation actuelle :** `POST /ideas` refuse une deuxième idée non rejetée par personne et par copropriété dans l'année civile (409 `IDEA_YEARLY_LIMIT`). La raison est expliquée à l'écran.

**Problème :** une personne dont l'idée a été mise en œuvre en janvier ne peut plus rien proposer avant l'année suivante.

**Solution recommandée (B) :** une seule idée **en attente** à la fois.

**Autres possibilités :** A (maintien) ; C (3 idées par période glissante de 12 mois).

**Impact utilisateur :** les résidents actifs ne sont plus bloqués pendant un an.

**Impact base de données :** aucun.

**Impact API :** une condition dans `ideas.routes.ts`.

**Impact sécurité :** aucun ; le risque d'avalanche reste limité.

**Tests nécessaires :** deuxième idée pendant que la première est en attente (refus), puis après sa clôture (accepté).

---

## Décision 7 — SMTP de test et SMTP de production

**Situation actuelle :**
- recette : un faux serveur SMTP local (`scripts/src/mail-sink.ts`, 127.0.0.1:1025) range les messages dans `scripts/.seedgen/mail-sink/`, ignoré par Git, et ne relaie rien ;
- API de recette : `scripts/start-mail-sink-api.ps1`, port 5057 ;
- l'API de test habituelle (5056) tourne avec `OUTBOUND_DELIVERY=off` ;
- `.env` contient une configuration SMTP réelle (Gmail). Elle n'a pas été utilisée pendant les essais et ne doit pas l'être.

**Vérifié avec le faux SMTP (mission 3) :** inscription, mot de passe oublié, invitation.

**Problème :**
- un compte Gmail n'est pas adapté à la production : quotas, délivrabilité, absence de SPF, DKIM et DMARC sur le domaine ;
- aucun fournisseur de production n'est choisi.

**Solution recommandée :**
- recette : garder le faux SMTP local ;
- production : un fournisseur transactionnel (Brevo, Postmark, Amazon SES ou Mailgun), un domaine d'envoi vérifié, et des variables dans le gestionnaire de secrets de l'hébergeur, jamais dans le dépôt.

**Autres possibilités :** Mailpit ou smtp4dev pour la recette (interface web, Docker absent de cette machine).

**Impact utilisateur :** e-mails d'inscription, de réinitialisation et d'invitation reçus de façon fiable.

**Impact base de données :** aucun.

**Impact API :** aucun code ; seulement la configuration.

**Impact sécurité :**
- retirer le mot de passe d'application Gmail de `.env` une fois le fournisseur choisi ;
- révoquer ce mot de passe chez Google.

**Tests nécessaires :** `email-step-test`, `email-accounts-test`, `password-reset`, puis un essai réel vers une adresse de test contrôlée, avec votre autorisation.

---

## Décisions complémentaires

### 8. Plusieurs présidents
L'API accepte un deuxième président ; seul l'assistant de l'application l'évite. La loi prévoit un président du conseil syndical.

**Recommandation :** unicité côté serveur (409), avec un transfert explicite de la fonction.

### 9. Invitations sans expiration
Le mot de passe provisoire n'expire pas.

**Recommandation :** expiration après 7 jours et renvoi possible par le syndic.

### 10. Limite de requêtes par IP
500 requêtes par minute et par IP en production : des voisins derrière la même IP d'opérateur (CGNAT) peuvent se bloquer mutuellement. Les connexions sont déjà limitées par compte (10 en 15 minutes).

**Recommandation :** clé par utilisateur authentifié pour la limite générale, la limite par IP restant un plafond haut.

### 11. Élection de remplacement automatique
La seule suite en échec (`election-audit` S7) teste une fonction absente : élire un remplaçant après une démission. La règle n'est pas écrite dans `docs/architecture/GOVERNANCE_RULES.md`.

**À décider :** élection automatique, nomination par le conseil, ou rien. Le test restera en échec tant que la règle n'est pas fixée ; je ne le modifie pas.

### 12. Numérotation des factures
Les nouvelles factures reçoivent une référence aléatoire (FAC-2026-F7DB5BB3), alors que les anciennes sont continues (FAC-2026-0002).

**Recommandation :** numérotation continue par copropriété et par année, attribuée dans une transaction. À confirmer avec un comptable si l'obligation s'applique au syndic.

### 13. Lot à 0 tantième
Il est accepté aujourd'hui ; un tel lot ne paie aucune charge.

**Recommandation :** refus, sauf type de lot explicitement exempté.

### 14. Bail échu affiché actif
Le bail de Karim (fin le 2 octobre 2026) reste « actif ».

**À décider :** passage automatique à « échu », ou reconduction tacite saisie par le syndic.

### 15. Alerte de fonds de réserve répétée
Chaque contrôle crée une nouvelle alerte identique.

**Recommandation :** ne pas recréer une alerte si la précédente sur le même sujet n'est pas lue.

### 16. Démarrer une AG avant sa date
C'est possible aujourd'hui.

**Recommandation :** interdire avant la date de convocation prévue, sauf report explicite.

### 17. Clôture d'une contestation (transparence)
Aucune route ne permet de clore une contestation.

**Recommandation :** une route réservée au syndic, avec motif et journal d'audit.

### 18. Fiche prestataire et copropriétaires
**À décider :** ce que voit un copropriétaire. Recommandation : nom, objet et dates du contrat ; ni montants détaillés, ni RIB.

### 19. Répertoire juridique (écran `repertoire-juridique`)
Constaté le 6 décembre :
- les 6 fiches en base relèvent du droit du travail et du syndicalisme salarial : licenciement pour faute grave, congé de formation syndicale, CDD abusif, non-paiement du salaire, discrimination au travail, protection des représentants syndicaux ;
- elles viennent de l'ancien produit visé par MIZAN (syndicats professionnels), comme l'indique un commentaire de `cgu.tsx` ;
- les thèmes de l'écran sont du même domaine (congés, salaire, retraite) ;
- aucun menu ni lien n'y mène : l'écran n'est accessible que par une adresse directe.

**À décider :**
- retirer l'écran et la route ;
- ou le remplir de fiches de copropriété (loi 18-00), rédigées ou validées par un juriste.

Je ne supprime rien et je ne rédige aucun contenu juridique sans votre accord.

### 20. Fonctionnalités des formules d'abonnement
Les listes de fonctionnalités des formules sont du texte saisi en une seule langue, mêlant français et anglais (« Gestion des charges », « API access », « Audit logs »). Elles s'affichent telles quelles dans toutes les langues (écrans Abonnements et Formules).

**À décider :**
- des champs multilingues dans l'éditeur des formules (super admin) ;
- ou une liste fixe de fonctionnalités traduites dans l'application.
