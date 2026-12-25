import { WIDTHS } from '../checks.mjs';
import { footerEdges } from './edges.mjs';
import { LONG_NAME } from './fake-supabase.mjs';
import { expect, once, start, test } from './fixtures.mjs';

once();
test.use({ contextOptions: { reducedMotion: 'reduce' } }); // nothing is measured while it moves

// `whole` pages run to the bar's right edge at every width; a form may stop early on a wide screen.
const PAGES = [['/', true], ['/appointments/history', true], ['/notifications', true], ['/admin', true], ['/admin/doctors', true], ['/admin/patients', true], ['/auth/register', false]];

for (const account of [false, true]) {
  test(`bar, heading and cards share their edges, ${account ? 'with' : 'without'} a clinic`, async ({ page }) => {
    if (account) await start(page);
    for (const [path, whole] of PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        const at = await page.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const items = [...document.querySelectorAll('.page .rows > li, .page .next, .page .panel, .page .note, .page .table tbody tr')]
            .map((e) => e.getBoundingClientRect());
          return { bar: [box('header.top').left, box('header.top').right], h1: box('.page h1').left,
            left: Math.min(...items.map((r) => r.left)), right: Math.max(...items.map((r) => r.right)) };
        });
        expect(at.h1, `${path} ${width}px heading`).toBeCloseTo(at.bar[0], 0);
        expect(at.left, `${path} ${width}px cards`).toBeCloseTo(at.bar[0], 0);
        if (whole || width <= 560) expect(at.right, `${path} ${width}px right`).toBeCloseTo(at.bar[1], 0);
        else expect(at.right, `${path} ${width}px right`).toBeLessThanOrEqual(at.bar[1] + .5);
      }
    }
  });
}

test.describe('not found', () => {
  test.use({ allow: /404|Failed to load resource/ });
  test('the not-found page starts at the bar\'s left edge', async ({ page }) => {
  await page.goto('/nothing-here');
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const bar = await page.locator('header.top').boundingBox();
    for (const at of ['.page h1', '.page .note']) expect((await page.locator(at).boundingBox()).x, `${at} ${width}px`).toBeCloseTo(bar.x, 0);
  }
  });
});

test('the menus end where the bar ends, and stay inside it', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, menu] of [[/^Notifications/, '#bell-menu'], ['Display and demo options', '#display-menu']]) {
      await page.goto('/');
      await page.getByRole('button', { name }).click();
      await expect(page.locator(menu)).toBeVisible();
      const bar = await page.locator('header.top').boundingBox();
      const box = await page.locator(menu).boundingBox();
      expect(box.x + box.width, `${menu} ${width}px right`).toBeCloseTo(bar.x + bar.width, 0);
      expect(box.x, `${menu} ${width}px left`).toBeGreaterThanOrEqual(bar.x - .5);
    }
  }
});

test('four doctors make two rows of two, and an odd last one takes the whole row', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const cards = page.locator('.rows > li');
  await expect(cards).toHaveCount(4);
  const [a, b, c, d] = await Promise.all([0, 1, 2, 3].map((i) => cards.nth(i).boundingBox()));
  expect([b.y, d.y]).toEqual([a.y, c.y]);
  expect(b.x).toBeGreaterThan(a.x + a.width);
  await page.getByRole('group', { name: 'Field' }).getByRole('button', { name: 'Cardiology' }).click();
  await expect(cards).toHaveCount(1);
  expect((await cards.first().boundingBox()).width).toBeCloseTo((await page.locator('.rows').boundingBox()).width, 0);
});

test('the last clinic section stays whole after the window narrows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); // the thumb slides to its new place
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/admin/patients');
  await expect(page.getByRole('table')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(900); // the slide ends
  await expect(page.locator('.segmented-scroll')).not.toHaveAttribute('data-more');
});

test('a doctor who takes no bookings has the initials beside the name, like the others', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const card = page.locator('.row-item.off');
  const initials = await card.locator('.initials').boundingBox(), name = await card.locator('strong').boundingBox();
  expect(name.x).toBeGreaterThan(initials.x + initials.width);
});

test('a time slot keeps its reason on one line', async ({ page }) => {
  await page.clock.setFixedTime(new Date().setHours(8, 0, 0, 0)); // later in the day the visitor's own 16:30 has passed
  await start(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole('link', { name: /^Move/ }).first().click();
  const reason = page.locator('.slot small', { hasText: 'Yours' });
  expect((await reason.boundingBox()).height).toBeLessThan(20);
});

test('a sheet with only a button leaves room under the close button', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=4');
  const close = await page.getByRole('button', { name: 'Close' }).boundingBox();
  const button = await page.getByRole('button', { name: 'See all doctors' }).boundingBox();
  expect(button.y - (close.y + close.height)).toBeGreaterThanOrEqual(16);
});

test.describe('long names', () => {
  test.use({ dbOptions: { long: true } });
  test('long names do not break the short words in the clinic tables', async ({ page }) => {
    await start(page, { name: LONG_NAME });
    for (const width of [1101, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const view of ['appointments', 'doctors']) {
        await page.goto(`/admin/${view}`);
        await expect(page.getByRole('table')).toBeVisible();
        // A word broken in two has two boxes.
        const broken = await page.locator('.table th, .table td').evaluateAll((cells) => cells.flatMap((cell) => {
          if (['Patient', 'Doctor', 'Name'].includes(cell.dataset.label) || cell.children.length) return [];
          const text = cell.firstChild;
          return [...(text?.textContent.matchAll(/[^\s-]+/g) ?? [])].filter((word) => {
            const range = document.createRange();
            range.setStart(text, word.index);
            range.setEnd(text, word.index + word[0].length);
            return range.getClientRects().length > 1;
          }).map((word) => word[0]);
        }));
        expect(broken, `${view} ${width}px`).toEqual([]);
        for (const phone of await page.locator('td[data-label="Phone"]').all()) {
          expect(await phone.evaluate((cell) => { const r = document.createRange(); r.selectNodeContents(cell); return r.getClientRects().length; }), `phone ${width}px`).toBe(1);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${view} ${width}px sideways`).toBeLessThanOrEqual(0);
      }
    }
  });
});

footerEdges();
