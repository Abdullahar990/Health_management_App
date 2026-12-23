import { expect, doctor, loaded, sheet, start, test } from './fixtures.mjs';

test('every old address still works, without an account', async ({ page, db }) => {
  for (const [path, heading] of [['/', 'Who would you like to see?'], ['/Homepage', 'Who would you like to see?'], ['/doctors', 'Who would you like to see?'],
    ['/appointments/book', 'Who would you like to see?'], ['/appointments/history', 'My appointments'], ['/notifications', 'Notifications'],
    ['/admin', 'Your clinic'], ['/admin/appointments', 'Your clinic'], ['/admin/doctors', 'Your clinic'], ['/admin/patients', 'Your clinic'], ['/auth/register', 'Start demo']]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.locator('.demo-banner')).toContainText('Do not enter real health information.');
    await expect(page).toHaveURL(path);
  }
  await page.goto('/auth/login');
  await expect(page).toHaveURL('/auth/register');
  await page.goto('/dashboard');
  await expect(page).toHaveURL('/appointments/history');
  await expect(page.getByText('You have no appointments yet.')).toBeVisible();
  expect(db.calls).toEqual([]);
});

test('booking links open directly; Back and Esc close a sheet without scrolling', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=3');
  await expect(sheet(page).getByRole('heading', { name: 'Dr. Sample Chaudhry' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page).toHaveURL('/');
  for (const leave of [() => page.goBack(), () => page.keyboard.press('Escape')]) {
    await doctor(page, 'Chaudhry').click();
    await expect(sheet(page)).toBeVisible();
    await leave();
    await expect(sheet(page)).toBeHidden();
    await expect(page).toHaveURL('/');
  }
});

test('unavailable and unknown doctors and appointments say so', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=4');
  await expect(sheet(page).getByRole('heading', { name: 'Not taking bookings' })).toBeVisible();
  await page.goto('/appointments/book?doctor_id=abc');
  await sheet(page).getByRole('button', { name: 'See all doctors' }).click();
  await loaded(page);
  await start(page);
  await page.goto('/appointments/reschedule?id=999');
  await expect(sheet(page).getByRole('heading', { name: 'Appointment not found' })).toBeVisible();
  await page.goto('/checkin/999');
  await sheet(page).getByRole('button', { name: 'Your appointments' }).click();
  await expect(page).toHaveURL('/appointments/history');
});
