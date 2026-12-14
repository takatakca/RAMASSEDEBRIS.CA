import { STATUSES } from './validation.js';

const PAGE_SIZE = 20;

export async function countRecentAttempts(pool, ipHash, kind = 'demande') {
  const { rows } = await pool.query(
    "SELECT count(*)::int AS n FROM rate_events WHERE ip_hash = $1 AND kind = $2 AND created_at > now() - interval '1 hour'",
    [ipHash, kind],
  );
  return rows[0].n;
}

export async function recordAttempt(pool, ipHash, kind = 'demande') {
  await pool.query('INSERT INTO rate_events (ip_hash, kind) VALUES ($1, $2)', [ipHash, kind]);
}

/** Reserve one validated attempt atomically across app replicas. Failed writes still consume quota. */
export async function reserveAttempt(pool, ipHash, kind, limit) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1::text || ':' || $2::text, 0))", [ipHash, kind]);
    const n = await countRecentAttempts(client, ipHash, kind);
    if (n >= limit) {
      await client.query('ROLLBACK');
      return false;
    }
    await recordAttempt(client, ipHash, kind);
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Demande + photos dans une seule transaction (tout ou rien). */
export async function insertRequest(pool, v, photos = [], lang = 'fr') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO pickup_requests
         (name, phone, email, city, postal, service, volume, wished_date, details, consent_at, lang)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now(), $10) RETURNING id`,
      [v.name, v.phone, v.email, v.city, v.postal, v.service, v.volume, v.date || null, v.details, lang],
    );
    const id = rows[0].id;
    for (const p of photos) {
      await client.query('INSERT INTO pickup_photos (request_id, mime, bytes) VALUES ($1,$2,$3)', [id, p.mime, p.bytes]);
    }
    await client.query('COMMIT');
    return id;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function setNotificationSent(pool, id, sent) {
  await pool.query('UPDATE pickup_requests SET notification_sent = $2 WHERE id = $1', [id, sent]);
}

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);

export async function listRequests(pool, { status = '', search = '', page = 1 } = {}) {
  const where = [];
  const args = [];
  if (Object.hasOwn(STATUSES, status)) {
    args.push(status);
    where.push(`status = $${args.length}`);
  }
  if (search) {
    args.push('%' + escapeLike(search) + '%');
    const p = `$${args.length}`;
    where.push(`(name ILIKE ${p} OR phone ILIKE ${p} OR email ILIKE ${p} OR city ILIKE ${p} OR postal ILIKE ${p})`);
  }
  const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = (await pool.query(`SELECT count(*)::int AS n FROM pickup_requests ${clause}`, args)).rows[0].n;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const { rows } = await pool.query(
    `SELECT id, name, phone, email, city, postal, service, volume, wished_date, status, notification_sent, created_at, lang,
            (SELECT count(*)::int FROM pickup_photos ph WHERE ph.request_id = pickup_requests.id) AS photo_count
       FROM pickup_requests ${clause}
      ORDER BY created_at DESC, id DESC
      LIMIT ${PAGE_SIZE} OFFSET ${(current - 1) * PAGE_SIZE}`,
    args,
  );
  return { rows, total, page: current, pages };
}

export async function getRequest(pool, id) {
  const { rows } = await pool.query('SELECT * FROM pickup_requests WHERE id = $1', [id]);
  if (!rows.length) return null;
  const events = (await pool.query(
    'SELECT from_status, to_status, actor, created_at FROM pickup_request_events WHERE request_id = $1 ORDER BY created_at, id',
    [id],
  )).rows;
  const photos = (await pool.query('SELECT id, mime, octet_length(bytes) AS size FROM pickup_photos WHERE request_id = $1 ORDER BY id', [id])).rows;
  return { ...rows[0], events, photos };
}

/** Change le statut et écrit l'historique dans la même transaction. */
export async function updateStatus(pool, id, status, actor) {
  if (!Object.hasOwn(STATUSES, status)) return false;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query('SELECT status FROM pickup_requests WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows.length) {
      await client.query('ROLLBACK');
      return false;
    }
    const from = cur.rows[0].status;
    if (from !== status) {
      await client.query('UPDATE pickup_requests SET status = $2, updated_at = now() WHERE id = $1', [id, status]);
      await client.query(
        'INSERT INTO pickup_request_events (request_id, from_status, to_status, actor) VALUES ($1,$2,$3,$4)',
        [id, from, status, actor],
      );
    }
    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function deleteWhere(pool, sql, args, reason, actor, subject = 'demande') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(sql, args);
    for (const r of rows) {
      await client.query('INSERT INTO deletion_log (request_id, reason, actor, subject) VALUES ($1,$2,$3,$4)', [r.id, reason, actor, subject]);
    }
    await client.query('COMMIT');
    return rows.map((r) => r.id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export function deleteRequest(pool, id, actor) {
  return deleteWhere(pool, 'DELETE FROM pickup_requests WHERE id = $1 RETURNING id', [id], 'manuel', actor);
}

export async function exportByEmail(pool, email) {
  const { rows } = await pool.query(
    `SELECT id, name, phone, email, city, postal, service, volume, wished_date, details, status, lang, consent_at, created_at,
            (SELECT count(*)::int FROM pickup_photos ph WHERE ph.request_id = pickup_requests.id) AS photos
       FROM pickup_requests WHERE email = $1 ORDER BY created_at`,
    [email],
  );
  const signups = (await pool.query('SELECT email, lang, consent_at, created_at FROM signups WHERE email = $1', [email])).rows;
  return { demandes: rows, inscriptions: signups };
}

export async function eraseByEmail(pool, email, actor) {
  const ids = await deleteWhere(pool, 'DELETE FROM pickup_requests WHERE email = $1 RETURNING id', [email], 'effacement_courriel', actor);
  const s = await deleteWhere(pool, 'DELETE FROM signups WHERE email = $1 RETURNING id', [email], 'desinscription', actor, 'inscription');
  return { demandes: ids.length, inscriptions: s.length };
}

export async function getPhoto(pool, id) {
  const { rows } = await pool.query('SELECT mime, bytes FROM pickup_photos WHERE id = $1', [id]);
  return rows[0] || null;
}

// ---------- droits (Loi 25) ----------

export async function insertPrivacyRequest(pool, r) {
  const { rows } = await pool.query(
    'INSERT INTO privacy_requests (name, contact, kind, details, lang) VALUES ($1,$2,$3,$4,$5) RETURNING id',
    [r.name, r.contact, r.kind, r.details, r.lang],
  );
  return rows[0].id;
}

export async function setPrivacyNotificationSent(pool, id, sent) {
  await pool.query('UPDATE privacy_requests SET notification_sent = $2 WHERE id = $1', [id, sent]);
}

export async function listPrivacyRequests(pool) {
  return (await pool.query(
    `SELECT id, name, contact, kind, details, lang, status, handled_by, handled_at, notification_sent, created_at
       FROM privacy_requests ORDER BY (status = 'recue') DESC, created_at DESC LIMIT 200`,
  )).rows;
}

export async function markPrivacyHandled(pool, id, actor) {
  const r = await pool.query(
    "UPDATE privacy_requests SET status = 'traitee', handled_by = $2, handled_at = now() WHERE id = $1 AND status = 'recue' RETURNING id",
    [id, actor],
  );
  return r.rowCount === 1;
}

// ---------- inscription ----------

/** Idempotent : un courriel déjà inscrit n'est ni dupliqué ni signalé. */
export async function insertSignup(pool, email, lang) {
  await pool.query(
    'INSERT INTO signups (email, lang, consent_at) VALUES ($1,$2, now()) ON CONFLICT (email) DO NOTHING',
    [email, lang],
  );
}

export async function countSignups(pool) {
  return (await pool.query('SELECT count(*)::int AS n FROM signups')).rows[0].n;
}

/** Supprime seulement les dossiers TERMINÉS inactifs depuis `days` jours. */
export async function purgeExpired(pool, days) {
  const ids = await deleteWhere(
    pool,
    `DELETE FROM pickup_requests WHERE status = 'termine' AND updated_at < now() - make_interval(days => $1) RETURNING id`,
    [days],
    'retention_180j',
    'systeme',
  );
  await deleteWhere(
    pool,
    "DELETE FROM privacy_requests WHERE status = 'traitee' AND handled_at < now() - interval '365 days' RETURNING id",
    [],
    'retention_droits_365j',
    'systeme',
    'droits',
  );
  await pool.query("DELETE FROM rate_events WHERE created_at < now() - interval '1 day'");
  return ids;
}
