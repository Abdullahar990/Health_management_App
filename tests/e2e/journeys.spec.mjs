import { readFileSync } from 'node:fs';
import { expect, doctor, freeSlot, loaded, nav, pickTomorrow, sheet, start, test } from './fixtures.mjs';

test('find a doctor, pick a time, give a name, then calendar, move and cancel', async ({ page, db }) => {
  await page.goto('/');
  await loaded(page);
  await page.getByRole('group', { name: 'Field' }).getByRole('button', { name: 'Cardiology' }).click();
  await expect(page.getByRole('list', { name: 'Doctors' }).getByRole('listitem')).toHaveCount(1);
  expect(db.calls).toEqual([]); // looking needs no account
  await doctor(page, 'Baig').click();
  await expect(page).toHaveURL('/appointments/book?doctor_id=2');
  await expect(sheet(page).getByRole('button', { name: 'Choose a time' })).toBeDisabled();
  await pickTomorrow(page);
  await sheet(page).getByRole('radio', { name: 'Telehealth' }).check();
  await sheet(page).getByRole('button', { name: /^Book \w{3} \d+ \w{3}, \d\d:\d\d$/ }).click();
  await expect(sheet(page)).toContainText('No email or password. You get a private demo clinic that is deleted after 24 hours.');
  await expect(sheet(page)).toContainText('Do not enter real health information.');
  await sheet(page).getByLabel('Your name (a made-up one is fine)').fill('Ada Visitor');
  await sheet(page).getByRole('button', { name: 'Start demo' }).click();

  await expect(sheet(page).getByRole('heading', { name: 'You are booked' })).toBeFocused();
  await expect(sheet(page)).toContainText(/General Checkup with Dr\. Sample Baig, \w+ \d+ \w+ at \d\d:\d\d, Telehealth\./);
  const download = page.waitForEvent('download');
  await sheet(page).getByRole('button', { name: 'Add to calendar' }).click();
  expect(readFileSync(await (await download).path(), 'utf8')).toContain('SUMMARY:Demo: General Checkup with Dr. Sample Baig');
  await sheet(page).getByRole('button', { name: 'See my appointments' }).click();

  await expect(page).toHaveURL('/appointments/history');
  await expect(sheet(page)).toBeHidden();
  const next = page.locator('.next');
  await expect(next).toContainText('General Checkup'); // today 16:30, from start_demo, or the new one
  const mine = page.locator('.next, .row-item').filter({ hasText: 'Telehealth' });
  await mine.getByRole('link', { name: /^Move/ }).click();
  await expect(page).toHaveURL(/\/appointments\/reschedule\?id=\d+$/);
  await sheet(page).locator('input[name="day"]').nth(3).check();
  await freeSlot(page).check();
  await sheet(page).getByRole('button', { name: /^Move to / }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('.toast')).toContainText('Moved to');
  await expect(mine).toContainText(/rescheduled/i);
  await mine.getByRole('button', { name: /^Cancel/ }).click();
  await sheet(page).getByRole('button', { name: 'Cancel appointment' }).click();
  await expect(mine).toHaveCount(0);
});

