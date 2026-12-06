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
  return {
    configured: configured || Boolean(transportOverride),
    async notifyNewRequest(id) {
      if (!transport) return false;
      try {
        const info = await transport.sendMail({
          from: smtp.from,
          to: smtp.to,
          subject: `Nouvelle demande de ramassage #${id}`,
          text: `Nouvelle demande de ramassage #${id}\n\n`
            + `Connectez-vous à l'administration pour consulter et traiter la demande :\n`
            + `${publicUrl}/admin/demandes/${id}\n`,
        });
        return Array.isArray(info.accepted) ? info.accepted.length > 0 : true;
      } catch {
        return false;
      }
    },
  };
}
