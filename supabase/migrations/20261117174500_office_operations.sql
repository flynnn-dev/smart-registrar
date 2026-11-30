-- Office calendar, student-visible corrections, and staff-only notes.
-- Booking already reads operating_hours. Closed dates live in system_settings
-- so staff can maintain them without a new public table.

alter table public.document_requests
  add column correction_note text;

create table public.request_staff_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.document_requests (id) on delete cascade,
  history_id uuid references public.request_status_history (id) on delete cascade,
  note text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint request_staff_notes_not_blank check (length(btrim(note)) > 0)
);

create index request_staff_notes_request_id_idx
  on public.request_staff_notes (request_id, created_at);

alter table public.request_staff_notes enable row level security;
alter table public.request_staff_notes force row level security;

grant select on table public.request_staff_notes to authenticated, service_role;

create policy "staff_read_request_staff_notes"
  on public.request_staff_notes
  for select
  to authenticated
  using ((select private.is_staff()));

insert into public.system_settings (key, value)
values
  ('closed_dates', '[]'::jsonb),
  ('office_name', '"Registrar Office"'::jsonb),
  ('contact_email', '"registrar@sru.edu"'::jsonb),
  ('contact_location', '"Main Building, Ground Floor"'::jsonb)
on conflict (key) do nothing;

create or replace function private.closed_date_list()
returns date[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    array(
      select entry::date
      from jsonb_array_elements_text(
        coalesce(
          (
            select setting.value
            from public.system_settings setting
            where setting.key = 'closed_dates'
              and jsonb_typeof(setting.value) = 'array'
          ),
          '[]'::jsonb
        )
      ) as entry
      where entry ~ '^\d{4}-\d{2}-\d{2}$'
    ),
    '{}'::date[]
  );
$$;

revoke all on function private.closed_date_list() from public, anon, authenticated;

