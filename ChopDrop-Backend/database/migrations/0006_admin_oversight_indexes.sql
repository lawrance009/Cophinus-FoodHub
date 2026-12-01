-- Sprint R4 step 5: admin oversight lists page newest-first by (time, id).
create index if not exists idx_orders_placed_id on orders (placed_at desc, id desc);
create index if not exists idx_orders_status_placed on orders (status, placed_at desc);
create index if not exists idx_audit_logs_created_id on audit_logs (created_at desc, id desc);
create index if not exists idx_audit_logs_action_created on audit_logs (action, created_at desc);
create index if not exists idx_users_role_created on users (role, created_at desc, id desc);
