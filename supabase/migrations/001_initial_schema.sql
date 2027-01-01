-- ============================================================
-- いつもの買い物リスト (kaimono-list) Supabase 初期スキーマ
-- 夫婦間リアルタイム同期・買い忘れ管理・前回購入日・レシピ保存対応
-- ============================================================

create extension if not exists pgcrypto;

-- 1. 家族・共有グループ
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  name text not null default 'わが家の買い物リスト',
  created_at timestamptz not null default now()
);

-- 2. 家族メンバー（Supabase Anonymous Auth の user_id に紐付け、再ログイン不要）
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null,
  display_name text not null default 'メンバー',
  joined_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- 3. 定番アイテム（カスタム追加・前回購入日を含む）
create table if not exists public.staples (
  id text not null,
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  category_id text not null,
  is_custom boolean not null default false,
  last_purchased_date date,
  updated_by text,
  updated_at timestamptz not null default now(),
  primary key (family_id, id)
);

-- 4. 買い物リスト（status: to_buy / bought / deferred）
create table if not exists public.shopping_items (
  id text not null,
  family_id uuid not null references public.families(id) on delete cascade,
  staple_id text,
  name text not null,
  category_id text not null,
  qty integer not null default 1 check (qty >= 1 and qty <= 99),
  note text not null default '',
  status text not null default 'to_buy' check (status in ('to_buy', 'bought', 'deferred')),
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, id)
);

-- 5. 当日の購入履歴（買い物終了後もレシピ提案用に当日食材を保持）
create table if not exists public.purchase_logs (
  id text not null,
  family_id uuid not null references public.families(id) on delete cascade,
  staple_id text,
  name text not null,
  category_id text not null,
  purchased_date date not null default current_date,
  updated_by text,
  created_at timestamptz not null default now(),
  primary key (family_id, id)
);

-- 6. 生成・お気に入り保存したレシピ履歴
create table if not exists public.saved_recipes (
  id text not null,
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  time_minutes integer,
  used_ingredients jsonb not null default '[]'::jsonb,
  seasonings jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  search_keywords text not null default '',
  source_ingredients jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default true,
  created_by text,
  created_at timestamptz not null default now(),
  primary key (family_id, id)
);

-- インデックス
create index if not exists idx_family_members_user on public.family_members(user_id);
create index if not exists idx_shopping_items_family_status on public.shopping_items(family_id, status);
create index if not exists idx_purchase_logs_family_date on public.purchase_logs(family_id, purchased_date);
create index if not exists idx_saved_recipes_family_created on public.saved_recipes(family_id, created_at desc);

-- ============================================================
-- RLS (Row Level Security)
-- ============================================================
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.staples enable row level security;
alter table public.shopping_items enable row level security;
alter table public.purchase_logs enable row level security;
alter table public.saved_recipes enable row level security;

create or replace function public.is_family_member(p_family_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = auth.uid()
  );
$$;

-- 家族グループ作成 RPC（招待コードを自動発行し、作成者をメンバー登録）
create or replace function public.create_family(p_name text default 'わが家の買い物リスト', p_display_name text default 'メンバー')
returns table (family_id uuid, invite_code text, name text)
language plpgsql
security definer
as $$
declare
  v_code text;
  v_family_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required (enable Anonymous Sign-In)';
  end if;

  v_code := 'KMN-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4))
            || '-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 5, 4));

  insert into public.families (invite_code, name)
  values (v_code, coalesce(nullif(trim(p_name), ''), 'わが家の買い物リスト'))
  returning id into v_family_id;

  insert into public.family_members (family_id, user_id, display_name)
  values (v_family_id, auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'メンバー'));

  return query select v_family_id, v_code, coalesce(nullif(trim(p_name), ''), 'わが家の買い物リスト');
end;
$$;

-- 招待コードで家族グループへ参加 RPC
create or replace function public.join_family_by_code(p_invite_code text, p_display_name text default 'メンバー')
returns table (family_id uuid, invite_code text, name text)
language plpgsql
security definer
as $$
declare
  v_family public.families%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required (enable Anonymous Sign-In)';
  end if;

  select * into v_family
  from public.families f
  where upper(f.invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_family.id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.family_members (family_id, user_id, display_name)
  values (v_family.id, auth.uid(), coalesce(nullif(trim(p_display_name), ''), 'メンバー'))
  on conflict (family_id, user_id)
  do update set display_name = excluded.display_name;

  return query select v_family.id, v_family.invite_code, v_family.name;
end;
$$;

-- ポリシー定義（所属している家族データのみ読み書き可能）
create policy "families_select_member" on public.families
  for select using (public.is_family_member(id));

create policy "family_members_select_member" on public.family_members
  for select using (public.is_family_member(family_id));

create policy "family_members_update_self" on public.family_members
  for update using (user_id = auth.uid());

create policy "staples_all_member" on public.staples
  for all using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "shopping_items_all_member" on public.shopping_items
  for all using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "purchase_logs_all_member" on public.purchase_logs
  for all using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy "saved_recipes_all_member" on public.saved_recipes
  for all using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- ============================================================
-- Realtime 有効化
-- ============================================================
alter publication supabase_realtime add table public.staples;
alter publication supabase_realtime add table public.shopping_items;
alter publication supabase_realtime add table public.purchase_logs;
alter publication supabase_realtime add table public.saved_recipes;
alter publication supabase_realtime add table public.family_members;
