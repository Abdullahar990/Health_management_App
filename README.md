# Clinic Demo: clinic booking demo

A student demo of a clinic appointment system, built with Next.js 16 and Supabase. All people in it are made up.
It is not a real health service: do not enter real health information.

Live demo: https://abdullah-health-demo.vercel.app

![The list of doctors, each with its next free time](public/og.png)

## What you can do

Pick a doctor, a day and a half-hour time, then give a name to get a private clinic (no email or password) with the
visit booked in it. Add it to your calendar, move it, check in on the day, cancel it and read notifications. As the
admin of the same clinic: see patients, add, edit and delete doctors, and delete appointments. An hourly cron job in
`supabase/migrations/` deletes anonymous accounts older than 24 hours, and their clinics with them.

Without an account you can look at everything, using sample doctors and times. If the database does not answer, the
app shows read-only sample data. Light and dark appearance follow the system, with a switch.

## Run it

Needs Node 26 and a Supabase project.

1. Run the SQL in `supabase/migrations/`, add `health` to the exposed API schemas, and enable anonymous sign-ins.
2. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. `npm install`, then `npm run dev`.

## Tests

- `npm run lint`, `npm test` (booking rules, free times and the calendar file), `npm run build`.
- `npm run test:e2e` (after a build): browser journeys, errors, old addresses, layout, accessibility and contrast on
  glass, against a fake database in memory. Locally it uses the installed Chrome.
- GitHub Actions also runs Firefox, WebKit, screenshot comparisons, Lighthouse, and the security rules and one real
  journey on a throwaway local Supabase built from `supabase/migrations/`.
- `npm run test:rls` checks the security and booking rules against the database in `.env.local` and creates anonymous accounts.

## Database (schema `health`)

| Table | Holds |
|---|---|
| `patients` | the visitor and two made-up patients |
| `doctors` | made-up doctors and their availability |
| `appointments` | one per doctor, date and time |
| `reschedules` | history of moved appointments |
| `notifications` | welcome, booking, reschedule and check-in messages |

Row Level Security limits every row to the account that owns it. Appointments are created and changed only
through the functions `book`, `reschedule` and `check_in`; `start_demo` builds the clinic. `book` and `reschedule`
refuse a time that has passed on the visitor's clock: the app sends its offset from UTC, the database uses its own time.

## What changed

The earlier version used MySQL, stored passwords in plain text, and had several API routes that never loaded.
It now has no server code of its own and no passwords.

## Limits

- Half-hour slots from 09:00 to 16:30, up to 180 days ahead. The database counts days in UTC, so west of UTC
  the current day can no longer be booked in the evening.
- Up to 50 doctors and 50 appointments per clinic.
- Anonymous sign-ins are limited per network (30 an hour).
- No email or SMS messages.
