// Booking rules, mirrored from health.check_slot, health.reschedule and health.check_in.
export const SLOTS = Array.from({ length: 16 }, (_, i) =>
  `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

// YYYY-MM-DD in the visitor's own time zone (toISOString would give the UTC day).
export function isoDay(now = new Date(), plus = 0) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export const dateLimits = (now = new Date()) => ({ min: isoDay(now), max: isoDay(now, 180) });
export const hm = (time) => time.slice(0, 5);
export const canReschedule = (a) => a.status !== 'checked_in';
export const canCheckIn = (a, now = new Date()) => a.status !== 'checked_in' && a.date === isoDay(now);
export const byDateTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
export const nextAppointment = (rows, now = new Date()) =>
  rows.filter((a) => a.status !== 'checked_in' && a.date >= isoDay(now)).sort(byDateTime)[0];
