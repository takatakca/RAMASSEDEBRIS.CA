import { SERVICES, STATUSES, VOLUMES } from './validation.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PHONE = '514 825-2825';
const PHONE_TEL = '+15148252825';
const EMAIL = 'ramassedebris.ca@gmail.com';

function layout({ title, body, admin = false, description = '' }) {
  return `<!doctype html>
<html lang="fr-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ''}
${admin ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="stylesheet" href="/static/site.css">
</head>
<body class="${admin ? 'admin' : 'public'}">
${body}
${admin ? '' : '<script src="/static/form.js" defer></script>'}
</body>
</html>`;
}

const MESSAGES = {
  sent: ['success', 'Merci ! Votre demande a été reçue. Notre équipe vous contactera pour confirmer les détails.'],
  invalid: ['error', 'Certains renseignements sont invalides ou manquants. Veuillez réessayer.'],
  expired: ['error', 'Le formulaire a expiré. Actualisez la page et réessayez.'],
  limited: ['error', 'Trop de demandes ont été envoyées. Veuillez réessayer plus tard.'],
  error: ['error', 'Votre demande n’a pas pu être enregistrée. Vous pouvez nous téléphoner.'],
};

const options = (map, placeholder) => `<option value="">${esc(placeholder)}</option>`
  + Object.entries(map).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');

export function homePage({ csrf, result, today }) {
  const msg = MESSAGES[result];
  const body = `
<header class="top"><div class="wrap">
  <a class="brand" href="/">RAMASSE DÉBRIS <span>Montréal</span></a>
  <a class="call" href="tel:${PHONE_TEL}">${PHONE}</a>
</div></header>
<main>
<section class="hero"><div class="wrap">
  <p class="eyebrow">Ramassage d’encombrants — LaSalle et région de Montréal</p>
  <h1>On ramasse ce qui vous encombre.</h1>
  <p class="lead">Meubles, électroménagers, débris de rénovation, débarras commercial. Décrivez ce qu’il faut enlever : une personne de notre équipe vous rappelle pour évaluer la demande et convenir d’une disponibilité.</p>
  <p><a class="btn" href="#demande">Demander un ramassage</a> <a class="btn btn--ghost" href="tel:${PHONE_TEL}">Appeler le ${PHONE}</a></p>
</div></section>
<section class="services"><div class="wrap">
  <h2>Ce que nous ramassons</h2>
  <ul class="cards">${Object.values(SERVICES).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
</div></section>
<section class="rdb" id="demande" aria-labelledby="rdb-heading">
  <div class="rdb-intro">
    <span class="rdb-eyebrow">DEMANDE DE RAMASSAGE</span>
    <h2 id="rdb-heading">Demandez votre ramassage</h2>
    <p>Aucun prix ni rendez-vous n’est confirmé par ce formulaire : nous vous contactons d’abord.</p>
    <div class="rdb-phone">Vous préférez appeler ? <a href="tel:${PHONE_TEL}">${PHONE}</a></div>
  </div>
  ${msg ? `<div class="rdb-notice rdb-notice--${msg[0]}" role="status">${esc(msg[1])}</div>` : ''}
  <form class="rdb-form" action="/demande" method="post">
    <input type="hidden" name="rdb_csrf" value="${esc(csrf)}">
    <div class="rdb-trap" aria-hidden="true"><label>Ne pas remplir <input type="text" name="rdb_website" tabindex="-1" autocomplete="off"></label></div>
    <div class="rdb-grid">
      <div class="rdb-field"><label for="rdb-name">Nom complet <span aria-hidden="true">*</span></label>
        <input id="rdb-name" type="text" name="rdb_name" minlength="2" maxlength="100" autocomplete="name" required></div>
      <div class="rdb-field"><label for="rdb-phone">Téléphone <span aria-hidden="true">*</span></label>
        <input id="rdb-phone" type="tel" name="rdb_phone" maxlength="30" autocomplete="tel" required></div>
      <div class="rdb-field"><label for="rdb-email">Courriel (facultatif)</label>
        <input id="rdb-email" type="email" name="rdb_email" maxlength="150" autocomplete="email"></div>
      <div class="rdb-field"><label for="rdb-city">Ville ou arrondissement <span aria-hidden="true">*</span></label>
        <input id="rdb-city" type="text" name="rdb_city" minlength="2" maxlength="100" autocomplete="address-level2" required placeholder="Ex. : LaSalle"></div>
      <div class="rdb-field"><label for="rdb-postal">Code postal (facultatif)</label>
        <input id="rdb-postal" type="text" name="rdb_postal" maxlength="7" autocomplete="postal-code" placeholder="H8N 1X1"></div>
      <div class="rdb-field"><label for="rdb-service">Type de ramassage <span aria-hidden="true">*</span></label>
        <select id="rdb-service" name="rdb_service" required>${options(SERVICES, 'Choisir un service')}</select></div>
      <div class="rdb-field"><label for="rdb-volume">Volume approximatif <span aria-hidden="true">*</span></label>
        <select id="rdb-volume" name="rdb_volume" required>${options(VOLUMES, 'Sélectionnez une estimation')}</select></div>
      <div class="rdb-field"><label for="rdb-date">Date souhaitée (facultatif)</label>
        <input id="rdb-date" type="date" name="rdb_date" min="${esc(today)}">
        <small>Cette date n’est pas une réservation confirmée.</small></div>
    </div>
    <div class="rdb-field"><label for="rdb-details">Décrivez les articles à ramasser <span aria-hidden="true">*</span></label>
      <textarea id="rdb-details" name="rdb_details" rows="5" minlength="10" maxlength="1500" required placeholder="Ex. : divan trois places, deux commodes, accès par escalier..."></textarea>
      <small><output id="rdb-counter">0</output> / 1500 caractères</small></div>
    <label class="rdb-consent"><input type="checkbox" name="rdb_consent" value="1" required> <span>J’accepte que mes coordonnées soient utilisées pour répondre à cette demande de ramassage. <span aria-hidden="true">*</span></span></label>
    <div class="rdb-actions"><button type="submit">Envoyer ma demande <span aria-hidden="true">→</span></button><span>Sans engagement</span></div>
    <p class="rdb-privacy">Vos renseignements sont conservés sur nos serveurs, consultables seulement par les administrateurs autorisés, jamais transmis à un réseau publicitaire. Les demandes terminées sont supprimées après 180 jours. <a href="/confidentialite">Politique de confidentialité</a></p>
  </form>
</section>
</main>
${footer()}`;
  return layout({
    title: 'Ramasse Débris Montréal — ramassage de meubles, électroménagers et débris',
    description: 'Demande de ramassage de meubles, électroménagers, débris de rénovation et débarras commercial à Montréal (LaSalle). Rappel sans engagement.',
    body,
  });
}

