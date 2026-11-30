create extension if not exists pgcrypto;
create extension if not exists citext;

do $$
begin
  create type user_role as enum ('CUSTOMER', 'VENDOR', 'ADMIN', 'SUPER_ADMIN');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type account_status as enum ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type vendor_status as enum ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type restaurant_platform_status as enum ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type restaurant_operational_status as enum ('OPEN', 'CLOSED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type cart_status as enum ('ACTIVE', 'CHECKED_OUT', 'ABANDONED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type fulfillment_type as enum ('DELIVERY', 'PICKUP');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type order_status as enum (
    'PLACED',
    'ACCEPTED',
    'PREPARING',
    'READY_FOR_DELIVERY',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'READY_FOR_PICKUP',
    'PICKED_UP',
    'COMPLETED',
    'REJECTED',
    'CANCELLED'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type payment_method as enum ('CASH_ON_DELIVERY');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type payment_status as enum ('PENDING_COLLECTION', 'COLLECTED', 'NOT_COLLECTED');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type otp_purpose as enum ('LOGIN', 'REGISTRATION_VERIFY', 'ADMIN_LOGIN', 'VENDOR_APPLICATION');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type notification_channel as enum ('EMAIL', 'IN_APP', 'SMS');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type notification_status as enum ('PENDING', 'SENT', 'FAILED', 'READ');
exception
  when duplicate_object then null;
end $$;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  role user_role not null default 'CUSTOMER',
  status account_status not null default 'ACTIVE',
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_not_blank check (length(trim(email::text)) > 3)
);

create table if not exists customer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  first_name varchar(80) not null,
  last_name varchar(80) not null,
  full_name varchar(160) not null,
  phone varchar(32) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_profiles_first_name_not_blank check (length(trim(first_name)) > 0),
  constraint customer_profiles_last_name_not_blank check (length(trim(last_name)) > 0),
  constraint customer_profiles_phone_not_blank check (length(trim(phone)) > 0),
  constraint customer_profiles_name_not_blank check (length(trim(full_name)) > 0)
);

create table if not exists vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  status vendor_status not null default 'PENDING',
  business_name varchar(180) not null,
  contact_name varchar(160) not null,
  phone varchar(32) not null,
  application_note text,
  reviewed_by_user_id uuid references users(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vendor_profiles_business_name_not_blank check (length(trim(business_name)) > 0),
  constraint vendor_profiles_contact_name_not_blank check (length(trim(contact_name)) > 0)
);

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  vendor_profile_id uuid not null unique references vendor_profiles(id) on delete cascade,
  name varchar(180) not null,
  slug varchar(200) not null unique,
  description text,
  cuisine_type varchar(80),
  city varchar(80) not null,
  area varchar(120) not null,
  address_text text,
  phone varchar(32),
  hero_image_url text,
  platform_status restaurant_platform_status not null default 'PENDING_REVIEW',
  operational_status restaurant_operational_status not null default 'CLOSED',
  estimated_min_minutes integer not null default 20,
  estimated_max_minutes integer not null default 40,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint restaurants_name_not_blank check (length(trim(name)) > 0),
  constraint restaurants_slug_not_blank check (length(trim(slug)) > 0),
  constraint restaurants_city_not_blank check (length(trim(city)) > 0),
  constraint restaurants_area_not_blank check (length(trim(area)) > 0),
  constraint restaurants_eta_positive check (estimated_min_minutes > 0 and estimated_max_minutes >= estimated_min_minutes)
);

