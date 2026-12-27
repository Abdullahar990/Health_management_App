import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SLOTS, isOpen, openSlots, dateLimits, hm, canCheckIn, canReschedule, nextAppointment, isoDay } from '../src/lib/slots.js';

// Pinned so the results do not depend on the machine; the last tests switch zones themselves.
process.env.TZ = 'UTC';
const now = new Date(2026, 11, 23, 0, 30);
const row = (date, time = '10:00:00', status = 'scheduled') => ({ date, time, status });

test('half-hour slots run from 09:00 to 16:30', () => {
  assert.equal(SLOTS.length, 16);
  assert.deepEqual([SLOTS[0], SLOTS[1], SLOTS.at(-1)], ['09:00', '09:30', '16:30']);
});

test('dates run from today to 180 days ahead', () => {
  const noon = new Date(2026, 11, 23, 12, 0);
  assert.deepEqual(dateLimits(noon), { min: '2026-12-23', max: '2027-06-21' });
  assert.equal(isoDay(noon, 9), '2027-01-01');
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

// Fixed instants in a named zone. The visitor's own calendar counts, not UTC's.
const at = (zone, instant) => { process.env.TZ = zone; return new Date(instant); };

test('Los Angeles in the evening: UTC is already on tomorrow', () => {
  const evening = at('America/Los_Angeles', '2026-12-24T03:00:00Z'); // 23 Dec, 19:00
  assert.deepEqual(dateLimits(evening), { min: '2026-12-23', max: '2027-06-21' });
  assert.ok(canCheckIn(row('2026-12-23'), evening));
  assert.deepEqual(openSlots('2026-12-23', evening), []);
  assert.equal(openSlots('2026-12-24', evening).length, 16);
});

test('Lahore at 02:00: UTC is still on yesterday', () => {
  const night = at('Asia/Karachi', '2026-12-22T21:00:00Z'); // 23 Dec, 02:00
  assert.deepEqual(dateLimits(night), { min: '2026-12-23', max: '2027-06-21' });
  assert.ok(canCheckIn(row('2026-12-23'), night));
  assert.ok(!canCheckIn(row('2026-12-22'), night));
  assert.equal(openSlots('2026-12-23', night).length, 16);
});

test('the last slot stays open west of UTC after UTC midnight', () => {
  const afternoon = at('America/Los_Angeles', '2026-12-24T00:05:00Z'); // 23 Dec, 16:05
  assert.deepEqual(openSlots(dateLimits(afternoon).min, afternoon), ['16:30']);
});

test('slots that have started today are not offered', () => {
  const noon = at('Asia/Karachi', '2026-12-23T07:00:00Z'); // 12:00
  assert.equal(openSlots('2026-12-23', noon)[0], '12:30');
  assert.equal(openSlots('2026-12-24', noon)[0], '09:00');
});

// The wall clock the visitor sees, on 23 December.
const clock = (h, m, s = 0) => { process.env.TZ = 'UTC'; return new Date(2026, 11, 23, h, m, s); };

test('a slot closes the moment it starts', () => {
  assert.ok(isOpen('2026-12-23', '12:00', clock(11, 59, 59)));
  assert.ok(!isOpen('2026-12-23', '12:00', clock(12, 0)));
  assert.ok(!isOpen('2026-12-23', '12:00', clock(12, 0, 1)));
  assert.ok(isOpen('2026-12-23', '12:30', clock(12, 0)));
});

test('once the last slot has started today has none, and tomorrow has all', () => {
  assert.deepEqual(openSlots('2026-12-23', clock(16, 29)), ['16:30']);
  assert.deepEqual(openSlots('2026-12-23', clock(16, 30)), []);
  assert.equal(openSlots('2026-12-24', clock(16, 30)).length, 16);
});

test('a day that is over, and no time at all, are never open', () => {
  assert.deepEqual(openSlots('2026-12-22', clock(8, 0)), []);
  assert.ok(!isOpen('2026-12-22', '16:30', clock(0, 0)));
  assert.ok(!isOpen('2026-12-24', '', clock(8, 0)));
});
