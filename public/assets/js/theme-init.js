(function () {
  try {
    var saved = localStorage.getItem('jmfa_theme_v1');
    var valid = saved === 'light' || saved === 'dark' || saved === 'reading';
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = valid ? saved : (prefersDark ? 'dark' : 'light');
  } catch (e) {}
})();
