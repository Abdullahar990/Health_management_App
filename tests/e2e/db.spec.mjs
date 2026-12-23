// The real journey against the Supabase that CI starts from supabase/migrations. Never the live one.
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { watch } from '../checks.mjs';

const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.match(/^NEXT_PUBLIC_SUPABASE_URL=["']?([^"'\n]*)/m)?.[1] ?? '';
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/;

// One anonymous sign-in per viewport: two per CI job, under the limit of 30 an hour.
test.describe('@db', () => {
  test.skip(!LOCAL.test(url), 'needs a local Supabase');
  let healthy;
  test.beforeEach(async ({ page }) => {
    // A second guard: a build pointing anywhere else cannot send a request.
    await page.route(/\/(rest|auth)\/v1\//, (route) => (LOCAL.test(route.request().url()) ? route.continue() : route.abort()));
    healthy = watch(page);
  });
  test.afterEach(() => healthy?.());

  test('book, move, cancel and manage a doctor', async ({ page }) => {
    const sheet = page.locator('dialog.sheet');
    const pick = async (day) => {
      await sheet.locator('input[name="day"]').nth(day).check();
      await sheet.locator('input[name="time"]:not(:disabled)').first().check();
    };
    await page.goto('/appointments/book?doctor_id=1');
    await pick(3);
    await sheet.getByRole('radio', { name: 'Telehealth' }).check();
    await sheet.getByRole('button', { name: /^Book / }).click();
    await sheet.getByLabel('Your name (a made-up one is fine)').fill('CI Visitor');
    await sheet.getByRole('button', { name: 'Start demo' }).click();
    await expect(sheet.getByRole('heading', { name: 'You are booked' })).toBeVisible();
    await sheet.getByRole('button', { name: 'See my appointments' }).click();

    const mine = page.locator('.next, .row-item').filter({ hasText: 'Telehealth' });
    await mine.getByRole('link', { name: /^Move/ }).click();
    await pick(5);
    await sheet.getByRole('button', { name: /^Move to/ }).click();
    await expect(mine).toContainText(/rescheduled/i);
    await mine.getByRole('button', { name: /^Cancel/ }).click();
    await sheet.getByRole('button', { name: 'Cancel appointment' }).click();
    await expect(mine).toHaveCount(0);

    await page.goto('/admin/doctors');
    await page.getByRole('button', { name: 'Add doctor' }).click();
    await sheet.getByLabel('Name').fill('Dr. CI Ejaz');
    await sheet.getByLabel('Specialization').fill('Neurology');
    await sheet.getByLabel('Email (made-up)').fill('ejaz@clinic.example');
    await sheet.getByRole('button', { name: 'Add doctor' }).click();
    const row = page.getByRole('row').filter({ hasText: 'Ejaz' });
    await expect(row).toContainText('Neurology');
    await row.getByRole('button', { name: /Delete/ }).click();
    await sheet.getByRole('button', { name: 'Delete doctor' }).click();
    await expect(row).toHaveCount(0);
  });
});
