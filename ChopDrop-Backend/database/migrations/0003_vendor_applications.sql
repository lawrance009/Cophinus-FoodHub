create table if not exists vendor_applications (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  business_name varchar(180) not null,
  contact_name varchar(160) not null,
  phone varchar(32) not null,
  city varchar(80) not null,
  area varchar(120) not null,
  application_note text,
  status vendor_status not null default 'PENDING',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vendor_applications_business_name_not_blank check (length(trim(business_name)) > 0),
  constraint vendor_applications_contact_name_not_blank check (length(trim(contact_name)) > 0),
  constraint vendor_applications_phone_not_blank check (length(trim(phone)) > 0),
  constraint vendor_applications_city_not_blank check (length(trim(city)) > 0),
  constraint vendor_applications_area_not_blank check (length(trim(area)) > 0),
  constraint vendor_applications_email_not_blank check (length(trim(email::text)) > 3)
);

create index if not exists idx_vendor_applications_status_created
  on vendor_applications (status, created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_vendor_applications_updated_at'
  ) then
    create trigger trg_vendor_applications_updated_at before update on vendor_applications
      for each row execute function set_updated_at();
  end if;
end $$;