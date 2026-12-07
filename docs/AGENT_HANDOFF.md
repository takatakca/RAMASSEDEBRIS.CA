# AGENT HANDOFF — RAMASSEDEBRIS.CA

**Date de relève :** 2026-12-05 (Taktak)
**Dépôt :** takatakca/RAMASSEDEBRIS.CA — branche de publication : `main`
**Point de départ vérifié :** `main` 453f509 (merge PR #4, 2026-11-14), CI 43621895046 SUCCESS, déploiement WordPress 43621969291 SKIPPED. Issues #1–#3 fermées « not planned » le 2026-11-29. Aucune PR ouverte.
**Travail de cette session :** branche `taktak/app-coolify-postgres` → PR (voir GitHub) : app Node + PostgreSQL dans `app/`, sans WordPress.

## Règles en vigueur (Matt, via Taktak)

Aucun achat · aucun envoi externe sans le oui de Matt, item par item · LIVE seulement · aucun WordPress · MongoDB interdit, PostgreSQL sur Coolify seulement · blocage = noter dans docs/BLOCAGES.md et continuer.

## Fait et vérifié dans cette session

1. Relu : README, AGENTS.md, docs/*, issues #1–#4, commits, Actions; Drive : index du fichier maître (ligne RAMASSEDEBRIS.CA « accès WordPress/hébergement requis »), note KLEAN 2026-10-29 (domaine en Apache 403), audit 30 jours (décisions LIVE seulement, SMTP, sortie Supabase vers Coolify). Aucune autre consigne propre à ce projet dans Drive.
2. `app/` : page publique FR (services, formulaire, téléphone), `/confidentialite`, `POST /demande`, `/healthz`, admin (`/admin` liste + recherche + filtres + pagination, fiche, statut + historique, suppression confirmée, export/effacement par courriel), purge 180 j des dossiers terminés, alerte SMTP sans donnée client. Schéma `app/migrations/001_init.sql` avec contraintes CHECK.
3. Tests : 30/30 (`npm test`) — 14 unitaires + 16 HTTP de bout en bout sur PostgreSQL 16 réel jetable (CSRF, pot de miel, champs répétés/trop longs, limite 5/h, échec SMTP observable, auth admin + blocage 429, admin 503 sans config, CSRF admin, historique, suppression journalisée, export/effacement, rétention, contraintes SQL).
4. Démarrage réel vérifié en local : config manquante → sortie 1 avec message; avec base → migration appliquée, `/healthz` `{"db":"ok"}`, `/`, `/admin`, `/confidentialite` 200. Rendu ordinateur et mobile contrôlé par capture.
5. CI `.github/workflows/app.yml` : npm audit, tests sur service PostgreSQL 16, build Docker + démarrage + `/healthz` + `/admin` 503. Workflow SSH WordPress retiré (D-019).
6. Notes : D-019/D-020/D-021, docs/COOLIFY.md, docs/BLOCAGES.md, README, AGENTS.md, STATUS, TASK_QUEUE.

## CI de la PR #5

Commit f5fd758 : « App Node + PostgreSQL (Coolify) » run 47606155733 **SUCCESS** (npm audit, tests 30/30 sur PostgreSQL 16, build Docker + démarrage + /healthz db ok + /admin 503) ; « Validate and package WordPress extension » run 47606155593 SUCCESS (plugin archivé inchangé). **Fusion dans `main` : non faite**, refusée à l'agent (BLOCAGES B0) — geste de Matt.

## Non fait / bloqué (voir docs/BLOCAGES.md)

Pas de mise en ligne : aucun accès Coolify ni DNS dans cette session (B1, B2), SMTP et identifiant admin à fournir par Matt (B3, B4), pont d'identité TAKATAK à décider (B5). **Production : rien de déployé, rien de prétendu.**

## Prochaine action exacte

1. Matt fusionne la PR #5 (B0); vérifier la CI `app.yml` sur `main`.
2. Dès que Matt donne l'accès Coolify : docs/COOLIFY.md §1–3, puis §5 (preuve LIVE) et consigner SHA + heure ici.
3. DNS seulement après l'accord explicite de Matt (B2).


## Relève 2026-12-07 — audit post-merge PR #5

Le PR #5 est maintenant fusionné dans main (merge commit `6a071cfd7957608a95f398ad6a0b7a029e61577d`). Les workflows main `47653703948` (app PostgreSQL/Coolify) et `47653703988` (validation plugin archivé) sont SUCCESS. Cela ne prouve pas un déploiement LIVE. Voir `docs/FINALISATION-2026-12-07.md` pour l'audit, les exigences transversales et les blocages actuels. Les accès Coolify/DNS/SMTP/admin/SSO et les éléments Loi 25 / rabais restent à fournir ou confirmer par le propriétaire.

— signé : Taktak (ChatGPT), 2026-12-07