test('check in today, read notifications, end the demo', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T09:00:00Z'));
  await start(page);
  const next = page.locator('.next');
  await next.getByRole('link', { name: /^Check in/ }).click();
  await expect(page).toHaveURL(/\/checkin\/\d+$/);
  await sheet(page).getByRole('button', { name: 'Check in now' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'You are checked in' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Your appointments' }).click();
  await expect(page).toHaveURL('/appointments/history');
  await expect(page.getByText('You have no upcoming appointment.')).toBeVisible();

  await page.getByRole('button', { name: 'Notifications, 2 unread' }).click();
  await page.getByRole('link', { name: 'See all notifications' }).click();
  await expect(page).toHaveURL('/notifications');
  await page.getByRole('button', { name: 'Mark as read' }).first().click();
  await expect(page.getByRole('button', { name: 'Notifications, 1 unread' })).toBeVisible();

  await page.getByRole('button', { name: 'Display and demo options' }).click();
  await page.getByRole('button', { name: 'End demo' }).click();
  await sheet(page).getByRole('button', { name: 'End demo' }).click();
  await expect(page).toHaveURL('/auth/register');
  await expect(page.getByLabel('Your name (a made-up one is fine)')).toBeVisible();
});

test('admin: add, edit, switch off and delete a doctor; delete an appointment; patients', async ({ page }) => {
  await start(page, { name: 'Ada Admin' });
  await nav(page, 'Clinic').click();
  await expect(page.getByText('You are the admin of your own demo clinic.')).toBeVisible();
  const section = (name) => page.getByRole('group', { name: 'Clinic section' }).getByRole('button', { name }).click();
  await section('Doctors');
  await expect(page).toHaveURL('/admin/doctors');
  await page.getByRole('button', { name: 'Add doctor' }).click();
  await sheet(page).getByLabel('Name').fill('Dr. Sample Ejaz');
  await sheet(page).getByLabel('Specialization').fill('Neurology');
  await sheet(page).getByLabel('Email (made-up)').fill('ejaz@clinic.example');
  await sheet(page).getByRole('button', { name: 'Add doctor' }).click();
  await expect(sheet(page)).toBeHidden();
  const row = page.getByRole('row').filter({ hasText: 'Ejaz' });
  await expect(row).toContainText('Neurology');
  await row.getByRole('button', { name: /Edit/ }).click();
  await sheet(page).getByLabel('Specialization').fill('Sleep medicine');
  await sheet(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(row).toContainText('Sleep medicine');
  await row.getByRole('switch').click();
  await expect(row.getByRole('switch')).not.toBeChecked();
  await row.getByRole('button', { name: /Delete/ }).click();
  await sheet(page).getByRole('button', { name: 'Delete doctor' }).click();
  await expect(row).toHaveCount(0);

  await section('Appointments');
  const rows = page.getByRole('table').locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await rows.first().getByRole('button', { name: /Delete/ }).click();
  await sheet(page).getByRole('button', { name: 'Delete appointment' }).click();
  await expect(rows).toHaveCount(2);
  await section('Patients');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Ada Admin');
});

test('a name typed before the page has started is kept', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/_next/static/**/*.js', async (route) => { await held; await route.continue(); });
  await page.goto('/auth/register', { waitUntil: 'commit' });
  await page.getByLabel('Your name (a made-up one is fine)').fill('Early Visitor');
  release();
  await page.getByRole('button', { name: 'Start demo' }).click(); // enabled only once the page has started
  await expect(page).toHaveURL('/appointments/history');
});

test('a selection that ends outside the sheet does not close it, a press outside does', async ({ page }) => {
  await start(page);
  await page.goto('/admin/doctors');
  await page.getByRole('button', { name: 'Add doctor' }).click();
  const input = sheet(page).getByLabel('Name');
  await input.fill('Kept');
  const field = await input.boundingBox();
  await page.mouse.move(field.x + 40, field.y + field.height / 2);
  await page.mouse.down();
  await page.mouse.move(3, 3, { steps: 6 }); // the corner is outside every sheet
  await page.mouse.up();
  await expect(input).toHaveValue('Kept');
  await page.mouse.click(3, 3);
  await expect(sheet(page)).toHaveCount(0);
});

test('without a demo the clinic can be looked at, and nothing invites a change that cannot be saved', async ({ page }) => {
  await page.goto('/admin/doctors');
  await expect(page.getByRole('button', { name: 'Add doctor' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Edit Dr\. Sample Amin/ })).toBeDisabled();
  const off = page.getByRole('switch', { name: 'Dr. Sample Amin available' });
  await expect(off).toBeDisabled();
  expect(Number(await off.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.6);
});

test('a visit that is over offers no Move and no Cancel', async ({ page, db }) => {
  await start(page);
  const clinic = [...db.clinics.values()].at(-1);
  clinic.appointments.push({ id: 900, patient_id: clinic.patients.find((p) => p.is_visitor).id, doctor_id: clinic.doctors[0].id, type: 'Vaccination', location: 'North Clinic', date: '2020-01-08', time: '09:00:00', status: 'scheduled' });
  await page.reload();
  const over = page.getByRole('listitem').filter({ hasText: 'Vaccination' });
  await expect(over).toContainText('Past');
  await expect(over.getByRole('link')).toHaveCount(0);
  await expect(over.getByRole('button')).toHaveCount(0);
});

test('after saving a doctor by keyboard, the focus is back on the button that opened the form', async ({ page }) => {
  await start(page);
  await page.goto('/admin/doctors');
  const edit = page.getByRole('button', { name: /^Edit Dr\. Sample Amin/ });
  await edit.focus();
  await page.keyboard.press('Enter');
  await sheet(page).getByLabel('Phone (made-up)').fill('000-7777');
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toHaveCount(0);
  await expect(edit).toBeFocused();
});

test('a typed address cannot move a visit that is over', async ({ page, db }) => {
  await start(page);
  const clinic = [...db.clinics.values()].at(-1);
  clinic.appointments.push({ id: 901, patient_id: clinic.patients.find((p) => p.is_visitor).id, doctor_id: clinic.doctors[0].id, type: 'Vaccination', location: 'North Clinic', date: '2020-01-08', time: '09:00:00', status: 'scheduled' });
  await page.goto('/appointments/reschedule?id=901');
  await expect(sheet(page)).toContainText('This visit is over, so it can no longer be moved.');
  await expect(sheet(page).locator('.days')).toHaveCount(0);
});
