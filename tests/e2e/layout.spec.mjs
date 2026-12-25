import { expectAccessible, expectLayout, expectLinks, expectTouchTargets, WIDTHS } from '../checks.mjs';
import { LONG_NAME } from './fake-supabase.mjs';
import { expect, loaded, once, sheet, start, test } from './fixtures.mjs';

once();
test.use({ dbOptions: { long: true } });

const begin = async (page) => { await start(page, { name: LONG_NAME }); };
const at = (path, wait) => async (page) => { await begin(page); await page.goto(path); await wait(page); };
const table = (page) => expect(page.getByRole('table')).toBeVisible();
const press = (path, name) => async (page) => { await at(path, async () => {})(page); await page.getByRole('button', { name }).first().click(); await expect(sheet(page)).toBeVisible(); };

// Every screen and open sheet: how to get there.
const SCREENS = {
  'home without account': async (page) => { await page.goto('/'); await loaded(page); },
  home: at('/', loaded),
  'booking sheet': async (page) => { await page.goto('/appointments/book?doctor_id=1'); await expect(sheet(page)).toContainText('Afternoon'); },
  'name step': async (page) => {
    await page.goto('/appointments/book?doctor_id=1');
    await sheet(page).locator('input[name="day"]').nth(1).check();
    await sheet(page).locator('input[name="time"]:not(:disabled)').first().check();
    await sheet(page).getByRole('button', { name: /^Book / }).click();
  },
  confirmation: async (page) => {
    await at('/appointments/book?doctor_id=11', async () => {})(page);
    await sheet(page).locator('input[name="day"]').nth(1).check();
    await sheet(page).locator('input[name="time"]:not(:disabled)').first().check();
    await sheet(page).getByRole('button', { name: /^Book / }).click();
    await expect(sheet(page)).toContainText('You are booked');
  },
  register: async (page) => { await page.goto('/auth/register'); await expect(page.getByRole('button', { name: 'Start demo' })).toBeEnabled(); },
  appointments: at('/appointments/history', (page) => expect(page.locator('.next')).toBeVisible()),
  'no appointments': async (page) => { await page.goto('/appointments/history'); await expect(page.getByText('You have no appointments yet.')).toBeVisible(); },
  'move sheet': async (page) => { await at('/appointments/history', async () => {})(page); await page.getByRole('link', { name: /^Move/ }).first().click(); await expect(sheet(page)).toContainText('Day'); },
  'cancel sheet': press('/appointments/history', /^Cancel/),
  notifications: at('/notifications', (page) => expect(page.getByRole('button', { name: 'Mark as read' })).toBeVisible()),
  'bell menu': async (page) => { await at('/', loaded)(page); await page.getByRole('button', { name: /^Notifications/ }).click(); },
  'options menu': async (page) => { await at('/', loaded)(page); await page.getByRole('button', { name: 'Display and demo options' }).click(); },
  'admin appointments': at('/admin', table),
  'admin doctors': at('/admin/doctors', table),
  'admin patients': at('/admin/patients', table),
  'admin preview': async (page) => { await page.goto('/admin'); await table(page); },
  'add doctor sheet': press('/admin/doctors', 'Add doctor'),
  'delete doctor sheet': press('/admin/doctors', /^Delete/),
};

for (const [name, open] of Object.entries(SCREENS)) {
  test(`${name}: layout at every width and touch targets`, async ({ page }) => {
    await open(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
      await expectLayout(page);
      // The hidden radios cover their faces, so their own box is the target.
      if (!name.endsWith('menu') || width === WIDTHS[0]) await expectTouchTargets(page);
    }
  });

  test(`${name}: axe in light and dark`, async ({ page }) => {
    await open(page);
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await expectAccessible(page);
    }
  });
}

test('the field names do not run into each other on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await loaded(page);
  const cut = await page.getByRole('group', { name: 'Field' }).getByRole('button').evaluateAll((all) => all.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
  expect(cut).toEqual([]);
});