create table if not exists menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name varchar(120) not null,
  slug varchar(140) not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, slug),
  unique (id, restaurant_id),
  constraint menu_categories_name_not_blank check (length(trim(name)) > 0),
  constraint menu_categories_slug_not_blank check (length(trim(slug)) > 0)
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id uuid not null,
  name varchar(160) not null,
  slug varchar(180) not null,
  description text,
  price_xaf integer not null,
  currency char(3) not null default 'XAF',
  image_url text,
  is_available boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, slug),
  constraint menu_items_category_same_restaurant foreign key (category_id, restaurant_id)
    references menu_categories(id, restaurant_id) on delete restrict,
  constraint menu_items_name_not_blank check (length(trim(name)) > 0),
  constraint menu_items_slug_not_blank check (length(trim(slug)) > 0),
  constraint menu_items_price_non_negative check (price_xaf >= 0),
  constraint menu_items_currency_xaf check (currency = 'XAF')
);

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references customer_profiles(id) on delete cascade,
  label varchar(80) not null default 'Home',
  city varchar(80) not null,
  area varchar(120) not null,
  street_address text not null,
  landmark text,
  phone varchar(32) not null,
  delivery_instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint addresses_city_not_blank check (length(trim(city)) > 0),
  constraint addresses_area_not_blank check (length(trim(area)) > 0),
  constraint addresses_street_not_blank check (length(trim(street_address)) > 0),
  constraint addresses_phone_not_blank check (length(trim(phone)) > 0)
);

create table if not exists carts (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references customer_profiles(id) on delete cascade,
  restaurant_id uuid references restaurants(id) on delete restrict,
  status cart_status not null default 'ACTIVE',
  checked_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint carts_checked_out_at_matches_status check (
    (status = 'CHECKED_OUT' and checked_out_at is not null)
    or (status <> 'CHECKED_OUT')
  )
);

create table if not exists cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete restrict,
  quantity integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, menu_item_id),
  constraint cart_items_quantity_positive check (quantity > 0)
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number varchar(32) not null unique,
  customer_profile_id uuid not null references customer_profiles(id) on delete restrict,
  restaurant_id uuid not null references restaurants(id) on delete restrict,
  fulfillment_type fulfillment_type not null,
  status order_status not null default 'PLACED',
  subtotal_xaf integer not null,
  delivery_fee_xaf integer not null default 0,
  total_xaf integer not null,
  delivery_name varchar(160),
  delivery_phone varchar(32),
  delivery_city varchar(80),
  delivery_area varchar(120),
  delivery_street_address text,
  delivery_landmark text,
  delivery_instructions text,
  customer_note text,
  placed_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  rejection_reason text,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_money_non_negative check (subtotal_xaf >= 0 and delivery_fee_xaf >= 0 and total_xaf >= 0),
  constraint orders_total_matches_parts check (total_xaf = subtotal_xaf + delivery_fee_xaf),
  constraint orders_delivery_fields_required check (
    fulfillment_type = 'PICKUP'
    or (
      delivery_name is not null
      and delivery_phone is not null
      and delivery_city is not null
      and delivery_area is not null
      and delivery_street_address is not null
    )
  ),
  constraint orders_pickup_has_no_delivery_fee check (
    fulfillment_type = 'DELIVERY' or delivery_fee_xaf = 0
  )
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid references menu_items(id) on delete set null,
  item_name varchar(160) not null,
  unit_price_xaf integer not null,
  quantity integer not null,
  line_total_xaf integer not null,
  created_at timestamptz not null default now(),
  constraint order_items_name_not_blank check (length(trim(item_name)) > 0),
  constraint order_items_quantity_positive check (quantity > 0),
  constraint order_items_money_non_negative check (unit_price_xaf >= 0 and line_total_xaf >= 0),
  constraint order_items_line_total_matches check (line_total_xaf = unit_price_xaf * quantity)
);

create table if not exists order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  from_status order_status,
  to_status order_status not null,
  changed_by_user_id uuid references users(id) on delete set null,
  changed_by_role user_role,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  method payment_method not null default 'CASH_ON_DELIVERY',
  status payment_status not null default 'PENDING_COLLECTION',
  amount_xaf integer not null,
  currency char(3) not null default 'XAF',
  collected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_amount_non_negative check (amount_xaf >= 0),
  constraint payments_currency_xaf check (currency = 'XAF'),
  constraint payments_collection_time_matches_status check (
    (status = 'COLLECTED' and collected_at is not null)
    or (status <> 'COLLECTED')
  )
);

create table if not exists otp_challenges (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  purpose otp_purpose not null default 'LOGIN',
  otp_hash text not null,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  invalidated_at timestamptz,
  created_at timestamptz not null default now(),
  constraint otp_attempts_valid check (attempts >= 0 and max_attempts > 0 and attempts <= max_attempts),
  constraint otp_email_not_blank check (length(trim(email::text)) > 3)
);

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

