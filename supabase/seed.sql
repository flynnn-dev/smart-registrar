-- Fictional development seed data only. Never use real personal information.

insert into public.document_types (name, description, processing_days, is_active)
values
  (
    'Transcript of Records',
    'Official academic record of completed courses and grades.',
    7,
    true
  ),
  (
    'Certificate of Enrollment',
    'Confirms that the student is currently enrolled for the term.',
    2,
    true
  ),
  (
    'Certificate of Grades',
    'Summary of grades for a requested academic period.',
    5,
    true
  ),
  (
    'Good Moral Certificate',
    'Certification of student conduct for scholarship or transfer use.',
    3,
    true
  ),
  (
    'Diploma Request',
    'Request to process or release a diploma after clearance.',
    10,
    true
  ),
  (
    'Other Registrar Document',
    'Other registrar-issued certification not listed above.',
    4,
    true
  )
on conflict (name) do update
set
  description = excluded.description,
  processing_days = excluded.processing_days,
  is_active = excluded.is_active;

insert into public.operating_hours (
  day_of_week,
  start_time,
  end_time,
  slot_minutes,
  max_per_slot,
  is_active
)
values
  (1, '08:00', '17:00', 30, 8, true),
  (2, '08:00', '17:00', 30, 8, true),
  (3, '08:00', '17:00', 30, 8, true),
  (4, '08:00', '17:00', 30, 8, true),
  (5, '08:00', '17:00', 30, 8, true)
on conflict (day_of_week) do update
set
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  slot_minutes = excluded.slot_minutes,
  max_per_slot = excluded.max_per_slot,
  is_active = excluded.is_active;

insert into public.system_settings (key, value)
values
  ('school_name', '"Smart Registrar University"'::jsonb),
  ('office_name', '"Registrar Office"'::jsonb),
  ('contact_email', '"registrar@sru.edu"'::jsonb),
  ('contact_location', '"Main Building, Ground Floor"'::jsonb),
  ('closed_dates', '[]'::jsonb),
  ('max_appointments_per_slot', '8'::jsonb),
  ('queue_letter', '"A"'::jsonb),
  ('estimated_minutes_per_queue', '5'::jsonb)
on conflict (key) do update
set value = excluded.value;

-- Demo logins. Signup stays student-only; these rows are for local resets.
-- user@gmail.com / user123 is a student. admin@gmail.com / admin123 is an admin.
do $$
declare
  demo record;
  demo_id uuid;
begin
  for demo in
    select *
    from (
      values
        (
          '22222222-2222-4222-8222-222222222222'::uuid,
          'user@gmail.com',
          'user123',
          'student',
          'Demo Student',
          '2026-00001'
        ),
        (
          '11111111-1111-4111-8111-111111111111'::uuid,
          'admin@gmail.com',
          'admin123',
          'admin',
          'Registrar Admin',
          null::text
        )
    ) as account(id, email, password, role, full_name, student_id)
  loop
    select id
    into demo_id
    from auth.users
    where lower(email) = demo.email;

    if demo_id is null then
      insert into auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      )
      values (
        '00000000-0000-0000-0000-000000000000',
        demo.id,
        'authenticated',
        'authenticated',
        demo.email,
        extensions.crypt(demo.password, extensions.gen_salt('bf')),
        now(),
        jsonb_build_object(
          'provider', 'email',
          'providers', jsonb_build_array('email'),
          'role', demo.role
        ),
        jsonb_build_object('full_name', demo.full_name, 'student_id', demo.student_id),
        now(),
        now(),
        '',
        '',
        '',
        ''
      );
      demo_id := demo.id;
    else
      update auth.users
      set
        encrypted_password = extensions.crypt(demo.password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
          'provider', 'email',
          'role', demo.role
        ),
        updated_at = now()
      where id = demo_id;
    end if;

    if not exists (
      select 1
      from auth.identities
      where user_id = demo_id
        and provider = 'email'
    ) then
      insert into auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
      )
      values (
        demo_id,
        demo_id,
        jsonb_build_object(
          'sub', demo_id::text,
          'email', demo.email,
          'email_verified', true
        ),
        'email',
        demo_id::text,
        now(),
        now(),
        now()
      );
    end if;

    update public.profiles
    set
      role = demo.role::public.app_role,
      full_name = demo.full_name,
      student_id = coalesce(demo.student_id, student_id)
    where id = demo_id;
  end loop;
end;
$$;
