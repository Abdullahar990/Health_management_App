// Security tests against the real demo database, with the public key only. Run: npm run test:rls
import assert from 'node:assert/strict';
import { test, before } from 'node:test';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

async function call(token, method, path, body) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key, ...(token && { Authorization: `Bearer ${token}` }),
      'Content-Type': 'application/json', 'Accept-Profile': 'health',
      'Content-Profile': 'health', Prefer: 'return=representation',
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function visitor(name) {
  const res = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}',
  });
  const { access_token: token, user } = await res.json();
  assert.ok(token, `anonymous sign-in failed: ${res.status}`);
  assert.equal((await call(token, 'POST', 'rpc/start_demo', { p_name: name, p_today: day(0) })).status, 204);
  return { token, id: user.id, doctors: (await call(token, 'GET', 'doctors?order=id')).data };
}
// A visitor whose clock shows 12:00 on the UTC day, whatever the hour of the run.
const noon = () => new Date().getUTCHours() * 60 + new Date().getUTCMinutes() - 720;
const book = (who, doctor, date, time, offset = noon()) => call(who.token, 'POST', 'rpc/book', {
  p_doctor: doctor, p_type: 'Follow-up', p_location: 'North Clinic', p_date: date, p_time: time, p_offset: offset });
const move = (who, id, date, time, offset = noon()) => call(who.token, 'POST', 'rpc/reschedule', {
  p_id: id, p_date: date, p_time: time, p_offset: offset });
const tables = ['patients', 'doctors', 'appointments', 'reschedules', 'notifications'];

let a, b;
before(async () => { [a, b] = await Promise.all([visitor('Visitor A'), visitor('Visitor B')]); });

test('without an account nothing is readable or callable', async () => {
  for (const t of tables) assert.ok([401, 403].includes((await call(null, 'GET', t)).status), t);
  assert.ok([401, 403].includes((await call(null, 'POST', 'rpc/start_demo', { p_name: 'Nobody', p_today: day(0) })).status));
});

test('every row a visitor can read is their own', async () => {
  for (const who of [a, b]) {
    for (const t of tables) {
      assert.ok((await call(who.token, 'GET', t)).data.every((r) => r.owner_id === who.id), t);
    }
  }
  assert.equal((await call(a.token, 'GET', 'patients')).data.length, 3);
});

test('booking works, a slot cannot be taken twice, and direct writes are refused', async () => {
  const results = await Promise.all([1, 2, 3].map(() => book(a, a.doctors[0].id, day(20), '09:30')));
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(results.find((r) => r.status !== 200).data.message, 'That time is already taken. Choose another slot.');
  assert.equal((await call(a.token, 'POST', 'appointments', { doctor_id: a.doctors[0].id })).status, 403);
  assert.equal((await call(a.token, 'PATCH', 'appointments?id=gt.0', { status: 'checked_in' })).status, 403);
  assert.equal((await call(a.token, 'POST', 'notifications', { type: 'booking', message: 'x' })).status, 403);
});

test('another visitor cannot use my doctors or touch my appointments', async () => {
  const id = (await book(a, a.doctors[1].id, day(21), '10:30')).data;
  assert.equal((await book(b, a.doctors[1].id, day(22), '10:30')).status, 400);
  assert.equal((await move(b, id, day(23), '11:00')).status, 400);
  assert.equal((await call(b.token, 'POST', 'rpc/check_in', { p_id: id })).status, 400);
  assert.deepEqual((await call(b.token, 'DELETE', `appointments?id=eq.${id}`)).data, []);
  assert.deepEqual((await call(b.token, 'DELETE', `doctors?id=eq.${a.doctors[1].id}`)).data, []);
  assert.deepEqual((await call(b.token, 'PATCH', `doctors?id=eq.${a.doctors[1].id}`, { name: 'Hacked' })).data, []);
  assert.equal((await call(b.token, 'POST', 'doctors', { name: 'Dr. X', specialization: 'None', email: 'x@x.example', owner_id: a.id })).status, 403);
});

