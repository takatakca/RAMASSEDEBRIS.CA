# RAMASSEDEBRIS.CA — Audit de finalisation LIVE — 2026-12-07

Signé : Taktak (ChatGPT) — 2026-12-07 02:xx EST

## État GitHub vérifié
- Dépôt : takatakca/RAMASSEDEBRIS.CA, branche de production `main`.
- HEAD observé : `6a071cfd7957608a95f398ad6a0b7a029e61577d` (merge PR #5, 2026-12-06 13:13 UTC).
- PR #5 « App Node + PostgreSQL pour Coolify — aucun WordPress » : fusionnée.
- CI sur le SHA main : App Node + PostgreSQL (run 47653703948) SUCCESS; validation/archivage plugin (run 47653703988) SUCCESS.
- La PR #5 contient l'app Node 22 + PostgreSQL et remplace la filière WordPress (D-019). Le dossier plugin/ est archivé et ne doit pas être modifié/déployé.
- Vérification des sources de code : l'interface publique actuelle est française uniquement; aucun sélecteur FR/EN/ES, aucun mécanisme d'inscription/rabais nouveau client, aucune bulle d'aide, et la politique publiée ne désigne pas Pierre Lévesque comme responsable Loi 25. Ces exigences restent à implémenter après validation du rôle du pont d'identité et du mécanisme d'inscription.

## Vérification des notes projet et Drive
- Relus : AGENTS.md, README.md, docs/AGENT_HANDOFF.md, PROJECT_STATUS.md, TASK_QUEUE.md, DECISIONS.md, DEPLOYMENT.md, COOLIFY.md, BLOCAGES.md, REPRISE-AGENT.md.
- Note Drive propre au domaine relue : « KLEAN — Déploiement 1/10 : locactif.ca + ramassedebris.ca » (ID 1T3KOOIptmaMCcu8xyQxalhYBd_nH81X3). Elle confirme le constat historique Apache 403 (2026-10-29), l'absence d'un site live vérifié, et que le déploiement ne devait pas écraser l'ancien site ni contourner les blocages propriétaire.
- Le registre Drive « 00 — REGISTRE TAKATAK » a été consulté; aucune valeur de secret n'a été extraite.

## Vérifications LIVE disponibles
- GitHub Actions : les deux workflows associés au commit main actuel sont SUCCESS (voir ci-dessus).
- Cela prouve CI et construction de l'app, PAS son déploiement en production.
- Aucun accès Coolify n'est disponible dans cette session; aucune base, application, variable, route ou déploiement Coolify n'a été créée ou modifiée.
- L'état HTTP actuel du domaine et l'état du service Coolify ne sont pas encore prouvés dans cette passe. Le dernier constat Drive projet connu est Apache 403 du 2026-10-29.

## Exigences globales à appliquer
- Loi 25 : identifier clairement le responsable désigné par le propriétaire, Pierre Lévesque; publier coordonnées/mandat exacts seulement après validation de l'information professionnelle requise.
- Langue : sélecteur FR/EN/ES visible, langue navigateur par défaut et choix mémorisé; traduire l'essentiel du parcours (navigation, demande, confirmation/erreurs, confidentialité), pas tout le contenu éditorial.
- Pop-up inscription : mécanique préparée mais aucun montant de rabais ne doit être inventé. Aucune valeur de rabais n'a été trouvée dans les notes projet consultées. L'inscription dépend de l'identité TAKATAK (D-020); ne pas créer un système local parallèle.
- Bulle d'aide : discrète en bas à droite, non superposée aux CTA sur mobile.
- PostgreSQL sur Coolify uniquement; MongoDB interdit.
- Courriel via SMTP seulement; Resend absent/interdit.
- Préserver le travail existant, aucune suppression ou remplacement de plugin archivé ni de données.

## Blocages propriétaire actuels
- B1 — Accès Coolify / création base PostgreSQL et application : aucun accès API/session fourni.
- B2 — DNS : zone et cible à confirmer/autoriser avant modification; ne pas changer à l'aveugle.
- B3 — SMTP : fournir/choisir l'identité d'envoi et secrets à poser dans Coolify (aucune valeur dans Git).
- B4 — Identifiant admin : Matt doit choisir le mot de passe et poser son hash dans Coolify.
- B5 — Pont d'identité TAKATAK : contrat non fourni; décision requise pour garder temporairement l'opérateur local ou intégrer SSO.
- B6 — Preuve LIVE bout en bout : dépend de B1–B4 et du parcours de demande réel.
- B7 — Inscription/rabais : contrat de compte/inscription et montant de rabais absent des notes; aucun montant inventé.
- B8 — Loi 25 : coordonnées officielles et mandat public du responsable Pierre Lévesque à confirmer avant publication.

## Concurrent direct — analyse initiale à compléter
- Concurrent de catégorie à comparer : services de collecte d'encombrants avec estimation/devis en ligne, suivi de demande, plages de disponibilité, photos des articles et FAQ de préparation.
- La version actuelle du projet fournit un formulaire de demande et un rappel humain, mais ne démontre pas encore de téléversement photo, estimation transparente, suivi client, réservation confirmée ni compte client.
- Ajouter uniquement les fonctions qui respectent le modèle métier : photos facultatives et privées, estimation non contractuelle si grille approuvée, suivi par lien sécurisé si identité/jeton validés, et créneaux seulement si disponibilité opérationnelle confirmée. Aucun prix ou créneau fictif.

## Prochaine séquence
1. Obtenir les gestes propriétaire B1–B5, B7–B8.
2. Implémenter FR/EN/ES, politique Loi 25, aide discrète et mécanique inscription sans montant inventé dans app/ sans toucher plugin/.
3. Exécuter CI de la branche; merger seulement quand CI verte et revue faite.
4. Déployer sur Coolify et DNS après autorisation, puis réaliser la preuve LIVE de docs/COOLIFY.md §5 avec un véritable parcours autorisé.
5. Consigner SHA, horodatage, résultat healthz, demande réelle, SMTP, admin, historique et suppression; seulement alors déclarer 100 %.

— signé : Taktak (ChatGPT), 2026-12-07


## Concurrent direct — comparaison documentée (2026-12-07)

Concurrent local retenu : **Ramasse Vite Montréal** (ramassevitemontreal.com). Sa page publique annonce une soumission par photos, un prix confirmé avant le chargement, une réponse autour de 2 h, des créneaux rapides, une grille par fraction de camion, des preuves de réemploi/recyclage et des photos avant/après. Source : https://ramassevitemontreal.com/en/ (consultée 2026-12-07; contenu de recherche daté de moins de 2 semaines).

Référence de marché complémentaire : **1-800-GOT-JUNK? Montréal** annonce la réservation en ligne ou par téléphone avec choix d'une date/plage horaire, estimation sur place sans obligation, puis ramassage si le client accepte. Source : https://www.1800gotjunk.com/fr-ca/emplacements/secteurs/montreal (consultée 2026-12-07; contenu de la semaine précédente).

Écart avec app/ actuelle : formulaire texte seulement et rappel humain; pas de photos, pas de délai de réponse affiché, pas de suivi client, pas de réservation/plage de disponibilité ni d'estimation. Fonctions utiles à ajouter après validation opérationnelle : téléversement photo sécurisé (taille/type/scan, stockage privé, suppression conforme), accusé de réception et délai cible uniquement s'il est tenu, estimation indicative sans engagement avec confirmation humaine, suivi sécurisé, et plages horaires seulement si calendrier/capacité réelle. Ne pas recopier leurs prix, avis, statistiques ou promesses.
