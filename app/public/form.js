// Améliorations facultatives : le site fonctionne sans JavaScript.
(function () {
  var form = document.querySelector('.rdb-form');
  if (form) {
    var details = form.querySelector('#rdb-details');
    var counter = form.querySelector('#rdb-counter');
    if (details && counter) {
      var update = function () { counter.textContent = String(Array.from(details.value).length); };
      details.addEventListener('input', update);
      update();
    }
    var photos = form.querySelector('#rdb-photos');
    if (photos) {
      photos.addEventListener('change', function () {
        var max = Number(photos.getAttribute('data-max') || 3);
        var tooBig = Array.prototype.some.call(photos.files, function (f) { return f.size > 5 * 1024 * 1024; });
        photos.setCustomValidity(photos.files.length > max || tooBig ? (document.documentElement.lang.indexOf('en') === 0 ? 'Up to 3 photos, 5 MB each.' : document.documentElement.lang.indexOf('es') === 0 ? 'Máximo 3 fotos, 5 MB cada una.' : '3 photos au maximum, 5 Mo chacune.') : '');
      });
    }
    form.addEventListener('submit', function () {
      var button = form.querySelector('button[type="submit"]');
      if (button) { button.disabled = true; button.textContent = button.getAttribute('data-sending') || '…'; }
    });
  }

  // Bulle d'aide : se retire quand un bouton d'action passe dessous (petits écrans).
  var help = document.getElementById('rdb-help');
  if (help && 'IntersectionObserver' in window) {
    var ctas = document.querySelectorAll('.btn, .rdb-actions button, .rights-form button, .call');
    var covering = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) covering.add(e.target); else covering.delete(e.target); });
      help.classList.toggle('is-hidden', covering.size > 0);
    }, { rootMargin: '0px 0px 0px 0px', threshold: 0 });
    var zone = function () {
      // Observe seulement la bande basse-droite de l'écran occupée par la bulle.
      var h = window.innerHeight;
      io.disconnect();
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) covering.add(e.target); else covering.delete(e.target); });
        help.classList.toggle('is-hidden', covering.size > 0);
      }, { rootMargin: '-' + Math.max(0, h - 76) + 'px 0px 0px 0px', threshold: 0 });
      ctas.forEach(function (el) { io.observe(el); });
    };
    zone();
    window.addEventListener('resize', zone);
  }

  // Pop-up d'inscription : une seule fois, jamais pour une personne inscrite.
  var dialog = document.getElementById('rdb-signup');
  if (dialog && typeof dialog.showModal === 'function') {
    var seen = false;
    try { seen = window.localStorage.getItem('rdb_signup_seen') === '1'; } catch (e) { seen = true; }
    if (!seen && !/resultat=/.test(window.location.search)) {
      window.setTimeout(function () {
        try { window.localStorage.setItem('rdb_signup_seen', '1'); } catch (e) { /* stockage indisponible */ }
        dialog.showModal();
      }, 8000);
    }
    var close = dialog.querySelector('[data-close]');
    if (close) close.addEventListener('click', function () { dialog.close(); });
  }
})();
