# MIZAN — Checklist de mise en production (6 décembre 2026)

**Rien n'a été déployé ni publié.** Cette liste prépare la mise en production ; chaque étape marquée « autorisation » attend votre accord explicite.

**Légende :**
- **FAIT :** vérifié dans le dépôt ou par un test ;
- **À FAIRE :** action technique identifiée ;
- **BLOQUÉ :** dépend d'une information ou d'un accès que vous seul pouvez fournir ;
- **DÉCISION :** voir `reports/business-decisions-required.md`.

## 1. Environnements

| Point | État | Détail |
|---|---|---|
| Séparation développement, test et production | PARTIEL | Local : base de travail sur 5055, base de test `syndycat_test` sur 5056, faux SMTP sur 5057. **Aucun environnement de recette distant ni de production n'existe** |
| Garde-fous du test | FAIT | Le profil de limites de requêtes « test » n'est accepté que sur `syndycat_test` en local. `EMAIL_SINK` refusé hors boucle locale et en production. `OUTBOUND_DELIVERY=off` sur les API de test. Le test de charge et la vérification de restauration refusent toute cible distante |
| API de production en HTTPS | BLOQUÉ | Hébergeur et domaine à choisir ; `release-check` : « aucune adresse d'API de production » |
| Variables obligatoires en production | À FAIRE | `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (au moins 32 caractères, sinon refus de démarrer), `ALLOWED_ORIGINS` (sinon refus de démarrer), `REDIS_URL`, SMTP, stockage, Stripe. À placer dans le gestionnaire de secrets de l'hébergeur |
| `trust proxy` | À FAIRE | Valeur 1 : correct derrière exactement un proxy. À ajuster selon l'hébergement |

## 2. Base de données

| Point | État | Détail |
|---|---|---|
| Migrations | À FAIRE (autorisation) | 23 migrations (`lib/db/drizzle/0000` à `0022`). La 0022 (`partners.status`) est additive, avec une valeur par défaut, et réversible. La faire précéder d'une sauvegarde |
| Sauvegardes planifiées | À FAIRE | Quotidiennes et à chaque déploiement : `pg_dump -Fc` ou la sauvegarde gérée de l'hébergeur, chiffrées, conservées hors du serveur |
| Restauration testée | PARTIEL | `scripts/src/restore-check.ts` restaure une sauvegarde dans une base jetable et compare les tables et les nombres de lignes (en local). À rejouer sur une sauvegarde de production avant l'ouverture |
| Pool de connexions | À FAIRE | 10 par processus ; à dimensionner selon le nombre de processus et la limite de la base |
| Données de démonstration | DÉCISION | 4 anciennes lignes de démonstration incohérentes (adf_1, adf_6, adf_7, adf_10) dans la base de travail. Ne pas importer de données générées en production |

## 3. Services externes

| Service | État | Détail |
|---|---|---|
| E-mail transactionnel | BLOQUÉ (décision 7) | Fournisseur à choisir ; domaine d'envoi avec SPF, DKIM et DMARC ; révoquer le mot de passe Gmail présent dans `.env` local |
| SMS (code d'inscription) | BLOQUÉ | Jamais essayé en réel ; fournisseur et crédits à confirmer |
| Paiement en ligne (Stripe) | BLOQUÉ (autorisation) | Code présent, jamais exécuté. Étapes : clés de test, webhook de test, parcours complet en mode test, puis clés réelles |
| Notifications push | BLOQUÉ | Indisponibles dans Expo Go : build de développement et téléphone réel nécessaires. Clés Firebase à restreindre dans la console Google |
| Stockage des fichiers | À FAIRE | Compartiment de production privé ; seul le serveur y accède ; liens temporaires de 5 minutes déjà en place |

## 4. Sécurité

Détail : `reports/security-audit.md`.

| Point | État |
|---|---|
| Aucun secret suivi par Git | FAIT (`release-check`) |
| CORS strict en production | FAIT (refus de démarrer sans liste) |
| Mots de passe bcrypt coût 12 ; jetons de rafraîchissement hachés | FAIT |
| Isolation entre copropriétés | FAIT (suites automatiques et essais du 6 décembre) |
| Dépendances : `qs` corrigé ; `zod` 4 à planifier ; outils Expo à mettre à jour | PARTIEL |
| Limite de requêtes par compte (CGNAT) | DÉCISION 10 |
| Test d'intrusion externe | À FAIRE après la mise en place de la recette distante |

## 5. Supervision et exploitation

| Point | État | Détail |
|---|---|---|
| Sonde de disponibilité | FAIT | `/readyz` vérifie la base (503 sinon) ; `/healthz` ne vérifie que le processus |
| Journaux | PARTIEL | JSON en production (pino), en-têtes d'autorisation masqués. Rétention et centralisation à définir |
| Suivi des erreurs | À FAIRE | Aucun outil branché (Sentry ou équivalent) |
| Plusieurs processus | À FAIRE | Un processus plafonne vers 200 req/s sur le poste de développement (`reports/performance-audit.md`) |
| Retour arrière | À FAIRE | Garder la build précédente de l'API. Les migrations sont additives ; chaque fichier indique sa commande d'annulation. Côté mobile, une version publiée ne se retire pas : prévoir un déploiement progressif sur Play |

## 6. Application Android (Google Play)

| Point | État | Détail |
|---|---|---|
| Identifiant | FAIT | `com.syndycatglobalcps.app`, version 2.0.0, versionCode 1 |
| API visée | FAIT | targetSdk 36 (React Native d'Expo SDK 58). Google Play exige Android 16 (API 36) pour les nouvelles applications depuis le 31 août 2026 |
| Permissions | FAIT | Aucune permission inutile (`release-check`) |
| Sauvegarde automatique Android | FAIT | Coupée |
| Projet EAS | BLOQUÉ | À créer avec le compte Expo du propriétaire |
| Clé de signature | BLOQUÉ | Signature d'application Google Play ; ne jamais mettre la clé dans le dépôt |
| Compte de service de publication | BLOQUÉ | `eas.json` attend `./google-play-service-account.json`, absent et ignoré par Git |
| Politique de confidentialité | BLOQUÉ | `EXPO_PUBLIC_LEGAL_ENTITY` et `EXPO_PUBLIC_PRIVACY_EMAIL` absents (la page afficherait « à compléter ») ; publier l'URL publique |
| Fiche Play (captures, description, section « Sécurité des données », classification) | À FAIRE | — |
| Essai sur téléphone réel avec un build de production | À FAIRE | Jamais fait |

## 7. Application iOS (App Store)

| Point | État | Détail |
|---|---|---|
| Identifiant, numéro de build | FAIT | `com.syndycatglobalcps.app`, build 1 |
| Textes d'autorisation | FAIT | fr, en, ar, es |
| SDK de compilation | BLOQUÉ | Depuis le 28 avril 2026, l'App Store exige Xcode 26 et le SDK iOS 26 ; pas de Mac disponible |
| Manifeste de confidentialité | À FAIRE | Raisons des API sensibles, y compris celles des bibliothèques tierces, exigées à l'envoi |
| Compte Apple Developer, certificats | BLOQUÉ | — |
| Essais iOS | BLOQUÉ | Liste prête dans `reports/pre-production-readiness.md` (15 branches iOS, 86 fenêtres `pageSheet`, push, appareil photo, RTL, Dynamic Island) |

## 8. Avant d'ouvrir aux clients

1. Décisions bloquantes 3, 4, 5, 7 et 12.
2. Recette distante en HTTPS, puis un APK `preview` sur un téléphone Android réel :
   - connexion, inscription et réinitialisation avec un vrai fournisseur d'e-mail vers des adresses de test ;
   - paiement en mode test ;
   - réclamation, documents et notifications push.
3. iOS : simulateur puis iPhone.
4. Mesure de charge sur la recette distante.
5. Sauvegarde et restauration vérifiées sur l'environnement de production.
6. Régression complète au vert : `bash scripts/run-all-tests-testdb.sh`. Seule `election-audit` S7 échoue, en attente de la décision 11.
7. Votre autorisation explicite pour le déploiement et pour la publication sur chaque magasin.

## Sources des exigences des magasins (consultées le 6 décembre 2026)

- [Google Play — exigences de niveau d'API cible](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- [Android Developers — target SDK](https://developer.android.com/google/play/requirements/target-sdk)
- [Apple — Upcoming Requirements](https://developer.apple.com/support/upcoming-requirements/)
- [Apple — SDK minimum requirements](https://developer.apple.com/news/upcoming-requirements/?id=02032026a)
