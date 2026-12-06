# BLOCAGES — RAMASSEDEBRIS.CA

Signé Taktak — 2026-12-05. Chaque blocage nomme le geste attendu et la personne. Rien n'a été acheté ni envoyé à l'externe.

| # | Blocage | Pourquoi l'agent ne peut pas le lever | Geste attendu |
| --- | --- | --- | --- |
| B1 | Créer la base PostgreSQL et l'app sur Coolify | Aucun accès Coolify (jeton API ou session) dans cette session | Matt ou opérateur : suivre docs/COOLIFY.md §1–3, ou fournir un jeton Coolify via le coffre |
| B2 | Pointer `ramassedebris.ca` vers Coolify | Zone DNS non confirmée (bolonca ou Mochahost); domaine en Apache 403 | Matt : confirmer la zone et autoriser le changement |
| B3 | Identifiants SMTP d'envoi des alertes | Aucun SMTP fourni pour ce domaine | Matt : choisir la boîte et poser `SMTP_*` dans Coolify |
| B4 | Identifiant admin | Le mot de passe doit être choisi par Matt | Matt : produire le hash (docs/COOLIFY.md §3) et poser `RDB_ADMIN_*` |
| B5 | Admin via l'identité TAKATAK (SSO) | Contrat du pont TAKATAK-V1 non documenté dans ce dépôt | Décision Matt : garder l'accès opérateur local (D-020) ou brancher le pont |
| B0 | Fusionner la PR #5 dans `main` | Fusion refusée à l'agent par le contrôle automatique de la session (2026-12-05 ~23:40) | Matt : relire et fusionner la PR #5 (CI 47606155733 et 47606155593 vertes) |
| B6 | Preuve LIVE de bout en bout | Dépend de B1–B4 | Après mise en ligne : docs/COOLIFY.md §5 |

Anciens blocages WordPress (#1, #2, #3) : fermés « not planned » le 2026-11-29 par takatakca; sans objet depuis D-019.
