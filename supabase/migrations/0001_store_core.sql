-- NEXORA store schema. Financial-analysis transactions are intentionally absent.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email) values(new.id,new.email) on conflict(id) do update set email=excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email on auth.users for each row execute procedure public.handle_new_user();
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  product_id uuid not null references public.products(id),
  amount integer not null check (amount >= 0),
  currency text not null default 'SAR' check (currency = 'SAR'),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded','cancelled')),
  provider_reference text unique,
  created_at timestamptz not null default now()
);
create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id),
  order_id uuid not null unique references public.orders(id),
  access_status text not null default 'active' check (access_status in ('active','revoked')),
  created_at timestamptz not null default now(),
  unique(user_id, product_id, order_id)
);
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','support')),
  created_at timestamptz not null default now()
);
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  created_at timestamptz not null default now()
);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.admin_roles where user_id=auth.uid() and role='admin');
$$;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.entitlements enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_audit_log enable row level security;
create policy "profile owner read" on public.profiles for select using (auth.uid()=id or public.is_admin());
create policy "profile owner update" on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);
create policy "active products public read" on public.products for select using (active=true or public.is_admin());
create policy "admins manage products" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "customer reads own orders" on public.orders for select using (auth.uid()=user_id or public.is_admin());
create policy "customer reads own entitlements" on public.entitlements for select using (auth.uid()=user_id or public.is_admin());
create policy "admin roles only self visibility" on public.admin_roles for select using (auth.uid()=user_id or public.is_admin());
create policy "admin audit read" on public.admin_audit_log for select using (public.is_admin());
-- No client insert/update policies for orders or entitlements: trusted server/webhook only.
insert into public.products(slug,name,description,price,currency,active)
values ('spending-analyzer','كاشف التسرب والحد اليومي','أداة ويب تفاعلية لتحليل المصروفات محلياً.',5900,'SAR',false)
on conflict (slug) do nothing;
