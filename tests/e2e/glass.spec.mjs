import { expectGlassContrast, expectSheetKeyboard, withoutBackdropFilter } from '../checks.mjs';
import { expect, doctor, loaded, pickTomorrow, sheet, start, test } from './fixtures.mjs';

for (const colorScheme of ['light', 'dark']) {
  test(`${colorScheme}: text keeps its contrast on the bars, filter, tabs and menus`, async ({ page, viewport }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await start(page);
    await page.goto('/');
    await loaded(page);
    await expectGlassContrast(page, 'header.top');
    await expectGlassContrast(page, '.filter-bar .segmented-shell');
    if (viewport.width < 700) await expectGlassContrast(page, 'nav.tabs');
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await expectGlassContrast(page, '#bell-menu');
    await page.getByRole('button', { name: 'Display and demo options' }).click();
    await expectGlassContrast(page, '#display-menu');
  });

  test(`${colorScheme}: text keeps its contrast on every sheet and the toast`, async ({ page }) => {
    // Keep the toast up while it is measured.
    await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === 3200 ? 0 : later(f, ms, ...a)); });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/appointments/book?doctor_id=1');
    await pickTomorrow(page);
    await expectGlassContrast(page, 'dialog.sheet');
    await sheet(page).getByRole('button', { name: /^Book / }).click();
    await expectGlassContrast(page, 'dialog.sheet');
    await sheet(page).getByLabel('Your name (a made-up one is fine)').fill('Ada');
    await sheet(page).getByRole('button', { name: 'Start demo' }).click();
    await expect(sheet(page)).toContainText('You are booked');
    await expectGlassContrast(page, 'dialog.sheet');
    await sheet(page).getByRole('button', { name: 'See my appointments' }).click();
    await page.getByRole('link', { name: /^Move/ }).first().click();
    await sheet(page).locator('input[name="day"]').nth(5).check();
    await sheet(page).locator('input[name="time"]:not(:disabled)').first().check();
    await sheet(page).getByRole('button', { name: /^Move to/ }).click();
    await expect(page.locator('.toast')).toContainText('Moved to');
    await expectGlassContrast(page, '.toast');
    await page.getByRole('button', { name: /^Cancel/ }).first().click();
    await expectGlassContrast(page, 'dialog.sheet');
    await page.goto('/admin/doctors');
    await expectGlassContrast(page, '.segmented-shell');
    await page.getByRole('button', { name: 'Add doctor' }).click();
    await expectGlassContrast(page, 'dialog.sheet');
  });
}

test('keyboard: the booking sheet holds focus, Esc returns it', async ({ page }) => {
  await page.goto('/');
  await loaded(page);
  await expectSheetKeyboard(page, doctor(page, 'Amin'), sheet(page));
});

test('keyboard: a booking without a pointer', async ({ page }) => {
  await start(page);
  await page.goto('/');
  await doctor(page, 'Baig').focus();
  await page.keyboard.press('Enter');
  await sheet(page).locator('input[name="day"]:checked').focus();
  await page.keyboard.press('ArrowRight');
  await sheet(page).locator('input[name="time"]:not(:disabled)').first().focus();
  await page.keyboard.press('Space');
  await sheet(page).getByRole('button', { name: /^Book / }).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page).getByRole('heading', { name: 'You are booked' })).toBeFocused();
});

test('keyboard: admin sheets hold focus, Esc returns it', async ({ page }) => {
  await start(page);
  await page.goto('/admin/doctors');
  for (const name of ['Add doctor', /^Edit Dr. Sample Amin/, /^Delete Dr. Sample Amin/]) await expectSheetKeyboard(page, page.getByRole('button', { name }), sheet(page));
});

test('keyboard: the menus take focus and Esc gives it back', async ({ page }) => {
  await page.goto('/');
  for (const name of [/^Notifications/, 'Display and demo options']) {
    const button = page.getByRole('button', { name });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  }
});

test('the theme switch is remembered and applied before the page is drawn', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, watcher) => {
      if (!document.body) return;
      window.themeAtFirstPaint = document.documentElement.dataset.theme;
      watcher.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Display and demo options' }).click();
  await page.getByRole('switch', { name: 'Dark appearance' }).check();
  await page.reload();
  expect(await page.evaluate(() => window.themeAtFirstPaint)).toBe('dark');
});

// The whole booking, with a preference switched on.
async function book(page) {
  await page.goto('/appointments/book?doctor_id=1');
  await pickTomorrow(page);
  await sheet(page).getByRole('button', { name: /^Book / }).click();
  await sheet(page).getByLabel('Your name (a made-up one is fine)').fill('Ada');
  await sheet(page).getByRole('button', { name: 'Start demo' }).click();
  await expect(sheet(page)).toContainText('You are booked');
}
const solid = (page) => page.getByRole('banner').evaluate((el) => {
  const s = getComputedStyle(el);
  return s.backdropFilter === 'none' || s.webkitBackdropFilter === 'none';
});

test('reduced motion: nothing animates and booking works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await book(page);
  expect(await page.getByRole('banner').evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.01);
});

test('more contrast: solid bars and booking works', async ({ page }) => {
  await page.emulateMedia({ contrast: 'more' });
  await book(page);
  expect(await solid(page)).toBe(true);
});

test('forced colours: controls are outlined and booking works', async ({ page, browserName }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await book(page);
  // WebKit has no forced-colours mode to switch on; the booking above still runs there.
  if (browserName === 'webkit') return;
  expect(await page.getByRole('banner').evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid');
});

test('reduced transparency: solid bars, no lens, booking works', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can emulate this preference');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await book(page);
  expect(await solid(page)).toBe(true);
  await expect(page.locator('body > svg filter')).toHaveCount(0);
});

test('no backdrop-filter: solid bars and booking works', async ({ page }) => {
  await withoutBackdropFilter(page);
  await book(page);
  expect(await solid(page)).toBe(true);
});
