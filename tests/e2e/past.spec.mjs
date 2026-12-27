// A time that has started cannot be booked, also while a sheet stays open.
import { expect, doctor, loaded, sheet, start, test } from './fixtures.mjs';

test.use({ timezoneId: 'UTC' });
const BEFORE = new Date('2027-01-15T09:29:00Z'), AFTER = new Date('2027-01-15T09:30:30Z');
const time = (page, at) => sheet(page).getByRole('radio', { name: new RegExp(`^${at}`) });

test.beforeEach(async ({ page }) => { await page.clock.install({ time: BEFORE }); });

test('a chosen time that starts while the sheet is open is dropped', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=1');
  await time(page, '09:30').check();
  await page.clock.fastForward('01:30');
  await expect(time(page, '09:30')).toBeDisabled();
  await expect(sheet(page).getByRole('button', { name: 'Choose a time' })).toBeDisabled();
});

test('a time that has passed is refused when it is sent', async ({ page, db }) => {
  await start(page);
  await page.goto('/');
  await doctor(page, 'Amin').click();
  await time(page, '09:30').check();
  await page.clock.setSystemTime(AFTER); // no timer has run, so the sheet still offers it
  await sheet(page).getByRole('button', { name: /^Book / }).click();
  await expect(sheet(page).getByRole('alert')).toHaveText('That time has passed. Choose another one.');
  await expect(time(page, '09:30')).toBeDisabled();
  expect(db.calls).not.toContain('rest/rpc/book');
});

test('a visit cannot be moved to a time that has passed', async ({ page, db }) => {
  await start(page);
  await page.getByRole('link', { name: /^Move/ }).first().click();
  await time(page, '09:30').check();
  await page.clock.setSystemTime(AFTER);
  await sheet(page).getByRole('button', { name: /^Move to/ }).click();
  await expect(sheet(page).getByRole('alert')).toHaveText('That time has passed. Choose another one.');
  expect(db.calls).not.toContain('rest/rpc/reschedule');
});

test('the next free time moves on while the page stays open', async ({ page }) => {
  await page.goto('/');
  await loaded(page);
  await expect(doctor(page, 'Amin')).toContainText('Next free: Today, 09:30');
  await page.clock.fastForward('01:30');
  await expect(doctor(page, 'Amin')).toContainText('Next free: Today, 10:00');
});

test.describe('in Kolkata', () => {
  test.use({ timezoneId: 'Asia/Kolkata' });
  test('booking and moving tell the database the visitor\'s offset from UTC', async ({ page }) => {
    await start(page);
    await page.goto('/');
    await doctor(page, 'Amin').click();
    await time(page, '15:30').check(); // it is 14:59
    const booked = page.waitForRequest(/rpc\/book$/);
    await sheet(page).getByRole('button', { name: /^Book / }).click();
    expect((await booked).postDataJSON()).toMatchObject({ p_date: '2027-01-15', p_time: '15:30', p_offset: -330 });
    await sheet(page).getByRole('button', { name: 'See my appointments' }).click();
    await page.getByRole('link', { name: /^Move/ }).first().click();
    await time(page, '16:00').check();
    const moved = page.waitForRequest(/rpc\/reschedule$/);
    await sheet(page).getByRole('button', { name: /^Move to/ }).click();
    expect((await moved).postDataJSON()).toMatchObject({ p_date: '2027-01-15', p_time: '16:00', p_offset: -330 });
  });
});
