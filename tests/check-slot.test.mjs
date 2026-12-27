// The database's rule for times, at chosen moments and in chosen zones. Runs on CI's throwaway Supabase only.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const PASSED = 'That time has passed. Choose another one.';
const DAY = 'Choose a date from today up to 6 months ahead.';
const SLOT = 'Choose a half-hour slot between 09:00 and 16:30.';
const RELOAD = 'Reload the page and try again.';

// The database session is set to Tokyo, to show that its own zone does not matter.
function check(offset, now, date, time) {
  const { status, stderr, error } = spawnSync('docker', ['exec', '-e', 'PGTZ=Asia/Tokyo', 'supabase_db_health-test',
    'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=terse', '-c',
    `select health.check_slot('${date}', '${time}', ${offset}, '${now}')`], { encoding: 'utf8' });
  assert.ifError(error);
  return status === 0 ? 'ok' : stderr.trim().replace(/^ERROR: +/, '');
}
// The offset exactly as the visitor's browser reports it at that moment.
function offsetIn(zone, now) {
  process.env.TZ = zone;
  return new Date(now).getTimezoneOffset();
}

const cases = [
  // A slot closes the moment it starts.
  ['UTC', '2027-01-15T11:59:59.999Z', '2027-01-15', '12:00', 'ok'],
  ['UTC', '2027-01-15T12:00:00Z', '2027-01-15', '12:00', PASSED],
  ['UTC', '2027-01-15T12:00:00Z', '2027-01-15', '12:30', 'ok'],
  ['UTC', '2027-01-15T16:30:00Z', '2027-01-15', '16:30', PASSED],
  // Ahead of UTC, also by a half or a quarter of an hour.
  ['Asia/Karachi', '2027-01-15T07:00:00Z', '2027-01-15', '12:00', PASSED],
  ['Asia/Karachi', '2027-01-15T07:00:00Z', '2027-01-15', '12:30', 'ok'],
  ['Asia/Kolkata', '2027-01-15T03:31:00Z', '2027-01-15', '09:00', PASSED],
  ['Asia/Kolkata', '2027-01-15T03:31:00Z', '2027-01-15', '09:30', 'ok'],
  ['Asia/Kathmandu', '2027-01-15T06:14:59Z', '2027-01-15', '12:00', 'ok'],
  ['Asia/Kathmandu', '2027-01-15T06:15:00Z', '2027-01-15', '12:00', PASSED],
  // 16:05 in Los Angeles, when UTC is already on the next day.
  ['America/Los_Angeles', '2027-01-16T00:05:00Z', '2027-01-15', '16:00', PASSED],
  ['America/Los_Angeles', '2027-01-16T00:05:00Z', '2027-01-15', '16:30', 'ok'],
  // One moment on both sides of the date line: 16 January 00:00 and 14 January 23:00.
  ['Pacific/Kiritimati', '2027-01-15T10:00:00Z', '2027-01-15', '16:30', DAY],
  ['Pacific/Kiritimati', '2027-01-15T10:00:00Z', '2027-01-16', '09:00', 'ok'],
  ['Pacific/Midway', '2027-01-15T10:00:00Z', '2027-01-14', '16:30', PASSED],
  ['Pacific/Midway', '2027-01-15T10:00:00Z', '2027-01-15', '09:00', 'ok'],
  // 09:15 in New York before, on and after the days the clocks change.
  ...['2027-03-13T14:15:00Z', '2027-03-14T13:15:00Z', '2027-03-15T13:15:00Z', '2027-11-06T13:15:00Z', '2027-11-07T14:15:00Z']
    .flatMap((now) => [['America/New_York', now, now.slice(0, 10), '09:00', PASSED], ['America/New_York', now, now.slice(0, 10), '09:30', 'ok']]),
  // The last day is counted from the visitor's day: 16 January in Karachi, 15 January in UTC.
  ['Asia/Karachi', '2027-01-15T20:00:00Z', '2027-07-15', '10:00', 'ok'],
  ['Asia/Karachi', '2027-01-15T20:00:00Z', '2027-07-16', '10:00', DAY],
  // The older rules still hold.
  ['UTC', '2027-01-15T12:00:00Z', '2027-01-14', '16:30', DAY],
  ['UTC', '2027-01-15T12:00:00Z', '2027-01-16', '10:10', SLOT],
  ['UTC', '2027-01-15T12:00:00Z', '2027-01-16', '17:00', SLOT],
];

test('the database refuses times that have passed on the visitor\'s clock', { skip: !process.env.CI && 'needs the Supabase that CI starts' }, () => {
  for (const [zone, now, date, time, expected] of cases) {
    assert.equal(check(offsetIn(zone, now), now, date, time), expected, `${zone} at ${now}: ${date} ${time}`);
  }
  for (const [offset, expected] of [[-840, 'ok'], [720, 'ok'], [-841, RELOAD], [721, RELOAD], ['null', RELOAD]]) {
    assert.equal(check(offset, '2027-01-15T12:00:00Z', '2027-01-20', '10:00'), expected, `offset ${offset}`);
  }
});
