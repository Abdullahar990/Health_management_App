# Health appointments: clinic booking demo

A student demo of a clinic appointment system, built with Next.js 16 and Supabase. All people in it are made up.
It is not a real health service: do not enter real health information.

Live demo: https://abdullah-health-demo.vercel.app

![Start page of the clinic appointment demo](public/og.png)

## What you can do

Enter a name to get a private clinic (no email or password). As a patient: search doctors, book, reschedule,
check in, cancel and read notifications. As the admin of the same clinic: see patients, add, edit and delete
doctors, and delete appointments. An hourly cron job in `supabase/migrations/` deletes anonymous accounts older than 24 hours,
and their clinics with them.

If the database does not answer, the app shows read-only sample data.

## Run it

Needs Node 26 and a Supabase project.

1. Run the SQL in `supabase/migrations/`, add `health` to the exposed API schemas, and enable anonymous sign-ins.
2. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. `npm install`, then `npm run dev`.

`npm run lint`, `npm test` (booking rules), `npm run build`. `npm run test:rls` checks the security rules against
the real database and creates anonymous accounts.

## Database (schema `health`)

| Table | Holds |
|---|---|
| `patients` | the visitor and two made-up patients |
| `doctors` | made-up doctors and their availability |
| `appointments` | one per doctor, date and time |
| `reschedules` | history of moved appointments |
| `notifications` | welcome, booking, reschedule and check-in messages |

Row Level Security limits every row to the account that owns it. Appointments are created and changed only
through the functions `book`, `reschedule` and `check_in`; `start_demo` builds the clinic.

## What changed

The earlier version used MySQL, stored passwords in plain text, and had several API routes that never loaded.
It now has no server code of its own and no passwords.

## Limits

- Half-hour slots from 09:00 to 16:30, up to 180 days ahead. The database counts days in UTC, so west of UTC
  the current day can no longer be booked in the evening.
- Up to 50 doctors and 50 appointments per clinic.
- Anonymous sign-ins are limited per network (30 an hour).
- No email or SMS messages.
