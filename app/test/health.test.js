import test from 'node:test';
import assert from 'node:assert/strict';
import { assertHealth } from './verify-health.js';

const sha = 'a'.repeat(40);
const ready = { service: 'ramassedebris', status: 'ok', db: 'ok', commit: sha };
const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

test('CI : refuse une révision absente, abrégée, inconnue ou périmée', async () => {
  for (const commit of [undefined, sha.slice(0, 8), 'inconnu', 'b'.repeat(40)]) {
    await assert.rejects(assertHealth(Response.json({ ...ready, commit }, { headers }), sha), /Révision/);
  }
  await assert.rejects(assertHealth(Response.json(ready, { headers }), ''), /SHA Git complet/);
});

test('CI : refuse le mauvais service, un état dégradé ou une base seulement imbriquée', async () => {
  for (const change of [
    { service: 'autre' }, { status: 'degraded' }, { db: 'erreur' },
    { db: undefined, info: { db: 'ok' } },
  ]) {
    await assert.rejects(assertHealth(Response.json({ ...ready, ...change }, { headers }), sha));
  }
});

test('CI : refuse une erreur HTTP, une page HTML, une réponse cachée ou plusieurs JSON', async () => {
  const body = JSON.stringify(ready);
  for (const response of [
    new Response(body, { headers, status: 503 }),
    new Response(body, { headers: { ...headers, 'Content-Type': 'text/html' } }),
    new Response(body, { headers: { ...headers, 'Cache-Control': 'public' } }),
    new Response(body + body, { headers }),
  ]) {
    await assert.rejects(assertHealth(response, sha));
  }
});
