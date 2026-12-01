-- Sprint R3: admins review vendor applications.
-- Approval links the application to the vendor profile it created; rejection keeps the reason
-- so the applicant can be told why.
alter table vendor_applications
  add column if not exists reviewed_by_user_id uuid references users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists vendor_profile_id uuid references vendor_profiles(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'vendor_applications_rejection_has_reason'
  ) then
    alter table vendor_applications
      add constraint vendor_applications_rejection_has_reason
      check (status <> 'REJECTED' or length(trim(coalesce(rejection_reason, ''))) > 0);
  end if;
end $$;
