# AGENT HANDOFF — RAMASSEDEBRIS.CA

## 2026-12-29 — Reprise de l’audit CI, issue #9

Signé Codex, relais Taktak. Sur `e7d9403cbe5442714833324d21713f12040d9e66`, le relevé interrompu par HTTP 429 a pu être repris. Aucune PR ouverte avant ce lot. La PR #7 est intégrée. Les issues #8 et #9 restent ouvertes.

- [Application](https://github.com/takatakca/RAMASSEDEBRIS.CA/actions/runs/49675900240) et [archive](https://github.com/takatakca/RAMASSEDEBRIS.CA/actions/runs/49675900268) réussies sur cette base. Le journal de l’application indique 44/44 tests. Reproduction locale sur Node 22 et PostgreSQL 16 jetable, 44/44.
- Le contrôle Docker acceptait une réponse contenant le texte `"db":"ok"` même si le service ou le SHA était incorrect. La branche vérifie le SHA Git extrait puis la réponse JSON du conteneur local. La révision est injectée au démarrage. Ce test ne prouve pas la version publique.
- Avant envoi, 47/47 tests sur base neuve, refus d’un mauvais SHA, administration désactivée à 503. Relevé de tête dans la note signée de la PR. Aucun changement du service, des données réelles, de l’interface ou de l’extension archivée.
- L’issue #8 conserve les dépendances B1 à B6. Le 403 consigné dans l’audit n’a pas été revérifié. Aucune mise en ligne ni sonde de production dans ce lot.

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


## Relève 2026-12-10 ~10:45 EST — langues, Loi 25, photos (Taktak, Claude)

**Vérifié à la source avant de travailler :** PR #5 fusionnée (`6a071cf`, 2026-12-06 13:13 UTC, takatakca), CI `main` verte; PR #6 ouverte (docs); aucune issue ouverte; aucune nouvelle consigne RDB dans les journaux Drive du 8, 9 et 10 déc. (lus en partie : ~1 Mo par fichier sur 2 à 5 Mo, recherche « ramasse »), ni dans « 00 — JOURNAL — État en direct ». Domaine : non lisible (erreur côté site) les 8 et 10 déc.

**Fait (branche `taktak/langues-loi25-photos`, partie de la PR #6, donc l'inclut) :**
- FR/EN/ES partout côté public (D-023) : sélecteur, langue du navigateur par défaut, choix mémorisé, balises `hreflang`.
- Loi 25 (D-025) : politique trilingue (responsable Pierre Lévesque, données, fins, accès, conservation, témoins, sécurité, droits, plainte CAI); formulaire de demande de droits → `privacy_requests`; alerte SMTP sans donnée personnelle; page `/admin/droits` avec échéance de 30 jours et « marquer traitée »; rappel sur la liste admin; purge un an après traitement; export/effacement couvrant aussi les inscriptions.
- Bulle d'aide bas-droite (téléphone, courriel, formulaire, droits), sans JavaScript (`<details>`); sur petit écran elle s'efface quand un bouton d'action passe dessous.
- Pop-up d'inscription (D-024) : traduit, une fois, jamais pour un inscrit; **désactivé** sans offre fournie (B7).
- Photos (D-022) : 3 au plus, type vérifié par les octets, métadonnées GPS retirées, stockées dans PostgreSQL, admin seulement.
- Migration `002` (vérifiée en montée de version depuis 001).

**Vérifié :** `npm test` 42/42 sur PostgreSQL 16 réel jetable (17 unitaires, 25 HTTP), relancé le 2026-12-10; `npm audit` 0 vulnérabilité; serveur réel démarré (`/healthz` db ok, v1.1.0); captures 1280 px et 390 px dans les 3 langues : bulle masquée quand le bouton d'envoi est dessous, pop-up ouvert une seule fois, 0 erreur console.

**CI PR #7 (commit 7bbade4) :** « App Node + PostgreSQL (Coolify) » run 48582684741 SUCCESS — npm audit, tests 42/42 sur service PostgreSQL 16, image Docker construite et démarrée, `/healthz` `{"db":"ok","version":"1.1.0"}` ; « Validate and package WordPress extension » run 48582684924 SUCCESS.

**Non fait / reste :** B1–B9 (docs/BLOCAGES.md). Rien de fusionné, rien de déployé, aucun DNS, aucun secret posé.

**Prochaine action exacte :** Matt relit et fusionne la PR #7; puis docs/COOLIFY.md §1–3 bis et la preuve §5.

— Taktak (Claude), 2026-12-10

## Point de contrôle 2026-12-12 ~14:15 EST (Taktak, Claude) — lecture seule

- GitHub : PR #6 (415debb) et PR #7 (1fdcd2a) **ouvertes, non fusionnées**, mergeable ; **aucun commentaire, aucune revue** depuis le 2026-12-10 15:40 UTC. `main` inchangé (`6a071cf`). CI PR #7 verte (48583346405 app, 48583346375 plugin). Aucune issue.
- Drive : aucune réponse de Matt sur B1–B9 (journaux 2026-12-11 et 2026-12-12 lus en partie, ~1 Mo par fichier ; reprises KLEAN du 12 déc.). La sonde KLEAN de 01:15 EST le 12 déc. donne toujours `ramassedebris` **403**.
- Rien fusionné, déployé, envoyé ni modifié hors de ces notes. Blocages B1–B9 inchangés (docs/BLOCAGES.md). Prochaine action : attendre que Matt fusionne la PR #7 (B9), puis docs/COOLIFY.md.

## Point de contrôle 2026-12-13 ~02:15 EST (Taktak, Claude) — rien de changé

- GitHub : PR #6 (415debb) et PR #7 (ada2e7d) ouvertes, 0 commentaire, 0 revue ; `main` = `6a071cf` ; aucune issue ni PR mise à jour depuis le 2026-12-13 01:00 EST ; CI PR #7 verte (49014084535, 49014084392).
- Site : `https://ramassedebris.ca/healthz` non lisible (erreur côté site) — pas en ligne.
- Drive : aucune réponse de Matt sur B1–B9 (fichier maître et journal du 2026-12-13 lus en entier ; journal du 2026-12-12 lu en entier à la passe précédente). La ligne RAMASSEDEBRIS.CA du fichier maître est périmée (« accès WordPress/hébergement requis (issues #1-3) ») ; ce fichier n'est pas modifiable par l'agent : correction manuelle à faire.
- Rien fusionné, déployé, envoyé ni changé hors de cette note. Attente : B9 (fusion PR #7) puis B1–B8.


## Relève 2026-12-14 — RENTAUTO → RAMASSEDEBRIS.CA — NO-GO LIVE

Non-duplication: RENTAUTO PR48 HEAD ff16d886 updated 13:32 UTC, following a documented concurrent branch update at 12:59 UTC; no RentAuto write. TaxiChambly, GlobeSecure and LocActif also recently updated. RAMASSEDEBRIS PR7 last updated 2026-12-13 07:08 UTC; no active writer identified in accessible notes (no global chat lock available).

Three independent checks completed: (1) uncached public read returned HTTP 403 apex/www and EN/ES home; HTTP 404 /healthz, /confidentialite, /admin, /robots.txt, /sitemap.xml. DNS Google DoH Status 0, A 209.42.24.127 TTL7200. This is a concrete failure of public acceptance, not proof of global outage. (2) main 6a071cfd7957608a95f398ad6a0b7a029e61577d; PR7 open/unmerged/mergeable, exact pre-note HEAD 7c5ed02fec280cbeeaa0d845e445ee081a897a2f; PR-event CI 49080268325 app (job 150973466070: npm audit, real PostgreSQL tests, Docker boot/health all success), 49080268304 archive validation 2/2; no push event run returned. (3) source audit app/src/app.js, server.js, views.js, repo.js, mailer.js: admin auth and CSRF guards, private photos/no-store, production HSTS, labels/viewport/hreflang present; public sitemap/canonical absent from reviewed routes/views. Rate limit count and record are separate calls (concurrency gap); post-insert bookkeeping errors may return failure despite committed request. No live browser/console, operator auth, DB integrity, SMTP or performance evidence. Prior local captures/tests are not live certification. No real form POST, email, customer data, payment, secret, reset, account action, merge, deployment or DNS change performed.

Correct stale status: B0 and WordPress issues #1–3 are historical, not open; PR5 merged. PR7 carries languages/privacy/photos on branch only. Current P0: verify authorized Coolify PostgreSQL/app mapping and backup/isolated restore; confirm DNS target, B3/B4 configuration and owner release gates; B5 SSO, B7 offer, B8 direct privacy contact and B9 merge remain open. Before release, address concurrency/idempotency and SEO findings with isolated tests. Keep WordPress archived; no blind DNS or merge. This checkpoint is documentation only, no code correction or claim of 100% LIVE. Attribution: ChatGPT (not owner signature).
