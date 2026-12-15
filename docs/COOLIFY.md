# Mise en ligne sur Coolify — RAMASSEDEBRIS.CA (app Node + PostgreSQL)

Signé Taktak — 2026-12-05. Remplace docs/DEPLOYMENT.md (filière WordPress abandonnée, voir D-019).

Règles : **LIVE seulement** (aucun environnement de préproduction publique), **PostgreSQL sur Coolify seulement** (MongoDB interdit, refusé au démarrage), **aucun WordPress**, **aucun achat**. Aucun secret dans Git : les valeurs vont dans Coolify uniquement.

## 1. Base PostgreSQL (Coolify → + New → Database → PostgreSQL 16)

- Nom suggéré : `ramassedebris-postgres`, même projet/serveur que l'app, **sans port public**.
- Activer la sauvegarde planifiée Coolify (quotidienne) dès la création.
- Copier l'URL **interne** (`postgres://…@<uuid>:5432/postgres`) pour `DATABASE_URL`.

## 2. Application (Coolify → + New → Public/Private Repository)

| Champ Coolify | Valeur |
| --- | --- |
| Dépôt / branche | `takatakca/RAMASSEDEBRIS.CA` / `main` |
| Build Pack | Dockerfile |
| Base Directory | `/app` |
| Port exposé | `3000` |
| Health check | `GET /healthz` (200 seulement si PostgreSQL répond) |
| Domaine | `https://ramassedebris.ca` (et `https://www.ramassedebris.ca` en redirection) |

Les migrations SQL s'appliquent seules au démarrage (verrou consultatif, idempotentes).

## 3. Variables d'environnement (Coolify → Environment Variables, « runtime » seulement)

| Variable | Obligatoire | Valeur |
| --- | --- | --- |
| `DATABASE_URL` | oui | URL interne PostgreSQL de l'étape 1 |
| `RDB_SECRET` | oui | 48+ caractères aléatoires (`openssl rand -base64 48`) |
| `PUBLIC_URL` | oui | `https://ramassedebris.ca` |
| `NODE_ENV` | oui | `production` (cookies Secure + HSTS) |
| `RDB_TRUST_PROXY` | oui | `1` (Traefik de Coolify ajoute l'IP client) |
| `RDB_ADMIN_USER` | pour /admin | identifiant de l'opérateur |
| `RDB_ADMIN_PASSWORD_HASH` | pour /admin | sortie de `printf '%s' 'motdepasse' \| npm run hash-password --silent` (dans `app/`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | pour les alertes | SMTP de la boîte d'envoi (Resend refusé par Matt) |
| `SMTP_FROM`, `RDB_NOTIFY_TO` | pour les alertes | expéditeur et destinataire de l'alerte (ex. ramassedebris.ca@gmail.com) |

Sans admin configuré, `/admin` répond 503 (échoue fermé). Sans SMTP, chaque demande est enregistrée et marquée « Alerte SMTP non envoyée » dans l'admin.

## 3 bis. Variables ajoutées le 2026-12-10 (toutes facultatives)

| Variable | Effet si absente | Valeur |
| --- | --- | --- |
| `RDB_PRIVACY_CONTACT` | la politique publie ramassedebris.ca@gmail.com · 514 825-2825 | contact direct confirmé du responsable Loi 25 (B8) |
| `RDB_PRIVACY_OFFICER` | « Pierre Lévesque » | ne changer que sur décision de Matt |
| `RDB_SIGNUP_OFFER_FR`, `RDB_SIGNUP_OFFER_EN`, `RDB_SIGNUP_OFFER_ES` | **aucun pop-up**, `/inscription` 404 | texte d'offre fourni par Matt, dans les 3 langues (B7) |

La migration `002_langues_loi25_photos.sql` s'applique seule au démarrage (vérifiée en local sur une base déjà en 001).

## 4. DNS

`ramassedebris.ca` répond aujourd'hui une page Apache 403 (constat KLEAN 2026-10-29). Avant de pointer le domaine vers le serveur Coolify, confirmer où est la zone DNS (cPanel bolonca ou Mochahost) et **ne rien changer à l'aveugle** : décision et geste de Matt.

## 5. Vérification après mise en ligne (preuve LIVE)

1. `curl -fsS https://ramassedebris.ca/healthz` → `"db":"ok"` et `"commit"` = SHA de `main`.
2. Envoyer une vraie demande depuis un téléphone → message « Merci ! ».
3. `/admin` (identifiants) → la demande apparaît, alerte SMTP non signalée en échec; changer le statut → historique.
4. Refaire 2 en anglais et en espagnol (`?lang=en`, `?lang=es`) avec une photo; vérifier la photo dans la fiche admin. Envoyer une demande Loi 25 depuis `/confidentialite` et la marquer traitée dans `/admin/droits`.
5. Supprimer ces demandes de vérification depuis sa fiche (case de confirmation) → journal de suppression.
6. Consigner SHA, heure et résultats dans docs/AGENT_HANDOFF.md.

## Retour arrière

Coolify → Deployments → redéployer le commit précédent. Les données restent dans PostgreSQL (les migrations ne suppriment rien).
