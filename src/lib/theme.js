// Runs in <head> before first paint, so there is no flash. Follows the system until the switch is used.
export const themeScript = `(function () {
  var m = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
  function apply() {
    var saved; try { saved = localStorage.getItem('theme'); } catch (e) {}
    root.dataset.theme = saved === 'dark' || saved === 'light' ? saved : m.matches ? 'dark' : 'light';
  }
  apply(); m.addEventListener('change', apply); addEventListener('storage', apply);
})();`;

export function setTheme(dark) {
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch { /* private mode: lasts until reload */ }
}

export function watchTheme(changed) {
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => watcher.disconnect();
}
