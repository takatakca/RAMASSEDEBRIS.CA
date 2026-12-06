import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

export const CSRF_COOKIE = 'rdb_csrf';

export function newCsrfId() {
  return randomBytes(18).toString('base64url');
}

function sign(secret, data) {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

/** Jeton anti-CSRF lié au cookie de session du formulaire, valable 2 h. */
export function makeCsrfToken(secret, csrfId, purpose, now = Date.now()) {
  const ts = String(now);
  return `${ts}.${sign(secret, `${purpose}|${csrfId}|${ts}`)}`;
}

export function checkCsrfToken(secret, csrfId, purpose, token, now = Date.now()) {
  if (!csrfId || typeof token !== 'string') return false;
  const [ts, mac] = token.split('.');
  const t = Number(ts);
  if (!Number.isFinite(t) || now - t > TOKEN_TTL_MS || t - now > 60000 || !mac) return false;
  const expected = Buffer.from(sign(secret, `${purpose}|${csrfId}|${ts}`));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function hashIp(secret, ip) {
  return createHmac('sha256', secret).update('ip|' + ip).digest('hex').slice(0, 32);
}

/** Format : scrypt$N$r$p$sel$empreinte (base64url). */
export async function hashPassword(password, { N = 16384, r = 8, p = 1 } = {}) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32, { N, r, p });
  return ['scrypt', N, r, p, salt.toString('base64url'), Buffer.from(key).toString('base64url')].join('$');
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash, 'base64url');
  const key = Buffer.from(await scryptAsync(password, Buffer.from(salt, 'base64url'), expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: 256 * 1024 * 1024 }));
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function safeEqualText(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    const k = part.slice(0, i).trim();
    if (!(k in out)) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

/** Limiteur en mémoire des échecs de connexion admin (par IP). */
export class FailureLimiter {
  constructor(max = 10, windowMs = 15 * 60 * 1000) {
    this.max = max;
    this.windowMs = windowMs;
    this.map = new Map();
  }
  blocked(key, now = Date.now()) {
    const e = this.map.get(key);
    if (!e) return false;
    if (now - e.start > this.windowMs) {
      this.map.delete(key);
      return false;
    }
    return e.count >= this.max;
  }
  fail(key, now = Date.now()) {
    const e = this.map.get(key);
    if (!e || now - e.start > this.windowMs) this.map.set(key, { start: now, count: 1 });
    else e.count += 1;
    if (this.map.size > 10000) this.map.clear();
  }
  reset(key) {
    this.map.delete(key);
  }
}
