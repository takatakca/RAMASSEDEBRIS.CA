import { SERVICES, STATUSES, VOLUMES } from './validation.js';
import { T, LANGS, HTML_LANG, LANG_NAMES } from './i18n.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PHONE = '514 825-2825';
const PHONE_TEL = '+15148252825';
const EMAIL = 'ramassedebris.ca@gmail.com';

export function publicPageUrl(publicUrl, pathname, lang) {
  const url = new URL(pathname, publicUrl);
  if (lang) url.searchParams.set('lang', lang);
  return url.href;
}

function layout({ lang = 'fr', title, body, admin = false, description = '', path = '/', publicUrl = 'https://ramassedebris.ca' }) {
  const alternates = admin ? '' : [
    `<link rel="canonical" href="${esc(publicPageUrl(publicUrl, path, lang))}">`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(publicPageUrl(publicUrl, path, l))}">`),
    `<link rel="alternate" hreflang="x-default" href="${esc(publicPageUrl(publicUrl, path, 'fr'))}">`,
  ].join('');
  return `<!doctype html>
<html lang="${HTML_LANG[lang] || 'fr-CA'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ''}
${admin ? '<meta name="robots" content="noindex, nofollow">' : alternates}
<link rel="stylesheet" href="/static/site.css">
</head>
<body class="${admin ? 'admin' : 'public'}">
${body}
${admin ? '' : '<script src="/static/form.js" defer></script>'}
</body>
</html>`;
}

function langSwitcher(lang, path) {
  const t = T[lang];
  return `<nav class="langs" aria-label="${esc(t.langLabel)}">${LANGS.map((l) => (l === lang
    ? `<span aria-current="true" lang="${l}">${l.toUpperCase()}</span>`
    : `<a href="${esc(path)}?lang=${l}" hreflang="${l}" lang="${l}" title="${esc(LANG_NAMES[l])}">${l.toUpperCase()}</a>`)).join('')}</nav>`;
}

function header(lang, path, { call = true } = {}) {
  return `<header class="top"><div class="wrap">
  <a class="brand" href="/">RAMASSE DÉBRIS <span>Montréal</span></a>
  <div class="top-right">${langSwitcher(lang, path)}${call ? `<a class="call" href="tel:${PHONE_TEL}">${PHONE}</a>` : ''}</div>
</div></header>`;
}

function footer(lang) {
  const t = T[lang];
  return `<footer class="foot"><div class="wrap">
  <p><strong>Ramasse Débris Montréal</strong> — LaSalle, Montréal · <a href="tel:${PHONE_TEL}">${PHONE}</a> · <a href="mailto:${EMAIL}">${EMAIL}</a></p>
  <p><a href="/confidentialite">${esc(t.footerRights)}</a></p>
</div></footer>`;
}

/** Bulle d'aide : fonctionne sans JavaScript (<details>). */
function helpBubble(lang) {
  const h = T[lang].help;
  return `<details class="help" id="rdb-help">
  <summary aria-label="${esc(h.button)}"><span aria-hidden="true">?</span><span class="sr">${esc(h.button)}</span></summary>
  <div class="help-panel" role="group" aria-label="${esc(h.title)}">
    <p class="help-title">${esc(h.title)}</p>
    <ul>
      <li><a href="tel:${PHONE_TEL}">${esc(h.call)} — ${PHONE}</a></li>
      <li><a href="mailto:${EMAIL}">${esc(h.write)}</a></li>
      <li><a href="/#demande">${esc(h.form)}</a></li>
      <li><a href="/confidentialite">${esc(h.privacy)}</a></li>
    </ul>
  </div>
</details>`;
}

