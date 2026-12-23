-- Health Management demo, moved from MySQL. Each visitor gets a private clinic with
-- made-up patients and doctors, and can use both the patient and the admin screens in it.
create schema if not exists health;
revoke all on schema health from public;
grant usage on schema health to authenticated;

create table health.patients (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  is_visitor boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create unique index one_visitor_patient on health.patients (owner_id) where is_visitor;

create table health.doctors (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  specialization text not null check (char_length(btrim(specialization)) between 2 and 60),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  available boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on health.doctors (owner_id);

create table health.appointments (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  patient_id bigint not null,
  doctor_id bigint not null,
  type text not null check (char_length(btrim(type)) between 2 and 60),
  location text not null check (char_length(btrim(location)) between 2 and 80),
  date date not null,
  time time not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'rescheduled', 'checked_in')),
  created_at timestamptz not null default now(),
  foreign key (patient_id, owner_id) references health.patients (id, owner_id) on delete cascade,
  foreign key (doctor_id, owner_id) references health.doctors (id, owner_id) on delete cascade,
  -- One appointment per doctor and time slot, whatever the app does.
  constraint slot_taken unique (doctor_id, date, time)
);
create index on health.appointments (owner_id);

create table health.reschedules (
  id bigint generated always as identity primary key,
  appointment_id bigint not null references health.appointments on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  old_date date not null, old_time time not null,
  new_date date not null, new_time time not null,
  created_at timestamptz not null default now()
);
create index on health.reschedules (appointment_id);

create table health.notifications (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('booking', 'reschedule', 'check_in', 'welcome')),
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on health.notifications (owner_id);

alter table health.patients enable row level security;
alter table health.doctors enable row level security;
alter table health.appointments enable row level security;
alter table health.reschedules enable row level security;
alter table health.notifications enable row level security;

create policy "own" on health.patients for select to authenticated using (owner_id = (select auth.uid()));
create policy "own" on health.doctors for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own read" on health.appointments for select to authenticated using (owner_id = (select auth.uid()));
create policy "own delete" on health.appointments for delete to authenticated using (owner_id = (select auth.uid()));
create policy "own" on health.reschedules for select to authenticated using (owner_id = (select auth.uid()));
create policy "own read" on health.notifications for select to authenticated using (owner_id = (select auth.uid()));
create policy "own mark read" on health.notifications for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Appointments are created and changed only by the functions below.
grant select on health.patients, health.doctors, health.appointments, health.reschedules, health.notifications to authenticated;
grant insert (name, specialization, email, phone, available),
      update (name, specialization, email, phone, available), delete on health.doctors to authenticated;
grant delete on health.appointments to authenticated;
grant update (read) on health.notifications to authenticated;

create function health.limit_doctors() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from health.doctors where owner_id = new.owner_id) >= 50 then
    raise exception 'This demo holds up to 50 doctors.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger limit_doctors before insert on health.doctors
  for each row execute function health.limit_doctors();

create function health.check_slot(p_date date, p_time time) returns void
language plpgsql set search_path = '' as $$
begin
  if p_date is null or p_time is null or p_date < current_date or p_date > current_date + 180 then
    raise exception 'Choose a date from today up to 6 months ahead.' using errcode = 'P0001';
  end if;
  if p_time < '09:00' or p_time > '16:30' or extract(minute from p_time) not in (0, 30)
     or extract(second from p_time) <> 0 then
    raise exception 'Choose a half-hour slot between 09:00 and 16:30.' using errcode = 'P0001';
  end if;
end $$;

