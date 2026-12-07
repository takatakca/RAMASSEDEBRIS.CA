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


## Mise à jour après fusion PR #5 — 2026-12-07

- **B0 RÉSOLU** : la PR #5 « App Node + PostgreSQL pour Coolify — aucun WordPress » est fusionnée dans main au SHA `6a071cfd7957608a95f398ad6a0b7a029e61577d`. Les workflows main `47653703948` et `47653703988` sont SUCCESS. B0 ne doit plus être traité comme blocage.
- **B1 à B6 TOUJOURS OUVERTS** : Coolify, DNS, SMTP, identifiant admin, pont d'identité TAKATAK et preuve LIVE restent à lever selon leurs conditions initiales.
- **B7 ajouté** : inscription/rabais — montant absent des notes consultées et identité client non intégrée; décision/contrat propriétaire requis. Aucun montant inventé.
- **B8 ajouté** : Loi 25 — Pierre Lévesque est le responsable désigné dans la directive globale, mais ses coordonnées professionnelles publiques et le libellé officiel du mandat doivent être confirmés avant publication.
- Directives UI FR/EN/ES, pop-up et bulle d'aide constatées manquantes dans l'app publique au moment de l'inspection; travaux applicatifs encore à faire.

— signé : Taktak (ChatGPT), 2026-12-07
