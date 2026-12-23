// Sheets that have a URL. `history.state.sheet` counts the entries pushed above a page without a
// sheet, so closing goes back over all of them; 0 means the visitor landed on the sheet itself.
const SHEETS = ['/appointments/book', '/appointments/reschedule', '/checkin'];
export const isSheetPath = (path) => SHEETS.some((s) => path === s || path.startsWith(`${s}/`));

// Next.js keeps usePathname and useSearchParams in step with these two calls.
export function openSheet(url) {
  const depth = window.history.state?.sheet;
  const inSheet = isSheetPath(window.location.pathname);
  window.history.pushState({ sheet: inSheet ? (depth ? depth + 1 : 0) : 1 }, '', url);
}

export const replaceSheet = (url) =>
  window.history.replaceState({ sheet: window.history.state?.sheet ?? 0 }, '', url);

export function closeSheet(router, fallback) {
  const depth = window.history.state?.sheet;
  if (depth) window.history.go(-depth);
  else router.replace(fallback, { scroll: false });
}
