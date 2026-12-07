// Applies the saved or preferred theme before first paint (external file to satisfy the CSP).
(function () {
  try {
    var t = localStorage.getItem('thinkforge.theme');
    if (t !== 'light' && t !== 'dark') t = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
