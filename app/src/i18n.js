// Traductions essentielles du parcours public (FR/EN/ES). L'admin reste en français.
// Règle : langue choisie (cookie) > langue du navigateur > français.

export const LANGS = ['fr', 'en', 'es'];
export const LANG_COOKIE = 'rdb_lang';
export const HTML_LANG = { fr: 'fr-CA', en: 'en-CA', es: 'es' };
export const LANG_NAMES = { fr: 'Français', en: 'English', es: 'Español' };

/** Choisit la langue d'après Accept-Language (q pris en compte). */
export function fromAcceptLanguage(header) {
  const prefs = String(header || '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.trim().slice(0, 2).toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((p) => p.lang && Number.isFinite(p.q) && p.q > 0)
    .sort((a, b) => b.q - a.q);
  const hit = prefs.find((p) => LANGS.includes(p.lang));
  return hit ? hit.lang : 'fr';
}

export function resolveLang(cookieValue, acceptLanguage) {
  return LANGS.includes(cookieValue) ? cookieValue : fromAcceptLanguage(acceptLanguage);
}

const fr = {
  title: 'Ramasse Débris Montréal — ramassage de meubles, électroménagers et débris',
  description: 'Demande de ramassage de meubles, électroménagers, débris de rénovation et débarras commercial à Montréal (LaSalle). Rappel sans engagement.',
  langLabel: 'Langue',
  eyebrow: 'Ramassage d’encombrants — LaSalle et région de Montréal',
  h1: 'On ramasse ce qui vous encombre.',
  lead: 'Meubles, électroménagers, débris de rénovation, débarras commercial. Décrivez ce qu’il faut enlever, ajoutez des photos si vous voulez : une personne de notre équipe vous rappelle pour évaluer la demande et convenir d’une disponibilité.',
  ctaRequest: 'Demander un ramassage',
  ctaCall: 'Appeler le',
  servicesTitle: 'Ce que nous ramassons',
  howTitle: 'Comment ça marche',
  how: ['Décrivez les articles (photos facultatives).', 'Nous vous rappelons pour évaluer et confirmer le prix et la date.', 'Nous ramassons à l’heure convenue.'],
  formEyebrow: 'DEMANDE DE RAMASSAGE',
  formTitle: 'Demandez votre ramassage',
  formIntro: 'Aucun prix ni rendez-vous n’est confirmé par ce formulaire : nous vous contactons d’abord.',
  preferCall: 'Vous préférez appeler ?',
  trap: 'Ne pas remplir',
  name: 'Nom complet', phone: 'Téléphone', email: 'Courriel (facultatif)', city: 'Ville ou arrondissement',
  cityPh: 'Ex. : LaSalle', postal: 'Code postal (facultatif)', service: 'Type de ramassage', servicePh: 'Choisir un service',
  volume: 'Volume approximatif', volumePh: 'Sélectionnez une estimation', date: 'Date souhaitée (facultatif)',
  dateNote: 'Cette date n’est pas une réservation confirmée.',
  details: 'Décrivez les articles à ramasser', detailsPh: 'Ex. : divan trois places, deux commodes, accès par escalier...',
  chars: 'caractères',
  photos: 'Photos (facultatif, 3 au maximum, 5 Mo chacune)',
  photosNote: 'JPEG, PNG ou WebP. Les données de localisation des photos sont retirées; seule notre équipe les voit.',
  consent: 'J’accepte que mes coordonnées et mes photos soient utilisées pour répondre à cette demande de ramassage.',
  submit: 'Envoyer ma demande', noCommit: 'Sans engagement', sending: 'Envoi en cours…',
  privacyShort: 'Vos renseignements sont conservés sur nos serveurs, consultables seulement par les administrateurs autorisés, jamais transmis à un réseau publicitaire. Les demandes terminées sont supprimées après 180 jours.',
  privacyLink: 'Politique de confidentialité',
  services: { meubles: 'Meubles et encombrants', electromenagers: 'Électroménagers', renovation: 'Débris de rénovation', commercial: 'Débarras commercial', autre: 'Autre type de ramassage' },
  volumes: { petit: 'Quelques articles', moyen: 'Une petite pièce', grand: 'Plusieurs pièces', incertain: 'À évaluer' },
  msg: {
    sent: 'Merci ! Votre demande a été reçue. Notre équipe vous contactera pour confirmer les détails.',
    invalid: 'Certains renseignements sont invalides ou manquants. Veuillez réessayer.',
    photo: 'Une photo est refusée : utilisez au plus 3 images JPEG, PNG ou WebP de 5 Mo chacune.',
    expired: 'Le formulaire a expiré. Actualisez la page et réessayez.',
    limited: 'Trop de demandes ont été envoyées. Veuillez réessayer plus tard.',
    error: 'Votre demande n’a pas pu être enregistrée. Vous pouvez nous téléphoner.',
    droits: 'Votre demande relative à vos renseignements personnels a été reçue. Nous vérifierons votre identité avant d’y donner suite, dans un délai de 30 jours.',
    inscrit: 'Merci, votre inscription est enregistrée.',
  },
  help: { button: 'Besoin d’aide ?', title: 'Besoin d’aide ?', call: 'Appelez-nous', write: 'Écrivez-nous', form: 'Remplir la demande', privacy: 'Vos renseignements personnels' },
  signup: { title: 'Restez informé', consent: 'J’accepte de recevoir des courriels de Ramasse Débris Montréal. Je peux me désinscrire en tout temps.', email: 'Votre courriel', submit: 'M’inscrire', close: 'Fermer' },
  footerRights: 'Confidentialité et vos droits',
  notFound: 'Page introuvable', refused: 'Requête refusée', errorTitle: 'Erreur', errorBody: 'Une erreur est survenue. Vous pouvez nous téléphoner au 514 825-2825.', home: 'Accueil',
};

const en = {
  title: 'Ramasse Débris Montréal — furniture, appliance and debris pickup',
  description: 'Request pickup of furniture, appliances, renovation debris and commercial clean-outs in Montréal (LaSalle). No-obligation call back.',
  langLabel: 'Language',
  eyebrow: 'Junk pickup — LaSalle and greater Montréal',
  h1: 'We pick up what’s in your way.',
  lead: 'Furniture, appliances, renovation debris, commercial clean-outs. Describe what needs to go and add photos if you like: someone from our team will call you back to assess the request and agree on a time.',
  ctaRequest: 'Request a pickup',
  ctaCall: 'Call',
  servicesTitle: 'What we pick up',
  howTitle: 'How it works',
  how: ['Describe the items (photos optional).', 'We call you back to assess and confirm price and date.', 'We pick up at the agreed time.'],
  formEyebrow: 'PICKUP REQUEST',
  formTitle: 'Request your pickup',
  formIntro: 'This form does not confirm a price or appointment: we contact you first.',
  preferCall: 'Prefer to call?',
  trap: 'Do not fill in',
  name: 'Full name', phone: 'Phone', email: 'Email (optional)', city: 'City or borough',
  cityPh: 'E.g. LaSalle', postal: 'Postal code (optional)', service: 'Type of pickup', servicePh: 'Choose a service',
  volume: 'Approximate volume', volumePh: 'Select an estimate', date: 'Preferred date (optional)',
  dateNote: 'This date is not a confirmed booking.',
  details: 'Describe the items to pick up', detailsPh: 'E.g. three-seat sofa, two dressers, stairs access...',
  chars: 'characters',
  photos: 'Photos (optional, up to 3, 5 MB each)',
  photosNote: 'JPEG, PNG or WebP. Photo location data is removed; only our team can see them.',
  consent: 'I agree that my contact information and photos may be used to respond to this pickup request.',
  submit: 'Send my request', noCommit: 'No obligation', sending: 'Sending…',
  privacyShort: 'Your information is stored on our servers, viewable only by authorized administrators, never shared with an advertising network. Completed requests are deleted after 180 days.',
  privacyLink: 'Privacy policy',
  services: { meubles: 'Furniture and bulky items', electromenagers: 'Appliances', renovation: 'Renovation debris', commercial: 'Commercial clean-out', autre: 'Other pickup' },
  volumes: { petit: 'A few items', moyen: 'One small room', grand: 'Several rooms', incertain: 'To be assessed' },
  msg: {
    sent: 'Thank you! Your request was received. Our team will contact you to confirm the details.',
    invalid: 'Some information is invalid or missing. Please try again.',
    photo: 'A photo was refused: use at most 3 JPEG, PNG or WebP images of 5 MB each.',
    expired: 'The form expired. Refresh the page and try again.',
    limited: 'Too many requests were sent. Please try again later.',
    error: 'Your request could not be saved. You can call us.',
    droits: 'Your personal information request was received. We will verify your identity before acting on it, within 30 days.',
    inscrit: 'Thank you, you are signed up.',
  },
  help: { button: 'Need help?', title: 'Need help?', call: 'Call us', write: 'Email us', form: 'Fill in the request', privacy: 'Your personal information' },
  signup: { title: 'Stay informed', consent: 'I agree to receive emails from Ramasse Débris Montréal. I can unsubscribe at any time.', email: 'Your email', submit: 'Sign me up', close: 'Close' },
  footerRights: 'Privacy and your rights',
  notFound: 'Page not found', refused: 'Request refused', errorTitle: 'Error', errorBody: 'An error occurred. You can call us at 514 825-2825.', home: 'Home',
};

const es = {
  title: 'Ramasse Débris Montréal — recogida de muebles, electrodomésticos y escombros',
  description: 'Solicite la recogida de muebles, electrodomésticos, escombros de renovación y vaciados comerciales en Montreal (LaSalle). Le llamamos sin compromiso.',
  langLabel: 'Idioma',
  eyebrow: 'Recogida de trastos — LaSalle y región de Montreal',
  h1: 'Recogemos lo que le estorba.',
  lead: 'Muebles, electrodomésticos, escombros de renovación, vaciados comerciales. Describa lo que hay que retirar y añada fotos si lo desea: alguien de nuestro equipo le llamará para evaluar la solicitud y acordar una fecha.',
  ctaRequest: 'Solicitar una recogida',
  ctaCall: 'Llamar al',
  servicesTitle: 'Lo que recogemos',
  howTitle: 'Cómo funciona',
  how: ['Describa los artículos (fotos opcionales).', 'Le llamamos para evaluar y confirmar el precio y la fecha.', 'Recogemos a la hora acordada.'],
  formEyebrow: 'SOLICITUD DE RECOGIDA',
  formTitle: 'Solicite su recogida',
  formIntro: 'Este formulario no confirma ningún precio ni cita: primero le contactamos.',
  preferCall: '¿Prefiere llamar?',
  trap: 'No rellenar',
  name: 'Nombre completo', phone: 'Teléfono', email: 'Correo electrónico (opcional)', city: 'Ciudad o distrito',
  cityPh: 'Ej.: LaSalle', postal: 'Código postal (opcional)', service: 'Tipo de recogida', servicePh: 'Elija un servicio',
  volume: 'Volumen aproximado', volumePh: 'Seleccione una estimación', date: 'Fecha deseada (opcional)',
  dateNote: 'Esta fecha no es una reserva confirmada.',
  details: 'Describa los artículos a recoger', detailsPh: 'Ej.: sofá de tres plazas, dos cómodas, acceso por escalera...',
  chars: 'caracteres',
  photos: 'Fotos (opcional, máximo 3, 5 MB cada una)',
  photosNote: 'JPEG, PNG o WebP. Se eliminan los datos de ubicación de las fotos; solo nuestro equipo las ve.',
  consent: 'Acepto que mis datos de contacto y mis fotos se utilicen para responder a esta solicitud de recogida.',
  submit: 'Enviar mi solicitud', noCommit: 'Sin compromiso', sending: 'Enviando…',
  privacyShort: 'Su información se guarda en nuestros servidores, solo la consultan los administradores autorizados y nunca se transmite a una red publicitaria. Las solicitudes terminadas se eliminan después de 180 días.',
  privacyLink: 'Política de privacidad',
  services: { meubles: 'Muebles y objetos voluminosos', electromenagers: 'Electrodomésticos', renovation: 'Escombros de renovación', commercial: 'Vaciado comercial', autre: 'Otro tipo de recogida' },
  volumes: { petit: 'Algunos artículos', moyen: 'Una habitación pequeña', grand: 'Varias habitaciones', incertain: 'Por evaluar' },
  msg: {
    sent: '¡Gracias! Hemos recibido su solicitud. Nuestro equipo le contactará para confirmar los detalles.',
    invalid: 'Algunos datos no son válidos o faltan. Inténtelo de nuevo.',
    photo: 'Se rechazó una foto: use como máximo 3 imágenes JPEG, PNG o WebP de 5 MB cada una.',
    expired: 'El formulario caducó. Actualice la página e inténtelo de nuevo.',
    limited: 'Se enviaron demasiadas solicitudes. Inténtelo más tarde.',
    error: 'No se pudo guardar su solicitud. Puede llamarnos.',
    droits: 'Hemos recibido su solicitud sobre sus datos personales. Verificaremos su identidad antes de darle curso, en un plazo de 30 días.',
    inscrit: 'Gracias, su inscripción ha quedado registrada.',
  },
  help: { button: '¿Necesita ayuda?', title: '¿Necesita ayuda?', call: 'Llámenos', write: 'Escríbanos', form: 'Rellenar la solicitud', privacy: 'Sus datos personales' },
  signup: { title: 'Manténgase informado', consent: 'Acepto recibir correos de Ramasse Débris Montréal. Puedo darme de baja en cualquier momento.', email: 'Su correo electrónico', submit: 'Inscribirme', close: 'Cerrar' },
  footerRights: 'Privacidad y sus derechos',
  notFound: 'Página no encontrada', refused: 'Solicitud rechazada', errorTitle: 'Error', errorBody: 'Se produjo un error. Puede llamarnos al 514 825-2825.', home: 'Inicio',
};

export const T = { fr, en, es };
