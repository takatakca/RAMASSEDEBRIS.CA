import { createPool, migrate } from './db.js';

if (!process.env.DATABASE_URL || /^mongodb/i.test(process.env.DATABASE_URL)) {
  console.error('DATABASE_URL PostgreSQL requis.');
  process.exit(1);
}
const pool = createPool(process.env.DATABASE_URL);
try {
  await migrate(pool, console.log);
  console.log('Migrations à jour.');
} finally {
  await pool.end();
}
