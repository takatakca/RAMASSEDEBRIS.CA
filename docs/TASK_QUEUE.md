# TASK QUEUE — 2026-10-15

## FILE ACTUELLE — 2026-12-10 (Taktak)

| Priorité | Travail | État |
| --- | --- | --- |
| P0 | Langues FR/EN/ES, Loi 25 (politique + droits), bulle d'aide, pop-up sans offre, photos | FAIT sur la branche, tests 42/42 — PR #7 à fusionner par Matt (B9) |
| P0 | Coolify + preuve LIVE | Bloqué B1–B4, B6 |
| P1 | DNS | Bloqué B2 |
| P1 | Offre d'inscription ; contact direct du responsable Loi 25 | B7, B8 (Matt) |
| P2 | Pont d'identité TAKATAK | B5 |

## FILE PRÉCÉDENTE — 2026-12-05 (Taktak)

| Priorité | Travail | État / condition de sortie |
| --- | --- | --- |
| P0 | App Node + PostgreSQL sans WordPress (`app/`) | Fait : code, tests 30/30, CI; PR à fusionner après CI verte |
| P0 | Créer PostgreSQL + app sur Coolify (docs/COOLIFY.md §1–3) | Bloqué B1 (accès Coolify) |
| P0 | Preuve LIVE de bout en bout (§5) et SHA consigné | Bloqué B1–B4 |
| P1 | DNS ramassedebris.ca → Coolify | Bloqué B2 (accord Matt) |
| P1 | SMTP des alertes + identifiant admin | Bloqué B3, B4 (Matt) |
| P2 | Admin via pont d'identité TAKATAK-V1 | Décision Matt (B5, D-020) |
| — | Tâches WordPress ci-dessous | Sans objet (D-019) — historique seulement |

---


| Priorité | Travail | État / condition de sortie |
| --- | --- | --- |
| P0 | Récupérer les sources originales WordPress/WooCommerce | Bloqué par l'absence d'export; aucun code source trouvé dans les autres dépôts GitHub; issue #1 |
| P0 | Localiser et inventorier Operations Center, tournées, camion, MCP antérieurs | Bloqué; issue #1; ne pas réinventer le code |
| P0 | Préparer une sauvegarde restaurable et une préproduction du site actuel | Bloqué par l'accès à l'installation; issue #2 |
| P0 | Fiabiliser validation, effacement manuel et lots partiellement en échec | Terminé côté code et CI en version 0.3.1; test E2E WordPress toujours nécessaire |
| P0 | Renouveler le nonce des formulaires publics en cache; ne pas envoyer si indisponible | Code 0.4.0 + tests navigateur réussis en CI; tests WordPress/CDN en préproduction restent à faire |
| P0 | Empêcher le déploiement auto avant validation CI | Workflow workflow_run observé après CI réussie; branche auto ignorée selon variable désactivée; transfert SSH reste non testé |
| P0 | Vérifier l'installation WordPress, les rôles, la demande, les alertes, la gestion admin, l'export et l'effacement | À faire en préproduction; issue #2 |
| P0 | Auditer WooCommerce, YITH, Elementor, Wordfence et leur sécurité | Bloqué par inventaire effectif; issue #2 |
| P1 | Valider SMTP et mécanisme de notification | À faire en préproduction |
| P1 | Confirmer le chemin SSH et secrets GitHub Actions RDB_DEPLOY_* | Bloqué; script WP-CLI lecture seule disponible pour inventaire; issue #3 |
| P1 | Déployer le plugin sans toucher aux autres fichiers et vérifier la version activée | Bloqué; issue #3 |
| P2 | Contrat d'API TAKATAK tenant/identité et réconciliation des anciens systèmes | Attendre sources/contrat validés |
| P2 | Examiner performance, fonctionnement cron, sécurité et confidentialité opérationnelle | À faire sur instance qualifiée |

## Vérifications indépendantes en cours

