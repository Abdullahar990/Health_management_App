// What is free, how a day is said, and the calendar file. The booking rules themselves are in slots.js.
import { SLOTS, dateLimits, hm, isoDay, openSlots } from './slots.js';

const parts = (date) => date.split('-').map(Number);
const after = (date, n) => { const [y, m, d] = parts(date); return isoDay(new Date(y, m - 1, d), n); };

// The database allows one appointment per doctor, day and time. `own` is the appointment being moved.
export function slotStates(appointments, doctor, date, now = new Date(), own) {
  const open = openSlots(date, now);
  const held = new Map(appointments.filter((a) => a.doctor_id === doctor && a.date === date).map((a) => [hm(a.time), a.id]));
  return SLOTS.map((time) => {
    if (held.has(time) && held.get(time) === own) return { time, state: 'current' };
    if (!open.includes(time)) return { time, state: 'passed' };
    return { time, state: held.has(time) ? 'taken' : 'free' };
  });
}

export function nextFree(appointments, doctor, now = new Date()) {
  const { min, max } = dateLimits(now);
  for (let date = min; date <= max; date = after(date, 1)) {
    const slot = slotStates(appointments, doctor, date, now).find((s) => s.state === 'free');
    if (slot) return { date, time: slot.time };
  }
  return null;
}

export const days = (now = new Date(), count = 14) =>
  Array.from({ length: count }, (_, i) => after(dateLimits(now).min, i));

// Fixed English wording: Intl puts commas in different places in different browsers.
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dayParts(date) {
  const [y, m, d] = parts(date);
  return { weekday: WEEKDAYS[new Date(y, m - 1, d).getDay()], day: d, month: MONTHS[m - 1] };
}
export const longDay = (date) => { const p = dayParts(date); return `${p.weekday} ${p.day} ${p.month}`; };
export const shortDay = (date) => { const p = dayParts(date); return `${p.weekday.slice(0, 3)} ${p.day} ${p.month.slice(0, 3)}`; };
export function sayDay(date, now = new Date()) {
  if (date === isoDay(now)) return 'Today';
  if (date === isoDay(now, 1)) return 'Tomorrow';
  return shortDay(date);
}

// For showing stored messages: ISO dates, and the time after one, in the app's own wording.
export const readable = (message) => message.replace(/\b(\d{4}-\d\d-\d\d)\b(?:( at)? (\d\d:\d\d)(?::\d\d)?)?/g,
  (_, date, at, time) => (time ? `${shortDay(date)} at ${time}` : shortDay(date)));

const text = (value) => String(value).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const local = (date, minutes) => `${date.replaceAll('-', '')}T${String(Math.floor(minutes / 60)).padStart(2, '0')}${String(minutes % 60).padStart(2, '0')}00`;

// Times have no zone, so the calendar shows them as the clock time that was booked.
export function ics(a, doctor, now = new Date()) {
  const [h, m] = a.time.split(':').map(Number);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Health appointments demo//EN', 'BEGIN:VEVENT',
    `UID:${a.date}-${a.time}-${a.id ?? 'new'}@health-demo`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${local(a.date, h * 60 + m)}`, `DTEND:${local(a.date, h * 60 + m + 30)}`,
    `SUMMARY:${text(`Demo: ${a.type} with ${doctor}`)}`, `LOCATION:${text(a.location)}`,
    'DESCRIPTION:Student demo with made-up people. Not a real appointment.',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
