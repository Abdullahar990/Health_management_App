// Booking rules, mirrored from health.check_slot, health.reschedule and health.check_in.
export const SLOTS = Array.from({ length: 16 }, (_, i) =>
  `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

// YYYY-MM-DD in the visitor's own time zone (toISOString would give the UTC day).
export function isoDay(now = new Date(), plus = 0) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// The database accepts its own UTC day up to 180 days later, so stay inside that and the visitor's calendar.
export function dateLimits(now = new Date()) {
  const [first, second] = [isoDay(now), now.toISOString().slice(0, 10)].sort();
  const [y, m, d] = first.split('-').map(Number);
  return { min: second, max: isoDay(new Date(y, m - 1, d), 180) };
}
// For today, only the slots that have not started yet. A day that is over has none.
export const openSlots = (date, now = new Date()) => {
  if (date < isoDay(now)) return [];
  return date === isoDay(now) ? SLOTS.filter((s) => s > now.toTimeString().slice(0, 5)) : SLOTS;
};
// Asked again when the form is sent: the database accepts times that have passed today.
export const isOpen = (date, time, now = new Date()) => openSlots(date, now).includes(time);
export const PASSED = 'That time has passed. Choose another one.';
export const hm = (time) => time.slice(0, 5);
export const canReschedule = (a) => a.status !== 'checked_in';
export const canCheckIn = (a, now = new Date()) => a.status !== 'checked_in' && a.date === isoDay(now);
export const byDateTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
export const nextAppointment = (rows, now = new Date()) =>
  rows.filter((a) => a.status !== 'checked_in' && a.date >= isoDay(now)).sort(byDateTime)[0];
