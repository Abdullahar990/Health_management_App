-- Times that have passed are refused here too, not only in the app.
-- A slot is a day and a time on the visitor's own clock, so the app sends that clock's distance from UTC
-- (minutes, as JavaScript's getTimezoneOffset gives it: -300 in Lahore) and the database adds its own time.
-- Pages opened before this change send no offset and are asked to reload.
drop function health.book(bigint, text, text, date, time);
drop function health.reschedule(bigint, date, time);
drop function health.check_slot(date, time);

create function health.check_slot(p_date date, p_time time, p_offset int, p_now timestamptz default now()) returns void
language plpgsql set search_path = '' as $$
declare v_local timestamp := (p_now at time zone 'UTC') - make_interval(mins => p_offset);
begin
  -- Clocks on earth run from UTC+14 to UTC-12.
  if p_offset is null or p_offset not between -840 and 720 then
    raise exception 'Reload the page and try again.' using errcode = 'P0001';
  end if;
  if p_date is null or p_time is null or p_date < v_local::date or p_date > v_local::date + 180 then
    raise exception 'Choose a date from today up to 6 months ahead.' using errcode = 'P0001';
  end if;
  if p_time < '09:00' or p_time > '16:30' or extract(minute from p_time) not in (0, 30)
     or extract(second from p_time) <> 0 then
    raise exception 'Choose a half-hour slot between 09:00 and 16:30.' using errcode = 'P0001';
  end if;
  if p_date + p_time <= v_local then
    raise exception 'That time has passed. Choose another one.' using errcode = 'P0001';
  end if;
end $$;

create function health.book(p_doctor bigint, p_type text, p_location text, p_date date, p_time time, p_offset int default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_patient bigint; v_doctor text; v_id bigint;
begin
  select id into v_patient from health.patients where owner_id = auth.uid() and is_visitor;
  if v_patient is null then raise exception 'Start the demo first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  perform health.check_slot(p_date, p_time, p_offset);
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

create function health.reschedule(p_id bigint, p_date date, p_time time, p_offset int default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_old health.appointments;
begin
  select * into v_old from health.appointments where id = p_id and owner_id = auth.uid() for update;
  if not found then raise exception 'Appointment not found.' using errcode = 'P0001'; end if;
  if v_old.status = 'checked_in' then
    raise exception 'You have already checked in, so this can no longer be moved.' using errcode = 'P0001';
  end if;
  perform health.check_slot(p_date, p_time, p_offset);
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

revoke execute on function health.check_slot(date, time, int, timestamptz) from public, anon, authenticated;
revoke execute on function health.book(bigint, text, text, date, time, int), health.reschedule(bigint, date, time, int)
  from public, anon;
grant execute on function health.book(bigint, text, text, date, time, int), health.reschedule(bigint, date, time, int)
  to authenticated;
