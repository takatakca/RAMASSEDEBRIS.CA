import http from 'node:http';
import { loadConfig } from './config.js';
import { createPool, migrate } from './db.js';
import { createApp } from './app.js';
import { createNotifier } from './mailer.js';
import { purgeExpired } from './repo.js';

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
await migrate(pool, (m) => console.log(m));

const notifier = createNotifier(config.smtp, config.publicUrl);
if (!notifier.configured) console.warn('SMTP non configuré : les alertes seront marquées non envoyées.');
if (!config.admin.user || !config.admin.passwordHash) console.warn('Admin non configuré : /admin répond 503.');

async function retention() {
  try {
    const ids = await purgeExpired(pool, config.retentionDays);
    if (ids.length) console.log(`rétention : ${ids.length} dossier(s) terminé(s) supprimé(s)`);
  } catch (err) {
    console.error('rétention échouée', err.message);
  }
}
await retention();
const timer = setInterval(retention, 6 * 60 * 60 * 1000);
timer.unref();

const server = http.createServer(createApp({ pool, config, notifier }));
server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.listen(config.port, () => console.log(`ramassedebris à l'écoute sur :${config.port} (commit ${config.commit})`));

function shutdown() {
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