test('bad input is rejected', async () => {
  const d = a.doctors[0].id;
  for (const [date, time] of [[day(-2), '10:00'], [day(400), '10:00'], [day(3), '08:00'], [day(3), '10:10'], [day(3), '17:00']]) {
    assert.equal((await book(a, d, date, time)).status, 400, `${date} ${time}`);
  }
  assert.equal((await book(a, a.doctors[3].id, day(3), '10:00')).status, 400, 'unavailable doctor');
});

test('reschedule and check-in follow the rules and leave a trail', async () => {
  const id = (await book(a, a.doctors[2].id, day(0), '15:30')).data;
  assert.equal((await move(a, id, day(30), '12:00')).status, 204);
  assert.equal((await call(a.token, 'GET', `reschedules?appointment_id=eq.${id}`)).data.length, 1);
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 400, 'too early');
  assert.equal((await move(a, id, day(0), '16:00')).status, 204);
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 204);
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 400, 'twice');
  assert.equal((await move(a, id, day(5), '12:00')).status, 400);
  assert.ok((await call(a.token, 'GET', 'notifications')).data.length >= 4);
});

test('a time that has passed for the visitor is refused when booking and when moving', async () => {
  const PASSED = 'That time has passed. Choose another one.';
  const d = b.doctors[1].id;
  const id = (await book(b, d, day(0), '12:30')).data;
  assert.equal(typeof id, 'number', 'a time later today');
  for (const time of ['09:00', '11:30', '12:00']) {
    assert.equal((await book(b, d, day(0), time)).data.message, PASSED, `book ${time}`);
    assert.equal((await move(b, id, day(0), time)).data.message, PASSED, `move ${time}`);
  }
  assert.equal((await move(b, id, day(0), '13:00')).status, 204);
  const [row] = (await call(b.token, 'GET', `appointments?id=eq.${id}`)).data;
  assert.deepEqual([row.date, row.time], [day(0), '13:00:00'], 'refused moves change nothing');
});

test('without a possible clock nothing is booked or moved', async () => {
  const RELOAD = 'Reload the page and try again.';
  const [visit] = (await call(b.token, 'GET', 'appointments?limit=1')).data;
  for (const offset of [undefined, null, 721, -841]) {
    assert.equal((await call(b.token, 'POST', 'rpc/book', { p_doctor: b.doctors[1].id, p_type: 'Follow-up',
      p_location: 'North Clinic', p_date: day(6), p_time: '10:00', p_offset: offset })).data.message, RELOAD, `book ${offset}`);
    assert.equal((await call(b.token, 'POST', 'rpc/reschedule', { p_id: visit.id, p_date: day(6), p_time: '10:00',
      p_offset: offset })).data.message, RELOAD, `move ${offset}`);
  }
});

test('the new functions are closed to people without an account, and the rule itself to everyone', async () => {
  const slot = { p_date: day(6), p_time: '10:00', p_offset: 0 };
  assert.equal((await call(null, 'POST', 'rpc/book', { ...slot, p_doctor: 1, p_type: 'Follow-up', p_location: 'North Clinic' })).status, 401);
  assert.equal((await call(null, 'POST', 'rpc/reschedule', { ...slot, p_id: 1 })).status, 401);
  assert.equal((await call(b.token, 'POST', 'rpc/check_slot', slot)).status, 403);
});

test('the appointment limit holds under parallel requests', async () => {
  const slots = [];
  for (let d = 40; d < 45; d++) for (let h = 9; h < 16; h++) for (const m of ['00', '30']) slots.push([day(d), `${String(h).padStart(2, '0')}:${m}`]);
  await Promise.all(slots.slice(0, 65).map(([date, time]) => book(b, b.doctors[0].id, date, time)));
  assert.equal((await call(b.token, 'GET', 'appointments?select=id')).data.length, 50);
});