create function health.start_demo(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  insert into health.patients (owner_id, name, is_visitor) values (v_me, btrim(p_name), true)
    on conflict do nothing;
  if not found then return; end if;
  insert into health.patients (owner_id, name) values
    (v_me, 'Sample Patient A'), (v_me, 'Sample Patient B');
  insert into health.doctors (owner_id, name, specialization, email, phone, available) values
    (v_me, 'Dr. Sample Amin', 'General medicine', 'amin@clinic.example', '000-0001', true),
    (v_me, 'Dr. Sample Baig', 'Cardiology', 'baig@clinic.example', '000-0002', true),
    (v_me, 'Dr. Sample Chaudhry', 'Dermatology', 'chaudhry@clinic.example', '000-0003', true),
    (v_me, 'Dr. Sample Dar', 'Paediatrics', 'dar@clinic.example', '000-0004', false);
  insert into health.appointments (owner_id, patient_id, doctor_id, type, location, date, time)
    select v_me, p.id, d.id, x.type, x.location, current_date + x.days, x.at
    from (values
      (btrim(p_name), 'Dr. Sample Amin', 'General Checkup', 'Main Hospital', 0, time '16:30'),
      ('Sample Patient A', 'Dr. Sample Baig', 'Follow-up', 'North Clinic', 1, time '10:00'),
      ('Sample Patient B', 'Dr. Sample Chaudhry', 'Consultation', 'Main Hospital', 2, time '11:30')
    ) x (patient, doctor, type, location, days, at)
    join health.doctors d on d.owner_id = v_me and d.name = x.doctor
    join health.patients p on p.owner_id = v_me and p.name = x.patient
      and p.is_visitor = (x.days = 0);
  insert into health.notifications (owner_id, type, message)
    values (v_me, 'welcome', 'Welcome. This is a private demo clinic with made-up people.');
end $$;

create function health.book(p_doctor bigint, p_type text, p_location text, p_date date, p_time time) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_patient bigint; v_doctor text; v_id bigint;
begin
  select id into v_patient from health.patients where owner_id = auth.uid() and is_visitor;
  if v_patient is null then raise exception 'Start the demo first.' using errcode = '42501'; end if;
  perform health.check_slot(p_date, p_time);
  if (select count(*) from health.appointments where owner_id = auth.uid()) >= 50 then
    raise exception 'This demo holds up to 50 appointments.' using errcode = 'P0001';
  end if;
  select name into v_doctor from health.doctors where id = p_doctor and owner_id = auth.uid() and available;
  if v_doctor is null then raise exception 'This doctor is not available.' using errcode = 'P0001'; end if;
  insert into health.appointments (owner_id, patient_id, doctor_id, type, location, date, time)
    values (auth.uid(), v_patient, p_doctor, p_type, p_location, p_date, p_time) returning id into v_id;
  insert into health.notifications (owner_id, type, message)
    values (auth.uid(), 'booking', format('Booked with %s on %s at %s.', v_doctor, p_date, to_char(p_time, 'HH24:MI')));
  return v_id;
exception when unique_violation then
  raise exception 'That time is already taken. Choose another slot.' using errcode = 'P0001';
end $$;

create function health.reschedule(p_id bigint, p_date date, p_time time) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old health.appointments;
begin
  select * into v_old from health.appointments where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'Appointment not found.' using errcode = 'P0001'; end if;
  if v_old.status = 'checked_in' then
    raise exception 'You have already checked in, so this can no longer be moved.' using errcode = 'P0001';
  end if;
  perform health.check_slot(p_date, p_time);
  if (select count(*) from health.reschedules where appointment_id = p_id) >= 20 then
    raise exception 'This appointment has been moved too many times.' using errcode = 'P0001';
  end if;
  update health.appointments set date = p_date, time = p_time, status = 'rescheduled' where id = p_id;
  insert into health.reschedules (appointment_id, owner_id, old_date, old_time, new_date, new_time)
    values (p_id, auth.uid(), v_old.date, v_old.time, p_date, p_time);
  insert into health.notifications (owner_id, type, message)
    values (auth.uid(), 'reschedule', format('Moved from %s %s to %s %s.', v_old.date,
      to_char(v_old.time, 'HH24:MI'), p_date, to_char(p_time, 'HH24:MI')));
exception when unique_violation then
  raise exception 'That time is already taken. Choose another slot.' using errcode = 'P0001';
end $$;

create function health.check_in(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_row health.appointments;
begin
  select * into v_row from health.appointments where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'Appointment not found.' using errcode = 'P0001'; end if;
  if v_row.status = 'checked_in' then raise exception 'You are already checked in.' using errcode = 'P0001'; end if;
  -- One day of tolerance, because the server works in UTC.
  if abs(v_row.date - current_date) > 1 then
    raise exception 'You can check in on the day of the appointment.' using errcode = 'P0001';
  end if;
  update health.appointments set status = 'checked_in' where id = p_id;
  insert into health.notifications (owner_id, type, message) values (auth.uid(), 'check_in', 'You are checked in.');
end $$;

revoke execute on all functions in schema health from public, anon, authenticated;
grant execute on function health.start_demo(text), health.book(bigint, text, text, date, time),
  health.reschedule(bigint, date, time), health.check_in(bigint) to authenticated;
