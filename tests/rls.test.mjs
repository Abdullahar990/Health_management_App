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
const book = (who, doctor, date, time) => call(who.token, 'POST', 'rpc/book', {
  p_doctor: doctor, p_type: 'Follow-up', p_location: 'North Clinic', p_date: date, p_time: time });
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
  assert.equal((await call(b.token, 'POST', 'rpc/reschedule', { p_id: id, p_date: day(23), p_time: '11:00' })).status, 400);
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
  assert.equal((await call(a.token, 'POST', 'rpc/reschedule', { p_id: id, p_date: day(30), p_time: '12:00' })).status, 204);
  assert.equal((await call(a.token, 'GET', `reschedules?appointment_id=eq.${id}`)).data.length, 1);
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 400, 'too early');
  await call(a.token, 'POST', 'rpc/reschedule', { p_id: id, p_date: day(0), p_time: '16:00' });
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 204);
  assert.equal((await call(a.token, 'POST', 'rpc/check_in', { p_id: id })).status, 400, 'twice');
  assert.equal((await call(a.token, 'POST', 'rpc/reschedule', { p_id: id, p_date: day(5), p_time: '12:00' })).status, 400);
  assert.ok((await call(a.token, 'GET', 'notifications')).data.length >= 4);
});

test('the appointment limit holds under parallel requests', async () => {
  const slots = [];
  for (let d = 40; d < 45; d++) for (let h = 9; h < 16; h++) for (const m of ['00', '30']) slots.push([day(d), `${String(h).padStart(2, '0')}:${m}`]);
  await Promise.all(slots.slice(0, 65).map(([date, time]) => book(b, b.doctors[0].id, date, time)));
  assert.equal((await call(b.token, 'GET', 'appointments?select=id')).data.length, 50);
});
