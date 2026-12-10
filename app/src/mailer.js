import nodemailer from 'nodemailer';

/**
 * Alerte SMTP (D-005/D-017) : identifiant de la demande + lien admin seulement.
 * Aucune coordonnée ni description client dans le courriel. Retourne true
 * seulement si le serveur SMTP accepte l'envoi.
 */
export function createNotifier(smtp, publicUrl, transportOverride) {
  const configured = Boolean(smtp.host && smtp.from && smtp.to);
  const transport = transportOverride || (configured
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      })
    : null);
  async function send(subject, line, path) {
    if (!transport) return false;
    try {
      const info = await transport.sendMail({
        from: smtp.from,
        to: smtp.to,
        subject,
        text: `${line}\n\nConnectez-vous à l'administration pour la consulter et la traiter :\n${publicUrl}${path}\n`,
      });
      return Array.isArray(info.accepted) ? info.accepted.length > 0 : true;
    } catch {
      return false;
    }
  }
  return {
    configured: configured || Boolean(transportOverride),
    notifyNewRequest(id) {
      return send(`Nouvelle demande de ramassage #${id}`, `Nouvelle demande de ramassage #${id}`, `/admin/demandes/${id}`);
    },
    notifyPrivacyRequest(id) {
      return send(`Demande Loi 25 #${id} (délai 30 jours)`, `Nouvelle demande d'exercice des droits #${id} — réponse requise dans les 30 jours`, '/admin/droits');
    },
  };
}
