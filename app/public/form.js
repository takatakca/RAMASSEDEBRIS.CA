// Compteur de caractères et protection contre le double envoi. Le formulaire
// fonctionne aussi sans JavaScript.
(function () {
  var form = document.querySelector('.rdb-form');
  if (!form) return;
  var details = form.querySelector('#rdb-details');
  var counter = form.querySelector('#rdb-counter');
  if (details && counter) {
    var update = function () { counter.textContent = String(Array.from(details.value).length); };
    details.addEventListener('input', update);
    update();
  }
  form.addEventListener('submit', function () {
    var button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Envoi en cours…'; }
  });
})();