function signupDialog(lang, offer, csrf) {
  if (!offer) return '';
  const s = T[lang].signup;
  return `<dialog class="signup" id="rdb-signup" aria-labelledby="rdb-signup-title">
  <form method="post" action="/inscription" class="signup-form">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <input type="hidden" name="lang" value="${esc(lang)}">
    <div class="rdb-trap" aria-hidden="true"><label>${esc(T[lang].trap)} <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <p class="signup-title" id="rdb-signup-title">${esc(s.title)}</p>
    <p>${esc(offer[lang])}</p>
    <label for="rdb-signup-email">${esc(s.email)}</label>
    <input id="rdb-signup-email" type="email" name="email" maxlength="150" autocomplete="email" required>
    <label class="rdb-consent"><input type="checkbox" name="consent" value="1" required> <span>${esc(s.consent)}</span></label>
    <div class="signup-actions"><button type="submit">${esc(s.submit)}</button><button type="button" class="ghost" data-close>${esc(s.close)}</button></div>
  </form>
</dialog>`;
}

const options = (map, placeholder) => `<option value="">${esc(placeholder)}</option>`
  + Object.entries(map).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');

export function homePage({ lang, csrf, signupCsrf, result, today, offer, signedUp, publicUrl }) {
  const t = T[lang];
  const msgKey = Object.hasOwn(t.msg, result) && result !== 'droits' ? result : '';
  const ok = msgKey === 'sent' || msgKey === 'inscrit';
  const req = '<span aria-hidden="true">*</span>';
  const body = `
${header(lang, '/')}
<main>
<section class="hero"><div class="wrap">
  <p class="eyebrow">${esc(t.eyebrow)}</p>
  <h1>${esc(t.h1)}</h1>
  <p class="lead">${esc(t.lead)}</p>
  <p class="ctas"><a class="btn" href="#demande">${esc(t.ctaRequest)}</a> <a class="btn btn--ghost" href="tel:${PHONE_TEL}">${esc(t.ctaCall)} ${PHONE}</a></p>
</div></section>
<section class="services"><div class="wrap">
  <h2>${esc(t.servicesTitle)}</h2>
  <ul class="cards">${Object.values(t.services).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
  <h2>${esc(t.howTitle)}</h2>
  <ol class="steps">${t.how.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
</div></section>
<section class="rdb" id="demande" aria-labelledby="rdb-heading">
  <div class="rdb-intro">
    <span class="rdb-eyebrow">${esc(t.formEyebrow)}</span>
    <h2 id="rdb-heading">${esc(t.formTitle)}</h2>
    <p>${esc(t.formIntro)}</p>
    <div class="rdb-phone">${esc(t.preferCall)} <a href="tel:${PHONE_TEL}">${PHONE}</a></div>
  </div>
  ${msgKey ? `<div class="rdb-notice rdb-notice--${ok ? 'success' : 'error'}" role="status">${esc(t.msg[msgKey])}</div>` : ''}
  <form class="rdb-form" action="/demande" method="post" enctype="multipart/form-data">
    <input type="hidden" name="rdb_csrf" value="${esc(csrf)}">
    <input type="hidden" name="rdb_lang" value="${esc(lang)}">
    <div class="rdb-trap" aria-hidden="true"><label>${esc(t.trap)} <input type="text" name="rdb_website" tabindex="-1" autocomplete="off"></label></div>
    <div class="rdb-grid">
      <div class="rdb-field"><label for="rdb-name">${esc(t.name)} ${req}</label>
        <input id="rdb-name" type="text" name="rdb_name" minlength="2" maxlength="100" autocomplete="name" required></div>
      <div class="rdb-field"><label for="rdb-phone">${esc(t.phone)} ${req}</label>
        <input id="rdb-phone" type="tel" name="rdb_phone" maxlength="30" autocomplete="tel" required></div>
      <div class="rdb-field"><label for="rdb-email">${esc(t.email)}</label>
        <input id="rdb-email" type="email" name="rdb_email" maxlength="150" autocomplete="email"></div>
      <div class="rdb-field"><label for="rdb-city">${esc(t.city)} ${req}</label>
        <input id="rdb-city" type="text" name="rdb_city" minlength="2" maxlength="100" autocomplete="address-level2" required placeholder="${esc(t.cityPh)}"></div>
      <div class="rdb-field"><label for="rdb-postal">${esc(t.postal)}</label>
        <input id="rdb-postal" type="text" name="rdb_postal" maxlength="7" autocomplete="postal-code" placeholder="H8N 1X1"></div>
      <div class="rdb-field"><label for="rdb-service">${esc(t.service)} ${req}</label>
        <select id="rdb-service" name="rdb_service" required>${options(t.services, t.servicePh)}</select></div>
      <div class="rdb-field"><label for="rdb-volume">${esc(t.volume)} ${req}</label>
        <select id="rdb-volume" name="rdb_volume" required>${options(t.volumes, t.volumePh)}</select></div>
      <div class="rdb-field"><label for="rdb-date">${esc(t.date)}</label>
        <input id="rdb-date" type="date" name="rdb_date" min="${esc(today)}">
        <small>${esc(t.dateNote)}</small></div>
    </div>
    <div class="rdb-field"><label for="rdb-details">${esc(t.details)} ${req}</label>
      <textarea id="rdb-details" name="rdb_details" rows="5" minlength="10" maxlength="1500" required placeholder="${esc(t.detailsPh)}"></textarea>
      <small><output id="rdb-counter">0</output> / 1500 ${esc(t.chars)}</small></div>
    <div class="rdb-field"><label for="rdb-photos">${esc(t.photos)}</label>
      <input id="rdb-photos" type="file" name="rdb_photos" accept="image/jpeg,image/png,image/webp" multiple data-max="3">
      <small>${esc(t.photosNote)}</small></div>
    <label class="rdb-consent"><input type="checkbox" name="rdb_consent" value="1" required> <span>${esc(t.consent)} ${req}</span></label>
    <div class="rdb-actions"><button type="submit" data-sending="${esc(t.sending)}">${esc(t.submit)} <span aria-hidden="true">→</span></button><span>${esc(t.noCommit)}</span></div>
    <p class="rdb-privacy">${esc(t.privacyShort)} <a href="/confidentialite">${esc(t.privacyLink)}</a></p>
  </form>
</section>
</main>
${footer(lang)}
${helpBubble(lang)}
${signedUp ? '' : signupDialog(lang, offer, signupCsrf)}`;
  return layout({ lang, title: t.title, description: t.description, body, path: '/', publicUrl });
}

