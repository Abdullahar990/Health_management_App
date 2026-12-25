import assert from 'node:assert/strict';
import { test } from 'node:test';
import { days, ics, longDay, nextFree, readable, sayDay, shortDay, slotStates } from '../src/lib/booking.js';
import { SLOTS } from '../src/lib/slots.js';

process.env.TZ = 'UTC';
const now = new Date(2027, 0, 4, 10, 15); // Monday
const taken = (doctor_id, date, time, id = 1) => ({ id, doctor_id, date, time: `${time}:00` });
const state = (states, time) => states.find((s) => s.time === time).state;

test('slot states say passed, taken, current or free', () => {
  const rows = [taken(1, '2027-01-04', '11:00'), taken(2, '2027-01-04', '11:30'), taken(1, '2027-01-04', '12:00', 7)];
  const states = slotStates(rows, 1, '2027-01-04', now, 7);
  assert.equal(states.length, 16);
  assert.equal(state(states, '10:00'), 'passed');
  assert.equal(state(states, '10:30'), 'free');
  assert.equal(state(states, '11:00'), 'taken');
  assert.equal(state(states, '11:30'), 'free'); // another doctor's
  assert.equal(state(states, '12:00'), 'current');
});

test('next free time skips passed and taken slots and full days', () => {
  assert.deepEqual(nextFree([taken(1, '2027-01-04', '10:30')], 1, now), { date: '2027-01-04', time: '11:00' });
  const full = SLOTS.map((t) => taken(1, '2027-01-05', t));
  assert.deepEqual(nextFree(full, 1, new Date(2027, 0, 4, 17)), { date: '2027-01-06', time: '09:00' });
});

test('after the last slot has started, the next free time is on the next day with one', () => {
  assert.deepEqual(nextFree([], 1, new Date(2027, 0, 4, 16, 29)), { date: '2027-01-04', time: '16:30' });
  assert.deepEqual(nextFree([], 1, new Date(2027, 0, 4, 16, 30)), { date: '2027-01-05', time: '09:00' });
});

test('no free slot in 180 days gives null', () => {
  const all = Array.from({ length: 182 }, (_, i) => new Date(Date.UTC(2027, 0, 4 + i)).toISOString().slice(0, 10))
    .flatMap((d) => SLOTS.map((t) => taken(1, d, t)));
  assert.equal(nextFree(all, 1, now), null);
});

test('the day strip is 14 days from the first bookable day', () => {
  const list = days(now);
  assert.equal(list.length, 14);
  assert.deepEqual([list[0], list.at(-1)], ['2027-01-04', '2027-01-17']);
});

test('days are said in words', () => {
  assert.equal(shortDay('2027-01-05'), 'Tue 5 Jan');
  assert.equal(longDay('2027-01-05'), 'Tuesday 5 January');
  assert.equal(sayDay('2027-01-04', now), 'Today');
  assert.equal(sayDay('2027-01-05', now), 'Tomorrow');
  assert.equal(sayDay('2027-01-06', now), 'Wed 6 Jan');
});

test('calendar file: half an hour in local time, text escaped', () => {
  const file = ics({ id: 9, date: '2027-01-05', time: '16:30', type: 'Follow-up', location: 'North Clinic' }, 'Dr. A, B; C\\D', now);
  const lines = file.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.ok(lines.includes('DTSTART:20270105T163000'));
  assert.ok(lines.includes('DTEND:20270105T170000'));
  assert.ok(lines.includes('DTSTAMP:20270104T101500Z'));
  assert.ok(lines.includes('SUMMARY:Demo: Follow-up with Dr. A\\, B\\; C\\\\D'));
  assert.ok(lines.includes('LOCATION:North Clinic'));
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
});

test('dates and times inside a stored message are said in words', () => {
  assert.equal(readable('Booked with Dr. Sample Amin on 2026-12-24 at 09:00.'), 'Booked with Dr. Sample Amin on Thu 24 Dec at 09:00.');
  assert.equal(readable('Moved from 2027-01-04 10:00:00 to 2027-01-05 16:30.'), 'Moved from Mon 4 Jan at 10:00 to Tue 5 Jan at 16:30.');
  assert.equal(readable('Room 000-0001 is ready.'), 'Room 000-0001 is ready.');
});
