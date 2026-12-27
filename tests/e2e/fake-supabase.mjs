// A small in-memory Supabase that answers the calls this app makes, for tests without a server.
import { sampleRows } from '../../src/data/sample.js';

export const LONG_DOCTOR = 'Dr. Maximiliana Featherstonehaugh-Llanfairpwllgwyngyllgogerych'.slice(0, 60);
export const LONG_FIELD = 'Otorhinolaryngology and head and neck reconstructive surgery'.slice(0, 60);
export const LONG_NAME = 'Maximilian_Featherstonehaugh_the_fortieth_of_his_name_indeed'.slice(0, 60);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const problem = (message) => ({ status: 400, body: { code: 'P0001', message } });
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const TAKEN = 'That time is already taken. Choose another slot.';
const RELOAD = 'Reload the page and try again.';

export function fakeSupabase({ long = false } = {}) {
  const db = { clinics: new Map() };
  let next = 100;
  const notify = (clinic, type, message) => clinic.notifications.push({ id: next++, type, message, read: false, created_at: '2027-01-15T12:00:00Z' });
  const taken = (clinic, doctor, date, time, own) => clinic.appointments.some((a) => a.id !== own && a.doctor_id === doctor && a.date === date && a.time === time);

  const user = (id) => ({ id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: '2027-01-01T00:00:00Z' });
  const session = (id) => {
    const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 86400;
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.sig`,
      token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'fake', user: user(id) };
  };

  const rpc = {
    start_demo(me, { p_name, p_today }) {
      if (db.clinics.has(me)) return { status: 204 };
      // New ids, as in the database: a sample doctor's id is not the id in the visitor's clinic.
      const rows = sampleRows();
      for (const doctor of rows.doctors) doctor.id += 10;
      rows.patients[0].name = p_name;
      for (const a of rows.appointments) {
        a.doctor_id += 10;
        a.date = addDays(p_today, a.id - 1);
      }
      if (long) {
        Object.assign(rows.doctors[0], { name: LONG_DOCTOR, specialization: LONG_FIELD });
      }
      db.clinics.set(me, rows);
      return { status: 204 };
    },
    book(me, { p_doctor, p_type, p_location, p_date, p_time, p_offset }) {
      if (!Number.isInteger(p_offset)) return problem(RELOAD);
      const clinic = db.clinics.get(me);
      const doctor = clinic.doctors.find((d) => d.id === p_doctor && d.available);
      if (!doctor) return problem('This doctor is not available.');
      const time = `${p_time}:00`;
      if (taken(clinic, p_doctor, p_date, time)) return problem(TAKEN);
      const id = next++;
      clinic.appointments.push({ id, patient_id: clinic.patients.find((p) => p.is_visitor).id, doctor_id: p_doctor, type: p_type, location: p_location, date: p_date, time, status: 'scheduled' });
      notify(clinic, 'booking', `Booked with ${doctor.name} on ${p_date} at ${p_time}.`);
      return { body: id };
    },
    reschedule(me, { p_id, p_date, p_time, p_offset }) {
      if (!Number.isInteger(p_offset)) return problem(RELOAD);
      const clinic = db.clinics.get(me);
      const row = clinic.appointments.find((a) => a.id === p_id);
      if (!row) return problem('Appointment not found.');
      if (taken(clinic, row.doctor_id, p_date, `${p_time}:00`, p_id)) return problem(TAKEN);
      Object.assign(row, { date: p_date, time: `${p_time}:00`, status: 'rescheduled' });
      notify(clinic, 'reschedule', `Moved to ${p_date} ${p_time}.`);
      return { status: 204 };
    },
    check_in(me, { p_id }) {
      const clinic = db.clinics.get(me);
      clinic.appointments.find((a) => a.id === p_id).status = 'checked_in';
      notify(clinic, 'check_in', 'You are checked in.');
      return { status: 204 };
    },
  };

  function table(name, method, params, body, me) {
    const clinic = db.clinics.get(me);
    if (!clinic) return { body: [] };
    const match = (row) => [...params].every(([key, value]) => !value.startsWith('eq.') || String(row[key]) === value.slice(3));
    if (method === 'GET') {
      const rows = clinic[name].filter(match);
      return { body: name === 'notifications' ? [...rows].sort((a, b) => b.id - a.id) : rows };
    }
    if (method === 'POST') clinic[name].push({ ...body, id: next++ });
    else if (method === 'PATCH') clinic[name].filter(match).forEach((row) => Object.assign(row, body));
    else {
      const gone = clinic[name].filter(match);
      clinic[name] = clinic[name].filter((row) => !gone.includes(row));
      if (name === 'doctors') clinic.appointments = clinic.appointments.filter((a) => !gone.some((d) => d.id === a.doctor_id));
    }
    return { status: method === 'POST' ? 201 : 204 };
  }

  // Rules that make matching requests fail: { match: /path/, how: 'abort' | status, times }
  const faults = [];
  db.fail = (match, how, times = Infinity) => faults.push({ match, how, times });
  db.heal = () => faults.splice(0);
  db.calls = [];

  db.install = (page) => page.route(/\/(rest|auth)\/v1\//, async (route) => {
    const request = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/(rest|auth)\/v1\//, '$1/');
    db.calls.push(path);
    const fault = faults.find((f) => f.times > 0 && f.match.test(path + url.search));
    if (fault) {
      fault.times--;
      if (fault.how === 'abort') return route.abort();
      return route.fulfill({ status: fault.how, headers: cors, json: { message: 'broken' } });
    }
    const token = request.headers().authorization?.split('.')[1];
    const me = token ? JSON.parse(Buffer.from(token, 'base64url')).sub : undefined;
    const body = request.postData() ? JSON.parse(request.postData()) : {};
    let reply;
    if (path === 'auth/signup') reply = { body: session(`00000000-0000-4000-8000-${String(next++).padStart(12, '0')}`) };
    else if (path === 'auth/user') reply = { body: user(me) };
    else if (path.startsWith('auth/')) reply = { status: 204 };
    else if (path.startsWith('rest/rpc/')) reply = rpc[path.slice(9)](me, body);
    else reply = table(path.slice(5), request.method(), url.searchParams, body, me);
    const { status = 200, body: json } = reply;
    return route.fulfill({ status, headers: cors, ...(json !== undefined && { json }) });
  });

  return db;
}
