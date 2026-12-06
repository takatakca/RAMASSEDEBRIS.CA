// Configuration lue depuis l'environnement (Coolify). Échoue fermé :
// sans DATABASE_URL ni RDB_SECRET, le service ne démarre pas.

export function loadConfig(env = process.env) {
  const errors = [];
  const databaseUrl = env.DATABASE_URL || '';
  if (!databaseUrl) errors.push('DATABASE_URL manquant (PostgreSQL Coolify).');
  if (/^mongodb/i.test(databaseUrl)) errors.push('MongoDB interdit : utiliser PostgreSQL.');
  const secret = env.RDB_SECRET || '';
  if (secret.length < 32) errors.push('RDB_SECRET manquant ou trop court (32 caractères minimum).');
  const production = env.NODE_ENV === 'production';
  const publicUrl = (env.PUBLIC_URL || (production ? '' : 'http://localhost:3000')).replace(/\/+$/, '');
  if (!publicUrl) errors.push('PUBLIC_URL manquant (ex. https://ramassedebris.ca).');
  if (errors.length) {
    const err = new Error('Configuration invalide :\n- ' + errors.join('\n- '));
    err.code = 'RDB_CONFIG';
    throw err;
  }
  const trustProxy = Number.parseInt(env.RDB_TRUST_PROXY || '0', 10);
  return {
    production,
    port: Number.parseInt(env.PORT || '3000', 10),
    databaseUrl,
    secret,
    publicUrl,
    trustProxy: Number.isFinite(trustProxy) && trustProxy > 0 ? trustProxy : 0,
    commit: env.SOURCE_COMMIT || env.GIT_COMMIT || 'inconnu',
    timezone: env.RDB_TIMEZONE || 'America/Toronto',
    admin: {
      user: env.RDB_ADMIN_USER || '',
      passwordHash: env.RDB_ADMIN_PASSWORD_HASH || '',
    },
    smtp: {
      host: env.SMTP_HOST || '',
      port: Number.parseInt(env.SMTP_PORT || '587', 10),
      secure: env.SMTP_SECURE === 'true',
      user: env.SMTP_USER || '',
      pass: env.SMTP_PASS || '',
      from: env.SMTP_FROM || '',
      to: env.RDB_NOTIFY_TO || '',
    },
    retentionDays: 180,
    rateLimitPerHour: 5,
  };
}