function footer() {
  return `<footer class="foot"><div class="wrap">
  <p><strong>Ramasse Débris Montréal</strong> — LaSalle, Montréal · <a href="tel:${PHONE_TEL}">${PHONE}</a> · <a href="mailto:${EMAIL}">${EMAIL}</a></p>
  <p><a href="/confidentialite">Confidentialité</a></p>
</div></footer>`;
}

export function privacyPage() {
  const body = `
<header class="top"><div class="wrap"><a class="brand" href="/">RAMASSE DÉBRIS <span>Montréal</span></a></div></header>
<main class="wrap prose">
<h1>Politique de confidentialité</h1>
<p>Cette page explique comment Ramasse Débris Montréal traite les renseignements transmis par le formulaire de demande de ramassage.</p>
<h2>Renseignements recueillis</h2>
<p>Nom, téléphone, ville ou arrondissement, type de ramassage, volume approximatif et description; facultativement courriel, code postal et date souhaitée. Nous enregistrons aussi la date du consentement.</p>
<h2>Utilisation</h2>
<p>Ces renseignements servent uniquement à vous rappeler et à organiser le ramassage demandé. Ils ne sont ni vendus ni transmis à un réseau publicitaire. Le courriel d’alerte interne ne contient aucune de vos coordonnées.</p>
<h2>Accès et conservation</h2>
<p>Seuls les administrateurs autorisés y ont accès. Les dossiers terminés sont supprimés automatiquement 180 jours après leur dernière mise à jour.</p>
<h2>Vos droits</h2>
<p>Vous pouvez demander l’accès à vos renseignements, leur rectification ou leur suppression en écrivant à <a href="mailto:${EMAIL}">${EMAIL}</a> ou en appelant le <a href="tel:${PHONE_TEL}">${PHONE}</a>. Nous vérifions votre identité avant d’y donner suite.</p>
</main>
${footer()}`;
  return layout({ title: 'Confidentialité — Ramasse Débris Montréal', body });
}

const fmt = (d) => (d ? new Date(d).toLocaleString('fr-CA', { timeZone: 'America/Toronto' }) : '');
const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

function adminShell(title, inner) {
  return layout({
    admin: true,
    title: `${title} — Admin Ramasse Débris`,
    body: `<header class="top"><div class="wrap"><a class="brand" href="/admin">RAMASSE DÉBRIS <span>Admin</span></a>
<nav><a href="/admin">Demandes</a> · <a href="/admin/confidentialite">Confidentialité</a></nav></div></header>
<main class="wrap">${inner}</main>`,
  });
}

