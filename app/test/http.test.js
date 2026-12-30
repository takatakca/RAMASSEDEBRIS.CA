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
import { jpegWithExif, pngWithText } from './fixtures.js';
import { assertHealth } from './verify-health.js';

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error('TEST_DATABASE_URL requis (PostgreSQL jetable).');
if (!/test|ci/i.test(new URL(DB).pathname)) throw new Error('Refus : le nom de la base de test doit contenir « test » ou « ci ».');

let pool, server, baseUrl, outbox, smtpFails;
const ADMIN_PASS = 'mot-de-passe-de-test-long';
const NOW = new Date('2026-12-05T15:00:00Z');
const TEST_SHA = 'a'.repeat(40);
let ipCounter = 0;
const nextIp = () => `203.0.113.${++ipCounter}`;

async function startApp(overrides = {}, port = 0) {
  const config = {
    ...loadConfig({ DATABASE_URL: DB, RDB_SECRET: 't'.repeat(40), PUBLIC_URL: 'https://ramassedebris.test', RDB_TRUST_PROXY: '1', SOURCE_COMMIT: TEST_SHA }),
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
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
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

test('SEO : URLs canoniques explicites par langue et sitemap public seulement', async () => {
  for (const pathname of ['/', '/confidentialite']) {
    for (const lang of ['fr', 'en', 'es']) {
      const res = await fetch(baseUrl + pathname + '?lang=' + lang + '&resultat=invalid', { headers: { 'X-Forwarded-Host': 'untrusted.example' } });
      assert.equal(res.status, 200);
      const body = await res.text();
      assert.ok(body.includes('<link rel="canonical" href="https://ramassedebris.test' + pathname + '?lang=' + lang + '">'));
      assert.ok(body.includes('hreflang="x-default"'));
      assert.ok(!body.includes('untrusted.example'));
    }
  }
  const sitemap = await fetch(baseUrl + '/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('content-type'), /application\/xml/);
  const xml = await sitemap.text();
  assert.equal((xml.match(/<loc>/g) || []).length, 6);
  assert.ok(xml.includes('https://ramassedebris.test/confidentialite?lang=es'));
  assert.ok(!xml.includes('/admin'));
  const robots = await (await fetch(baseUrl + '/robots.txt')).text();
  assert.match(robots, /Disallow: \/admin/);
  assert.ok(robots.includes('Sitemap: https://ramassedebris.test/sitemap.xml'));
});

test('healthz : service, base et révision exacte, sans cache ni redirection', async () => {
  const res = await fetch(baseUrl + '/healthz', { redirect: 'error' });
  await assertHealth(res, TEST_SHA);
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

test('limite concurrente : 12 demandes valides, seulement 5 acceptées et persistées', async () => {
  const ip = nextIp();
  const before = await count();
  const { cookie, token } = await openForm(ip);
  const responses = await Promise.all(Array.from({ length: 12 }, () =>
    post('/demande', { rdb_csrf: token, ...valid() }, { cookie, ip })));
  const locations = responses.map((res) => res.headers.get('location'));
  assert.equal(locations.filter((v) => v === '/?resultat=sent#demande').length, 5);
  assert.equal(locations.filter((v) => v === '/?resultat=limited#demande').length, 7);
  assert.equal(await count(), before + 5);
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
  assert.equal(res.headers.get('location'), '/admin/confidentialite?efface=2&inscriptions=0');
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

// ---------- langues, Loi 25, photos, inscription, aide ----------


test('langue : navigateur par défaut, ?lang mémorisé, cookie prioritaire', async () => {
  let res = await fetch(baseUrl + '/', { headers: { 'Accept-Language': 'es-MX,es;q=0.9' } });
  let body = await res.text();
  assert.match(body, /<html lang="es">/);
  assert.match(body, /Solicite su recogida/);
  assert.match(body, /hreflang="en"/);
  res = await fetch(baseUrl + '/?lang=en', { headers: { 'Accept-Language': 'es' } });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('rdb_lang=en'));
  assert.match(cookie, /Max-Age=31536000/);
  assert.match(await res.text(), /Request your pickup/);
  res = await fetch(baseUrl + '/confidentialite', { headers: { 'Accept-Language': 'es', Cookie: 'rdb_lang=en' } });
  body = await res.text();
  assert.match(body, /<html lang="en-CA">/);
  assert.match(body, /Privacy policy/);
  res = await fetch(baseUrl + '/', { headers: { 'Accept-Language': 'de' } });
  assert.match(await res.text(), /Demandez votre ramassage/);
});

test('Loi 25 : responsable nommé et droits décrits dans les 3 langues, aucun traceur', async () => {
  for (const [lang, word] of [['fr', 'Responsable de la protection'], ['en', 'Person in charge'], ['es', 'Responsable de la protección']]) {
    const body = await (await fetch(baseUrl + '/confidentialite?lang=' + lang)).text();
    assert.match(body, /Pierre Lévesque/);
    assert.ok(body.includes(word), lang);
    assert.match(body, /cai\.gouv\.qc\.ca/);
    assert.match(body, /action="\/confidentialite\/demande"/);
    assert.doesNotMatch(body, /googletagmanager|google-analytics|facebook\.net|gtag\(/);
  }
});

test('aide : bulle présente sur les pages publiques, absente de l’admin', async () => {
  for (const path of ['/?lang=fr', '/?lang=en', '/?lang=es', '/confidentialite']) {
    assert.match(await (await fetch(baseUrl + path)).text(), /class="help" id="rdb-help"/);
  }
  const admin = await (await fetch(baseUrl + '/admin', { headers: { Authorization: ADMIN, 'X-Forwarded-For': nextIp() } })).text();
  assert.doesNotMatch(admin, /rdb-help/);
});

async function openPrivacy(ip) {
  const res = await fetch(baseUrl + '/confidentialite', { headers: { 'X-Forwarded-For': ip } });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('rdb_csrf=')).split(';')[0];
  const token = /name="csrf" value="([^"]+)"/.exec(await res.text())[1];
  return { cookie, token };
}

test('droits : demande publique enregistrée, alerte sans donnée personnelle, suivi admin', async () => {
  outbox.length = 0;
  const ip = nextIp();
  const { cookie, token } = await openPrivacy(ip);
  let res = await post('/confidentialite/demande', { csrf: token, name: 'Rita Droits', contact: 'rita@exemple.ca', kind: 'pirate', lang: 'es' }, { cookie, ip });
  assert.equal(res.headers.get('location'), '/confidentialite?resultat=invalid#droits');
  res = await post('/confidentialite/demande', { csrf: token, name: 'Rita Droits', contact: 'Rita@Exemple.ca', kind: 'acces', details: 'Copie de mes données', lang: 'es' }, { cookie, ip });
  assert.equal(res.headers.get('location'), '/confidentialite?resultat=droits#droits');
  const row = (await pool.query("SELECT * FROM privacy_requests WHERE name = 'Rita Droits'")).rows[0];
  assert.equal(row.kind, 'acces');
  assert.equal(row.lang, 'es');
  assert.equal(row.contact, 'rita@exemple.ca');
  assert.equal(row.notification_sent, true);
  assert.equal(outbox.length, 1);
  assert.match(outbox[0].subject, /Loi 25/);
  assert.ok(!JSON.stringify(outbox[0]).includes('Rita') && !JSON.stringify(outbox[0]).includes('exemple.ca'));
  const page = await (await fetch(baseUrl + '/confidentialite?resultat=droits&lang=es')).text();
  assert.match(page, /30 días/);

  const list = await adminPage('/admin');
  assert.match(list.body, /demande\(s\) Loi 25 à traiter/);
  const d = await adminPage('/admin/droits');
  assert.match(d.body, /Rita Droits/);
  assert.match(d.body, /Échéance/);
  res = await post(`/admin/droits/${row.id}/traitee`, { csrf: d.csrf }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 303);
  const after = (await pool.query('SELECT status, handled_by FROM privacy_requests WHERE id = $1', [row.id])).rows[0];
  assert.deepEqual(after, { status: 'traitee', handled_by: 'matt' });
  res = await post(`/admin/droits/${row.id}/traitee`, { csrf: d.csrf }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal(res.status, 400);

  await pool.query("UPDATE privacy_requests SET handled_at = now() - interval '366 days' WHERE id = $1", [row.id]);
  await purgeExpired(pool, 180);
  assert.equal((await pool.query('SELECT 1 FROM privacy_requests WHERE id = $1', [row.id])).rowCount, 0);
  assert.equal((await pool.query("SELECT 1 FROM deletion_log WHERE subject = 'droits' AND reason = 'retention_droits_365j'")).rowCount, 1);
});

async function multipartSubmit(fields, photos, ip = nextIp()) {
  const { cookie, token } = await openForm(ip);
  const fd = new FormData();
  fd.append('rdb_csrf', token);
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (const [name, buf, type] of photos) fd.append('rdb_photos', new Blob([buf], { type }), name);
  return fetch(baseUrl + '/demande', { method: 'POST', body: fd, headers: { Cookie: cookie, 'X-Forwarded-For': ip }, redirect: 'manual' });
}

test('photos : enregistrées sans métadonnées, visibles seulement par l’admin', async () => {
  const res = await multipartSubmit({ ...valid(), rdb_name: 'Fanny Photos', rdb_lang: 'en' }, [
    ['divan.jpg', jpegWithExif(), 'image/jpeg'],
    ['frigo.png', pngWithText(), 'image/png'],
  ]);
  assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
  const req = (await pool.query("SELECT id, lang FROM pickup_requests WHERE name = 'Fanny Photos'")).rows[0];
  assert.equal(req.lang, 'en');
  const photos = (await pool.query('SELECT id, mime, bytes FROM pickup_photos WHERE request_id = $1 ORDER BY id', [req.id])).rows;
  assert.deepEqual(photos.map((p) => p.mime), ['image/jpeg', 'image/png']);
  for (const p of photos) assert.ok(!p.bytes.includes('GPS') && !p.bytes.includes('Nom Prive'));

  const anon = await fetch(`${baseUrl}/admin/photos/${photos[0].id}`, { headers: { 'X-Forwarded-For': nextIp() } });
  assert.equal(anon.status, 401);
  const img = await fetch(`${baseUrl}/admin/photos/${photos[0].id}`, { headers: { Authorization: ADMIN, 'X-Forwarded-For': nextIp() } });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.match(img.headers.get('cache-control'), /no-store/);
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(photos[0].bytes));
  const detail = await adminPage(`/admin/demandes/${req.id}`);
  assert.match(detail.body, new RegExp(`/admin/photos/${photos[1].id}`));

  const d = detail;
  await post(`/admin/demandes/${req.id}/supprimer`, { csrf: d.csrf, confirm: '1' }, { cookie: d.cookie, ip: d.ip, auth: ADMIN });
  assert.equal((await pool.query('SELECT 1 FROM pickup_photos WHERE request_id = $1', [req.id])).rowCount, 0);
});

test('photos refusées : faux type, trop nombreuses ou trop lourdes — rien enregistré', async () => {
  const before = await count();
  const cases = [
    [['script.jpg', Buffer.from('<script>alert(1)</script>'), 'image/jpeg']],
    [1, 2, 3, 4].map((i) => [`p${i}.jpg`, jpegWithExif(), 'image/jpeg']),
    [['enorme.jpg', Buffer.concat([jpegWithExif(), Buffer.alloc(5 * 1024 * 1024)]), 'image/jpeg']],
  ];
  for (const photos of cases) {
    const res = await multipartSubmit(valid(), photos);
    assert.equal(res.headers.get('location'), '/?resultat=photo#demande');
  }
  assert.equal(await count(), before);
  const page = await (await fetch(baseUrl + '/?resultat=photo&lang=es')).text();
  assert.match(page, /Se rechazó una foto/);
});

test('formulaire sans photo en multipart (navigateur sans fichier choisi)', async () => {
  const { cookie, token } = await openForm(nextIp());
  const fd = new FormData();
  fd.append('rdb_csrf', token);
  for (const [k, v] of Object.entries({ ...valid(), rdb_name: 'Sans Photo' })) fd.append(k, v);
  fd.append('rdb_photos', new Blob([]), '');
  const res = await fetch(baseUrl + '/demande', { method: 'POST', body: fd, headers: { Cookie: cookie, 'X-Forwarded-For': nextIp() }, redirect: 'manual' });
  assert.equal(res.headers.get('location'), '/?resultat=sent#demande');
});

test('inscription : désactivée tant qu’aucune offre n’est fournie (aucun rabais inventé)', async () => {
  const page = await (await fetch(baseUrl + '/')).text();
  assert.doesNotMatch(page, /rdb-signup/);
  const res = await post('/inscription', { email: 'x@exemple.ca', consent: '1' });
  assert.equal(res.status, 404);
});

test('inscription : pop-up traduit, une fois, puis plus jamais pour un inscrit; export et effacement', async () => {
  const offer = { fr: 'Offre FR de test', en: 'Test EN offer', es: 'Oferta ES de prueba' };
  const { srv, url } = await startApp({ signupOffer: offer });
  try {
    for (const [lang, text] of Object.entries(offer)) {
      assert.ok((await (await fetch(`${url}/?lang=${lang}`)).text()).includes(text));
    }
    const res0 = await fetch(url + '/', { headers: { 'X-Forwarded-For': '198.51.100.7' } });
    const cookie = res0.headers.getSetCookie().find((c) => c.startsWith('rdb_csrf=')).split(';')[0];
    const html0 = await res0.text();
    const token = /action="\/inscription"[\s\S]*?name="csrf" value="([^"]+)"/.exec(html0)[1];
    const send = (body) => fetch(url + '/inscription', {
      method: 'POST', redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie, 'X-Forwarded-For': '198.51.100.7' },
      body: new URLSearchParams(body),
    });
    let res = await send({ csrf: token, email: 'nina@exemple.ca' });
    assert.equal(res.headers.get('location'), '/?resultat=invalid#demande');
    res = await send({ csrf: token, email: 'Nina@Exemple.ca', consent: '1', lang: 'es' });
    assert.equal(res.headers.get('location'), '/?resultat=inscrit#demande');
    const signed = res.headers.getSetCookie().find((c) => c.startsWith('rdb_inscrit=1'));
    assert.ok(signed);
    res = await send({ csrf: token, email: 'nina@exemple.ca', consent: '1' });
    assert.equal((await pool.query("SELECT lang FROM signups WHERE email = 'nina@exemple.ca'")).rows[0].lang, 'es');
    const after = await (await fetch(url + '/', { headers: { Cookie: 'rdb_inscrit=1' } })).text();
    assert.doesNotMatch(after, /rdb-signup/);
  } finally {
    srv.close();
  }
  const p = await adminPage('/admin/confidentialite');
  let res = await post('/admin/confidentialite/export', { csrf: p.csrf, email: 'nina@exemple.ca' }, { cookie: p.cookie, ip: p.ip, auth: ADMIN });
  const j = await res.json();
  assert.equal(j.inscriptions.length, 1);
  assert.equal(j.responsable, 'Pierre Lévesque');
  res = await post('/admin/confidentialite/effacer', { csrf: p.csrf, email: 'nina@exemple.ca', confirm: '1' }, { cookie: p.cookie, ip: p.ip, auth: ADMIN });
  assert.equal(res.headers.get('location'), '/admin/confidentialite?efface=0&inscriptions=1');
  assert.equal((await pool.query("SELECT 1 FROM signups WHERE email = 'nina@exemple.ca'")).rowCount, 0);
});
