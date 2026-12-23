-- Sample visits follow the visitor's calendar day, and limits hold under parallel requests.
drop function health.start_demo(text);
create function health.start_demo(p_name text, p_today date) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
  -- The visitor's own calendar day, at most one day away from the server's.
  v_today date := least(greatest(coalesce(p_today, current_date), current_date - 1), current_date + 1);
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
    select v_me, p.id, d.id, x.type, x.location, v_today + x.days, x.at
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
revoke execute on function health.start_demo(text, date) from public, anon;
grant execute on function health.start_demo(text, date) to authenticated;

create or replace function health.book(p_doctor bigint, p_type text, p_location text, p_date date, p_time time) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_patient bigint; v_doctor text; v_id bigint;
begin
  select id into v_patient from health.patients where owner_id = auth.uid() and is_visitor;
  if v_patient is null then raise exception 'Start the demo first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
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

create or replace function health.limit_doctors() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 0));
  if (select count(*) from health.doctors where owner_id = new.owner_id) >= 50 then
    raise exception 'This demo holds up to 50 doctors.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Keep only the newest 100 notifications of each visitor.
create function health.trim_notifications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from health.notifications where owner_id = new.owner_id and id <=
    (select id from health.notifications where owner_id = new.owner_id order by id desc offset 100 limit 1);
  return null;
end $$;
revoke execute on function health.trim_notifications() from public, anon, authenticated;
create trigger trim_notifications after insert on health.notifications
  for each row execute function health.trim_notifications();

-- Demo visitors are deleted after a day, with their data. Only anonymous accounts, never real ones.
-- The project is shared by several demos, so each repo schedules the same job under the same name.
create extension if not exists pg_cron;
select cron.schedule('delete-demo-visitors', '17 * * * *',
  $$delete from auth.users where is_anonymous and created_at < now() - interval '24 hours'$$);