create table if not exists auth_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  refresh_token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint auth_sessions_hash_not_blank check (length(trim(refresh_token_hash)) > 0)
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  channel notification_channel not null,
  status notification_status not null default 'PENDING',
  title varchar(180) not null,
  body text not null,
  metadata jsonb not null default '{}'::jsonb,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_title_not_blank check (length(trim(title)) > 0),
  constraint notifications_body_not_blank check (length(trim(body)) > 0)
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references users(id) on delete set null,
  actor_role user_role,
  action varchar(120) not null,
  entity_type varchar(120) not null,
  entity_id uuid,
  ip_address inet,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_logs_action_not_blank check (length(trim(action)) > 0),
  constraint audit_logs_entity_type_not_blank check (length(trim(entity_type)) > 0)
);

create unique index if not exists idx_addresses_one_default_per_customer
  on addresses (customer_profile_id)
  where is_default = true;

create unique index if not exists idx_carts_one_active_per_customer
  on carts (customer_profile_id)
  where status = 'ACTIVE';

create index if not exists idx_users_role_status on users (role, status);
create index if not exists idx_vendor_profiles_status on vendor_profiles (status);
create index if not exists idx_restaurants_city_area on restaurants (city, area);
create index if not exists idx_restaurants_platform_operational on restaurants (platform_status, operational_status);
create index if not exists idx_menu_categories_restaurant_active on menu_categories (restaurant_id, is_active, sort_order);
create index if not exists idx_menu_items_restaurant_active on menu_items (restaurant_id, is_active, is_available);
create index if not exists idx_cart_items_cart on cart_items (cart_id);
create index if not exists idx_orders_customer_created on orders (customer_profile_id, created_at desc);
create index if not exists idx_orders_restaurant_status on orders (restaurant_id, status, created_at desc);
create index if not exists idx_order_status_history_order_created on order_status_history (order_id, created_at);
create index if not exists idx_payments_status on payments (status);
create index if not exists idx_otp_challenges_email_purpose_created on otp_challenges (email, purpose, created_at desc);
create index if not exists idx_otp_challenges_active_lookup
  on otp_challenges (email, purpose, expires_at)
  where consumed_at is null and invalidated_at is null;
create index if not exists idx_pending_customer_registrations_challenge
  on pending_customer_registrations (otp_challenge_id);
create index if not exists idx_auth_sessions_user_active
  on auth_sessions (user_id, expires_at)
  where revoked_at is null;
create index if not exists idx_notifications_user_status on notifications (user_id, status, created_at desc);
create index if not exists idx_audit_logs_entity_created on audit_logs (entity_type, entity_id, created_at desc);
create index if not exists idx_audit_logs_actor_created on audit_logs (actor_user_id, created_at desc);

create trigger trg_users_updated_at before update on users
  for each row execute function set_updated_at();
create trigger trg_customer_profiles_updated_at before update on customer_profiles
  for each row execute function set_updated_at();
create trigger trg_pending_customer_registrations_updated_at before update on pending_customer_registrations
  for each row execute function set_updated_at();
create trigger trg_vendor_profiles_updated_at before update on vendor_profiles
  for each row execute function set_updated_at();
create trigger trg_restaurants_updated_at before update on restaurants
  for each row execute function set_updated_at();
create trigger trg_menu_categories_updated_at before update on menu_categories
  for each row execute function set_updated_at();
create trigger trg_menu_items_updated_at before update on menu_items
  for each row execute function set_updated_at();
create trigger trg_addresses_updated_at before update on addresses
  for each row execute function set_updated_at();
create trigger trg_carts_updated_at before update on carts
  for each row execute function set_updated_at();
create trigger trg_cart_items_updated_at before update on cart_items
  for each row execute function set_updated_at();
create trigger trg_orders_updated_at before update on orders
  for each row execute function set_updated_at();
create trigger trg_payments_updated_at before update on payments
  for each row execute function set_updated_at();
