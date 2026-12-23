import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SLOTS, dateLimits, hm, canCheckIn, canReschedule, nextAppointment, isoDay } from '../src/lib/slots.js';

// Local-time constructor on purpose: the limits must follow the visitor's calendar, not UTC.
const now = new Date(2026, 11, 23, 0, 30);
const row = (date, time = '10:00:00', status = 'scheduled') => ({ date, time, status });

test('half-hour slots run from 09:00 to 16:30', () => {
  assert.equal(SLOTS.length, 16);
  assert.deepEqual([SLOTS[0], SLOTS[1], SLOTS.at(-1)], ['09:00', '09:30', '16:30']);
});

test('dates run from local today to 180 days ahead', () => {
  assert.deepEqual(dateLimits(now), { min: '2026-12-23', max: '2027-06-21' });
  assert.equal(dateLimits(new Date(2026, 11, 23, 23, 30)).min, '2026-12-23');
  assert.equal(isoDay(now, 9), '2027-01-01');
});

test('database times are shown without seconds', () => {
  assert.equal(hm('16:30:00'), '16:30');
});

test('check-in only on the day, and only once', () => {
  assert.ok(canCheckIn(row('2026-12-23'), now));
  assert.ok(canCheckIn(row('2026-12-23', '10:00:00', 'rescheduled'), now));
  assert.ok(!canCheckIn(row('2026-12-22'), now));
  assert.ok(!canCheckIn(row('2026-12-24'), now));
  assert.ok(!canCheckIn(row('2026-12-23', '10:00:00', 'checked_in'), now));
});

test('a checked-in appointment cannot be moved', () => {
  assert.ok(canReschedule(row('2026-12-22')));
  assert.ok(!canReschedule(row('2026-12-23', '10:00:00', 'checked_in')));
});

test('next appointment is the soonest open one from today on', () => {
  const rows = [row('2026-12-25'), row('2026-12-22'), row('2026-12-23', '09:00:00', 'checked_in'),
    row('2026-12-24', '11:00:00'), row('2026-12-24', '09:30:00')];
  assert.equal(nextAppointment(rows, now), rows[4]);
  assert.equal(nextAppointment([rows[1]], now), undefined);
});
