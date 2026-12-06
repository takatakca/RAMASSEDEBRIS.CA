// Essais HTTP de bout en bout contre un VRAI PostgreSQL (jetable).
// Exige TEST_DATABASE_URL ; la base indiquée est entièrement réinitialisée.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createPool, migrate } from '../src/db.js';
import { createApp } from '../src/app.js';
import { createNotifier } from '../src/mailer.js';
import { hashPassword } from '../src/security.js';
import { loadConfig } from '../src/config.js';
import { purgeExpired } from '../src/repo.js';

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error('TEST_DATABASE_URL requis (PostgreSQL jetable).');
if (!/test|ci/i.test(new URL(DB).pathname)) throw new Error('Refus : le nom de la base de test doit contenir « test » ou « ci ».');

let pool, server, baseUrl, outbox, smtpFails;
const ADMIN_PASS = 'mot-de-passe-de-test-long';
const NOW = new Date('2026-12-05T15:00:00Z');
let ipCounter = 0;
const nextIp = () => `203.0.113.${++ipCounter}`;

async function startApp(overrides = {}) {
  const config = {
    ...loadConfig({ DATABASE_URL: DB, RDB_SECRET: 't'.repeat(40), PUBLIC_URL: 'https://ramassedebris.test', RDB_TRUST_PROXY: '1' }),
    admin: { user: 'matt', passwordHash: await hashPassword(ADMIN_PASS) },
    ...overrides,
  };
  const transport = {
    async sendMail(msg) {
      if (smtpFails) throw new Error('SMTP indisponible');
      outbox.push(msg);
      return { accepted: [msg.to] };
    },
  };
  const notifier = createNotifier({ from: 'site@ramassedebris.test', to: 'equipe@ramassedebris.test' }, config.publicUrl, transport);
  const srv = http.createServer(createApp({ pool, config, notifier, now: () => NOW }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, url: `http://127.0.0.1:${srv.address().port}` };
}

before(async () => {
  pool = createPool(DB);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(pool);
  await migrate(pool); // idempotent
  outbox = [];
  smtpFails = false;
  ({ srv: server, url: baseUrl } = await startApp());
});

after(async () => {
  server.close();
  await pool.end();
});

async function openForm(ip) {
  const res = await fetch(baseUrl + '/', { headers: { 'X-Forwarded-For': ip } });
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const token = /name="rdb_csrf" value="([^"]+)"/.exec(await res.text())[1];
  return { cookie, token };
}

const valid = () => ({
  rdb_name: 'Marie Tremblay', rdb_phone: '514 555-0101', rdb_email: 'marie@exemple.ca', rdb_city: 'LaSalle',
  rdb_postal: 'H8N 1X1', rdb_service: 'renovation', rdb_volume: 'grand', rdb_date: '2026-12-12',
  rdb_details: 'Gypse et bois de rénovation, sous-sol, accès par la cour.', rdb_consent: '1',
});

async function post(path, body, { cookie = '', ip = nextIp(), auth } = {}) {
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Forwarded-For': ip };
  if (cookie) headers.Cookie = cookie;
  if (auth) headers.Authorization = auth;
  return fetch(baseUrl + path, { method: 'POST', headers, body: typeof body === 'string' ? body : new URLSearchParams(body), redirect: 'manual' });
}

async function submit(fields, ip = nextIp()) {
  const { cookie, token } = await openForm(ip);
  return post('/demande', { rdb_csrf: token, ...fields }, { cookie, ip });
}

const count = async () => (await pool.query('SELECT count(*)::int n FROM pickup_requests')).rows[0].n;
const basic = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');
const ADMIN = basic('matt', ADMIN_PASS);

