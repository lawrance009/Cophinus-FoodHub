do $$
begin
  alter type otp_purpose add value if not exists 'REGISTRATION_VERIFY';
exception
  when duplicate_object then null;
end $$;

alter table customer_profiles
  add column if not exists first_name varchar(80),
  add column if not exists last_name varchar(80);

update customer_profiles
set
  first_name = coalesce(nullif(trim(first_name), ''), nullif(split_part(trim(full_name), ' ', 1), ''), 'Customer'),
  last_name = coalesce(nullif(trim(last_name), ''), nullif(trim(regexp_replace(trim(full_name), '^\S+\s*', '')), ''), 'Customer'),
  phone = coalesce(nullif(trim(phone), ''), '+237600000000')
where first_name is null
  or last_name is null
  or phone is null
  or length(trim(phone)) = 0;

alter table customer_profiles
  alter column first_name set not null,
  alter column last_name set not null,
  alter column phone set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'customer_profiles_first_name_not_blank'
  ) then
    alter table customer_profiles
      add constraint customer_profiles_first_name_not_blank check (length(trim(first_name)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'customer_profiles_last_name_not_blank'
  ) then
    alter table customer_profiles
      add constraint customer_profiles_last_name_not_blank check (length(trim(last_name)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'customer_profiles_phone_not_blank'
  ) then
    alter table customer_profiles
      add constraint customer_profiles_phone_not_blank check (length(trim(phone)) > 0);
  end if;
end $$;

create table if not exists pending_customer_registrations (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  first_name varchar(80) not null,
  last_name varchar(80) not null,
  phone varchar(32) not null,
  otp_challenge_id uuid not null references otp_challenges(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pending_customer_registrations_first_name_not_blank check (length(trim(first_name)) > 0),
  constraint pending_customer_registrations_last_name_not_blank check (length(trim(last_name)) > 0),
  constraint pending_customer_registrations_phone_not_blank check (length(trim(phone)) > 0),
  constraint pending_customer_registrations_email_not_blank check (length(trim(email::text)) > 3)
);

create index if not exists idx_pending_customer_registrations_challenge
  on pending_customer_registrations (otp_challenge_id);

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_pending_customer_registrations_updated_at'
  ) then
    create trigger trg_pending_customer_registrations_updated_at before update on pending_customer_registrations
      for each row execute function set_updated_at();
  end if;
end $$;
