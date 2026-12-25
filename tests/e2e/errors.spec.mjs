import { expect, doctor, loaded, pickTomorrow, sheet, start, test } from './fixtures.mjs';

// The browser logs every failed request; these tests make them on purpose.
test.use({ allow: /Failed to load resource|^(400|401|403|429|503) http|access control|NetworkError|ERR_FAILED|Cross-Origin Request Blocked|AuthRetryableFetchError|Failed to fetch|Load failed/i });

const bookTomorrow = async (page) => {
  await pickTomorrow(page);
  await sheet(page).getByRole('button', { name: /^Book / }).click();
};
const giveName = async (page, name) => {
  await sheet(page).getByLabel('Your name (a made-up one is fine)').fill(name);
  await sheet(page).getByRole('button', { name: 'Start demo' }).click();
};

test('a short name is refused with a reason', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=1');
  await bookTomorrow(page);
  await giveName(page, '  a ');
  await expect(sheet(page).getByRole('alert')).toHaveText('Enter a name with at least 2 characters.');
});

test('too many demos is said, and trying again books', async ({ page, db }) => {
  db.fail(/auth\/signup/, 429, 1);
  await page.goto('/appointments/book?doctor_id=1');
  await bookTomorrow(page);
  await giveName(page, 'Ada');
  await expect(sheet(page).getByRole('alert')).toHaveText('Too many demos were started from your network. Try again in an hour.');
  await sheet(page).getByRole('button', { name: 'Start demo' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'You are booked' })).toBeVisible();
});

test('a time taken meanwhile is refused with the database message', async ({ page, db }) => {
  await start(page);
  await page.goto('/');
  await loaded(page);
  await doctor(page, 'Amin').click();
  await pickTomorrow(page);
  db.fail(/rpc\/book/, 400, 1);
  await sheet(page).getByRole('button', { name: /^Book / }).click();
  await expect(sheet(page).getByRole('alert')).toHaveText('That did not work. Check the details and try again.');
});

test('a day outside the 180 is refused', async ({ page }) => {
  await page.goto('/appointments/book?doctor_id=1');
  await sheet(page).getByLabel('Or a later day').fill('2000-01-01');
  await expect(sheet(page).getByRole('alert')).toContainText('Choose a day from');
  await expect(sheet(page).locator('input[name="time"]')).toHaveCount(0);
});

test('asleep while starting: sample data, changes off, Try again reloads', async ({ page, db }) => {
  db.fail(/./, 'abort');
  await page.goto('/appointments/book?doctor_id=1');
  await bookTomorrow(page);
  await giveName(page, 'Ada');
  await expect(sheet(page)).toContainText('The database is asleep, so booking is off.');
  await expect(sheet(page).getByRole('button', { name: /Book|Choose a time/ })).toBeDisabled();
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('The live database is asleep, so this is sample data and changes are off.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await loaded(page);
  db.heal();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('The live database is asleep')).toHaveCount(0);
});

test('a clinic that cannot be loaded right after starting says so', async ({ page, db }) => {
  db.fail(/rest\/doctors/, 400);
  await page.goto('/appointments/book?doctor_id=1');
  await bookTomorrow(page);
  await giveName(page, 'Ada');
  await expect(sheet(page).getByRole('alert')).toContainText('Your demo clinic could not be loaded.');
});

test('a failed load shows an error and retry works', async ({ page, db }) => {
  await start(page);
  db.fail(/rest\/doctors/, 400);
  await page.goto('/');
  await expect(page.getByText('Your demo clinic could not be loaded.')).toBeVisible();
  db.heal();
  await page.getByRole('button', { name: 'Try again' }).click();
  await loaded(page);
});

test('an expired account goes to Start demo', async ({ page, db }) => {
  await start(page);
  db.fail(/auth\/user/, 403);
  await page.goto('/appointments/history');
  await expect(page).toHaveURL('/auth/register');
  await expect(page.getByLabel('Your name (a made-up one is fine)')).toBeVisible();
});

test('a deleted clinic falls back to the sample doctors', async ({ page, db }) => {
  await start(page);
  db.clinics.clear();
  await page.goto('/');
  await expect(page.getByText('These are sample doctors and times')).toBeVisible();
});

for (const [way, leave, address] of [
  ['closing the sheet', (page) => page.keyboard.press('Escape'), '/'],
  ['Back', (page) => sheet(page).getByRole('button', { name: 'Back', exact: true }).click(), /\/appointments\/book/],
]) {
  test(`${way} while the demo starts stops the booking`, async ({ page }) => {
    const booked = [];
    page.on('request', (r) => { if (r.url().includes('/rpc/book')) booked.push(r.url()); });
    await page.goto('/');
    await loaded(page);
    await doctor(page, 'Amin').click();
    await bookTomorrow(page);
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    await page.route(/rpc\/start_demo/, async (route) => { await held; await route.fallback(); });
    await giveName(page, 'Ada');
    await expect(sheet(page).getByRole('button', { name: 'Starting...' })).toBeVisible();
    await leave(page);
    const ready = page.waitForResponse(/rest\/v1\/doctors/);
    release();
    await ready;
    await page.waitForTimeout(500); // time for the booking that must not come
    expect(booked).toEqual([]);
    await expect(page).toHaveURL(address);
  });
}

test('a clinic that could not be made keeps the form and says why', async ({ page, db }) => {
  db.fail(/rpc\/start_demo/, 400, 1);
  await page.goto('/auth/register');
  await page.getByLabel('Your name (a made-up one is fine)').fill('Ada');
  await page.getByRole('button', { name: 'Start demo' }).click();
  await expect(page.locator('.problem')).toBeVisible();
  await page.getByRole('button', { name: 'Start demo' }).click();
  await expect(page).toHaveURL('/appointments/history');
});

test('the database falls asleep while a doctor is edited: the form says so, and Escape leaves the focus on the page', async ({ page, db }) => {
  await start(page);
  await page.goto('/admin/doctors');
  await page.getByRole('button', { name: /^Edit Dr\. Sample Amin/ }).focus();
  await page.keyboard.press('Enter');
  await sheet(page).getByLabel('Phone (made-up)').fill('000-7777');
  db.fail(/rest/, 503);
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toContainText('The database is asleep, so changes are off.');
  await expect(sheet(page).getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});
