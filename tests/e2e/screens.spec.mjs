import { expect, loaded, pickTomorrow, sheet, start, test } from './fixtures.mjs';

// Fixed day and fixed data, so only a change to the interface changes a picture.
const NOW = new Date('2027-01-15T09:00:00Z');
test.use({ timezoneId: 'UTC', locale: 'en-GB' });

const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}.png`);
};

for (const colorScheme of ['light', 'dark']) {
  test.describe(`@screens ${colorScheme}`, () => {
    test.use({ colorScheme });
    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(NOW);
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
    });

    test('home, scrolled, menu and booking sheet', async ({ page }) => {
      await page.goto('/');
      await loaded(page);
      await shot(page, `home-${colorScheme}`);
      await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
      await shot(page, `home-scrolled-${colorScheme}`);
      await page.getByRole('button', { name: 'Display and demo options' }).click();
      await shot(page, `menu-${colorScheme}`);
      await page.goto('/appointments/book?doctor_id=1');
      await pickTomorrow(page);
      await shot(page, `booking-sheet-${colorScheme}`);
      await sheet(page).getByRole('button', { name: /^Book / }).click();
      await shot(page, `name-${colorScheme}`);
    });

    test('appointments and clinic', async ({ page }) => {
      await start(page, { name: 'Test Visitor' });
      await expect(page.locator('.next')).toBeVisible();
      await shot(page, `appointments-${colorScheme}`);
      for (const view of ['appointments', 'doctors']) {
        await page.goto(`/admin/${view}`);
        await expect(page.getByRole('table')).toBeVisible();
        await shot(page, `clinic-${view}-${colorScheme}`);
      }
    });
  });
}
