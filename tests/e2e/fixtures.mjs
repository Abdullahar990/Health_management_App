import { expect, test as base } from '@playwright/test';
import { watch } from '../checks.mjs';
import { fakeSupabase } from './fake-supabase.mjs';

export { expect };

// Every test gets the fake database, so none can reach a real one, and fails on console errors.
export const test = base.extend({
  dbOptions: [{}, { option: true }],
  allow: [null, { option: true }], // one pattern for console errors a test causes on purpose
  db: [async ({ page, dbOptions }, provide) => {
    const db = fakeSupabase(dbOptions);
    await db.install(page);
    await provide(db);
  }, { auto: true }],
  healthy: [async ({ page, allow }, provide) => {
    const check = watch(page, { allow: allow ? [allow] : [] });
    await provide();
    check();
  }, { auto: true }],
});

// Checks that set their own window size run once, in the desktop project.
export const once = () => test.skip(({ viewport }) => viewport.width < 700, 'sets its own widths');

export const sheet = (page) => page.locator('dialog.sheet');
export const doctor = (page, name) => page.getByRole('list', { name: 'Doctors' }).getByRole('link', { name: new RegExp(name) });
export const loaded = (page) => expect(page.getByRole('list', { name: 'Doctors' }).getByRole('listitem').first()).toBeVisible();
export const nav = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).filter({ visible: true });
// The first time that can be chosen on the chosen day.
export const freeSlot = (page) => sheet(page).locator('input[name="time"]:not(:disabled)').first();
export const pickTomorrow = async (page) => {
  await sheet(page).locator('input[name="day"]').nth(1).check();
  await freeSlot(page).check();
};

export async function start(page, { name = 'Test Visitor' } = {}) {
  await page.goto('/auth/register');
  await page.getByLabel('Your name (a made-up one is fine)').fill(name);
  await page.getByRole('button', { name: 'Start demo' }).click();
  await expect(page).toHaveURL('/appointments/history');
}
