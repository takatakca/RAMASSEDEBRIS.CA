// Règles reprises du plugin WordPress 0.5.2 (rdb_prepare_request_values +
// rdb_validate_request_data). Refuser plutôt que tronquer (D-016).

export const SERVICES = {
  meubles: 'Meubles et encombrants',
  electromenagers: 'Électroménagers',
  renovation: 'Débris de rénovation',
  commercial: 'Débarras commercial',
  autre: 'Autre type de ramassage',
};

export const VOLUMES = {
  petit: 'Quelques articles',
  moyen: 'Une petite pièce',
  grand: 'Plusieurs pièces',
  incertain: 'À évaluer',
};

export const STATUSES = {
  nouveau: 'Nouvelle demande',
  contacte: 'Client contacté',
  planifie: 'Intervention planifiée',
  termine: 'Dossier terminé',
};

export const LIMITS = {
  name: 100,
  phone: 30,
  email: 150,
  city: 100,
  postal: 7,
  service: 32,
  volume: 32,
  date: 10,
  details: 1500,
};

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const chars = (s) => [...s].length;

/** Équivalent de sanitize_text_field : pas de balises, une seule ligne. */
export function cleanLine(raw) {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(CONTROL, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Équivalent de sanitize_textarea_field : pas de balises, sauts de ligne conservés. */
export function cleanText(raw) {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL, '')
    .replace(/\t/g, ' ')
    .trim();
}

/**
 * Lit les champs `rdb_*` d'un URLSearchParams. Retourne null si un champ est
 * répété (équivalent d'un tableau PHP), trop gros ou trop long après nettoyage.
 */
export function prepareValues(params) {
  const values = {};
  for (const [field, max] of Object.entries(LIMITS)) {
    const key = 'rdb_' + field;
    const all = params.getAll(key);
    if (all.length > 1) return null;
    const raw = all.length ? all[0] : '';
    if (Buffer.byteLength(raw, 'utf8') > 4 * max + 256) return null;
    const clean = field === 'details' ? cleanText(raw) : cleanLine(raw);
    if (chars(clean) > max) return null;
    values[field] = clean;
  }
  values.email = values.email.toLowerCase();
  values.postal = values.postal.toUpperCase();
  return values;
}

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function isEmail(s) {
  return typeof s === 'string' && s.length <= 150 && EMAIL.test(s) && !s.includes('..');
}

function parseIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return null;
  return d;
}

/** Date du jour (AAAA-MM-JJ) dans le fuseau du commerce. */
export function todayIn(timezone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function validate(values, consent, today) {
  if (!consent || !values) return false;
  for (const f of Object.keys(LIMITS)) if (typeof values[f] !== 'string') return false;
  const v = values;
  if (
    chars(v.name) < 2 || chars(v.name) > 100 ||
    chars(v.city) < 2 || chars(v.city) > 100 ||
    chars(v.details) < 10 || chars(v.details) > 1500 ||
    chars(v.email) > 150 ||
    !/^[0-9+().\s-]{7,30}$/.test(v.phone) ||
    !Object.hasOwn(SERVICES, v.service) ||
    !Object.hasOwn(VOLUMES, v.volume) ||
    (v.email !== '' && !isEmail(v.email)) ||
    (v.postal !== '' && !/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/.test(v.postal))
  ) return false;
  if (v.date !== '') {
    const d = parseIsoDate(v.date);
    const t = parseIsoDate(today);
    if (!d || !t) return false;
    const max = new Date(t.getTime() + 180 * 86400000);
    if (d < t || d > max) return false;
  }
  return true;
}
