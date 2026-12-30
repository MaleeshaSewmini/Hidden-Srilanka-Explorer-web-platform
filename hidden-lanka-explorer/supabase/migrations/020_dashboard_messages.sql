-- Contact messages displayed in the admin dashboard.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text,
  email text,
  subject text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists messages_created_at_idx
  on public.messages (created_at desc);

alter table public.messages enable row level security;
revoke all on public.messages from public, anon, authenticated;
grant all on public.messages to service_role;

notify pgrst, 'reload schema';
