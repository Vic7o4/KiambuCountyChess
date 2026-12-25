create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  registration_type text not null check (registration_type in ('individual', 'group')),
  group_id uuid,
  player_name text not null check (length(trim(player_name)) > 0),
  email text not null check (length(trim(email)) > 0),
  age integer not null check (age between 1 and 120),
  club_school text not null check (length(trim(club_school)) > 0),
  payment_method text not null check (payment_method in ('mpesa', 'cash', 'paypal', 'bank_transfer')),
  payment_code text,
  payment_verified boolean not null default false,
  total_amount numeric not null check (total_amount >= 0),
  created_at timestamptz not null default now(),
  check ((registration_type = 'group') = (group_id is not null))
);

create unique index registrations_unique_participant_per_event
  on public.registrations (event_id, lower(trim(player_name)), lower(trim(email)));

create index registrations_event_id_idx on public.registrations (event_id);

alter table public.registrations enable row level security;

create policy "Admins can view registrations"
  on public.registrations for select to authenticated
  using (public.is_admin_user());

create policy "Admins can update registrations"
  on public.registrations for update to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

grant select, update on public.registrations to authenticated;

create or replace function public.submit_event_registrations(
  p_event_id uuid,
  p_registration_type text,
  p_group_id uuid,
  p_payment_method text,
  p_payment_code text,
  p_players jsonb
)
returns table (inserted_count integer, skipped_duplicates integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entry_fee numeric;
  v_input_count integer;
  v_inserted_count integer;
begin
  if p_registration_type is null
    or p_payment_method is null
    or p_players is null
    or p_registration_type not in ('individual', 'group')
    or (p_registration_type = 'group' and p_group_id is null)
    or (p_registration_type = 'individual' and p_group_id is not null)
    or p_payment_method not in ('mpesa', 'cash', 'paypal', 'bank_transfer')
    or jsonb_typeof(p_players) <> 'array' then
    raise exception 'Invalid registration request';
  end if;

  v_input_count := jsonb_array_length(p_players);
  if v_input_count < 1 or v_input_count > 500 then
    raise exception 'A registration must contain between 1 and 500 players';
  end if;
  if p_registration_type = 'individual' and v_input_count <> 1 then
    raise exception 'An individual registration must contain exactly one player';
  end if;

  select entry_fee into v_entry_fee
  from public.events
  where id = p_event_id and status <> 'past';

  if not found then
    raise exception 'Event is not available for registration';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_players) as player
    where nullif(trim(player ->> 'name'), '') is null
      or nullif(trim(player ->> 'email'), '') is null
      or lower(trim(player ->> 'email')) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or coalesce(player ->> 'age', '') !~ '^[0-9]{1,3}$'
      or case
        when coalesce(player ->> 'age', '') ~ '^[0-9]{1,3}$'
          then (player ->> 'age')::integer not between 1 and 120
        else true
      end
      or nullif(trim(player ->> 'club_school'), '') is null
  ) then
    raise exception 'One or more player details are invalid';
  end if;

  insert into public.registrations (
    event_id, registration_type, group_id, player_name, email, age,
    club_school, payment_method, payment_code, total_amount
  )
  select
    p_event_id,
    p_registration_type,
    p_group_id,
    trim(player ->> 'name'),
    trim(player ->> 'email'),
    (player ->> 'age')::integer,
    trim(player ->> 'club_school'),
    p_payment_method,
    nullif(trim(p_payment_code), ''),
    v_entry_fee
  from jsonb_array_elements(p_players) as player
  on conflict (event_id, (lower(trim(player_name))), (lower(trim(email)))) do nothing;

  get diagnostics v_inserted_count = row_count;

  return query select v_inserted_count, v_input_count - v_inserted_count;
end;
$$;

revoke all on function public.submit_event_registrations(uuid, text, uuid, text, text, jsonb) from public;
grant execute on function public.submit_event_registrations(uuid, text, uuid, text, text, jsonb) to anon, authenticated;
