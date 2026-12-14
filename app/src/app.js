import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as repo from './repo.js';
import { prepareValues, validate, todayIn, isEmail, cleanLine, cleanText, STATUSES } from './validation.js';
import {
  CSRF_COOKIE, newCsrfId, makeCsrfToken, checkCsrfToken, hashIp, verifyPassword,
  safeEqualText, parseCookies, FailureLimiter,
} from './security.js';
import { readForm, FormError } from './forms.js';
import { sanitizeImage, MAX_PHOTOS } from './images.js';
import { LANGS, LANG_COOKIE, T, resolveLang } from './i18n.js';
import * as views from './views.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const STATIC = {
  '/static/site.css': ['site.css', 'text/css; charset=utf-8'],
  '/static/form.js': ['form.js', 'text/javascript; charset=utf-8'],
  '/robots.txt': ['robots.txt', 'text/plain; charset=utf-8'],
};
export const VERSION = '1.1.0';
const SIGNED_COOKIE = 'rdb_inscrit';
const PRIVACY_KINDS = ['acces', 'rectification', 'suppression', 'retrait'];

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
 * Gestionnaire HTTP. Dépendances injectées pour les tests :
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
  const redirect = (res, location, headers = {}) => send(res, 303, '', { Location: location, 'Cache-Control': 'no-store', ...headers });

  const cookieAttrs = (maxAge) => ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`, ...(config.production ? ['Secure'] : [])].join('; ');

  function csrfCookie(req) {
    const existing = parseCookies(req.headers.cookie)[CSRF_COOKIE];
    if (existing && /^[A-Za-z0-9_-]{20,40}$/.test(existing)) return { id: existing, header: null };
    const id = newCsrfId();
    return { id, header: `${CSRF_COOKIE}=${id}; ${cookieAttrs(86400)}` };
  }

  /** Langue : ?lang= (mémorisée 1 an) > cookie > navigateur > français. */
  function language(req, url) {
    const asked = url ? url.searchParams.get('lang') : null;
    if (LANGS.includes(asked)) return { lang: asked, header: `${LANG_COOKIE}=${asked}; ${cookieAttrs(31536000)}` };
    return { lang: resolveLang(parseCookies(req.headers.cookie)[LANG_COOKIE], req.headers['accept-language']), header: null };
  }

  const csrfOk = (req, purpose, token) => typeof token === 'string'
    && checkCsrfToken(config.secret, parseCookies(req.headers.cookie)[CSRF_COOKIE], purpose, token, now().getTime());

  async function serveStatic(res, pathname) {
    const [file, type] = STATIC[pathname];
    if (!staticCache.has(file)) staticCache.set(file, await readFile(path.join(PUBLIC_DIR, file)));
    send(res, 200, staticCache.get(file), { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600' });
  }

  const one = (params, key) => {
    const all = params.getAll(key);
    return all.length === 1 ? all[0] : null;
  };

  // A persisted request must not be reported as failed solely because notification bookkeeping failed.
  async function markNotificationBestEffort(id, notify, mark) {
    try {
      const sent = await notify(id);
      await mark(pool, id, sent);
    } catch (err) {
      console.error('notification non confirmée', err.code || 'unknown');
    }
  }

  // ---------- public ----------

  async function home(req, res, url) {
    const c = csrfCookie(req);
    const l = language(req, url);
    const ts = now().getTime();
    const body = views.homePage({
      lang: l.lang,
      publicUrl: config.publicUrl,
      csrf: makeCsrfToken(config.secret, c.id, 'demande', ts),
      signupCsrf: makeCsrfToken(config.secret, c.id, 'inscription', ts),
      result: url.searchParams.get('resultat') || '',
      today: todayIn(config.timezone, now()),
      offer: config.signupOffer,
      signedUp: parseCookies(req.headers.cookie)[SIGNED_COOKIE] === '1',
    });
    html(res, 200, body, { 'Set-Cookie': [c.header, l.header].filter(Boolean), Vary: 'Cookie, Accept-Language' });
  }

  async function submit(req, res) {
    const back = (code) => redirect(res, `/?resultat=${code}#demande`);
    let form;
    try {
      form = await readForm(req, { allowFiles: true });
    } catch (err) {
      if (err instanceof FormError) {
        if (err.status === 415) throw new HttpError(415, 'Type de contenu non pris en charge.');
        return back(err.code === 'photo' ? 'photo' : 'invalid');
      }
      throw err;
    }
    const { params, files } = form;
    if (!csrfOk(req, 'demande', one(params, 'rdb_csrf'))) return back('expired');
    if (params.get('rdb_website')) return back('sent'); // pot de miel : réponse neutre
    const ipHash = hashIp(config.secret, clientIp(req));
    if (await repo.countRecentAttempts(pool, ipHash, 'demande') >= config.rateLimitPerHour) return back('limited');

    const values = prepareValues(params);
    const consent = params.getAll('rdb_consent');
    const ok = consent.length === 1 && consent[0] === '1';
    if (!values || !validate(values, ok, todayIn(config.timezone, now()))) return back('invalid');

    if (files.some((f) => f.field !== 'rdb_photos') || files.length > MAX_PHOTOS) return back('photo');
    const photos = [];
    for (const f of files) {
      if (f.truncated) return back('photo');
      const img = sanitizeImage(f.buffer);
      if (!img) return back('photo');
      photos.push(img);
    }
    const lang = LANGS.includes(params.get('rdb_lang')) ? params.get('rdb_lang') : 'fr';

    if (!await repo.reserveAttempt(pool, ipHash, 'demande', config.rateLimitPerHour)) return back('limited');
    let id;
    try {
      id = await repo.insertRequest(pool, values, photos, lang);
    } catch (err) {
      console.error('insertion échouée', err.code || err.message);
      return back('error');
    }
    await markNotificationBestEffort(id, (value) => notifier.notifyNewRequest(value), repo.setNotificationSent);
    return back('sent');
  }

  async function privacy(req, res, url) {
    const c = csrfCookie(req);
    const l = language(req, url);
    const body = views.privacyPage({
      lang: l.lang,
      publicUrl: config.publicUrl,
      csrf: makeCsrfToken(config.secret, c.id, 'droits', now().getTime()),
      officer: config.privacyOfficer,
      contact: config.privacyContact,
      result: url.searchParams.get('resultat') || '',
    });
    html(res, 200, body, { 'Set-Cookie': [c.header, l.header].filter(Boolean), Vary: 'Cookie, Accept-Language' });
  }

  async function privacySubmit(req, res) {
    const back = (code) => redirect(res, `/confidentialite?resultat=${code}#droits`);
    let params;
    try {
      ({ params } = await readForm(req));
    } catch (err) {
      if (err instanceof FormError && err.status !== 415) return back('invalid');
      throw new HttpError(415, 'Type de contenu non pris en charge.');
    }
    if (!csrfOk(req, 'droits', one(params, 'csrf'))) return back('expired');
    if (params.get('website')) return back('droits');
    const ipHash = hashIp(config.secret, clientIp(req));
    if (await repo.countRecentAttempts(pool, ipHash, 'droits') >= config.rateLimitPerHour) return back('limited');
    const raw = { name: one(params, 'name'), contact: one(params, 'contact'), kind: one(params, 'kind'), details: one(params, 'details') ?? '' };
    if ([raw.name, raw.contact, raw.kind].some((v) => v === null) || raw.details === null) return back('invalid');
    const r = {
      name: cleanLine(raw.name), contact: cleanLine(raw.contact).toLowerCase(), kind: raw.kind,
      details: cleanText(raw.details), lang: LANGS.includes(params.get('lang')) ? params.get('lang') : 'fr',
    };
    const contactOk = isEmail(r.contact) || /^[0-9+().\s-]{7,30}$/.test(r.contact);
    if (r.name.length < 2 || r.name.length > 100 || !contactOk || !PRIVACY_KINDS.includes(r.kind) || [...r.details].length > 1000) {
      return back('invalid');
    }
    if (!await repo.reserveAttempt(pool, ipHash, 'droits', config.rateLimitPerHour)) return back('limited');
    let id;
    try {
      id = await repo.insertPrivacyRequest(pool, r);
    } catch (err) {
      console.error('demande de droits échouée', err.code || err.message);
      return back('error');
    }
    await markNotificationBestEffort(id, (value) => notifier.notifyPrivacyRequest(value), repo.setPrivacyNotificationSent);
    return back('droits');
  }

  async function signup(req, res) {
    if (!config.signupOffer) throw new HttpError(404, 'Page introuvable.');
    const back = (code, headers) => redirect(res, `/?resultat=${code}#demande`, headers);
    let params;
    try {
      ({ params } = await readForm(req));
    } catch (err) {
      if (err instanceof FormError && err.status !== 415) return back('invalid');
      throw new HttpError(415, 'Type de contenu non pris en charge.');
    }
    if (!csrfOk(req, 'inscription', one(params, 'csrf'))) return back('expired');
    if (params.get('website')) return back('inscrit');
    const ipHash = hashIp(config.secret, clientIp(req));
    if (await repo.countRecentAttempts(pool, ipHash, 'inscription') >= config.rateLimitPerHour) return back('limited');
    const email = (one(params, 'email') || '').trim().toLowerCase();
    if (!isEmail(email) || one(params, 'consent') !== '1') return back('invalid');
    const lang = LANGS.includes(params.get('lang')) ? params.get('lang') : 'fr';
    if (!await repo.reserveAttempt(pool, ipHash, 'inscription', config.rateLimitPerHour)) return back('limited');
    await repo.insertSignup(pool, email, lang);
    return back('inscrit', { 'Set-Cookie': `${SIGNED_COOKIE}=1; ${cookieAttrs(31536000)}` });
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

  const NOTICES = { supprime: 'Dossier supprimé définitivement.' };

  async function admin(req, res, url, user) {
    const p = url.pathname;
    const c = csrfCookie(req);
    const token = makeCsrfToken(config.secret, c.id, 'admin', now().getTime());
    const cookieHeader = c.header ? { 'Set-Cookie': c.header } : {};

    if (req.method === 'GET' && (p === '/admin' || p === '/admin/')) {
      const raw = url.searchParams.get('statut') || '';
      const status = Object.hasOwn(STATUSES, raw) ? raw : '';
      const search = (url.searchParams.get('q') || '').trim().slice(0, 100);
      const page = Number.parseInt(url.searchParams.get('page') || '1', 10) || 1;
      const list = await repo.listRequests(pool, { status, search, page });
      const pendingRights = (await repo.listPrivacyRequests(pool)).filter((r) => r.status === 'recue').length;
      return html(res, 200, views.adminListPage({ list, status, search, notice: NOTICES[url.searchParams.get('ok')], pendingRights }), cookieHeader);
    }

    const detail = /^\/admin\/demandes\/(\d{1,18})$/.exec(p);
    if (req.method === 'GET' && detail) {
      const r = await repo.getRequest(pool, detail[1]);
      if (!r) return html(res, 404, views.simplePage('Introuvable', 'Cette demande n’existe pas ou a été supprimée.'));
      return html(res, 200, views.adminDetailPage({ req: r, csrf: token }), cookieHeader);
    }

    const photo = /^\/admin\/photos\/(\d{1,18})$/.exec(p);
    if (req.method === 'GET' && photo) {
      const ph = await repo.getPhoto(pool, photo[1]);
      if (!ph) throw new HttpError(404, 'Photo introuvable.');
      return send(res, 200, ph.bytes, {
        'Content-Type': ph.mime, 'Cache-Control': 'private, no-store', 'Content-Disposition': 'inline',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; sandbox",
      });
    }

    if (req.method === 'GET' && p === '/admin/droits') {
      return html(res, 200, views.adminRightsPage({ rows: await repo.listPrivacyRequests(pool), csrf: token, signups: await repo.countSignups(pool) }), cookieHeader);
    }

    if (req.method === 'GET' && p === '/admin/confidentialite') {
      const d = url.searchParams.get('efface');
      const s = url.searchParams.get('inscriptions');
      return html(res, 200, views.adminPrivacyPage({
        csrf: token,
        notice: d !== null ? `${Number(d) || 0} demande(s) et ${Number(s) || 0} inscription(s) effacée(s).` : '',
      }), cookieHeader);
    }

    if (req.method !== 'POST') throw new HttpError(404, 'Page introuvable.');
    let params;
    try {
      ({ params } = await readForm(req));
    } catch (err) {
      if (err instanceof FormError) throw new HttpError(err.status, 'Formulaire refusé.');
      throw err;
    }
    if (!csrfOk(req, 'admin', one(params, 'csrf'))) throw new HttpError(403, 'Jeton de sécurité expiré : rechargez la page.');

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
    const handled = /^\/admin\/droits\/(\d{1,18})\/traitee$/.exec(p);
    if (handled) {
      if (!await repo.markPrivacyHandled(pool, handled[1], user)) throw new HttpError(400, 'Demande introuvable ou déjà traitée.');
      return redirect(res, '/admin/droits');
    }
    if (p === '/admin/confidentialite/export' || p === '/admin/confidentialite/effacer') {
      const email = (params.get('email') || '').trim().toLowerCase();
      if (!isEmail(email)) {
        return html(res, 400, views.adminPrivacyPage({ csrf: token, error: 'Courriel invalide.' }), cookieHeader);
      }
      if (p.endsWith('/export')) {
        const data = await repo.exportByEmail(pool, email);
        return send(res, 200, JSON.stringify({ responsable: config.privacyOfficer, courriel: email, ...data }, null, 2), {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="ramassedebris-export.json"',
          'Cache-Control': 'no-store',
        });
      }
      if (params.get('confirm') !== '1') throw new HttpError(400, 'Confirmation requise.');
      const n = await repo.eraseByEmail(pool, email, user);
      return redirect(res, `/admin/confidentialite?efface=${n.demandes}&inscriptions=${n.inscriptions}`);
    }
    throw new HttpError(404, 'Page introuvable.');
  }

  // ---------- routeur ----------

  return async function handler(req, res) {
    let lang = 'fr';
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = url.pathname;
      lang = language(req, null).lang;
      if (req.method === 'GET' && p === '/sitemap.xml') {
        const urls = ['/', '/confidentialite'].flatMap((pathname) =>
          LANGS.map((l) => `<url><loc>${views.esc(views.publicPageUrl(config.publicUrl, pathname, l))}</loc></url>`)).join('');
        return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      }
      if (req.method === 'GET' && p === '/robots.txt') {
        return send(res, 200, `User-agent: *\nDisallow: /admin\nSitemap: ${views.publicPageUrl(config.publicUrl, '/sitemap.xml')}\n`,
          { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      }
      if (req.method === 'GET' && STATIC[p]) return await serveStatic(res, p);
      if (p === '/healthz') return await health(res);
      if (req.method === 'GET' && p === '/') return await home(req, res, url);
      if (req.method === 'GET' && p === '/confidentialite') return await privacy(req, res, url);
      const posts = { '/demande': submit, '/confidentialite/demande': privacySubmit, '/inscription': signup };
      if (posts[p]) {
        if (req.method !== 'POST') throw new HttpError(405, 'Méthode non autorisée.');
        return await posts[p](req, res);
      }
      if (p === '/admin' || p.startsWith('/admin/')) {
        const user = await adminUser(req, res);
        if (!user) return;
        return await admin(req, res, url, user);
      }
      throw new HttpError(404, 'Page introuvable.');
    } catch (err) {
      if (res.headersSent) return res.destroy();
      const t = T[lang];
      if (err instanceof HttpError) {
        return html(res, err.status, views.simplePage(err.status === 404 ? t.notFound : t.refused, err.message, lang),
          err.status === 405 ? { Allow: 'POST' } : {});
      }
      console.error('erreur serveur', err.code || '', err.message);
      return html(res, 500, views.simplePage(t.errorTitle, t.errorBody, lang));
    }
  };
}
