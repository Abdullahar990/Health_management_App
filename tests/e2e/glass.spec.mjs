import { expectBlur, expectGlassContrast, expectNoticeClear, expectScrollbars, expectSheetKeyboard, withoutBackdropFilter } from '../checks.mjs';
import { expect, doctor, loaded, pickTomorrow, sheet, start, test } from './fixtures.mjs';

const booking = async (page) => { await page.goto('/appointments/book?doctor_id=1'); await pickTomorrow(page); };
const naming = async (page) => { await booking(page); await sheet(page).getByRole('button', { name: /^Book / }).click(); };
// How to get to each sheet. Returns a selector when it is not a sheet.
const SHEETS = {
  'the booking sheet': booking,
  'the name sheet': naming,
  'the confirmation': async (page) => {
    await naming(page);
    await sheet(page).getByLabel('Your name (a made-up one is fine)').fill('Ada');
    await sheet(page).getByRole('button', { name: 'Start demo' }).click();
    await expect(sheet(page)).toContainText('You are booked');
  },
  'the toast': async (page) => {
    // Keep the toast up while it is measured.
    await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === 3200 ? 0 : later(f, ms, ...a)); });
    await start(page);
    await page.getByRole('link', { name: /^Move/ }).first().click();
    await sheet(page).locator('input[name="day"]').nth(5).check();
    await sheet(page).locator('input[name="time"]:not(:disabled)').first().check();
    await sheet(page).getByRole('button', { name: /^Move to/ }).click();
    await expect(page.locator('.toast')).toContainText('Moved to');
    return '.toast';
  },
  'the cancel sheet': async (page) => { await start(page); await page.getByRole('button', { name: /^Cancel/ }).first().click(); },
  'the clinic filter': async (page) => { await start(page); await page.goto('/admin/doctors'); return '.segmented-shell'; },
  'the move sheet': async (page) => { await start(page); await page.getByRole('link', { name: /^Move/ }).first().click(); },
  'the check-in sheet': async (page) => { await start(page); await page.getByRole('link', { name: /^Check in/ }).click(); },
  'the doctor sheet': async (page) => { await start(page); await page.goto('/admin/doctors'); await page.getByRole('button', { name: 'Add doctor' }).click(); },
};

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

  // One test per sheet: measuring all of them in one go takes a slow machine longer than one test may.
  for (const [name, open] of Object.entries(SHEETS)) {
    test(`${colorScheme}: text keeps its contrast on ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await expectGlassContrast(page, (await open(page)) ?? 'dialog.sheet');
    });
  }
}

// The bars and menus, on the page they are on.
const BARS = {
  'the top bar': async (page) => { await page.goto('/'); await loaded(page); return 'header.top'; },
  'the field filter': async (page) => { await page.goto('/'); await loaded(page); return '.filter-bar .segmented-shell'; },
  'the tabs': async (page) => { await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/'); return 'nav.tabs'; },
  'the notifications menu': async (page) => { await page.goto('/'); await page.getByRole('button', { name: /^Notifications/ }).click(); return '#bell-menu'; },
  'the options menu': async (page) => { await page.goto('/'); await page.getByRole('button', { name: 'Display and demo options' }).click(); return '#display-menu'; },
};
for (const colorScheme of ['light', 'dark']) {
  test.describe(`${colorScheme}: the glass still blurs when the lens cannot draw`, () => {
    for (const [name, open] of Object.entries({ ...BARS, ...SHEETS })) {
      test(`on ${name}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await expectBlur(page, (await open(page)) ?? 'dialog.sheet');
      });
    }
  });
}

test('no page or sheet shows a raw scrollbar', async ({ page }) => {
  await start(page);
  for (const path of ['/', '/appointments/history', '/notifications', '/admin', '/admin/doctors', '/admin/patients', '/auth/register',
    '/appointments/book?doctor_id=11']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expectScrollbars(page);
  }
  await expect(sheet(page)).toContainText('Afternoon');
  await page.goto('/appointments/history');
  for (const name of [/^Move/, /^Check in/]) {
    await page.getByRole('link', { name }).first().click();
    await expectScrollbars(page);
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
  }
  await page.getByRole('button', { name: /^Cancel/ }).first().click();
  await expectScrollbars(page);
  await page.goto('/admin/doctors');
  await page.getByRole('button', { name: 'Add doctor' }).click();
  await expectScrollbars(page);
});

test('the booking sheet stays below the demo notice', async ({ page }) => {
  for (const [width, height] of [[390, 844], [320, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/appointments/book?doctor_id=1');
    await expect(sheet(page)).toContainText('Afternoon');
    await expectNoticeClear(page);
  }
});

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
