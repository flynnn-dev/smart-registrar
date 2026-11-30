-- One appointment can belong to only one request. Extra selected documents
-- are stored on that request.

create table if not exists public.request_documents (
  request_id uuid not null references public.document_requests (id) on delete cascade,
  document_type_id uuid not null references public.document_types (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (request_id, document_type_id)
);

alter table public.request_documents enable row level security;
alter table public.request_documents force row level security;

grant select on table public.request_documents to authenticated, service_role;

drop policy if exists "students_read_own_request_documents" on public.request_documents;
create policy "students_read_own_request_documents"
  on public.request_documents
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.document_requests
      where document_requests.id = request_documents.request_id
        and document_requests.student_id = (select auth.uid())
    )
  );

drop policy if exists "staff_read_request_documents" on public.request_documents;
create policy "staff_read_request_documents"
  on public.request_documents
  for select
  to authenticated
  using ((select private.is_staff()));

create or replace function public.attach_student_request_documents(
  p_appointment_id uuid,
  p_document_type_ids uuid[],
  p_purpose text,
  p_remarks text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
  purpose text := nullif(btrim(p_purpose), '');
  notes text := nullif(btrim(p_remarks), '');
  v_request_id uuid;
  doc_id uuid;
begin
  if actor is null or private.current_user_role() is distinct from 'student' then
    raise exception 'Only students can submit document requests.';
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

  select id
  into v_request_id
  from public.document_requests
  where appointment_id = p_appointment_id
    and student_id = actor
  order by created_at
  limit 1;

  if v_request_id is null then
    raise exception 'Select an appointment schedule.';
  end if;

  foreach doc_id in array coalesce(p_document_type_ids, '{}'::uuid[])
  loop
    if exists (
      select 1
      from public.document_requests
      where id = v_request_id
        and document_type_id = doc_id
    ) or exists (
      select 1
      from public.request_documents
      where request_documents.request_id = v_request_id
        and request_documents.document_type_id = doc_id
    ) then
      continue;
    end if;

    if not exists (
      select 1
      from public.document_types
      where id = doc_id
        and is_active
    ) then
      raise exception 'Select a valid document type.';
    end if;

    insert into public.request_documents (request_id, document_type_id)
    values (v_request_id, doc_id);
  end loop;

  return v_request_id;
end;
$$;

revoke all on function public.attach_student_request_documents(uuid, uuid[], text, text)
  from public, anon;
grant execute on function public.attach_student_request_documents(uuid, uuid[], text, text)
  to authenticated, service_role;
