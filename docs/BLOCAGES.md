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


## Mise à jour — 2026-12-10 ~10:45 EST (Taktak, Claude)

Revérifié à la source : PR #5 **fusionnée** le 2026-12-06 13:13 UTC par takatakca (`6a071cf`), CI `main` verte (47653703948, 47653703988). **B0 reste RÉSOLU** — toute relance qui le dit ouvert est périmée. PR #6 (audit, docs seulement) ouverte, non fusionnée. Issues : aucune ouverte.

| # | État 2026-12-10 | Geste attendu |
| --- | --- | --- |
| B1 Coolify | OUVERT — aucun accès Coolify dans la session | Matt : docs/COOLIFY.md §1–3 (nouvelles variables §3 bis) |
| B2 DNS | OUVERT — `https://ramassedebris.ca/` non lisible par l'outil de lecture web le 2026-12-08 et le 2026-12-10 (erreur côté site, aucun contenu) | Matt : confirmer la zone et autoriser le changement |
| B3 SMTP | OUVERT pour ce domaine. Repère : CRYPT4 a retenu le Gmail SMTP de l'agence (smtp.gmail.com:587) le 2026-12-07 — **non décidé pour RAMASSEDEBRIS** | Matt : confirmer la même boîte ou une autre |
| B4 mot de passe admin | OUVERT | Matt : produire le hash, le poser dans Coolify |
| B5 identité TAKATAK | OUVERT (D-020 en place) | Décision Matt |
| B6 preuve LIVE | OUVERT (dépend de B1–B4) | docs/COOLIFY.md §5 |
| B7 offre du pop-up d'inscription | **Mécanique livrée, désactivée** : rien ne s'affiche tant que `RDB_SIGNUP_OFFER_FR/EN/ES` ne sont pas posées. Aucun montant dans les notes RDB (journaux 8–10 déc. relus) | Matt : texte d'offre dans les 3 langues, ou laisser désactivé |
| B8 contact du responsable Loi 25 | **Partiel** : Pierre Lévesque est nommé dans la politique FR/EN/ES; le contact publié est le canal officiel de l'entreprise (ramassedebris.ca@gmail.com · 514 825-2825). `confidentialite@mimt.ca` n'est confirmé que pour CRYPT4, donc non repris | Matt/Pierre : fournir le contact direct → `RDB_PRIVACY_CONTACT` |
| B9 fusion de la PR #7 (langues, Loi 25, photos) | NOUVEAU — l'agent ne fusionne pas | Matt : relire et fusionner (CI à vérifier sur la PR) |

— Taktak (Claude), 2026-12-10
