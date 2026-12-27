// Things that should line up, measured. Used with hidden and with visible scrollbars.
import { settle, WIDTHS } from '../checks.mjs';
import { expect, sheet, start, test } from './fixtures.mjs';

// The footer button ends where the day grid ends, on both sides.
export function footerEdges() {
  test('the booking and move buttons are as wide as the fields above them', async ({ page }) => {
    await start(page);
    const measure = async (name) => {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await settle(page); // also with reduced motion the sheet starts smaller, for one frame
        const days = await sheet(page).locator('.days').boundingBox();
        const button = await sheet(page).locator('.sheet-foot .btn').boundingBox();
        expect(button.x, `${name} ${width}px left`).toBeCloseTo(days.x, 0);
        expect(button.x + button.width, `${name} ${width}px right`).toBeCloseTo(days.x + days.width, 0);
      }
    };
    await page.goto('/appointments/book?doctor_id=11');
    await expect(sheet(page)).toContainText('Afternoon');
    await measure('book');
    await page.goto('/appointments/history');
    await page.getByRole('link', { name: /^Move/ }).first().click();
    await expect(sheet(page)).toContainText('Day');
    await measure('move');
  });
}
