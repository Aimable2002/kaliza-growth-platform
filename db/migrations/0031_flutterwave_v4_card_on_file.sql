-- Flutterwave v4 card-on-file tokens are private provider credentials.
-- Keep them outside the user-readable subscriptions table.
create table if not exists public.subscription_payment_methods (
  subscription_id uuid primary key references public.subscriptions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'flutterwave' check (provider = 'flutterwave'),
  provider_customer_id text not null,
  provider_payment_method_id text not null,
  agreement_id text,
  card_network text,
  card_last4 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider_payment_method_id)
);
alter table public.subscription_payment_methods enable row level security;
revoke all on public.subscription_payment_methods from public, anon, authenticated;
grant all on public.subscription_payment_methods to service_role;
create index if not exists subscription_payment_methods_user_idx
  on public.subscription_payment_methods(user_id);

comment on table public.subscription_payment_methods is
  'Server-only Flutterwave v4 card-on-file references. Never expose provider tokens to customers or browser clients.';
