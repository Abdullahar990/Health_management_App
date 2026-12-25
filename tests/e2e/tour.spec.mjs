// Every screen and state as pictures, to be looked at: TOUR=folder npx playwright test tour --project=chromium-1440
import { LONG_NAME } from './fake-supabase.mjs';
import { expect, doctor, loaded, sheet, start, test } from './fixtures.mjs';

const SIZES = [[320, 640], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
// Scrollbars are shown, as a visitor sees them.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] }, timezoneId: 'UTC', locale: 'en-GB',
  deviceScaleFactor: 1, allow: /Failed to load resource|http|ERR_FAILED|AuthRetryableFetchError|Failed to fetch/i });
test.describe.configure({ timeout: 240_000 });

const settle = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => {})));
});

// One picture per size and theme: a page at its top, scrolled a little and at its bottom; a sheet at its top and end.
async function shoot(page, state) {
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const save = async (name) => {
        await settle(page);
        await page.screenshot({ path: `${process.env.TOUR}/${name}__${width}-${theme}.png` });
      };
      const open = await page.locator('dialog[open]').count();
      const scroll = (where) => page.evaluate(([inSheet, to]) => {
        const el = inSheet ? document.querySelector('dialog[open] .sheet-scroll') : document.scrollingElement;
        const most = el.scrollHeight - el.clientHeight;
        el.scrollTo({ top: to === 'end' ? most : to, behavior: 'instant' });
        return most;
      }, [open, where]);
      const most = await scroll(0);
      await save(state);
      if (most > 4) {
        if (!open && most > 150) { await scroll(150); await save(`${state}-scrolled`); }
        await scroll('end');
        await save(`${state}-end`);
        await scroll(0);
      }
    }
  }
}

const NOW = '2027-01-15T09:00:00Z';
const me = async (page, db, name = 'Test Visitor') => { await start(page, { name }); await expect(page.locator('.next')).toBeVisible(); return [...db.clinics.values()][0]; };
const goto = async (page, path, wait) => { await page.goto(path); await wait?.(page); };
const table = (page) => expect(page.getByRole('table')).toBeVisible();
const next = (page) => expect(page.locator('.next')).toBeVisible();
const day = (page, n) => sheet(page).locator('input[name="day"]').nth(n).check();
const pick = async (page, n = 1) => { await day(page, n); await sheet(page).locator('input[name="time"]:not(:disabled)').first().check(); };
const booking = async (page, id = 1) => { await page.goto(`/appointments/book?doctor_id=${id}`); await expect(sheet(page)).toContainText('Afternoon'); };
const naming = async (page) => { await booking(page); await pick(page); await sheet(page).getByRole('button', { name: /^Book / }).click(); };
const give = async (page, name) => { await sheet(page).getByLabel('Your name (a made-up one is fine)').fill(name); await sheet(page).getByRole('button', { name: 'Start demo' }).click(); };
const hold = (page, match) => page.route(match, () => {});
const bell = (page) => page.getByRole('button', { name: /^Notifications/ }).click();
const options = (page) => page.getByRole('button', { name: 'Display and demo options' }).click();
const press = (page, name) => page.getByRole('button', { name }).first().click();
const admin = async (page, db, view = 'doctors') => { const clinic = await me(page, db); await goto(page, `/admin/${view}`, table); return clinic; };