- Contrats du gestionnaire de soumission publique avec des dépendances WordPress simulées : tests livrés; CI initiale rouge sur constante WordPress simulée absente, correctif préparé et à revalider. Cela ne prouve pas une exécution WordPress réelle.

## Continuité
Sur reprise : contrôler HEAD, AGENTS.md, docs/AGENT_HANDOFF.md, status CI; corriger les échecs puis continuer la première tâche exécutable. Ne pas considérer les problèmes d'accès non résolus comme un prétexte pour simuler le système en production.

Issues actives : #1 (sources), #2 (préproduction/sécurité), #3 (déploiement).

## État vérifié de la dernière session

Contrôles du plugin 0.4.0 réussis sur 1c9adb52f88a8318e9f61a944c3ea3942e6a7337, run 38792023520. Les issues #1, #2 et #3 restent ouvertes; la prochaine tâche principale est la récupération des sources historiques du site. Les tests intégrés à WordPress et la qualification de production ne sont pas encore possibles sans ces accès.

## Travaux indépendants de la présente reprise

- [x] Isoler les capacités natives WordPress du type de demandes et restreindre à `manage_options` (code version 0.5.0).
- [x] Ajouter recherche privée et filtres croisés dans la console administrateur, avec tests de construction des requêtes.
- [ ] Vérifier CI du commit 0.5.0 et corriger toute erreur.
- [ ] Effectuer validation des capacités dans une véritable préproduction WordPress, notamment éditeur/auteur/administrateur, avec et sans extensions tierces.

- [ ] Vérifier le job `wordpress-integration` sur WordPress/MySQL jetables (première exécution CI après publication), corriger jusqu'au vert.
- [ ] Tester séparément en préproduction réelle les extensions WooCommerce/YITH, Wordfence, le site et les sauvegardes; le WordPress jetable n'en apporte aucune preuve.

## Contrôles complémentaires

- [x] Tests d'intégration WordPress/MySQL réellement exécutés en CI : run 38848368743 réussi.
- [x] Valider le script WP-CLI sur le runner WordPress CI, version 0.5.0 active : run 38848878976 SUCCESS; production toujours inaccessible.
- [ ] Répéter la vérification sur la préproduction historique avec les vraies extensions et les sauvegardes.

## Correctif exécutable du 2026-10-16

- [x] Éliminer la troncature silencieuse des champs POST et rejeter les types non scalaires, y compris optionnels (plugin 0.5.1).
- [x] Ajouter tests de dépassement, champs facultatifs en tableaux et requête surdimensionnée au gestionnaire de soumission.
- [ ] Confirmer CI et génération ZIP du commit 0.5.1, corriger en cas d'échec.
- [ ] Essayer le formulaire sur un clone réel du WordPress historique quand sources, sauvegarde et accès seront disponibles.

## Nouvelle avancée — 2026-10-16

- [x] Contrôles HTTP réellement exécutés contre un WordPress jetable (AJAX, CSRF, dépassements, honeypot, demande privée) : CI `38950507500` réussie.
- [x] Corriger le signalement d'alerte non envoyée quand l'adresse administrateur WordPress est invalide (plugin 0.5.2, tests du gestionnaire).
- [x] Contrôler la CI du commit 0.5.2 et le run de déploiement : CI 38951028567 SUCCESS, ZIP généré; déploiement 38951127750 SKIPPED.
- [ ] Réaliser les tests SMTP et la vérification WordPress historique dès que la préproduction et ses sauvegardes sont disponibles.

## Première action après cette relève

Récupérer les vrais fichiers WordPress/Operations Center du site (issue #1) dès qu'un accès autorisé les rend disponibles; ne pas déployer sur un site dont sauvegarde, installation et chemin ne sont pas confirmés. L'ensemble des tests logiciels automatisés du plugin actuel est réussi, mais le site historique et SMTP ne sont pas qualifiés.