// ---------- politique de confidentialité (Loi 25) ----------

const POLICY = {
  fr: (o) => ({
    title: 'Politique de confidentialité',
    updated: 'Dernière mise à jour : 8 décembre 2026',
    sections: [
      ['Responsable de la protection des renseignements personnels', `${o.officer} est la personne responsable de la protection des renseignements personnels de Ramasse Débris Montréal. Pour le joindre : ${o.contact}.`],
      ['Renseignements recueillis', 'Par le formulaire de demande : nom, téléphone, ville ou arrondissement, type de ramassage, volume approximatif et description; facultativement courriel, code postal, date souhaitée et photos des articles. Nous enregistrons la date de votre consentement et la langue choisie. Pour limiter les abus, une empreinte chiffrée et non réversible de votre adresse IP est conservée 24 heures au plus.'],
      ['Fins', 'Vous rappeler, évaluer la demande, convenir d’un prix et d’une date, puis effectuer le ramassage. Aucune vente, aucun profilage, aucune publicité ciblée. Le courriel d’alerte interne ne contient aucune de vos coordonnées.'],
      ['Photos', 'Les photos sont facultatives. Les données de localisation et autres métadonnées sont retirées à la réception. Elles ne sont visibles que par les administrateurs et sont supprimées avec la demande.'],
      ['Qui y a accès', 'Seuls les administrateurs autorisés de Ramasse Débris Montréal. Fournisseurs : l’hébergeur du serveur où fonctionnent le site et sa base de données, et le service de courriel utilisé pour les alertes internes (sans vos coordonnées).'],
      ['Conservation', 'Demandes terminées : supprimées automatiquement 180 jours après leur dernière mise à jour. Demandes relatives à vos droits : conservées un an après leur traitement. Inscription aux courriels : jusqu’à votre désinscription.'],
      ['Témoins (cookies)', 'Le site n’utilise aucun outil de mesure d’audience, pixel publicitaire ni témoin tiers. Il dépose seulement des témoins essentiels : rdb_csrf (sécurité des formulaires, 24 h), rdb_lang (langue choisie, 1 an) et, si vous vous inscrivez, rdb_inscrit (1 an, pour ne plus afficher l’invitation). Aucun consentement n’est requis pour ces témoins strictement nécessaires; aucun témoin non essentiel ne sera ajouté sans votre consentement préalable.'],
      ['Sécurité', 'Connexion chiffrée (HTTPS), accès administrateur protégé, journal des changements de statut et des suppressions.'],
      ['Vos droits', 'Vous pouvez demander l’accès à vos renseignements, leur rectification, leur suppression, ou retirer votre consentement. Utilisez le formulaire ci-dessous, écrivez à ' + EMAIL + ' ou appelez le ' + PHONE + '. Nous vérifions votre identité et répondons dans un délai de 30 jours.'],
      ['Plainte', 'Si notre réponse ne vous satisfait pas, vous pouvez vous adresser à la Commission d’accès à l’information du Québec (cai.gouv.qc.ca).'],
    ],
    form: { title: 'Exercer vos droits', name: 'Nom complet', contact: 'Courriel ou téléphone pour vous répondre', kind: 'Votre demande', details: 'Précisions (facultatif)', submit: 'Envoyer la demande', kinds: { acces: 'Accès à mes renseignements', rectification: 'Rectification', suppression: 'Suppression', retrait: 'Retrait de mon consentement / désinscription' } },
  }),
  en: (o) => ({
    title: 'Privacy policy',
    updated: 'Last updated: December 8, 2026',
    sections: [
      ['Person in charge of personal information', `${o.officer} is the person in charge of the protection of personal information at Ramasse Débris Montréal. Contact: ${o.contact}.`],
      ['Information collected', 'Through the request form: name, phone, city or borough, type of pickup, approximate volume and description; optionally email, postal code, preferred date and photos of the items. We record the date of your consent and your chosen language. To limit abuse, an encrypted, non-reversible fingerprint of your IP address is kept for at most 24 hours.'],
      ['Purposes', 'To call you back, assess the request, agree on a price and date, then carry out the pickup. No sale, no profiling, no targeted advertising. The internal alert email contains none of your contact details.'],
      ['Photos', 'Photos are optional. Location data and other metadata are removed on receipt. Only administrators can see them, and they are deleted with the request.'],
      ['Who has access', 'Only authorized administrators of Ramasse Débris Montréal. Providers: the host of the server running the site and its database, and the email service used for internal alerts (without your contact details).'],
      ['Retention', 'Completed requests: automatically deleted 180 days after their last update. Rights requests: kept one year after processing. Email sign-up: until you unsubscribe.'],
      ['Cookies', 'The site uses no audience measurement, advertising pixel or third-party cookie. It only sets essential cookies: rdb_csrf (form security, 24 h), rdb_lang (chosen language, 1 year) and, if you sign up, rdb_inscrit (1 year, so the invitation is not shown again). No consent is required for these strictly necessary cookies; no non-essential cookie will be added without your prior consent.'],
      ['Security', 'Encrypted connection (HTTPS), protected administrator access, log of status changes and deletions.'],
      ['Your rights', 'You may request access to your information, its correction or deletion, or withdraw your consent. Use the form below, write to ' + EMAIL + ' or call ' + PHONE + '. We verify your identity and respond within 30 days.'],
      ['Complaint', 'If you are not satisfied with our response, you may contact the Commission d’accès à l’information du Québec (cai.gouv.qc.ca).'],
    ],
    form: { title: 'Exercise your rights', name: 'Full name', contact: 'Email or phone where we can reply', kind: 'Your request', details: 'Details (optional)', submit: 'Send request', kinds: { acces: 'Access to my information', rectification: 'Correction', suppression: 'Deletion', retrait: 'Withdraw my consent / unsubscribe' } },
  }),
  es: (o) => ({
    title: 'Política de privacidad',
    updated: 'Última actualización: 8 de diciembre de 2026',
    sections: [
      ['Responsable de la protección de datos personales', `${o.officer} es la persona responsable de la protección de los datos personales de Ramasse Débris Montréal. Contacto: ${o.contact}.`],
      ['Datos recopilados', 'Mediante el formulario de solicitud: nombre, teléfono, ciudad o distrito, tipo de recogida, volumen aproximado y descripción; de forma opcional, correo electrónico, código postal, fecha deseada y fotos de los artículos. Registramos la fecha de su consentimiento y el idioma elegido. Para limitar abusos, se conserva como máximo 24 horas una huella cifrada e irreversible de su dirección IP.'],
      ['Fines', 'Llamarle, evaluar la solicitud, acordar un precio y una fecha y realizar la recogida. Sin venta, sin perfiles, sin publicidad dirigida. El correo de alerta interno no contiene ninguno de sus datos de contacto.'],
      ['Fotos', 'Las fotos son opcionales. Los datos de ubicación y demás metadatos se eliminan al recibirlas. Solo los administradores pueden verlas y se eliminan junto con la solicitud.'],
      ['Quién tiene acceso', 'Solo los administradores autorizados de Ramasse Débris Montréal. Proveedores: el alojamiento del servidor donde funcionan el sitio y su base de datos, y el servicio de correo usado para las alertas internas (sin sus datos de contacto).'],
      ['Conservación', 'Solicitudes terminadas: se eliminan automáticamente 180 días después de su última actualización. Solicitudes sobre sus derechos: se conservan un año después de su tramitación. Inscripción a los correos: hasta que se dé de baja.'],
      ['Cookies', 'El sitio no utiliza herramientas de medición de audiencia, píxeles publicitarios ni cookies de terceros. Solo coloca cookies esenciales: rdb_csrf (seguridad de los formularios, 24 h), rdb_lang (idioma elegido, 1 año) y, si se inscribe, rdb_inscrit (1 año, para no volver a mostrar la invitación). Estas cookies estrictamente necesarias no requieren consentimiento; no se añadirá ninguna cookie no esencial sin su consentimiento previo.'],
      ['Seguridad', 'Conexión cifrada (HTTPS), acceso de administrador protegido, registro de cambios de estado y eliminaciones.'],
      ['Sus derechos', 'Puede solicitar el acceso a sus datos, su rectificación o su eliminación, o retirar su consentimiento. Use el formulario siguiente, escriba a ' + EMAIL + ' o llame al ' + PHONE + '. Verificamos su identidad y respondemos en un plazo de 30 días.'],
      ['Reclamación', 'Si nuestra respuesta no le satisface, puede dirigirse a la Commission d’accès à l’information du Québec (cai.gouv.qc.ca).'],
    ],
    form: { title: 'Ejercer sus derechos', name: 'Nombre completo', contact: 'Correo o teléfono para responderle', kind: 'Su solicitud', details: 'Detalles (opcional)', submit: 'Enviar la solicitud', kinds: { acces: 'Acceso a mis datos', rectification: 'Rectificación', suppression: 'Eliminación', retrait: 'Retirar mi consentimiento / darme de baja' } },
  }),
};