const STATES = {
  'home-preview': (page) => goto(page, '/', loaded),
  'home-mine': async (page, db) => { await me(page, db); await goto(page, '/', loaded); },
  'home-filtered': async (page) => { await goto(page, '/', loaded); await page.getByRole('group', { name: 'Field' }).getByRole('button', { name: 'Dermatology' }).click(); },
  'home-none': async (page, db) => { (await me(page, db)).doctors = []; await page.goto('/'); await expect(page.getByText('There are no doctors yet.')).toBeVisible(); },
  'home-loading': async (page, db) => { await me(page, db); await hold(page, /rest\/v1\/doctors/); await page.goto('/'); await expect(page.getByRole('status').first()).toBeAttached(); },
  'home-error': async (page, db) => { await me(page, db); db.fail(/rest\/doctors/, 400); await page.goto('/'); await expect(page.getByText('could not be loaded')).toBeVisible(); },
  'home-asleep': async (page, db) => { await me(page, db); db.fail(/./, 'abort'); await page.goto('/'); await expect(page.getByText('The live database is asleep')).toBeVisible(); },
  'bell-menu': async (page) => { await goto(page, '/', loaded); await bell(page); },
  'bell-menu-mine': async (page, db) => {
    const clinic = await me(page, db);
    for (let i = 0; i < 3; i++) clinic.notifications.push({ id: 900 + i, type: 'booking', message: 'Booked with Dr. Sample Chaudhry on 2027-01-18 at 16:30.', read: false, created_at: NOW });
    await goto(page, '/', loaded); await bell(page);
  },
  'options-menu': async (page) => { await goto(page, '/', loaded); await options(page); },
  'options-menu-mine': async (page, db) => { await me(page, db); await options(page); },
  'end-sheet': async (page, db) => { await me(page, db); await options(page); await press(page, 'End demo'); },
  'book': (page) => booking(page),
  'book-picked': async (page) => { await booking(page); await pick(page); },
  'book-taken': async (page, db) => { await me(page, db); await goto(page, '/', loaded); await doctor(page, 'Baig').click(); await day(page, 1); },
  'book-midday': async (page) => { await page.clock.setFixedTime(new Date('2027-01-15T12:00:00Z')); await booking(page); },
  'book-today-full': async (page) => { await page.clock.setFixedTime(new Date('2027-01-15T17:00:00Z')); await booking(page); await day(page, 0); },
  'book-out-of-range': async (page) => { await booking(page); await sheet(page).getByLabel('Or a later day').fill('2000-01-01'); },
  'name-step': naming,
  'name-step-error': async (page) => { await naming(page); await give(page, '  a '); },
  'booked': async (page) => { await naming(page); await give(page, 'Ada'); await expect(sheet(page)).toContainText('You are booked'); },
  'book-error': async (page, db) => { await me(page, db); db.fail(/rpc\/book/, 400); await booking(page, 11); await pick(page); await sheet(page).getByRole('button', { name: /^Book / }).click(); await expect(sheet(page).getByRole('alert')).toBeVisible(); },
  'book-asleep': async (page, db) => { db.fail(/./, 'abort'); await naming(page); await give(page, 'Ada'); await expect(sheet(page)).toContainText('asleep'); },
  'book-unavailable': async (page) => { await page.goto('/appointments/book?doctor_id=4'); await expect(sheet(page)).toContainText('See all doctors'); },
  'book-unknown': async (page) => { await page.goto('/appointments/book?doctor_id=99'); await expect(sheet(page)).toContainText('See all doctors'); },
  'book-loading': async (page, db) => { await me(page, db); await hold(page, /rest\/v1\/doctors/); await page.goto('/appointments/book?doctor_id=11'); await expect(sheet(page)).toBeVisible(); },
  'register': (page) => goto(page, '/auth/register', (p) => expect(p.getByRole('button', { name: 'Start demo' })).toBeEnabled()),
  'register-error': async (page, db) => { db.fail(/rpc\/start_demo/, 400); await page.goto('/auth/register'); await page.getByLabel(/Your name/).fill('Ada'); await press(page, 'Start demo'); await expect(page.locator('.problem')).toBeVisible(); },
  'register-again': async (page, db) => { await me(page, db); await page.goto('/auth/register'); await expect(page.getByRole('link', { name: 'Continue to my clinic' })).toBeVisible(); },
  'register-asleep': async (page, db) => { await me(page, db); db.fail(/./, 'abort'); await page.goto('/auth/register'); await expect(page.getByRole('link', { name: 'Look at the sample data' })).toBeVisible(); },
  'appointments': async (page, db) => { await me(page, db); },
  'appointments-many': async (page, db) => {
    const clinic = await me(page, db);
    const mine = clinic.patients.find((p) => p.is_visitor).id;
    for (const [i, date, time, status] of [[1, '2027-01-18', '10:00:00', 'rescheduled'], [2, '2027-01-12', '11:30:00', 'checked_in'], [3, '2027-01-08', '09:00:00', 'scheduled']]) {
      clinic.appointments.push({ id: 800 + i, patient_id: mine, doctor_id: 12, type: 'Specialist Referral', location: 'Downtown Clinic', date, time, status });
    }
    await goto(page, '/appointments/history', next);
  },
  'appointments-none': (page) => goto(page, '/appointments/history', (p) => expect(p.getByText('You have no appointments yet.')).toBeVisible()),
  'move-sheet': async (page, db) => { await me(page, db); await page.getByRole('link', { name: /^Move/ }).first().click(); await expect(sheet(page)).toContainText('Day'); },
  'move-picked': async (page, db) => { await me(page, db); await page.getByRole('link', { name: /^Move/ }).first().click(); await pick(page, 3); },
  'move-checked-in': async (page, db) => { const c = await me(page, db); const a = c.appointments[0]; a.status = 'checked_in'; await page.goto(`/appointments/reschedule?id=${a.id}`); await expect(sheet(page)).toContainText('can no longer'); },
  'move-unknown': async (page, db) => { await me(page, db); await page.goto('/appointments/reschedule?id=999'); await expect(sheet(page)).toContainText('not found'); },
  'checkin-sheet': async (page, db) => { await me(page, db); await page.getByRole('link', { name: /^Check in/ }).click(); },
  'checkin-done': async (page, db) => { await me(page, db); await page.getByRole('link', { name: /^Check in/ }).click(); await press(page, 'Check in now'); await expect(sheet(page)).toContainText('You are checked in'); },
  'cancel-sheet': async (page, db) => { await me(page, db); await press(page, /^Cancel/); },
  'toast': async (page, db) => {
    await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === 3200 ? 0 : later(f, ms, ...a)); });
    await me(page, db); await page.getByRole('link', { name: /^Move/ }).first().click(); await pick(page, 5);
    await press(page, /^Move to/); await expect(page.locator('.toast')).toContainText('Moved to');
  },
  'notifications': async (page, db) => {
    const clinic = await me(page, db);
    clinic.notifications.push({ id: 900, type: 'reschedule', message: 'Moved from 2027-01-15 16:30 to 2027-01-18 10:00.', read: true, created_at: NOW });
    await goto(page, '/notifications', (p) => expect(p.getByRole('button', { name: 'Mark as read' })).toBeVisible());
  },
  'notifications-none': (page) => goto(page, '/notifications', (p) => expect(p.getByText('You have no notifications.')).toBeVisible()),
  'admin-preview': (page) => goto(page, '/admin', table),
  'admin-preview-doctors': (page) => goto(page, '/admin/doctors', table),
  'admin-preview-patients': (page) => goto(page, '/admin/patients', table),
  'admin-appointments': (page, db) => admin(page, db, 'appointments'),
  'admin-doctors': (page, db) => admin(page, db),
  'admin-patients': (page, db) => admin(page, db, 'patients'),
  'admin-no-appointments': async (page, db) => { (await me(page, db)).appointments = []; await page.goto('/admin'); await expect(page.getByText('There are no appointments.')).toBeVisible(); },
  'admin-no-doctors': async (page, db) => { (await me(page, db)).doctors = []; await page.goto('/admin/doctors'); await expect(page.getByText('There are no doctors yet.')).toBeVisible(); },
  'admin-loading': async (page, db) => { await me(page, db); await hold(page, /rest\/v1\/doctors/); await page.goto('/admin'); },
  'admin-error': async (page, db) => { await me(page, db); db.fail(/rest\/doctors/, 400); await page.goto('/admin'); await expect(page.getByText('could not be loaded')).toBeVisible(); },
  'admin-asleep': async (page, db) => { await me(page, db); db.fail(/./, 'abort'); await page.goto('/admin'); await expect(page.getByText('The live database is asleep')).toBeVisible(); },
  'add-doctor-sheet': async (page, db) => { await admin(page, db); await press(page, 'Add doctor'); },
  'edit-doctor-sheet-error': async (page, db) => { await admin(page, db); db.fail(/rest\/doctors\?id/, 400); await press(page, /^Edit/); await sheet(page).getByRole('button', { name: 'Save changes' }).click(); await expect(sheet(page).getByRole('alert')).toBeVisible(); },
  'delete-doctor-sheet': async (page, db) => { await admin(page, db); await press(page, /^Delete/); },
  'delete-appointment-sheet': async (page, db) => { await admin(page, db, 'appointments'); await press(page, /^Delete/); },
  'not-found': (page) => goto(page, '/nothing-here'),
};

const LONG = {
  'long-home': async (page, db) => { await me(page, db, LONG_NAME); await goto(page, '/', loaded); },
  'long-book': async (page, db) => { await me(page, db, LONG_NAME); await booking(page, 11); },
  'long-appointments': async (page, db) => { await me(page, db, LONG_NAME); },
  'long-admin': (page, db) => me(page, db, LONG_NAME).then(() => goto(page, '/admin', table)),
  'long-doctors': (page, db) => me(page, db, LONG_NAME).then(() => goto(page, '/admin/doctors', table)),
  'long-patients': (page, db) => me(page, db, LONG_NAME).then(() => goto(page, '/admin/patients', table)),
  'long-delete': async (page, db) => { await me(page, db, LONG_NAME); await goto(page, '/admin/doctors', table); await press(page, /^Delete/); },
};

const tour = (states) => {
  for (const [state, open] of Object.entries(states)) {
    test(state, async ({ page, db }) => {
      await page.clock.setFixedTime(new Date(NOW));
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, db);
      await shoot(page, state);
    });
  }
};
tour(STATES);
test.describe('long text', () => {
  test.use({ dbOptions: { long: true } });
  tour(LONG);
});
