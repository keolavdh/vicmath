// Plain script, runs even if the app's modules fail to load (for example a file missing after an update).
// If the app hasn't started after a few seconds, replace "Loading…" with a message instead of hanging.
(function () {
  function fail() {
    if (window.vicmathStarted) return;
    var app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = '<section class="card" style="margin:24px auto;max-width:640px"><h1 style="font-size:24px">VicMath couldn’t start</h1>' +
      '<p>Part of the app didn’t load. Please reload the page. If this keeps happening, one of the app’s files may be missing from the website.</p>' +
      '<p><button class="btn primary" id="boot-reload">Reload</button></p></section>';
    document.getElementById('boot-reload').addEventListener('click', function () { location.reload(); });
  }
  setTimeout(fail, 8000);
})();