create or replace function private.setting_text(p_key text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nullif(btrim(setting.value #>> '{}'), '')
  from public.system_settings setting
  where setting.key = p_key
    and jsonb_typeof(setting.value) = 'string';
$$;

revoke all on function private.setting_text(text) from public, anon, authenticated;

create or replace function public.office_identity()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'schoolName', coalesce(private.setting_text('school_name'), 'Smart Registrar University'),
    'officeName', coalesce(private.setting_text('office_name'), 'Registrar Office'),
    'email', coalesce(private.setting_text('contact_email'), 'registrar@sru.edu'),
    'location', coalesce(private.setting_text('contact_location'), 'Main Building, Ground Floor')
  );
$$;

revoke all on function public.office_identity() from public, anon;
grant execute on function public.office_identity() to anon, authenticated, service_role;

create or replace function public.list_closed_dates()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    array_agg(to_char(closed_day, 'YYYY-MM-DD') order by closed_day),
    '{}'::text[]
  )
  from unnest(private.closed_date_list()) as closed_day;
$$;

revoke all on function public.list_closed_dates() from public, anon;
grant execute on function public.list_closed_dates() to anon, authenticated, service_role;

create or replace function public.save_office_profile(
  p_school_name text,
  p_office_name text,
  p_email text,
  p_location text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  school text := nullif(btrim(p_school_name), '');
  office text := nullif(btrim(p_office_name), '');
  email text := nullif(btrim(p_email), '');
  location text := nullif(btrim(p_location), '');
begin
  if actor is null or not private.is_staff() then
    raise exception 'Staff access required.';
  end if;

  if school is null or char_length(school) < 2 or char_length(school) > 80 then
    raise exception 'Enter a school name between 2 and 80 characters.';
  end if;

  if office is null or char_length(office) < 2 or char_length(office) > 80 then
    raise exception 'Enter an office name between 2 and 80 characters.';
  end if;

  if email is null or email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(email) > 120 then
    raise exception 'Enter a valid office email.';
  end if;

  if location is null or char_length(location) < 2 or char_length(location) > 120 then
    raise exception 'Enter an office location between 2 and 120 characters.';
  end if;

  insert into public.system_settings (key, value, updated_by)
  values
    ('school_name', to_jsonb(school), actor),
    ('office_name', to_jsonb(office), actor),
    ('contact_email', to_jsonb(email), actor),
    ('contact_location', to_jsonb(location), actor)
  on conflict (key) do update
  set
    value = excluded.value,
    updated_by = excluded.updated_by;
end;
$$;

revoke all on function public.save_office_profile(text, text, text, text) from public, anon;
grant execute on function public.save_office_profile(text, text, text, text)
  to authenticated, service_role;

create or replace function public.save_operating_hours(p_days jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  entry jsonb;
  day_num smallint;
  opens time;
  closes time;
  slot_length integer;
  capacity integer;
  active boolean;
  seen boolean[] := array[false, false, false, false, false, false, false];
begin
  if (select auth.uid()) is null or not private.is_staff() then
    raise exception 'Staff access required.';
  end if;

  if jsonb_typeof(p_days) is distinct from 'array' or jsonb_array_length(p_days) <> 7 then
    raise exception 'Enter hours for every day of the week.';
  end if;

  for entry in
    select value from jsonb_array_elements(p_days)
  loop
    day_num := (entry ->> 'dayOfWeek')::smallint;
    if day_num is null or day_num < 0 or day_num > 6 or seen[day_num + 1] then
      raise exception 'Each weekday must appear once.';
    end if;

    seen[day_num + 1] := true;
    active := coalesce((entry ->> 'isActive')::boolean, false);
    opens := (entry ->> 'startTime')::time;
    closes := (entry ->> 'endTime')::time;
    slot_length := (entry ->> 'slotMinutes')::integer;
    capacity := (entry ->> 'maxPerSlot')::integer;

    if opens is null or closes is null then
      raise exception 'Enter an opening and closing time.';
    end if;

    if active and closes <= opens then
      raise exception 'Closing time must be after opening time.';
    end if;

    if slot_length is null or slot_length < 10 or slot_length > 120 then
      raise exception 'Slot length must be between 10 and 120 minutes.';
    end if;

    if capacity is null or capacity < 1 or capacity > 50 then
      raise exception 'Each slot can hold between 1 and 50 students.';
    end if;

    insert into public.operating_hours (
      day_of_week,
      start_time,
      end_time,
      slot_minutes,
      max_per_slot,
      is_active
    )
    values (day_num, opens, closes, slot_length, capacity, active)
    on conflict (day_of_week) do update
    set
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      slot_minutes = excluded.slot_minutes,
      max_per_slot = excluded.max_per_slot,
      is_active = excluded.is_active;
  end loop;
end;
$$;

revoke all on function public.save_operating_hours(jsonb) from public, anon;
grant execute on function public.save_operating_hours(jsonb)
  to authenticated, service_role;

create or replace function public.save_closed_dates(p_dates date[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  clean date[];
begin
  if actor is null or not private.is_staff() then
    raise exception 'Staff access required.';
  end if;

  select coalesce(array_agg(day order by day), '{}'::date[])
  into clean
  from (
    select distinct unnest(coalesce(p_dates, '{}'::date[])) as day
  ) days
  where day is not null;

  if cardinality(clean) > 60 then
    raise exception 'Keep the closed-date list to 60 dates or fewer.';
  end if;

  insert into public.system_settings (key, value, updated_by)
  values (
    'closed_dates',
    coalesce(
      (
        select jsonb_agg(to_char(day, 'YYYY-MM-DD') order by day)
        from unnest(clean) as day
      ),
      '[]'::jsonb
    ),
    actor
  )
  on conflict (key) do update
  set
    value = excluded.value,
    updated_by = excluded.updated_by;
end;
$$;

revoke all on function public.save_closed_dates(date[]) from public, anon;
grant execute on function public.save_closed_dates(date[])
  to authenticated, service_role;

create or replace function public.list_available_appointment_slots(
  p_from date default null,
  p_to date default null
)
returns table (
  appointment_date date,
  appointment_time time,
  capacity integer,
  booked integer,
  remaining integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (timezone('Asia/Manila', now()))::date;
  v_now time := (timezone('Asia/Manila', now()))::time;
  v_from date;
  v_to date;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_from := greatest(coalesce(p_from, v_today), v_today);
  v_to := coalesce(p_to, v_from + 13);

  if v_to < v_from then
    raise exception 'Invalid date range';
  end if;

  if v_to > v_from + 20 then
    v_to := v_from + 20;
  end if;

  return query
  with days as (
    select gs::date as day
    from generate_series(v_from, v_to, interval '1 day') as gs
  ),
  slots as (
    select
      d.day as slot_date,
      gs.slot_ts::time as slot_time,
      oh.max_per_slot as slot_capacity
    from days d
    join public.operating_hours oh
      on oh.day_of_week = extract(dow from d.day)::smallint
     and oh.is_active
    cross join lateral generate_series(
      d.day + oh.start_time,
      d.day + oh.end_time - make_interval(mins => oh.slot_minutes),
      make_interval(mins => oh.slot_minutes)
    ) as gs(slot_ts)
    where (
        d.day > v_today
        or (d.day = v_today and gs.slot_ts::time > v_now)
      )
      and d.day <> all (private.closed_date_list())
  )
  select
    s.slot_date,
    s.slot_time,
    s.slot_capacity,
    count(a.id)::integer,
    greatest(s.slot_capacity - count(a.id)::integer, 0)
  from slots s
  left join public.appointments a
    on a.appointment_date = s.slot_date
   and a.appointment_time = s.slot_time
   and a.status in ('scheduled', 'checked_in')
  where not exists (
    select 1
    from public.appointments mine
    where mine.student_id = (select auth.uid())
      and mine.appointment_date = s.slot_date
      and mine.appointment_time = s.slot_time
      and mine.status in ('scheduled', 'checked_in')
  )
  group by s.slot_date, s.slot_time, s.slot_capacity
  order by s.slot_date, s.slot_time;
end;
$$;

create or replace function public.create_student_document_request(
  p_document_type_id uuid,
  p_purpose text,
  p_appointment_date date,
  p_appointment_time time,
  p_remarks text default null
)
returns table (
  request_id uuid,
  request_number text,
  queue_number text,
  status public.request_status,
  document_name text,
  appointment_date date,
  appointment_time time
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := (select auth.uid());
  v_purpose text := nullif(btrim(p_purpose), '');
  v_remarks text := nullif(btrim(p_remarks), '');
  v_doc public.document_types%rowtype;
  v_appt uuid;
  v_req public.document_requests%rowtype;
  v_queue text;
  v_today date := (timezone('Asia/Manila', now()))::date;
  v_now time := (timezone('Asia/Manila', now()))::time;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  if private.current_user_role() is distinct from 'student' then
    raise exception 'Only students can submit document requests.';
  end if;

  if v_purpose is null or char_length(v_purpose) < 10 then
    raise exception 'Enter a purpose of at least 10 characters.';
  end if;

  if char_length(v_purpose) > 500 then
    raise exception 'Purpose is too long.';
  end if;

  if v_remarks is not null and char_length(v_remarks) > 500 then
    raise exception 'Notes are too long.';
  end if;

  select *
  into v_doc
  from public.document_types
  where id = p_document_type_id
    and is_active;

  if not found then
    raise exception 'Select a valid document type.';
  end if;

  if p_appointment_date is null or p_appointment_time is null then
    raise exception 'Select an appointment schedule.';
  end if;

  if p_appointment_date < v_today
     or (p_appointment_date = v_today and p_appointment_time <= v_now) then
    raise exception 'Select a future appointment schedule.';
  end if;

  if p_appointment_date = any (private.closed_date_list()) then
    raise exception 'The registrar is closed on that date.';
  end if;

  if not exists (
    select 1
    from public.operating_hours oh
    where oh.is_active
      and oh.day_of_week = extract(dow from p_appointment_date)::smallint
      and p_appointment_time >= oh.start_time
      and p_appointment_time < oh.end_time
      and mod(
        extract(epoch from (p_appointment_time - oh.start_time))::integer,
        oh.slot_minutes * 60
      ) = 0
  ) then
    raise exception 'That appointment slot is not offered.';
  end if;

  insert into public.appointments (
    student_id,
    appointment_date,
    appointment_time,
    status
  )
  values (
    v_user,
    p_appointment_date,
    p_appointment_time,
    'scheduled'
  )
  returning id into v_appt;

  insert into public.document_requests (
    student_id,
    document_type_id,
    appointment_id,
    purpose,
    remarks,
    status
  )
  values (
    v_user,
    v_doc.id,
    v_appt,
    v_purpose,
    v_remarks,
    'submitted'
  )
  returning * into v_req;

  select q.queue_number
  into v_queue
  from public.queue_entries q
  where q.request_id = v_req.id
  order by q.created_at desc
  limit 1;

  return query
  select
    v_req.id,
    v_req.request_number,
    v_queue,
    v_req.status,
    v_doc.name,
    p_appointment_date,
    p_appointment_time;
exception
  when unique_violation then
    raise exception 'You already have an appointment in that slot.';
end;
$$;

create or replace function private.enforce_appointment_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cap integer;
  taken integer;
begin
  if new.status not in ('scheduled', 'checked_in') then
    return new;
  end if;

  if new.appointment_date = any (private.closed_date_list()) then
    raise exception 'The registrar is closed on that date.';
  end if;

  if not exists (
    select 1
    from public.operating_hours oh
    where oh.is_active
      and oh.day_of_week = extract(dow from new.appointment_date)::smallint
      and new.appointment_time >= oh.start_time
      and new.appointment_time < oh.end_time
  ) then
    raise exception 'That appointment slot is not offered.';
  end if;

  select oh.max_per_slot
  into cap
  from public.operating_hours oh
  where oh.day_of_week = extract(dow from new.appointment_date)::smallint
    and oh.is_active
  limit 1;

  cap := coalesce(cap, 8);

  select count(*)
  into taken
  from public.appointments
  where appointment_date = new.appointment_date
    and appointment_time = new.appointment_time
    and status in ('scheduled', 'checked_in')
    and id is distinct from new.id;

  if taken >= cap then
    raise exception 'This appointment slot is no longer available.';
  end if;

  return new;
end;
$$;

create or replace function private.protect_request_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.id := old.id;
  new.request_number := old.request_number;
  new.student_id := old.student_id;
  new.document_type_id := old.document_type_id;
  new.appointment_id := old.appointment_id;
  new.submitted_at := old.submitted_at;
  new.created_at := old.created_at;

  if (select auth.uid()) is null or private.is_staff() then
    new.purpose := old.purpose;
    return new;
  end if;

  if old.status = 'rejected'
     and new.status = 'submitted'
     and (select auth.uid()) = old.student_id then
    return new;
  end if;

  new.purpose := old.purpose;
  new.remarks := old.remarks;
  new.correction_note := old.correction_note;
  new.status := old.status;
  return new;
end;
$$;

create or replace function private.audit_document_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  copy_title text;
  copy_message text;
  copy_type public.notification_type;
  queue_day date;
  status_note text := nullif(current_setting('app.status_note', true), '');
  note_internal boolean := current_setting('app.status_internal', true) = 'true';
  history_id uuid;
begin
  if tg_op = 'INSERT' then
    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by, remarks
    ) values (
      new.id, null, new.status, actor, new.remarks
    );

    insert into public.transaction_records (
      request_id, student_id, action, performed_by, remarks
    ) values (
      new.id, new.student_id, 'request_created', actor, new.purpose
    );

    select title, message, type
    into copy_title, copy_message, copy_type
    from private.request_notification_copy(new.status);

    insert into public.notifications (
      user_id, request_id, title, message, type
    ) values (
      new.student_id,
      new.id,
      coalesce(copy_title, 'Request update'),
      coalesce(copy_message, 'Your request was updated.'),
      coalesce(copy_type, 'request_update')
    );

    select a.appointment_date
    into queue_day
    from public.appointments a
    where a.id = new.appointment_id;

    insert into public.queue_entries (request_id, queue_date, status)
    values (new.id, coalesce(queue_day, (timezone('Asia/Manila', now()))::date), 'waiting');

    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.request_status_history (
      request_id, old_status, new_status, changed_by, remarks
    ) values (
      new.id,
      old.status,
      new.status,
      actor,
      case when note_internal then null else status_note end
    )
    returning id into history_id;

    if note_internal and status_note is not null then
      insert into public.request_staff_notes (
        request_id, history_id, note, created_by
      ) values (
        new.id, history_id, status_note, actor
      );
    end if;

    insert into public.transaction_records (
      request_id, student_id, action, performed_by, remarks
    ) values (
      new.id,
      new.student_id,
      'status_changed',
      actor,
      'Status changed from ' || old.status::text || ' to ' || new.status::text
    );

    select title, message, type
    into copy_title, copy_message, copy_type
    from private.request_notification_copy(new.status);

    insert into public.notifications (
      user_id, request_id, title, message, type
    ) values (
      new.student_id,
      new.id,
      coalesce(copy_title, 'Request update'),
      case
        when new.status = 'rejected' and status_note is not null
          then status_note
        else coalesce(copy_message, 'Your request was updated.')
      end,
      coalesce(copy_type, 'request_update')
    );
  end if;

  perform set_config('app.status_note', '', true);
  perform set_config('app.status_internal', '', true);

  return new;
end;
$$;

create or replace function public.staff_update_request_status(
  p_request_id uuid,
  p_status public.request_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  current_row public.document_requests%rowtype;
  note text := nullif(btrim(p_note), '');
begin
  if actor is null or not private.is_staff() then
    raise exception 'Staff access required.';
  end if;

  if note is not null and char_length(note) > 500 then
    raise exception 'Remarks must be 500 characters or fewer.';
  end if;

  select *
  into current_row
  from public.document_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'We could not find that request.';
  end if;

  if current_row.status = p_status then
    return;
  end if;

  if not private.is_valid_request_transition(current_row.status, p_status) then
    raise exception 'Invalid request status transition from % to %', current_row.status, p_status;
  end if;

  if p_status = 'rejected' and note is null then
    raise exception 'Add a short note so the student knows what to correct.';
  end if;

  perform set_config('app.status_note', coalesce(note, ''), true);
  perform set_config(
    'app.status_internal',
    case when p_status = 'rejected' then 'false' else 'true' end,
    true
  );

  update public.document_requests
  set
    status = p_status,
    correction_note = case
      when p_status = 'rejected' then note
      else null
    end
  where id = current_row.id;
end;
$$;

revoke all on function public.staff_update_request_status(uuid, public.request_status, text)
  from public, anon;
grant execute on function public.staff_update_request_status(uuid, public.request_status, text)
  to authenticated, service_role;

create or replace function public.resubmit_student_request(
  p_request_id uuid,
  p_purpose text,
  p_remarks text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  purpose text := nullif(btrim(p_purpose), '');
  notes text := nullif(btrim(p_remarks), '');
  updated_id uuid;
begin
  if actor is null or private.current_user_role() is distinct from 'student' then
    raise exception 'Only students can update a request.';
  end if;

  if purpose is null or char_length(purpose) < 10 then
    raise exception 'Enter a purpose of at least 10 characters.';
  end if;

  if char_length(purpose) > 500 then
    raise exception 'Purpose is too long.';
  end if;

  if notes is not null and char_length(notes) > 500 then
    raise exception 'Notes are too long.';
  end if;

  perform set_config('app.status_note', coalesce(notes, 'Updated and resubmitted'), true);
  perform set_config('app.status_internal', 'false', true);

  update public.document_requests
  set
    purpose = purpose,
    remarks = notes,
    correction_note = null,
    status = 'submitted'
  where id = p_request_id
    and student_id = actor
    and status = 'rejected'
  returning id into updated_id;

  if updated_id is null then
    raise exception 'This request cannot be resubmitted.';
  end if;
end;
$$;

revoke all on function public.resubmit_student_request(uuid, text, text) from public, anon;
grant execute on function public.resubmit_student_request(uuid, text, text)
  to authenticated, service_role;