export function privacyPage({ lang, csrf, officer, contact, result, publicUrl }) {
  const t = T[lang];
  const p = POLICY[lang]({ officer, contact: contact || `${EMAIL} · ${PHONE}` });
  const msg = result === 'droits' ? ['success', t.msg.droits]
    : ['invalid', 'expired', 'limited', 'error'].includes(result) ? ['error', t.msg[result]] : null;
  const req = '<span aria-hidden="true">*</span>';
  const body = `
${header(lang, '/confidentialite')}
<main class="wrap prose">
<h1>${esc(p.title)}</h1>
<p class="muted">${esc(p.updated)}</p>
${p.sections.map(([h, txt]) => `<h2>${esc(h)}</h2>\n<p>${esc(txt)}</p>`).join('\n')}
<section class="rights" id="droits" aria-labelledby="droits-title">
  <h2 id="droits-title">${esc(p.form.title)}</h2>
  ${msg ? `<div class="rdb-notice rdb-notice--${msg[0]}" role="status">${esc(msg[1])}</div>` : ''}
  <form method="post" action="/confidentialite/demande" class="rights-form">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <input type="hidden" name="lang" value="${esc(lang)}">
    <div class="rdb-trap" aria-hidden="true"><label>${esc(t.trap)} <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <label for="dr-name">${esc(p.form.name)} ${req}</label>
    <input id="dr-name" name="name" minlength="2" maxlength="100" autocomplete="name" required>
    <label for="dr-contact">${esc(p.form.contact)} ${req}</label>
    <input id="dr-contact" name="contact" minlength="5" maxlength="150" required>
    <label for="dr-kind">${esc(p.form.kind)} ${req}</label>
    <select id="dr-kind" name="kind" required><option value=""></option>${Object.entries(p.form.kinds).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>
    <label for="dr-details">${esc(p.form.details)}</label>
    <textarea id="dr-details" name="details" rows="4" maxlength="1000"></textarea>
    <button type="submit">${esc(p.form.submit)}</button>
  </form>
</section>
</main>
${footer(lang)}
${helpBubble(lang)}`;
  return layout({ lang, title: `${p.title} — Ramasse Débris Montréal`, body, path: '/confidentialite', publicUrl });
}

