alter table vendor_applications
  add column if not exists email_verified_at timestamptz;