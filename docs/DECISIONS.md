# DECISIONS — registre architectural

## D-001 — Préserver le code original (2026-10-14)
Au moment de l'initialisation, le repo ne contenait que README.md. Les sources historiques WordPress et Operations Center doivent être récupérées et inspectées avant de tenter une reprise de ces systèmes. Il serait faux d'affirmer que le code hérité a été migré.

## D-002 — Extension WordPress indépendante (2026-10-14)
Le premier livrable est une extension isolée sous plugin/ramassedebris-service, activée par shortcode. Aucun changement à WooCommerce, YITH, ni aux comptes clients. Aucune confirmation automatique de prix ou de rendez-vous.

## D-003 — Données et identité (2026-10-14)
Les demandes locales WordPress sont des enregistrements privés; elles ne sont pas synchronisées par défaut avec TAKATAK. L'identité TAKATAK reste l'autorité principale de l'écosystème et toute intégration future doit valider les entitlements et le tenant côté serveur.

## D-004 — Publication (2026-10-14)
GitHub main est la branche de publication du code. Le déploiement physique et l'activation du plugin nécessitent le chemin réel, les secrets dédiés, la préproduction et les sauvegardes. Le workflow SSH n'écrase pas WordPress et n'est pas activé automatiquement.

## D-005 — Préserver la confidentialité du courriel (2026-10-15)
Le courriel de notification ne contient que l'identifiant de la demande et un lien vers la console administrateur. Le détail personnel reste stocké dans WordPress, et non dupliqué dans la boîte aux lettres.

## D-006 — Validation testable et suppression vérifiable (2026-10-15)
La validation métier est testée comme fonction PHP. L'effacement natif WordPress rapporte les dossiers non effacés en cas d'échec. Les tests contractuels locaux ne remplacent pas une instance WordPress.

## En suspens
Hébergement de production, chemin WordPress, SMTP, sources Operations Center, contraintes métier exactes, politique de conservation et contrat d'API TAKATAK.

## D-007 — Effacement manuel contrôlé (2026-10-15)
Un dossier sans courriel ne peut pas être retrouvé par le workflow natif WordPress fondé sur une adresse validée. L'administrateur peut le supprimer dans la console du plugin après vérification externe de l'identité et une case de confirmation. L'action est protégée par capability manage_options, POST, nonce et vérification du type de publication; aucune suppression générique hors du plugin.

## D-008 — Effacement par lots résilient (2026-10-15)
Traitement d'au plus cinq lots de 25 dossiers par invocation WordPress. La première page est réinterrogée après suppression; les dossiers non supprimables sont temporairement exclus du reste du même lot afin que les autres puissent être effacés. Les opérations plus grandes continuent à l'appel suivant. Toute défaillance est signalée.

## D-009 — Déployer après validation, pas en parallèle (2026-10-15)
Le workflow de production passe d'un déclencheur direct `push` à `workflow_run` réussi du workflow de validation sur `main`, seulement si `RDB_AUTO_DEPLOY=true`; une exécution manuelle revalide localement et exige que le SHA déployé soit le HEAD actuel de main. Le transfert compare les sommes SHA-256 du PHP, du CSS et du JavaScript. Aucune activation WordPress automatique n'est supposée.

## D-010 — Jeton anti-CSRF et caches WordPress (2026-10-15)
Une page publique mise en cache peut servir un nonce WordPress expiré. La version 0.4.0 demande via POST AJAX un jeton frais juste avant la soumission lorsque JavaScript est présent. Ce endpoint public ne vérifie pas l'identité et ne remplace ni les limites de débit ni un contrôle anti-abus serveur. Le formulaire natif demeure possible sans JavaScript.

## D-011 — Tester les comportements critiques sans base client (2026-10-15)
Le gestionnaire de formulaire public est vérifié dans des processus PHP isolés au moyen de doubles d'interfaces WordPress. Les scénarios évaluent validation, confidentialité et échecs d'infrastructure sans manipuler de demandes réelles. Ce complément à la CI ne suffit pas à certifier la compatibilité WordPress complète en production.

## D-012 — Capacités WordPress privées dédiées (2026-10-15)
Pour éviter qu'un rôle éditeur possédant `read_private_posts` n'accède aux dossiers de ramassage au moyen d'extensions tiers ou d'appels WordPress, le CPT mappe toutes ses capacités de lecture, modification et suppression à `manage_options` et interdit la création via l'interface de publications standard. Ce changement ne doit jamais étendre les droits des autres rôles. Les hooks de gestion du formulaire public, les outils de confidentialité et les tâches Cron conservent leurs actions directes autorisées.

## D-013 — Recherche interne seulement (2026-10-15)
La recherche de coordonnées des demandes est limitée à l'interface d'administration déjà protégée par `manage_options` et utilise des clauses `WP_Query` sur métadonnées. Aucun endpoint public ni index de recherche du site n'est exposé.

## D-014 — Préproduction technique CI jetable (2026-10-15)
Le workflow de validation installe un WordPress et un MySQL éphémères, sans comptes clients ni secrets de production, pour exercer les permissions réelles de WordPress et ses traitements de demandes. Ce job fait partie de la validation en amont de toute publication automatique. Il ne remplace pas une sauvegarde restaurable ni une préproduction fidèle du vrai site avec ses extensions historiques.

## D-015 — Vérification de publication non destructive (2026-10-15)

Un script WP-CLI en lecture seule contrôle la version et l'activation du plugin sur un WordPress dont le chemin est explicitement connu. Il est testé sur une installation CI jetable, sans secrets ni données de production. La réussite du test CI ne suffit pas à déclarer le site historique déployé.

