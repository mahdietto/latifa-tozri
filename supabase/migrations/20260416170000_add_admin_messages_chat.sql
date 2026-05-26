-- Admin-to-admin persistent chat messages.
create table if not exists public.admin_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) > 0),
  created_at timestamptz not null default now()
);

create index if not exists admin_messages_sender_created_idx
  on public.admin_messages (sender_id, created_at desc);

create index if not exists admin_messages_recipient_created_idx
  on public.admin_messages (recipient_id, created_at desc);

alter table public.admin_messages enable row level security;

drop policy if exists "Admins can read own admin chat messages" on public.admin_messages;
create policy "Admins can read own admin chat messages"
on public.admin_messages
for select
using (
  has_role(auth.uid(), 'admin'::app_role)
  and (sender_id = auth.uid() or recipient_id = auth.uid())
);

drop policy if exists "Admins can insert own admin chat messages" on public.admin_messages;
create policy "Admins can insert own admin chat messages"
on public.admin_messages
for insert
with check (
  has_role(auth.uid(), 'admin'::app_role)
  and sender_id = auth.uid()
);

