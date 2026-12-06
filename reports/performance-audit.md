# MIZAN — Audit de performance (6 décembre 2026)

**Avertissement :** toutes les mesures viennent du poste de développement :
- 8 cœurs, Windows ;
- API locale sur le port 5056, base `syndycat_test` ;
- générateur de charge sur la même machine.

Ce ne sont **pas** des mesures de production. Le script `scripts/src/load-test.ts` refuse toute autre cible que l'API locale et `syndycat_test`.

## Ce qui a été mesuré

**Charge simulée :**
- 375 comptes réels de 51 copropriétés ;
- chacun enchaîne les 6 lectures d'une visite (profil, annonces, réunions, réclamations, appels de fonds, documents) sans pause ;
- 20 à 30 secondes par palier.

### 1. Latence unitaire, sans charge (5 appels par route, compte copropriétaire)

| Route | Moyenne | Transactions SQL par appel |
|---|---|---|
| `/auth/me` | 7 ms | 1 |
| `/announcements` | 7 ms | 2 |
| `/meetings` | 7 ms | 4 |
| `/claims` | 9 ms | 3 |
| `/appels-de-fonds` | 11 ms | 7 |
| `/documents?limit=20` | 12 ms | 6 |

Aucune route ne montre de requêtes N+1 : le nombre de transactions ne dépend pas du nombre de lignes renvoyées.

### 2. Débit sous charge

| Conditions | 50 utilisateurs | 100 utilisateurs | 300 utilisateurs | Erreurs |
|---|---|---|---|---|
| Émulateur Android et Metro actifs | 144 req/s, p95 478 ms | 146 req/s, p95 949 ms | 149 req/s, p95 2,8 s | 0 |
| Émulateur éteint, Metro actif | 381 req/s, p95 224 ms | 226 req/s, p95 904 ms | 213 req/s, p95 2,6 s | 0 |
| Pour mémoire, 8 novembre (`pre-production-readiness.md`) | — | 343 req/s, p95 467 ms | 373 req/s, p95 1,2 s | 0 |

**Lecture :**
- les résultats varient beaucoup selon ce qui tourne à côté ;
- l'émulateur en rendu logiciel occupe plusieurs cœurs, et le serveur Metro consommait à lui seul environ un cœur sans rien faire (constaté le 6 décembre) ;
- le débit ne sert donc pas d'indicateur de comparaison.

L'indicateur retenu est le **temps processeur de l'API par requête**. Il ne dépend pas de la charge des autres programmes.

### 3. Temps processeur par requête (même charge, 100 utilisateurs, Metro arrêté, port isolé 5098)

| Version | Série 1 | Série 2 | Moyenne |
|---|---|---|---|
| Avant correction (`auth.ts` committé) | 5,33 ms | 5,41 ms | 5,37 ms |
| Après correction | 4,97 ms | 5,08 ms | 5,03 ms (−6 %) |
| Après correction, journal limité aux avertissements (`LOG_LEVEL=warn`) | 4,57 ms | 4,56 ms | 4,57 ms |

À 5 ms par requête, un processus Node unique plafonne vers 200 requêtes par seconde.

## Profil processeur (API sous 100 utilisateurs)

| Poste | Part du temps actif | Traitement |
|---|---|---|
| Vérification du jeton | 14 % | **Corrigée.** Le jeton était vérifié deux fois par requête (`softAuth` global, puis `requireAuth` de la route), et la clé HMAC était reconstruite à chaque vérification. Clé construite une seule fois et résultat gardé pour la requête (`middleware/auth.ts`) |
| Journal de chaque requête (pino) | ≈ 10 % | En développement, il passe par `pino-pretty`. En production, il écrit du JSON brut, moins coûteux. Aucune modification |
| Vérification de session en base à chaque requête (statut, rôle, mot de passe changé) | Requête SQL la plus fréquente | Voulue pour la sécurité : la révocation s'applique dès la requête suivante. Un cache de quelques secondes réduirait ce coût, au prix d'un délai de révocation : à décider |
| Sérialisation JSON et traduction des erreurs | ≈ 10 % | Normal |

**PostgreSQL n'est pas le goulot :**
- pendant la charge, les requêtes actives attendent le client (`wait_event_type = Client`) ;
- au plus 12 à 22 connexions ;
- 0,5 cœur consommé par PostgreSQL.

## Capacité estimée

- Un usage réel compte environ une action toutes les 10 à 20 secondes par personne : 700 personnes connectées en même temps représentent 35 à 70 requêtes par seconde.
- Un seul processus en tient environ 200 sur cette machine.
- La marge est suffisante pour une première mise en production de taille modeste. Elle n'est pas mesurée sur le matériel de production.

## Recommandations (non appliquées : configuration de production)

1. **Plusieurs processus :**
   - PM2 en mode cluster, ou plusieurs instances derrière le répartiteur ;
   - avec `REDIS_URL` pour partager les limites de requêtes entre processus ;
   - c'est le levier principal, puisque le plafond actuel vient d'un seul fil d'exécution.
2. **Pool de connexions :** il est fixé à 10 par processus (`lib/db/src/index.ts`). À ajuster selon le nombre de processus et la limite de connexions de la base de production.
3. **Supervision :** pointer la sonde du répartiteur sur `/readyz`, ajouté le 6 décembre. `/healthz` ne vérifie pas la base.
4. **Mesure à refaire sur l'environnement de recette distant,** avant la production, avec le même script et une base de recette dédiée.

## Non mesuré

- Démarrage de l'application, mémoire et fluidité sur un téléphone réel : seulement émulateur et Expo Go, qui ne représentent pas un build de production.
- Réseau mobile réel (latence, pertes).
- Envois et téléchargements de gros fichiers sous charge.
- Écritures concurrentes à grande échelle. La double soumission d'un paiement a été vérifiée (un seul paiement créé), sans campagne de charge en écriture.
