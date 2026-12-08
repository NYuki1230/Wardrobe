-- ひな形の表(items)。Supabase の SQL Editor で実行する。アプリに合わせて、列を書き換える。
-- 実行したら、このファイルを「実行済みの控え」として残す。
create table public.items (
  id         text primary key default gen_random_uuid()::text,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  memo       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index items_user_id_idx on public.items (user_id);

-- 権限: ログインした人(authenticated)だけに許す。新しい表には、権限が自動では付かない。
-- これを忘れると「permission denied」になる。
grant select, insert, update, delete on public.items to authenticated;

-- ルール(Row Level Security): ログインした本人の行だけ読み書きできる
alter table public.items enable row level security;

create policy "own rows: select" on public.items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "own rows: insert" on public.items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "own rows: update" on public.items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own rows: delete" on public.items
  for delete to authenticated
  using ((select auth.uid()) = user_id);
