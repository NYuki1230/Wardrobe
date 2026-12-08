-- Wardrobe の持ち物(wardrobe_items)。Books・Cinema と同じ Supabase プロジェクトに足す。
-- Supabase の SQL Editor で実行する。実行したら、このファイルを「実行済みの控え」として残す。
create table public.wardrobe_items (
  id           text primary key default gen_random_uuid()::text,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null,
  category     text not null check (category in ('Tops', 'Bottoms', 'Outer', 'Shoes', 'Bag')),
  brand        text not null default '',
  color        text not null default '',
  size         text not null default '',
  seasons      text[] not null default '{}'
               check (seasons <@ array['Spring', 'Summer', 'Autumn', 'Winter']::text[]),
  rating       smallint check (rating between 1 and 5),
  purchased_on date,
  memo         text not null default '',
  retired      boolean not null default false,
  -- 採寸(cm)。Tops・Outer
  length       numeric(5,2) check (length > 0),        -- 着丈
  shoulder     numeric(5,2) check (shoulder > 0),      -- 肩幅
  body_width   numeric(5,2) check (body_width > 0),    -- 身幅
  sleeve       numeric(5,2) check (sleeve > 0),        -- 袖丈
  yuki         numeric(5,2) check (yuki > 0),          -- 裄丈
  -- 採寸(cm)。Bottoms
  waist        numeric(5,2) check (waist > 0),         -- ウエスト
  hip          numeric(5,2) check (hip > 0),           -- ヒップ
  rise         numeric(5,2) check (rise > 0),          -- 股上
  inseam       numeric(5,2) check (inseam > 0),        -- 股下
  thigh        numeric(5,2) check (thigh > 0),         -- 渡り幅
  hem          numeric(5,2) check (hem > 0),           -- 裾幅
  total_length numeric(5,2) check (total_length > 0),  -- 総丈
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index wardrobe_items_user_id_idx on public.wardrobe_items (user_id);

-- 権限: ログインした人(authenticated)だけに許す。新しい表には、権限が自動では付かない。
-- これを忘れると「permission denied」になる。
grant select, insert, update, delete on public.wardrobe_items to authenticated;

-- ルール(Row Level Security): ログインした本人の行だけ読み書きできる
alter table public.wardrobe_items enable row level security;

create policy "own rows: select" on public.wardrobe_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "own rows: insert" on public.wardrobe_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "own rows: update" on public.wardrobe_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own rows: delete" on public.wardrobe_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);