export function adminListPage({ list, status, search, notice }) {
  const qs = (o) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
  const tabs = [['', 'Toutes'], ...Object.entries(STATUSES)]
    .map(([code, label]) => (code === status ? `<strong>${esc(label)}</strong>` : `<a href="/admin${qs({ statut: code, q: search })}">${esc(label)}</a>`))
    .join(' | ');
  const rows = list.rows.map((r) => `<tr>
  <td><a href="/admin/demandes/${r.id}">#${r.id}</a></td>
  <td>${esc(fmt(r.created_at))}</td>
  <td>${esc(r.name)}<br><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></td>
  <td>${esc(r.city)} ${esc(r.postal)}</td>
  <td>${esc(SERVICES[r.service] || r.service)}<br><small>${esc(VOLUMES[r.volume] || r.volume)}</small></td>
  <td>${esc(fmtDate(r.wished_date))}</td>
  <td>${esc(STATUSES[r.status] || r.status)}${r.notification_sent === false ? '<br><span class="warn">Alerte SMTP non envoyée</span>' : ''}</td>
</tr>`).join('');
  const pager = list.pages > 1
    ? `<p class="pager">${Array.from({ length: list.pages }, (_, i) => i + 1)
        .map((p) => (p === list.page ? `<strong>${p}</strong>` : `<a href="/admin${qs({ statut: status, q: search, page: p })}">${p}</a>`)).join(' ')}</p>`
    : '';
  return adminShell('Demandes', `
<h1>Demandes de ramassage</h1>
${notice ? `<div class="rdb-notice rdb-notice--success" role="status">${esc(notice)}</div>` : ''}
<form method="get" action="/admin" class="search">
  ${status ? `<input type="hidden" name="statut" value="${esc(status)}">` : ''}
  <label for="q">Rechercher (nom, téléphone, courriel, ville, code postal)</label>
  <input id="q" name="q" maxlength="100" value="${esc(search)}"> <button type="submit">Rechercher</button>
  ${search ? `<a href="/admin${qs({ statut: status })}">Effacer la recherche</a>` : ''}
</form>
<p>${tabs}</p>
<p>${list.total} demande(s).</p>
<table><thead><tr><th>#</th><th>Reçue</th><th>Client</th><th>Lieu</th><th>Service</th><th>Date souhaitée</th><th>Statut</th></tr></thead>
<tbody>${rows || '<tr><td colspan="7">Aucune demande.</td></tr>'}</tbody></table>
${pager}`);
}

export function adminDetailPage({ req, csrf }) {
  const statusOptions = Object.entries(STATUSES)
    .map(([c, l]) => `<option value="${esc(c)}"${c === req.status ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const events = req.events.map((e) => `<li>${esc(fmt(e.created_at))} — ${esc(STATUSES[e.from_status] || e.from_status)} → ${esc(STATUSES[e.to_status] || e.to_status)} (${esc(e.actor)})</li>`).join('');
  return adminShell(`Demande #${req.id}`, `
<p><a href="/admin">← Retour</a></p>
<h1>Demande #${req.id}</h1>
${req.notification_sent === false ? '<div class="rdb-notice rdb-notice--error">L’alerte courriel de cette demande n’a pas été envoyée : vérifier la configuration SMTP.</div>' : ''}
<dl class="detail">
  <dt>Reçue</dt><dd>${esc(fmt(req.created_at))}</dd>
  <dt>Nom</dt><dd>${esc(req.name)}</dd>
  <dt>Téléphone</dt><dd><a href="tel:${esc(req.phone)}">${esc(req.phone)}</a></dd>
  <dt>Courriel</dt><dd>${req.email ? `<a href="mailto:${esc(req.email)}">${esc(req.email)}</a>` : '—'}</dd>
  <dt>Lieu</dt><dd>${esc(req.city)} ${esc(req.postal)}</dd>
  <dt>Service</dt><dd>${esc(SERVICES[req.service] || req.service)} — ${esc(VOLUMES[req.volume] || req.volume)}</dd>
  <dt>Date souhaitée</dt><dd>${esc(fmtDate(req.wished_date)) || '—'} <small>(non contractuelle)</small></dd>
  <dt>Détails</dt><dd class="pre">${esc(req.details)}</dd>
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
  <label><input type="checkbox" name="confirm" value="1" required> Je confirme avoir vérifié l’identité du demandeur et vouloir supprimer définitivement ce dossier.</label>
  <button type="submit">Supprimer définitivement</button>
</form>`);
}

export function adminPrivacyPage({ csrf, notice, error }) {
  return adminShell('Confidentialité', `
<h1>Demandes d’accès et d’effacement</h1>
${notice ? `<div class="rdb-notice rdb-notice--success" role="status">${esc(notice)}</div>` : ''}
${error ? `<div class="rdb-notice rdb-notice--error" role="alert">${esc(error)}</div>` : ''}
<p>Vérifier l’identité de la personne avant toute exportation ou tout effacement. Les dossiers sans courriel se suppriment un par un depuis leur fiche.</p>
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
  <label><input type="checkbox" name="confirm" value="1" required> Je confirme l’effacement définitif de toutes les demandes liées à ce courriel.</label>
  <button type="submit">Effacer</button>
</form>`);
}

export function simplePage(title, message) {
  return layout({ title, admin: true, body: `<main class="wrap"><h1>${esc(title)}</h1><p>${esc(message)}</p><p><a href="/">Accueil</a></p></main>` });
}
