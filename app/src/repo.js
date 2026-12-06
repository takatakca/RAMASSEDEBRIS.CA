import { STATUSES } from './validation.js';

const PAGE_SIZE = 20;

export async function countRecentAttempts(pool, ipHash) {
  const { rows } = await pool.query(
    "SELECT count(*)::int AS n FROM rate_events WHERE ip_hash = $1 AND created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return rows[0].n;
}

export async function recordAttempt(pool, ipHash) {
  await pool.query('INSERT INTO rate_events (ip_hash) VALUES ($1)', [ipHash]);
}

export async function insertRequest(pool, v) {
  const { rows } = await pool.query(
    `INSERT INTO pickup_requests
       (name, phone, email, city, postal, service, volume, wished_date, details, consent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now()) RETURNING id`,
    [v.name, v.phone, v.email, v.city, v.postal, v.service, v.volume, v.date || null, v.details],
  );
  return rows[0].id;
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
    `SELECT id, name, phone, email, city, postal, service, volume, wished_date, status, notification_sent, created_at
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
  return { ...rows[0], events };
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

async function deleteWhere(pool, sql, args, reason, actor) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(sql, args);
    for (const r of rows) {
      await client.query('INSERT INTO deletion_log (request_id, reason, actor) VALUES ($1,$2,$3)', [r.id, reason, actor]);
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
    `SELECT id, name, phone, email, city, postal, service, volume, wished_date, details, status, consent_at, created_at
       FROM pickup_requests WHERE email = $1 ORDER BY created_at`,
    [email],
  );
  return rows;
}

export function eraseByEmail(pool, email, actor) {
  return deleteWhere(pool, 'DELETE FROM pickup_requests WHERE email = $1 RETURNING id', [email], 'effacement_courriel', actor);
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
  await pool.query("DELETE FROM rate_events WHERE created_at < now() - interval '1 day'");
  return ids;
}
