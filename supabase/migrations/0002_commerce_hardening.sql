-- Transactional, idempotent payment fulfillment. Financial statement data remains absent.
create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  unique(user_id, terms_version, privacy_version)
);
alter table public.legal_acceptances enable row level security;
alter table public.orders add column if not exists payment_intent_id text unique;
create unique index if not exists orders_provider_reference_uidx on public.orders(provider_reference) where provider_reference is not null;
create table if not exists public.payment_webhook_events (
  id text primary key,
  event_type text not null,
  payment_id text,
  received_at timestamptz not null default now()
);
alter table public.payment_webhook_events enable row level security;

create or replace function public.fulfill_paid_order(p_order_id uuid, p_payment_id text)
returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id=p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.currency <> 'SAR' then raise exception 'invalid_currency'; end if;
  if o.provider_reference is not null and o.provider_reference <> p_payment_id then raise exception 'payment_reference_conflict'; end if;
  if o.payment_status = 'refunded' or o.payment_status = 'cancelled' then raise exception 'order_not_fulfillable'; end if;
  update public.orders set payment_status='paid', provider_reference=p_payment_id where id=p_order_id;
  insert into public.entitlements(user_id,product_id,order_id,access_status)
  values(o.user_id,o.product_id,o.id,'active')
  on conflict(order_id) do update set access_status='active';
end;
$$;
revoke all on function public.fulfill_paid_order(uuid,text) from public, anon, authenticated;
grant execute on function public.fulfill_paid_order(uuid,text) to service_role;

-- Admin access is assigned manually by a trusted operator, never through client metadata.
-- Example (run only after verifying the user's auth.users UUID):
-- insert into public.admin_roles(user_id, role) values ('AUTH-USER-UUID', 'admin');
