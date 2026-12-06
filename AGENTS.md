# AGENTS — RAMASSEDEBRIS.CA

## Reprise obligatoire
Relire AGENTS.md, docs/AGENT_HANDOFF.md, docs/PROJECT_STATUS.md, docs/TASK_QUEUE.md, docs/DECISIONS.md et docs/DEPLOYMENT.md. Consulter la branche main, le dernier SHA, les derniers commits, les issues et GitHub Actions.

## Instructions durables
1. **Aucun WordPress** (D-019). Le dossier `plugin/` est archivé : ne plus le modifier ni le déployer. Le code vivant est `app/`.
2. **PostgreSQL sur Coolify seulement. MongoDB interdit.** Aucun autre fournisseur de base.
3. **LIVE seulement** : pas de préproduction publique; tests sur base jetable (nom contenant « test » ou « ci »).
4. **Aucun achat. Aucun envoi externe sans le oui de Matt, item par item.**
5. Ne pas inventer de prix, réservations, paiements ou comptes clients. L'identité TAKATAK reste l'autorité (D-003, D-020).
6. Protéger toute donnée client : aucun dump SQL, secret, clé ni export de demandes dans Git. Les secrets vont dans Coolify.
7. Modifications ciblées, tests, push sans force-push. Ne déclarer « en production » qu'avec la preuve de docs/COOLIFY.md §5.
8. Si bloqué : noter dans docs/BLOCAGES.md et continuer le reste. Actualiser docs/AGENT_HANDOFF.md à chaque session, signé.

## Commandes de validation (app)
    cd app && npm ci
    TEST_DATABASE_URL=postgres://user@127.0.0.1:5432/rdb_test npm test

## Commandes de validation (plugin archivé)
    find plugin tests -name '*.php' -print0 | xargs -0 -n1 php -l
    php tests/smoke.php
    bash tests/run-manual-deletion.sh
    bash tests/run-request-handler.sh
    node --check plugin/ramassedebris-service/assets/form.js
    node tests/form.test.cjs

Le workflow `.github/workflows/app.yml` teste l'app sur PostgreSQL et construit l'image Docker. Le déploiement SSH WordPress a été retiré (D-019) : la mise en ligne se fait par Coolify (docs/COOLIFY.md).