test('on a phone the filter fades at the window edge while there are more fields, in any font', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await loaded(page);
    const group = page.getByRole('group', { name: 'Field' });
    const scroller = group.locator('..');
    const fade = () => scroller.evaluate((el) => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage);
    expect(await fade(), `${width}px`).toContain('gradient');
    const box = await scroller.boundingBox();
    expect(box.x + box.width, `${width}px`).toBeGreaterThanOrEqual(width - 1);
    await scroller.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    await expect.poll(fade).toBe('none');
    await expect(group.getByRole('button').last()).toBeInViewport({ ratio: 1 });
  }
});

test('all three clinic sections fit on every phone, also in Inter, which is wider than the Apple font', async ({ page }) => {
  await page.goto('/admin');
  const scroller = page.locator('.segmented-scroll');
  await expect(scroller).toBeVisible();
  await page.addStyleTag({ content: ':root { --font: var(--font-inter) !important; }' });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 340, 360, 375, 390, 412, 431]) {
    await page.setViewportSize({ width, height: 740 });
    await expect.poll(() => scroller.evaluate((el) => el.scrollWidth - el.clientWidth), `${width}px`).toBeLessThanOrEqual(1);
  }
});

test('a visitor with a clinic gets a button back to it, not a bare link', async ({ page }) => {
  await start(page);
  await page.goto('/auth/register');
  await expect(page.getByRole('link', { name: 'Continue to my clinic' })).toHaveClass(/btn-primary/);
});

test('every day of the strip is whole, and nothing in the sheet is struck through', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/appointments/book?doctor_id=1');
    await expect(sheet(page).locator('.day')).toHaveCount(14);
    const cut = await sheet(page).locator('.days').evaluate((strip) => {
      const box = strip.getBoundingClientRect();
      return [...strip.children].filter((d) => { const r = d.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1; }).length;
    });
    expect(cut, `${width}px`).toBe(0);
    for (const at of ['.slot span', '.slot small']) {
      expect(await sheet(page).locator(at).evaluateAll((all) => all.filter((e) => getComputedStyle(e).textDecorationLine !== 'none').length), at).toBe(0);
    }
  }
});

test('the sample data notice has a primary button, and even space around the tabs', async ({ page }) => {
  await page.goto('/admin');
  const start = page.locator('.cta').getByRole('link', { name: 'Start demo' });
  await expect(start).toHaveClass(/btn-primary/);
  const lead = await page.locator('.lead').boundingBox(), tabs = await page.locator('.segmented-shell').boundingBox();
  const panel = await page.locator('.cta').boundingBox();
  expect(panel.y - (tabs.y + tabs.height)).toBeCloseTo(20, 0);
  expect(tabs.y - (lead.y + lead.height)).toBeCloseTo(20, 0);
});

test('an unknown address shows the app, not a blank error page', async ({ page }) => {
  const response = await page.request.get('/nothing-here');
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('Find a doctor');
});

test('links and images answer on every page', async ({ page, request }) => {
  await start(page);
  for (const path of ['/', '/appointments/history', '/notifications', '/admin', '/admin/doctors']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expectLinks(page, request);
  }
});

test('the field filter keeps a gap under the top bar when scrolled', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 420 });
    await page.goto('/');
    await loaded(page);
    const group = await page.locator('.filter-bar .segmented-shell').boundingBox();
    const first = await page.getByRole('list', { name: 'Doctors' }).getByRole('listitem').first().boundingBox();
    expect(first.y - (group.y + group.height), `${width}px, first card`).toBeGreaterThanOrEqual(16);
    for (const y of [0, 60, 200, 2000]) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      const bar = await page.getByRole('banner').boundingBox();
      const filter = await page.locator('.filter-bar .segmented-shell').boundingBox();
      expect(filter.y - (bar.y + bar.height), `${width}px at ${y}`).toBeGreaterThanOrEqual(16);
    }
  }
});
