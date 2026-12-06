import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareValues, validate, todayIn, isEmail, cleanLine, cleanText } from '../src/validation.js';
import { makeCsrfToken, checkCsrfToken, hashPassword, verifyPassword, FailureLimiter, parseCookies } from '../src/security.js';
import { loadConfig } from '../src/config.js';

const TODAY = '2026-12-05';
const base = () => ({
  rdb_name: 'Marie Tremblay', rdb_phone: '514 555-0101', rdb_email: 'Marie@Example.ca', rdb_city: 'LaSalle',
  rdb_postal: 'h8n 1x1', rdb_service: 'meubles', rdb_volume: 'moyen', rdb_date: '2026-12-10',
  rdb_details: 'Divan trois places et deux commodes, escalier.',
});
const params = (o) => new URLSearchParams(o);

test('demande valide : nettoyage et normalisation', () => {
  const v = prepareValues(params(base()));
  assert.equal(v.email, 'marie@example.ca');
  assert.equal(v.postal, 'H8N 1X1');
  assert.equal(validate(v, true, TODAY), true);
});

test('consentement obligatoire', () => {
  assert.equal(validate(prepareValues(params(base())), false, TODAY), false);
});

test('champs facultatifs vides acceptés', () => {
  const o = { ...base(), rdb_email: '', rdb_postal: '', rdb_date: '' };
  assert.equal(validate(prepareValues(params(o)), true, TODAY), true);
});

test('champ répété (équivalent tableau) refusé, même facultatif', () => {
  const p = params(base());
  p.append('rdb_email', 'x@y.ca');
  assert.equal(prepareValues(p), null);
});

test('valeurs trop longues refusées sans troncature (D-016)', () => {
  assert.equal(prepareValues(params({ ...base(), rdb_name: 'a'.repeat(101) })), null);
  assert.equal(prepareValues(params({ ...base(), rdb_details: 'é'.repeat(1501) })), null);
  assert.equal(prepareValues(params({ ...base(), rdb_city: 'x'.repeat(5000) })), null);
  const ok = prepareValues(params({ ...base(), rdb_details: 'é'.repeat(1500) }));
  assert.equal(validate(ok, true, TODAY), true);
});

test('balises retirées, sauts de ligne conservés dans la description', () => {
  assert.equal(cleanLine(' <b>Jean</b>\n  Roy '), 'Jean Roy');
  assert.equal(cleanText('Ligne 1\r\nLigne <script>x</script>2'), 'Ligne 1\nLigne x2');
});

test('règles de validation métier', () => {
  const bad = [
    { rdb_name: 'A' }, { rdb_city: 'Q' }, { rdb_details: 'court' }, { rdb_phone: 'abc' },
    { rdb_phone: '123' }, { rdb_service: 'piscine' }, { rdb_volume: 'enorme' }, { rdb_email: 'pas-un-courriel' },
    { rdb_postal: '12345' }, { rdb_date: '2026-12-04' }, { rdb_date: '2027-06-04' }, { rdb_date: '2026-02-30' },
    { rdb_date: '05/12/2026' },
  ];
  for (const change of bad) {
    const v = prepareValues(params({ ...base(), ...change }));
    assert.equal(v !== null && validate(v, true, TODAY), false, JSON.stringify(change));
  }
  assert.equal(validate(prepareValues(params({ ...base(), rdb_date: '2027-06-03' })), true, TODAY), true);
  assert.equal(validate(prepareValues(params({ ...base(), rdb_date: TODAY })), true, TODAY), true);
});

test('isEmail', () => {
  assert.ok(isEmail('a.b+c@exemple.qc.ca'));
  assert.ok(!isEmail('a..b@x.ca'));
  assert.ok(!isEmail('a@b'));
});

test('date du jour dans le fuseau de Montréal', () => {
  assert.equal(todayIn('America/Toronto', new Date('2026-12-06T03:30:00Z')), '2026-12-05');
});

test('jeton CSRF : lié au cookie, à l’usage et à la durée', () => {
  const s = 's'.repeat(40);
  const now = Date.parse('2026-12-05T12:00:00Z');
  const t = makeCsrfToken(s, 'cookie-a', 'demande', now);
  assert.ok(checkCsrfToken(s, 'cookie-a', 'demande', t, now + 1000));
  assert.ok(!checkCsrfToken(s, 'cookie-b', 'demande', t, now));
  assert.ok(!checkCsrfToken(s, 'cookie-a', 'admin', t, now));
  assert.ok(!checkCsrfToken(s, 'cookie-a', 'demande', t, now + 3 * 3600 * 1000));
  assert.ok(!checkCsrfToken(s, 'cookie-a', 'demande', t + 'x', now));
  assert.ok(!checkCsrfToken(s, '', 'demande', t, now));
});

test('mot de passe admin scrypt', async () => {
  const h = await hashPassword('un-long-mot-de-passe');
  assert.match(h, /^scrypt\$/);
  assert.ok(await verifyPassword('un-long-mot-de-passe', h));
  assert.ok(!(await verifyPassword('mauvais', h)));
  assert.ok(!(await verifyPassword('x', 'n/importe/quoi')));
});

test('limiteur d’échecs', () => {
  const l = new FailureLimiter(2, 1000);
  l.fail('ip', 0); l.fail('ip', 10);
  assert.ok(l.blocked('ip', 20));
  assert.ok(!l.blocked('ip', 2000));
});

test('cookies', () => {
  assert.deepEqual(parseCookies('a=1; rdb_csrf=xyz; a=2'), { a: '1', rdb_csrf: 'xyz' });
});

test('configuration : échoue fermé et refuse MongoDB', () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'mongodb://x/y', RDB_SECRET: 'x'.repeat(40) }), /MongoDB interdit/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'postgres://x/y', RDB_SECRET: 'court' }), /RDB_SECRET/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'postgres://x/y', RDB_SECRET: 'x'.repeat(40), NODE_ENV: 'production' }), /PUBLIC_URL/);
  const c = loadConfig({ DATABASE_URL: 'postgres://x/y', RDB_SECRET: 'x'.repeat(40), PUBLIC_URL: 'https://ramassedebris.ca/' });
  assert.equal(c.publicUrl, 'https://ramassedebris.ca');
});
