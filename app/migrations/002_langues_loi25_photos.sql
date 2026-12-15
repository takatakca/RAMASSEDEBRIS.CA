-- RAMASSEDEBRIS.CA — langues, demandes de droits (Loi 25), photos, inscription.
-- Signé Taktak, 2026-12-08. Aucune donnée client créée ici.

ALTER TABLE pickup_requests
  ADD COLUMN lang text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr','en','es'));

-- Photos facultatives : privées, servies seulement à l'admin, supprimées avec la demande.
CREATE TABLE pickup_photos (
  id         bigserial PRIMARY KEY,
  request_id bigint      NOT NULL REFERENCES pickup_requests(id) ON DELETE CASCADE,
  mime       text        NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  bytes      bytea       NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 5242880),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pickup_photos_request_idx ON pickup_photos (request_id);

-- Demandes d'exercice des droits (accès, rectification, suppression, retrait du consentement).
CREATE TABLE privacy_requests (
  id           bigserial PRIMARY KEY,
  name         text        NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  contact      text        NOT NULL CHECK (char_length(contact) BETWEEN 5 AND 150),
  kind         text        NOT NULL CHECK (kind IN ('acces','rectification','suppression','retrait')),
  details      text        NOT NULL DEFAULT '' CHECK (char_length(details) <= 1000),
  lang         text        NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr','en','es')),
  status       text        NOT NULL DEFAULT 'recue' CHECK (status IN ('recue','traitee')),
  handled_by   text,
  handled_at   timestamptz,
  notification_sent boolean,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX privacy_requests_status_idx ON privacy_requests (status, created_at DESC);

-- Inscription (pop-up) : courriel + consentement. Aucune offre tant que Matt n'en fixe pas.
CREATE TABLE signups (
  id         bigserial PRIMARY KEY,
  email      text        NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 6 AND 150),
  lang       text        NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr','en','es')),
  consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE deletion_log DROP CONSTRAINT deletion_log_reason_check;
ALTER TABLE deletion_log ADD CONSTRAINT deletion_log_reason_check
  CHECK (reason IN ('manuel','effacement_courriel','retention_180j','retention_droits_365j','desinscription'));
ALTER TABLE deletion_log ADD COLUMN subject text NOT NULL DEFAULT 'demande'
  CHECK (subject IN ('demande','droits','inscription'));

ALTER TABLE rate_events ADD COLUMN kind text NOT NULL DEFAULT 'demande'
  CHECK (kind IN ('demande','droits','inscription'));
DROP INDEX rate_events_ip_created_idx;
CREATE INDEX rate_events_ip_kind_created_idx ON rate_events (ip_hash, kind, created_at);
