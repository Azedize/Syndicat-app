# MIZAN — Audit de sécurité (6 décembre 2026)

**Périmètre :**
- l'API (`artifacts/api-server`) et l'application mobile (`artifacts/mobile`) ;
- la base de test `syndycat_test` ;
- aucun accès à une base ou un serveur de production.

**Preuves :**
- lecture du code au 6 décembre ;
- suites automatiques `security-probes` (30/30), `idor-scan`, `rbac-regression`, `acceptance-roles` (49/49) et `menu-guards` (112/112) ;
- essais manuels par l'API du 6 décembre ;
- `pnpm audit --prod`.

## Synthèse

| Domaine | État | Constat |
|---|---|---|
| Mots de passe | OK | bcrypt, coût 12 ; comparaison à temps constant, y compris pour un compte inexistant (`DUMMY_PASSWORD_HASH`) |
| Jetons d'accès | OK | JWT de 15 minutes, algorithme fixé ; secret obligatoire d'au moins 32 caractères, sinon refus de démarrer |
| Jetons de rafraîchissement | OK | 30 jours, stockés **hachés** en base, révoqués au changement de mot de passe |
| Révocation de session | OK | Compte désactivé, rôle retiré ou mot de passe changé ailleurs : refus dès la requête suivante (`password_changed_at`, `lib/access.ts`) |
| Stockage des jetons sur le téléphone | OK | `expo-secure-store` (trousseau iOS, Keystore Android) |
| Limitation des requêtes | À REVOIR | 10 connexions par compte et 60 requêtes d'identification par IP en 15 minutes, 500 requêtes par minute et par IP. Profil de test levé seulement sur `syndycat_test` en local. Risque CGNAT : décision 10 |
| CORS | OK | Liste d'origines obligatoire en production, sinon refus de démarrer |
| En-têtes | OK | `helmet` ; CSP désactivée, sans objet pour une API JSON |
| Injection SQL | OK | Drizzle paramétré partout. Le seul `sql.raw` (`lib/file-access.ts`) ne reçoit que des noms de colonnes constants, jamais une saisie |
| Validation des entrées | OK | zod sur les routes ; corps limité à 2 Mo ; contrôles métier ajoutés aux cycles 5.r et 5.s (sinistres, idées, seuils) |
| Fichiers | OK | Contrôle de la signature binaire (`lib/file-signature.ts`). Lecture autorisée selon l'enregistrement qui référence le fichier (`lib/file-access.ts`). Liens temporaires de 5 minutes. Un fichier qu'aucun enregistrement ne référence n'est lisible que par celui qui l'a envoyé |
| Isolation entre copropriétés | OK | 8 accès croisés par identifiant refusés le 6 décembre (détail ci-dessous) ; `idor-scan` et `security-probes` dans la régression |
| Droits par rôle | OK, avec décisions | Matrice vérifiée par `acceptance-roles`. Incohérences documentées : décisions 1 et 2 |
| Journal d'audit | OK | Lecture réservée au syndic et au président |
| Erreurs | OK | Message générique « Erreur serveur » ; la pile n'est jamais renvoyée. `/readyz` ne divulgue rien sur la base |
| Secrets dans Git | OK | `release-check` : aucun `.env`, aucune clé de signature, aucun compte de service suivi |
| Dépendances | À REVOIR | Voir plus bas |

## Accès croisés par identifiant (6 décembre)

Compte syndic de la résidence Al Manar Narjiss 22. Chaque requête vise une ressource d'une **autre** copropriété :

| Requête | Statut | Effet en base |
|---|---|---|
| `PUT /partners/:id/status` (route corrigée aujourd'hui) | 404 | Statut inchangé (`active`) |
| `GET /lots/:id` | 404 `LOT_NOT_FOUND` | — |
| `GET /appels/:id` | 404 | — |
| `GET /claims/:id` | 404 | — |
| `GET /documents/:id` | 404 | — |
| `GET /expenses/:id` | 404 | — |
| `PUT /expenses/:id` | 404 | Aucune modification |
| `GET /lots/:id` avec un compte copropriétaire | 404 | — |

Un copropriétaire qui tente de changer le statut d'un partenaire de sa propre copropriété reçoit 403.

## Dépendances (`pnpm audit --prod`, 6 décembre)

**Avant correction :** 1 critique, 5 hautes, 15 modérées, 4 basses.
**Après correction :** 1 critique, 5 hautes, 11 modérées, 4 basses.

| Paquet | Gravité | Où | Traitement |
|---|---|---|---|
| `qs` < 6.16.1 (déni de service, contournement de la limite de tableaux) | Modérée | API, via Express (lecture des formulaires) | **CORRIGÉ** : override `qs: ^6.17.1` ; plus aucune alerte `qs` |
| `zod` < 4.6.6 (mémoire épuisée sur une collection surdimensionnée) | Haute | API | **OUVERT**. Le correctif impose zod 4, une migration majeure de toutes les validations. Risque atténué : corps de requête limité à 2 Mo. À planifier |
| `fast-xml-parser`, `uuid` | Modérée | API, via `@google-cloud/storage` | **OUVERT** : mettre à jour `@google-cloud/storage` et revérifier les envois |
| `cross-spawn` (critique), `ws`, `node-forge`, `glob`, `minimatch`, `terser` | Critique à modérée | Mobile, via `expo` → `@expo/cli` | **OUVERT, risque faible en exécution** : outils de compilation sur le poste du développeur, absents de l'application installée. À suivre avec la prochaine mise à jour d'Expo |

## Points à traiter avant la production

1. **Mot de passe d'application Gmail dans `.env` (local, non suivi par Git) :**
   - le remplacer par le fournisseur d'e-mail de production (décision 7) ;
   - puis révoquer ce mot de passe chez Google.
2. **Clés Firebase :** les restreindre dans la console Google (application Android, identifiant iOS).
3. **`trust proxy` vaut 1 :**
   - c'est correct derrière exactement un proxy inverse ;
   - avec un CDN en plus, l'IP lue serait celle du CDN et la limitation par IP deviendrait globale ;
   - à régler selon l'hébergement retenu.
4. **Limitation générale par compte authentifié :** décision 10.
5. **zod 4 :** migration à planifier (voir plus haut).
6. **Redis :** en production, définir `REDIS_URL` pour que les limites soient partagées entre plusieurs processus. Sans Redis, chaque processus compte de son côté.
7. **Secrets de production :** les placer dans le gestionnaire de secrets de l'hébergeur (`JWT_SECRET`, base, SMTP, Stripe), jamais dans le dépôt ni dans `eas.json`.

## Non vérifié

- Test d'intrusion externe, sur une API exposée en HTTPS.
- Configuration TLS de l'hébergeur : pas d'environnement de production.
- Stockage des fichiers en production (droits du compartiment Google Cloud Storage) : seul le stockage de test a été utilisé.