export const PRIVACY_KINDS_FR = { acces: 'Accès', rectification: 'Rectification', suppression: 'Suppression', retrait: 'Retrait du consentement' };

// ---------- admin (français) ----------

const fmt = (d) => (d ? new Date(d).toLocaleString('fr-CA', { timeZone: 'America/Toronto' }) : '');
const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

function adminShell(title, inner) {
  return layout({
    admin: true,
    title: `${title} — Admin Ramasse Débris`,
    body: `<header class="top"><div class="wrap"><a class="brand" href="/admin">RAMASSE DÉBRIS <span>Admin</span></a>
<nav><a href="/admin">Demandes</a> · <a href="/admin/droits">Droits (Loi 25)</a> · <a href="/admin/confidentialite">Export / effacement</a></nav></div></header>
<main class="wrap">${inner}</main>`,
  });
}

export function adminListPage({ list, status, search, notice, pendingRights = 0 }) {
  const qs = (o) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
  const tabs = [['', 'Toutes'], ...Object.entries(STATUSES)]
    .map(([code, label]) => (code === status ? `<strong>${esc(label)}</strong>` : `<a href="/admin${qs({ statut: code, q: search })}">${esc(label)}</a>`))
    .join(' | ');
  const rows = list.rows.map((r) => `<tr>
  <td><a href="/admin/demandes/${r.id}">#${r.id}</a></td>
  <td>${esc(fmt(r.created_at))}<br><small>${esc(String(r.lang || 'fr').toUpperCase())}</small></td>
  <td>${esc(r.name)}<br><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></td>
  <td>${esc(r.city)} ${esc(r.postal)}</td>
  <td>${esc(SERVICES[r.service] || r.service)}<br><small>${esc(VOLUMES[r.volume] || r.volume)}${r.photo_count ? ` · ${r.photo_count} photo(s)` : ''}</small></td>
  <td>${esc(fmtDate(r.wished_date))}</td>
  <td>${esc(STATUSES[r.status] || r.status)}${r.notification_sent === false ? '<br><span class="warn">Alerte SMTP non envoyée</span>' : ''}</td>
</tr>`).join('');
  const pager = list.pages > 1
    ? `<p class="pager">${Array.from({ length: list.pages }, (_, i) => i + 1)
        .map((p) => (p === list.page ? `<strong>${p}</strong>` : `<a href="/admin${qs({ statut: status, q: search, page: p })}">${p}</a>`)).join(' ')}</p>`
    : '';
  return adminShell('Demandes', `
<h1>Demandes de ramassage</h1>
${pendingRights ? `<div class="rdb-notice rdb-notice--error" role="alert"><a href="/admin/droits">${pendingRights} demande(s) Loi 25 à traiter (délai 30 jours)</a></div>` : ''}
${notice ? `<div class="rdb-notice rdb-notice--success" role="status">${esc(notice)}</div>` : ''}
<form method="get" action="/admin" class="search">
  ${status ? `<input type="hidden" name="statut" value="${esc(status)}">` : ''}
  <label for="q">Rechercher (nom, téléphone, courriel, ville, code postal)</label>
  <input id="q" name="q" maxlength="100" value="${esc(search)}"> <button type="submit">Rechercher</button>
  ${search ? `<a href="/admin${qs({ statut: status })}">Effacer la recherche</a>` : ''}
</form>
<p>${tabs}</p>
<p>${list.total} demande(s).</p>
<div class="table-wrap"><table><thead><tr><th>#</th><th>Reçue</th><th>Client</th><th>Lieu</th><th>Service</th><th>Date souhaitée</th><th>Statut</th></tr></thead>
<tbody>${rows || '<tr><td colspan="7">Aucune demande.</td></tr>'}</tbody></table></div>
${pager}`);
}