test('page publique : en-têtes de sécurité, aucune mention WordPress', async () => {
  const res = await fetch(baseUrl + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  const body = await res.text();
  assert.match(body, /514 825-2825/);
  assert.doesNotMatch(body, /wordpress/i);
});

test('healthz : base vérifiée', async () => {
  const res = await fetch(baseUrl + '/healthz');
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.db, 'ok');
  assert.equal(j.service, 'ramassedebris');
});

test('demande valide : enregistrée, alerte sans donnée client, PRG 303', async () => {
  outbox.length = 0;
  const before = await count();
  const res = await submit(valid());
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
  assert.equal(await count(), before + 1);
  const row = (await pool.query('SELECT * FROM pickup_requests ORDER BY id DESC LIMIT 1')).rows[0];
  assert.equal(row.status, 'nouveau');
  assert.equal(row.notification_sent, true);
  assert.equal(row.email, 'marie@exemple.ca');
  assert.equal(outbox.length, 1);
  const mail = JSON.stringify(outbox[0]);
  for (const secret of ['Tremblay', '555-0101', 'marie@exemple.ca', 'Gypse', 'LaSalle']) assert.ok(!mail.includes(secret), secret);
  assert.match(outbox[0].text, new RegExp(`/admin/demandes/${row.id}`));
});

test('sans jeton ou jeton d’un autre cookie : expiré, rien enregistré', async () => {
  const before = await count();
  let res = await post('/demande', valid());
  assert.equal(res.headers.get('location'), '/?resultat=expired#demande');
  const a = await openForm(nextIp());
  const b = await openForm(nextIp());
  res = await post('/demande', { ...valid(), rdb_csrf: a.token }, { cookie: b.cookie });
  assert.equal(res.headers.get('location'), '/?resultat=expired#demande');
  assert.equal(await count(), before);
});

test('pot de miel : réponse neutre, rien enregistré', async () => {
  const before = await count();
  const res = await submit({ ...valid(), rdb_website: 'http://spam' });
  assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
  assert.equal(await count(), before);
});

test('champs invalides, répétés ou trop gros : refusés sans écriture', async () => {
  const before = await count();
  for (const bad of [
    { ...valid(), rdb_name: 'x'.repeat(101) },
    { ...valid(), rdb_consent: '' },
    { ...valid(), rdb_date: '2027-12-31' },
    { ...valid(), rdb_service: 'piscine' },
  ]) {
    const res = await submit(bad);
    assert.equal(res.headers.get('location'), '/?resultat=invalid#demande');
  }
  const ip = nextIp();
  const { cookie, token } = await openForm(ip);
  const dup = new URLSearchParams({ rdb_csrf: token, ...valid() });
  dup.append('rdb_email', 'autre@exemple.ca');
  let res = await post('/demande', dup.toString(), { cookie, ip });
  assert.equal(res.headers.get('location'), '/?resultat=invalid#demande');
  res = await post('/demande', `rdb_csrf=${token}&rdb_details=${'a'.repeat(20000)}`, { cookie, ip });
  assert.equal(res.headers.get('location'), '/?resultat=invalid#demande');
  assert.equal(await count(), before);
});

