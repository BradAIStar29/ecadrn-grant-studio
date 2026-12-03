// Anti-FOUC: apply the stored dark-mode preference before first paint.
// External file (not inline) so the strict CSP (script-src 'self') allows it.
(function () {
  try {
    var stored = localStorage.getItem('ecadrn_dark_mode');
    if (stored === 'true' || stored === '"true"') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) { /* localStorage unavailable — default light */ }
})();
