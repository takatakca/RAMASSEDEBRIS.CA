import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as repo from './repo.js';
import { prepareValues, validate, todayIn, isEmail, STATUSES } from './validation.js';
import {
  CSRF_COOKIE, newCsrfId, makeCsrfToken, checkCsrfToken, hashIp, verifyPassword,
  safeEqualText, parseCookies, FailureLimiter,
} from './security.js';
import * as views from './views.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const STATIC = {
  '/static/site.css': ['site.css', 'text/css; charset=utf-8'],
  '/static/form.js': ['form.js', 'text/javascript; charset=utf-8'],
  '/robots.txt': ['robots.txt', 'text/plain; charset=utf-8'],
};
const MAX_BODY = 16 * 1024;
export const VERSION = '1.0.0';

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
    + "form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Crée le gestionnaire HTTP. Dépendances injectées pour les tests :
 * pool PostgreSQL, configuration, notificateur SMTP, horloge.
 */
export function createApp({ pool, config, notifier, now = () => new Date() }) {
  const adminFailures = new FailureLimiter();
  const staticCache = new Map();

  function clientIp(req) {
    const remote = req.socket.remoteAddress || 'unknown';
    if (!config.trustProxy) return remote;
    const chain = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    // Le proxy de confiance (Traefik/Coolify) ajoute l'IP réelle à la fin.
    return chain.length >= config.trustProxy ? chain[chain.length - config.trustProxy] : remote;
  }

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { ...SECURITY_HEADERS, ...(config.production ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}), ...headers });
    res.end(body);
  }
  const html = (res, status, body, headers = {}) => send(res, status, body, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers,
  });
  const redirect = (res, location) => send(res, 303, '', { Location: location, 'Cache-Control': 'no-store' });

  function csrfCookie(req) {
    const existing = parseCookies(req.headers.cookie)[CSRF_COOKIE];
    if (existing && /^[A-Za-z0-9_-]{20,40}$/.test(existing)) return { id: existing, header: null };
    const id = newCsrfId();
    const attrs = ['Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=86400'];
    if (config.production) attrs.push('Secure');
    return { id, header: `${CSRF_COOKIE}=${id}; ${attrs.join('; ')}` };
  }

  async function readForm(req) {
    const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/x-www-form-urlencoded') throw new HttpError(415, 'Type de contenu non pris en charge.');
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > MAX_BODY) throw new HttpError(413, 'Requête trop volumineuse.');
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) throw new HttpError(413, 'Requête trop volumineuse.');
      chunks.push(chunk);
    }
    return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
  }

  async function serveStatic(res, pathname) {
    const [file, type] = STATIC[pathname];
    if (!staticCache.has(file)) staticCache.set(file, await readFile(path.join(PUBLIC_DIR, file)));
    send(res, 200, staticCache.get(file), { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' });
  }

  // ---------- public ----------

  async function home(req, res, url) {
    const c = csrfCookie(req);
    const token = makeCsrfToken(config.secret, c.id, 'demande', now().getTime());
    const result = url.searchParams.get('resultat') || '';
    const body = views.homePage({ csrf: token, result, today: todayIn(config.timezone, now()) });
    html(res, 200, body, c.header ? { 'Set-Cookie': c.header } : {});
  }

  async function submit(req, res) {
    const back = (code) => redirect(res, `/?resultat=${code}#demande`);
    let params;
    try {
      params = await readForm(req);
    } catch (err) {
      if (err.status === 413) return back('invalid');
      throw err;
    }
    const cookieId = parseCookies(req.headers.cookie)[CSRF_COOKIE];
    const tokens = params.getAll('rdb_csrf');
    if (tokens.length !== 1 || !checkCsrfToken(config.secret, cookieId, 'demande', tokens[0], now().getTime())) {
      return back('expired');
    }
    if (params.get('rdb_website')) return back('sent'); // pot de miel : réponse neutre
    const ipHash = hashIp(config.secret, clientIp(req));
    if (await repo.countRecentAttempts(pool, ipHash) >= config.rateLimitPerHour) return back('limited');

    const values = prepareValues(params);
    const consent = params.getAll('rdb_consent');
    const ok = consent.length === 1 && consent[0] === '1';
    if (!values || !validate(values, ok, todayIn(config.timezone, now()))) return back('invalid');

    let id;
    try {
      id = await repo.insertRequest(pool, values);
    } catch (err) {
      console.error('insertion échouée', err.code || err.message);
      return back('error');
    }
    await repo.recordAttempt(pool, ipHash);
    const sent = await notifier.notifyNewRequest(id);
    await repo.setNotificationSent(pool, id, sent);
    return back('sent');
  }

  async function health(res) {
    let db = 'ok';
    try {
      await pool.query('SELECT 1 FROM schema_migrations LIMIT 1');
    } catch {
      db = 'erreur';
    }
    send(res, db === 'ok' ? 200 : 503, JSON.stringify({
      status: db === 'ok' ? 'ok' : 'degraded', service: 'ramassedebris', version: VERSION, commit: config.commit, db,
    }), { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  }

  // ---------- admin ----------

  async function adminUser(req, res) {
    if (!config.admin.user || !config.admin.passwordHash) {
      html(res, 503, views.simplePage('Administration désactivée', 'RDB_ADMIN_USER et RDB_ADMIN_PASSWORD_HASH ne sont pas configurés.'));
      return null;
    }
    const ip = clientIp(req);
    if (adminFailures.blocked(ip)) {
      html(res, 429, views.simplePage('Trop de tentatives', 'Réessayez dans 15 minutes.'));
      return null;
    }
    const m = /^Basic ([A-Za-z0-9+/=]+)$/.exec(String(req.headers.authorization || ''));
    if (m) {
      const decoded = Buffer.from(m[1], 'base64').toString('utf8');
      const i = decoded.indexOf(':');
      const user = decoded.slice(0, i);
      const pass = decoded.slice(i + 1);
      const userOk = i > 0 && safeEqualText(user, config.admin.user);
      const passOk = i > 0 && await verifyPassword(pass, config.admin.passwordHash);
      if (userOk && passOk) {
        adminFailures.reset(ip);
        return user;
      }
      adminFailures.fail(ip);
    }
    html(res, 401, views.simplePage('Authentification requise', 'Accès réservé aux administrateurs autorisés.'), {
      'WWW-Authenticate': 'Basic realm="Ramasse Debris admin", charset="UTF-8"',
    });
    return null;
  }

  function adminToken(req) {
    const c = csrfCookie(req);
    return { token: makeCsrfToken(config.secret, c.id, 'admin', now().getTime()), header: c.header };
  }

  function adminCsrfOk(req, params) {
    const tokens = params.getAll('csrf');
    return tokens.length === 1 && checkCsrfToken(config.secret, parseCookies(req.headers.cookie)[CSRF_COOKIE], 'admin', tokens[0], now().getTime());
  }

  const NOTICES = {
    statut: 'Statut mis à jour.',
    supprime: 'Dossier supprimé définitivement.',
  };

  async function admin(req, res, url, user) {
    const p = url.pathname;
    const a = adminToken(req);
    const cookieHeader = a.header ? { 'Set-Cookie': a.header } : {};

    if (req.method === 'GET' && (p === '/admin' || p === '/admin/')) {
      const status = url.searchParams.get('statut') || '';
      const search = (url.searchParams.get('q') || '').trim().slice(0, 100);
      const page = Number.parseInt(url.searchParams.get('page') || '1', 10) || 1;
      const list = await repo.listRequests(pool, { status: Object.hasOwn(STATUSES, status) ? status : '', search, page });
      return html(res, 200, views.adminListPage({ list, status: Object.hasOwn(STATUSES, status) ? status : '', search, notice: NOTICES[url.searchParams.get('ok')] }), cookieHeader);
    }

    const detail = /^\/admin\/demandes\/(\d{1,18})$/.exec(p);
    if (req.method === 'GET' && detail) {
      const r = await repo.getRequest(pool, detail[1]);
      if (!r) return html(res, 404, views.simplePage('Introuvable', 'Cette demande n’existe pas ou a été supprimée.'));
      return html(res, 200, views.adminDetailPage({ req: r, csrf: a.token }), cookieHeader);
    }

    if (req.method === 'GET' && p === '/admin/confidentialite') {
      const ok = url.searchParams.get('efface');
      return html(res, 200, views.adminPrivacyPage({ csrf: a.token, notice: ok !== null ? `${Number(ok) || 0} dossier(s) effacé(s).` : '' }), cookieHeader);
    }

    if (req.method !== 'POST') throw new HttpError(404, 'Page introuvable.');
    const params = await readForm(req);
    if (!adminCsrfOk(req, params)) throw new HttpError(403, 'Jeton de sécurité expiré : rechargez la page.');

    const statusAction = /^\/admin\/demandes\/(\d{1,18})\/statut$/.exec(p);
    if (statusAction) {
      const ok = await repo.updateStatus(pool, statusAction[1], params.get('status') || '', user);
      if (!ok) throw new HttpError(400, 'Statut ou demande invalide.');
      return redirect(res, `/admin/demandes/${statusAction[1]}`);
    }
    const del = /^\/admin\/demandes\/(\d{1,18})\/supprimer$/.exec(p);
    if (del) {
      if (params.get('confirm') !== '1') throw new HttpError(400, 'Confirmation requise.');
      const ids = await repo.deleteRequest(pool, del[1], user);
      if (!ids.length) throw new HttpError(404, 'Demande introuvable.');
      return redirect(res, '/admin?ok=supprime');
    }
    if (p === '/admin/confidentialite/export' || p === '/admin/confidentialite/effacer') {
      const email = (params.get('email') || '').trim().toLowerCase();
      if (!isEmail(email)) {
        return html(res, 400, views.adminPrivacyPage({ csrf: a.token, error: 'Courriel invalide.' }), cookieHeader);
      }
      if (p.endsWith('/export')) {
        const rows = await repo.exportByEmail(pool, email);
        return send(res, 200, JSON.stringify({ groupe: 'Demandes de ramassage', courriel: email, demandes: rows }, null, 2), {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="ramassedebris-export.json"',
          'Cache-Control': 'no-store',
        });
      }
      if (params.get('confirm') !== '1') throw new HttpError(400, 'Confirmation requise.');
      const ids = await repo.eraseByEmail(pool, email, user);
      return redirect(res, `/admin/confidentialite?efface=${ids.length}`);
    }
    throw new HttpError(404, 'Page introuvable.');
  }

  // ---------- routeur ----------

  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      if (req.method === 'GET' && STATIC[p]) return await serveStatic(res, p);
      if (p === '/healthz') return await health(res);
      if (req.method === 'GET' && p === '/') return await home(req, res, url);
      if (req.method === 'GET' && p === '/confidentialite') return html(res, 200, views.privacyPage(), { 'Cache-Control': 'public, max-age=600' });
      if (p === '/demande') {
        if (req.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.');
        return await submit(req, res);
      }
      if (p === '/admin' || p.startsWith('/admin/')) {
        const user = await adminUser(req, res);
        if (!user) return;
        return await admin(req, res, url, user);
      }
      throw new HttpError(404, 'Page introuvable.');
    } catch (err) {
      if (res.headersSent) return res.destroy();
      if (err instanceof HttpError) {
        return html(res, err.status, views.simplePage(err.status === 404 ? 'Page introuvable' : 'Requête refusée', err.message),
          err.status === 405 ? { Allow: 'POST' } : {});
      }
      console.error('erreur serveur', err.code || '', err.message);
      return html(res, 500, views.simplePage('Erreur', 'Une erreur est survenue. Vous pouvez nous téléphoner au 514 825-2825.'));
    }
  };
}