export function adminDetailPage({ req, csrf }) {
  const statusOptions = Object.entries(STATUSES)
    .map(([c, l]) => `<option value="${esc(c)}"${c === req.status ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const events = req.events.map((e) => `<li>${esc(fmt(e.created_at))} — ${esc(STATUSES[e.from_status] || e.from_status)} → ${esc(STATUSES[e.to_status] || e.to_status)} (${esc(e.actor)})</li>`).join('');
  const photos = (req.photos || []).map((p) => `<a href="/admin/photos/${p.id}" target="_blank" rel="noopener"><img src="/admin/photos/${p.id}" alt="Photo ${p.id}" loading="lazy"></a>`).join('');
  return adminShell(`Demande #${req.id}`, `
<p><a href="/admin">← Retour</a></p>
<h1>Demande #${req.id}</h1>
${req.notification_sent === false ? '<div class="rdb-notice rdb-notice--error">L’alerte courriel de cette demande n’a pas été envoyée : vérifier la configuration SMTP.</div>' : ''}
<dl class="detail">
  <dt>Reçue</dt><dd>${esc(fmt(req.created_at))} · langue ${esc(String(req.lang || 'fr').toUpperCase())}</dd>
  <dt>Nom</dt><dd>${esc(req.name)}</dd>
  <dt>Téléphone</dt><dd><a href="tel:${esc(req.phone)}">${esc(req.phone)}</a></dd>
  <dt>Courriel</dt><dd>${req.email ? `<a href="mailto:${esc(req.email)}">${esc(req.email)}</a>` : '—'}</dd>
  <dt>Lieu</dt><dd>${esc(req.city)} ${esc(req.postal)}</dd>
  <dt>Service</dt><dd>${esc(SERVICES[req.service] || req.service)} — ${esc(VOLUMES[req.volume] || req.volume)}</dd>
  <dt>Date souhaitée</dt><dd>${esc(fmtDate(req.wished_date)) || '—'} <small>(non contractuelle)</small></dd>
  <dt>Détails</dt><dd class="pre">${esc(req.details)}</dd>
  <dt>Photos</dt><dd>${photos ? `<div class="photos">${photos}</div>` : '—'}</dd>
  <dt>Consentement</dt><dd>${esc(fmt(req.consent_at))}</dd>
</dl>
<form method="post" action="/admin/demandes/${req.id}/statut" class="inline">
  <input type="hidden" name="csrf" value="${esc(csrf)}">
  <label for="status">Statut</label> <select id="status" name="status">${statusOptions}</select>
  <button type="submit">Mettre à jour</button>
</form>
<h2>Historique</h2>
<ul>${events || '<li>Aucun changement de statut.</li>'}</ul>
<h2>Supprimer</h2>
<form method="post" action="/admin/demandes/${req.id}/supprimer" class="danger">
  <input type="hidden" name="csrf" value="${esc(csrf)}">
  <label><input type="checkbox" name="confirm" value="1" required> Je confirme avoir vérifié l’identité du demandeur et vouloir supprimer définitivement ce dossier (photos comprises).</label>
  <button type="submit">Supprimer définitivement</button>
</form>`);
}

export function adminRightsPage({ rows, csrf, signups }) {
  const list = rows.map((r) => {
    const due = new Date(new Date(r.created_at).getTime() + 30 * 86400000);
    return `<tr>
  <td>#${r.id}</td>
  <td>${esc(fmt(r.created_at))}<br><small>Échéance ${esc(fmtDate(due))} · ${esc(String(r.lang).toUpperCase())}</small></td>
  <td>${esc(r.name)}<br>${esc(r.contact)}</td>
  <td>${esc(PRIVACY_KINDS_FR[r.kind] || r.kind)}${r.details ? `<br><span class="pre">${esc(r.details)}</span>` : ''}</td>
  <td>${r.status === 'traitee' ? `Traitée ${esc(fmt(r.handled_at))} (${esc(r.handled_by)})` : `<form method="post" action="/admin/droits/${r.id}/traitee"><input type="hidden" name="csrf" value="${esc(csrf)}"><button type="submit">Marquer traitée</button></form>`}${r.notification_sent === false ? '<br><span class="warn">Alerte SMTP non envoyée</span>' : ''}</td>
</tr>`;
  }).join('');
  return adminShell('Droits (Loi 25)', `
<h1>Demandes d’exercice des droits (Loi 25)</h1>
<p>Réponse obligatoire dans les 30 jours. Vérifier l’identité, puis utiliser <a href="/admin/confidentialite">Export / effacement</a> ou la fiche de la demande. Responsable : Pierre Lévesque.</p>
<p>Inscriptions aux courriels enregistrées : ${signups}.</p>
<div class="table-wrap"><table><thead><tr><th>#</th><th>Reçue</th><th>Personne</th><th>Demande</th><th>État</th></tr></thead>
<tbody>${list || '<tr><td colspan="5">Aucune demande.</td></tr>'}</tbody></table></div>`);
}

export function adminPrivacyPage({ csrf, notice, error }) {
  return adminShell('Export / effacement', `
<h1>Export et effacement par courriel</h1>
${notice ? `<div class="rdb-notice rdb-notice--success" role="status">${esc(notice)}</div>` : ''}
${error ? `<div class="rdb-notice rdb-notice--error" role="alert">${esc(error)}</div>` : ''}
<p>Vérifier l’identité de la personne avant toute exportation ou tout effacement. Couvre les demandes de ramassage et l’inscription aux courriels. Les dossiers sans courriel se suppriment un par un depuis leur fiche.</p>
<h2>Exporter (JSON)</h2>
<form method="post" action="/admin/confidentialite/export">
  <input type="hidden" name="csrf" value="${esc(csrf)}">
  <label for="ex">Courriel vérifié</label> <input id="ex" type="email" name="email" maxlength="150" required>
  <button type="submit">Exporter</button>
</form>
<h2>Effacer</h2>
<form method="post" action="/admin/confidentialite/effacer" class="danger">
  <input type="hidden" name="csrf" value="${esc(csrf)}">
  <label for="er">Courriel vérifié</label> <input id="er" type="email" name="email" maxlength="150" required>
  <label><input type="checkbox" name="confirm" value="1" required> Je confirme l’effacement définitif de toutes les données liées à ce courriel.</label>
  <button type="submit">Effacer</button>
</form>`);
}

export function simplePage(title, message, lang = 'fr') {
  return layout({ lang, title, admin: true, body: `<main class="wrap"><h1>${esc(title)}</h1><p>${esc(message)}</p><p><a href="/">${esc(T[lang]?.home || 'Accueil')}</a></p></main>` });
}
