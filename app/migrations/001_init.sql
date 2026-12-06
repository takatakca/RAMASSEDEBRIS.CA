-- RAMASSEDEBRIS.CA — schéma initial (PostgreSQL sur Coolify).
-- Reprend les données du plugin WordPress 0.5.2 sans WordPress.
-- Aucune donnée client n'est créée ici. Signé Taktak, 2026-12-05.

CREATE TABLE pickup_requests (
  id                bigserial PRIMARY KEY,
  name              text        NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  phone             text        NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 30),
  email             text        NOT NULL DEFAULT '' CHECK (char_length(email) <= 150),
  city              text        NOT NULL CHECK (char_length(city) BETWEEN 2 AND 100),
  postal            text        NOT NULL DEFAULT '' CHECK (char_length(postal) <= 7),
  service           text        NOT NULL CHECK (service IN ('meubles','electromenagers','renovation','commercial','autre')),
  volume            text        NOT NULL CHECK (volume IN ('petit','moyen','grand','incertain')),
  wished_date       date,
  details           text        NOT NULL CHECK (char_length(details) BETWEEN 10 AND 1500),
  status            text        NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau','contacte','planifie','termine')),
  source            text        NOT NULL DEFAULT 'site_web',
  consent_at        timestamptz NOT NULL,
  notification_sent boolean,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pickup_requests_status_created_idx ON pickup_requests (status, created_at DESC);
CREATE INDEX pickup_requests_email_idx ON pickup_requests (email) WHERE email <> '';

-- Historique des changements de statut (pas de donnée client).
CREATE TABLE pickup_request_events (
  id          bigserial PRIMARY KEY,
  request_id  bigint      NOT NULL REFERENCES pickup_requests(id) ON DELETE CASCADE,
  from_status text        NOT NULL,
  to_status   text        NOT NULL,
  actor       text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pickup_request_events_request_idx ON pickup_request_events (request_id, created_at);

-- Journal des suppressions : identifiant, motif, auteur, date. Jamais de coordonnées.
CREATE TABLE deletion_log (
  id         bigserial PRIMARY KEY,
  request_id bigint      NOT NULL,
  reason     text        NOT NULL CHECK (reason IN ('manuel','effacement_courriel','retention_180j')),
  actor      text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Limite de débit du formulaire public : empreinte HMAC de l'IP, jamais l'IP en clair.
CREATE TABLE rate_events (
  ip_hash    text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rate_events_ip_created_idx ON rate_events (ip_hash, created_at);
