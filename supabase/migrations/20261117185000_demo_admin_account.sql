-- Demo admin for local and hosted resets. Public signup still creates students.
-- The password is a project demo credential, not an account for a public site.

create or replace function private.protect_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Seed and SQL-editor sessions have no auth.uid(). A signed-in user who
  -- is not an admin still cannot change id, role, or email.
  if (select auth.uid()) is not null and not private.is_admin() then
    new.id := old.id;
    new.role := old.role;
    new.email := old.email;
  end if;

  return new;
end;
$$;

do $$
declare
  admin_id uuid := '11111111-1111-4111-8111-111111111111';
  existing_id uuid;
begin
  select id
  into existing_id
  from auth.users
  where email = 'admin@gmail.com';

  if existing_id is null then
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
      admin_id,
      'authenticated',
      'authenticated',
      'admin@gmail.com',
      extensions.crypt('admin123', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
      '{"full_name":"Registrar Admin"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  else
    admin_id := existing_id;
  end if;

  if not exists (
    select 1
    from auth.identities
    where user_id = admin_id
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
      admin_id,
      admin_id,
      jsonb_build_object(
        'sub', admin_id::text,
        'email', 'admin@gmail.com',
        'email_verified', true
      ),
      'email',
      admin_id::text,
      now(),
      now(),
      now()
    );
  end if;
end;
$$;

update public.profiles
set
  role = 'admin',
  full_name = 'Registrar Admin'
where email = 'admin@gmail.com';