test('mauvais type de contenu ou méthode', async () => {
  const res = await fetch(baseUrl + '/demande', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', redirect: 'manual' });
  assert.equal(res.status, 415);
  assert.equal((await fetch(baseUrl + '/demande')).status, 405);
});

test('limite : 5 demandes par IP et par heure', async () => {
  const ip = nextIp();
  for (let i = 0; i < 5; i += 1) {
    const res = await submit(valid(), ip);
    assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
  }
  const res = await submit(valid(), ip);
  assert.equal(res.headers.get('location'), '/?resultat=limited#demande');
  const other = await submit(valid());
  assert.equal(other.headers.get('location'), '/?resultat=sent#demande');
  const stored = (await pool.query('SELECT ip_hash FROM rate_events LIMIT 1')).rows[0].ip_hash;
  assert.ok(!stored.includes('203.0.113'));
});

test('échec SMTP : demande conservée, alerte marquée non envoyée et signalée en admin', async () => {
  smtpFails = true;
  try {
    const res = await submit({ ...valid(), rdb_name: 'Client Sans Alerte' });
    assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
  } finally {
    smtpFails = false;
  }
  const row = (await pool.query("SELECT notification_sent FROM pickup_requests WHERE name = 'Client Sans Alerte'")).rows[0];
  assert.equal(row.notification_sent, false);
  const page = await (await fetch(baseUrl + '/admin?q=Sans+Alerte', { headers: { Authorization: ADMIN } })).text();
  assert.match(page, /Alerte SMTP non envoyée/);
});

test('admin : authentification obligatoire et blocage après 10 échecs', async () => {
  const ip = nextIp();
  let res = await fetch(baseUrl + '/admin', { headers: { 'X-Forwarded-For': ip } });
  assert.equal(res.status, 401);
  assert.match(res.headers.get('www-authenticate'), /Basic/);
  for (let i = 0; i < 10; i += 1) {
    res = await fetch(baseUrl + '/admin', { headers: { 'X-Forwarded-For': ip, Authorization: basic('matt', 'faux') } });
    assert.equal(res.status, 401);
  }
  res = await fetch(baseUrl + '/admin', { headers: { 'X-Forwarded-For': ip, Authorization: ADMIN } });
  assert.equal(res.status, 429);
  res = await fetch(baseUrl + '/admin', { headers: { 'X-Forwarded-For': nextIp(), Authorization: ADMIN } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control'), /no-store/);
});

test('admin non configuré : 503 (échoue fermé)', async () => {
  const { srv, url } = await startApp({ admin: { user: '', passwordHash: '' } });
  try {
    const res = await fetch(url + '/admin', { headers: { Authorization: ADMIN } });
    assert.equal(res.status, 503);
  } finally {
    srv.close();
  }
});

async function adminPage(path, ip = nextIp()) {
  const res = await fetch(baseUrl + path, { headers: { Authorization: ADMIN, 'X-Forwarded-For': ip } });
  const body = await res.text();
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  const csrf = (/name="csrf" value="([^"]+)"/.exec(body) || [])[1];
  return { res, body, cookie, csrf, ip };
}

test('admin : recherche, filtre, statut avec historique, CSRF', async () => {
  await submit({ ...valid(), rdb_name: 'Paul Recherche', rdb_postal: 'H4E 2Z2' });
  const id = (await pool.query("SELECT id FROM pickup_requests WHERE name = 'Paul Recherche'")).rows[0].id;
  let page = await adminPage('/admin?q=h4e');
  assert.match(page.body, /Paul Recherche/);
  page = await adminPage('/admin?q=%25');
  assert.doesNotMatch(page.body, /Paul Recherche/); // % traité littéralement
  page = await adminPage('/admin?statut=termine&q=Paul');
  assert.doesNotMatch(page.body, /Paul Recherche/);

  const d = await adminPage(`/admin/demandes/${id}`);
  let res = await post(`/admin/demandes/${id}/statut`, { status: 'planifie' }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 403);
  res = await post(`/admin/demandes/${id}/statut`, { status: 'inconnu', csrf: d.csrf }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 400);
  res = await post(`/admin/demandes/${id}/statut`, { status: 'planifie', csrf: d.csrf }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 303);
  const ev = (await pool.query('SELECT * FROM pickup_request_events WHERE request_id = $1', [id])).rows;
  assert.equal(ev.length, 1);
  assert.equal(ev[0].from_status, 'nouveau');
  assert.equal(ev[0].to_status, 'planifie');
  assert.equal(ev[0].actor, 'matt');
  page = await adminPage('/admin?statut=planifie&q=Paul');
  assert.match(page.body, /Paul Recherche/);
});

test('admin : suppression manuelle confirmée et journalisée sans donnée client', async () => {
  await submit({ ...valid(), rdb_name: 'Suzie Supprimer', rdb_email: '' });
  const id = (await pool.query("SELECT id FROM pickup_requests WHERE name = 'Suzie Supprimer'")).rows[0].id;
  const d = await adminPage(`/admin/demandes/${id}`);
  let res = await post(`/admin/demandes/${id}/supprimer`, { csrf: d.csrf }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 400);
  res = await post(`/admin/demandes/${id}/supprimer`, { csrf: d.csrf, confirm: '1' }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 303);
  assert.equal((await pool.query('SELECT 1 FROM pickup_requests WHERE id = $1', [id])).rowCount, 0);
  const log = (await pool.query('SELECT * FROM deletion_log WHERE request_id = $1', [id])).rows[0];
  assert.equal(log.reason, 'manuel');
  assert.equal(log.actor, 'matt');
  assert.ok(!JSON.stringify(log).includes('Suzie'));
  assert.equal((await adminPage(`/admin/demandes/${id}`)).res.status, 404);
});

test('admin : export puis effacement par courriel vérifié', async () => {
  await submit({ ...valid(), rdb_email: 'Acces@Exemple.ca', rdb_name: 'Alice Acces' });
  await submit({ ...valid(), rdb_email: 'acces@exemple.ca', rdb_name: 'Alice Acces' });
  const p = await adminPage('/admin/confidentialite');
  let res = await post('/admin/confidentialite/export', { csrf: p.csrf, email: 'ACCES@exemple.ca' }, { cookie: p.cookie, ip: p.ip, auth: ADMIN });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-disposition'), /attachment/);
  const j = await res.json();
  assert.equal(j.demandes.length, 2);
  res = await post('/admin/confidentialite/effacer', { csrf: p.csrf, email: 'pas-valide' }, { cookie: p.cookie, ip: p.ip, auth: ADMIN });
  assert.equal(res.status, 400);
  res = await post('/admin/confidentialite/effacer', { csrf: p.csrf, email: 'acces@exemple.ca', confirm: '1' }, { cookie: p.cookie, ip: p.ip, auth: ADMIN });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/admin/confidentialite?efface=2');
  assert.equal((await pool.query("SELECT 1 FROM pickup_requests WHERE email = 'acces@exemple.ca'")).rowCount, 0);
  assert.equal((await pool.query("SELECT 1 FROM deletion_log WHERE reason = 'effacement_courriel'")).rowCount, 2);
});

test('rétention : seuls les dossiers terminés depuis 180 jours sont purgés', async () => {
  await submit({ ...valid(), rdb_name: 'Vieux Termine' });
  await submit({ ...valid(), rdb_name: 'Vieux Ouvert' });
  await submit({ ...valid(), rdb_name: 'Recent Termine' });
  await pool.query("UPDATE pickup_requests SET status = 'termine', updated_at = now() - interval '181 days' WHERE name = 'Vieux Termine'");
  await pool.query("UPDATE pickup_requests SET updated_at = now() - interval '400 days' WHERE name = 'Vieux Ouvert'");
  await pool.query("UPDATE pickup_requests SET status = 'termine', updated_at = now() - interval '10 days' WHERE name = 'Recent Termine'");
  const ids = await purgeExpired(pool, 180);
  assert.equal(ids.length, 1);
  const names = (await pool.query("SELECT name FROM pickup_requests WHERE name IN ('Vieux Termine','Vieux Ouvert','Recent Termine')")).rows.map((r) => r.name).sort();
  assert.deepEqual(names, ['Recent Termine', 'Vieux Ouvert']);
});

test('contraintes PostgreSQL : la base refuse un statut ou service hors liste', async () => {
  await assert.rejects(pool.query(
    "INSERT INTO pickup_requests (name, phone, city, service, volume, details, consent_at, status) VALUES ('Ab','5145550101','Ville','piscine','petit','dix caractères',now(),'nouveau')",
  ));
});