## D-016 — Refuser plutôt que tronquer les demandes invalides (2026-10-16)

Le serveur applique les mêmes limites de longueur que les contrôles métier, après sanitisation et avant toute écriture WordPress. Les valeurs non scalaires et les gros corps de champ sont rejetés, y compris pour les champs optionnels. Les entrées ne sont plus tronquées automatiquement pour contourner les règles de validation. Ce changement ne modifie pas les métadonnées déjà stockées ni l'interface des autres services.

## D-017 — Échec de notification observable (2026-10-16)

Le formulaire confirme uniquement l'enregistrement de la demande, pas la réception du courriel d'alerte. La métadonnée `_rdb_notification_sent` vaut toujours `1` si `wp_mail` confirme un envoi, `0` si le serveur refuse l'envoi ou si l'adresse administrateur n'est pas valide. Cette information est accessible seulement dans la console admin; aucun détail privé n'est transmis par les notifications.

## D-018 — Essais HTTP sur WordPress jetable (2026-10-16)

La CI exécute les requêtes HTTP contre un serveur PHP local et un WordPress/MySQL temporaires; le script interdit explicitement les chemins hors du répertoire CI. Ces essais incluent l'endpoint AJAX de nonce, le vrai POST et l'enregistrement privé. Ils ne prouvent pas la compatibilité de la production historique avec cache, Wordfence, WooCommerce ou SMTP.

## D-019 — Aucun WordPress : app Node + PostgreSQL sur Coolify (2026-12-05, Taktak)

Règles de Matt transmises par Taktak : aucun WordPress, MongoDB interdit, PostgreSQL sur Coolify seulement, LIVE seulement. Les issues #1–#3 de la filière WordPress ont été fermées « not planned » le 2026-11-29. Le formulaire de demande est donc porté dans `app/` (Node 22, `pg`, `nodemailer`, sans framework) avec les mêmes règles que le plugin 0.5.2 (D-005, D-007, D-008, D-016, D-017). Le dossier `plugin/` est **archivé** (lecture seule, conservé comme référence des règles); le workflow de déploiement SSH WordPress est retiré. Le workflow de validation du plugin reste en place tant que le dossier existe.

## D-020 — Accès admin : opérateur unique, en attendant le pont TAKATAK (2026-12-05, Taktak)

L'admin est protégé par HTTP Basic sur HTTPS : un identifiant et une empreinte scrypt fournis par variables Coolify, blocage après 10 échecs par IP sur 15 min, CSRF lié au cookie sur chaque action, `noindex`, `no-store`. Ce n'est **pas** un système de comptes : aucun compte client, aucune inscription. L'identité TAKATAK reste l'autorité (D-003); brancher l'admin sur le pont TAKATAK-V1 est une décision de Matt (BLOCAGES B5). Sans configuration, `/admin` répond 503.

## D-021 — LIVE seulement : tests sur base jetable, jamais d'environnement public de test (2026-12-05, Taktak)

Les essais tournent contre un PostgreSQL jetable (local ou service CI) dont le nom doit contenir « test » ou « ci »; le test refuse toute autre base. Aucune préproduction publique ni donnée client fictive en ligne. La seule mise en ligne prévue est la production `ramassedebris.ca`, vérifiée selon docs/COOLIFY.md §5.


## D-022 — Photos facultatives stockées dans PostgreSQL (2026-12-10, Taktak)

Jusqu'à 3 photos par demande (JPEG, PNG, WebP; 5 Mo chacune), type vérifié par les octets, métadonnées retirées à la réception (EXIF/GPS, XMP, IPTC, commentaires, textes PNG). Stockées en `bytea` dans PostgreSQL (règle « PostgreSQL seulement » : aucun stockage objet tiers, aucun volume supplémentaire à gérer), servies seulement à l'admin authentifié (`no-store`, CSP `sandbox`), supprimées avec la demande (cascade) et par la purge 180 j. Volume attendu faible; à revoir si la base dépasse quelques Go.

## D-023 — Langues FR/EN/ES (2026-12-10, Taktak)

Ordre : `?lang=` (mémorisé 1 an dans le témoin essentiel `rdb_lang`) > témoin > `Accept-Language` du navigateur > français. Parcours public entièrement traduit (accueil, formulaire, messages, politique, droits, aide, inscription). L'admin reste en français; chaque demande garde sa langue pour le rappel.

## D-024 — Pop-up d'inscription sans offre inventée (2026-12-10, Taktak)

Le pop-up n'existe dans la page que si `RDB_SIGNUP_OFFER_FR`, `_EN` et `_ES` sont toutes fournies (traduction complète obligatoire). Affiché une seule fois (localStorage), jamais pour une personne inscrite (témoin `rdb_inscrit`), jamais après un envoi de formulaire. Sans offre : `/inscription` répond 404. Aucun montant par défaut.

## D-025 — Loi 25 : responsable nommé, canal officiel en attendant son contact direct (2026-12-10, Taktak)

Politique FR/EN/ES : Pierre Lévesque responsable; contact = canal officiel de l'entreprise tant que `RDB_PRIVACY_CONTACT` n'est pas fourni (B8). Demandes d'accès, de rectification, de suppression et de retrait reçues par formulaire, stockées dans `privacy_requests`, alerte SMTP sans donnée personnelle, échéance de 30 jours affichée à l'admin, conservées un an après traitement. Témoins : essentiels seulement (`rdb_csrf`, `rdb_lang`, `rdb_inscrit`), aucun traceur; donc aucune bannière de consentement requise — tout outil non essentiel futur exigera un consentement préalable. Ce n'est pas un avis juridique.
