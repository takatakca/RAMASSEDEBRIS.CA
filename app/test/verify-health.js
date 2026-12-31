import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// Contrat commun aux essais HTTP et à l'image éphémère de la CI.
export async function assertHealth(response, expectedSha) {
  assert.match(expectedSha, /^[a-f0-9]{40}$/, 'SHA Git complet requis');
  assert.equal(response.status, 200, 'HTTP /healthz');
  assert.match(response.headers.get('content-type') ?? '', /^application\/json(?:\s*;|$)/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const health = await response.json();
  assert.equal(health.service, 'ramassedebris', 'Service inattendu');
  assert.equal(health.status, 'ok', 'Service indisponible');
  assert.equal(health.db, 'ok', 'Base indisponible');
  assert.equal(health.commit, expectedSha, 'Révision inattendue');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const response = await fetch('http://127.0.0.1:3000/healthz', {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  await assertHealth(response, process.argv[2]);
  console.log('PASS /healthz ramassedebris PostgreSQL', process.argv[2]);
}
