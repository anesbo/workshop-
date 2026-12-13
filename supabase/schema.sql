-- ============================================================================
-- Esperanza Club Workshops — Production Supabase Schema & Hardened Security
-- ============================================================================
-- Run this entire file inside Supabase Dashboard -> SQL Editor -> New Query.
-- Includes:
--   1. Registrations table with strict data-integrity CHECK constraints
--   2. Admin allowlist table (admin_users) linked to Supabase Auth
--   3. Server-side sliding-window rate-limiting table + atomic RPC (anti-DDoS)
--   4. Immutable security audit log table
--   5. Strict Row Level Security (RLS) policies on EVERY table
--   6. Performance indexes for Admin Dashboard filtering (workshop, day, lunch)
-- ============================================================================

-- Enable cryptographic extensions
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. REGISTRATIONS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  registration_code text not null unique,
  first_name text not null check (char_length(trim(first_name)) between 2 and 80),
  last_name text not null check (char_length(trim(last_name)) between 2 and 80),
  specialty text not null check (char_length(trim(specialty)) between 2 and 120),
  email text not null check (
    char_length(email) <= 160
    and email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
  ),
  workshop_id text not null check (
    workshop_id in ('video-editing', 'ai-prompting', 'visual-storytelling')
  ),
  attendance_day text not null check (
    attendance_day in ('day-1', 'day-2', 'day-3')
  ),
  wants_lunch boolean not null default false,
  lunch_fee_da integer not null default 0 check (
    (wants_lunch = true and lunch_fee_da = 200)
    or (wants_lunch = false and lunch_fee_da = 0)
  ),
  payment_status text not null default 'pay_on_arrival' check (
    payment_status in ('pay_on_arrival', 'paid', 'waived')
  ),
  preferred_language text not null default 'en' check (
    preferred_language in ('en', 'ar')
  ),
  client_ip_hash text,
  jws_jti text unique,
  created_at timestamptz not null default now()
);

-- Prevent duplicate email registrations (each participant chooses ONLY ONE workshop)
create unique index if not exists idx_registrations_email_lower
  on public.registrations (lower(email));

-- Fast Admin Dashboard filtering indexes
create index if not exists idx_registrations_workshop
  on public.registrations (workshop_id);

create index if not exists idx_registrations_day
  on public.registrations (attendance_day);

create index if not exists idx_registrations_lunch
  on public.registrations (wants_lunch);

create index if not exists idx_registrations_created_at
  on public.registrations (created_at desc);

-- ----------------------------------------------------------------------------
-- 2. ADMIN ALLOWLIST TABLE (RBAC)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now()
);

-- Helper function to check whether the authenticated JWT belongs to an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. RATE LIMITING TABLE & ATOMIC RPC (Anti-DDoS / Anti-Spam)
-- ----------------------------------------------------------------------------
create table if not exists public.rate_limits (
  key_hash text not null,
  bucket_start timestamptz not null,
  request_count integer not null default 1,
  primary key (key_hash, bucket_start)
);

-- Atomic sliding-minute rate limiter (invoked by Edge Functions using service_role)
create or replace function public.check_rate_limit(
  p_key_hash text,
  p_max_requests integer default 10,
  p_window_seconds integer default 60
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket timestamptz;
  v_count integer;
begin
  v_bucket := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  -- Opportunistic cleanup of old buckets (> 2 hours)
  delete from public.rate_limits
  where bucket_start < now() - interval '2 hours';

  insert into public.rate_limits (key_hash, bucket_start, request_count)
  values (p_key_hash, v_bucket, 1)
  on conflict (key_hash, bucket_start)
  do update set request_count = public.rate_limits.request_count + 1
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

-- Restrict RPC execution to service_role only (Edge Functions)
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- ----------------------------------------------------------------------------
-- 4. SECURITY AUDIT LOGS
-- ----------------------------------------------------------------------------
create table if not exists public.security_audit_logs (
  id bigint generated always as identity primary key,
  event_type text not null,
  actor_id uuid,
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. STRICT ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.registrations enable row level security;
alter table public.admin_users enable row level security;
alter table public.rate_limits enable row level security;
alter table public.security_audit_logs enable row level security;

-- Registrations policies:
-- Public (anon) CANNOT read, update, or delete any registration!
-- Direct inserts from anon are allowed ONLY if you disable Edge Functions;
-- recommended production setup inserts through the `register` Edge Function
-- (which validates JWS, rate limits, and uses service_role).
drop policy if exists "Public can insert registration safely" on public.registrations;
create policy "Public can insert registration safely"
  on public.registrations
  for insert
  to anon, authenticated
  with check (
    payment_status = 'pay_on_arrival'
    and ((wants_lunch = true and lunch_fee_da = 200) or (wants_lunch = false and lunch_fee_da = 0))
  );

drop policy if exists "Admins can view all registrations" on public.registrations;
create policy "Admins can view all registrations"
  on public.registrations
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update registrations" on public.registrations;
create policy "Admins can update registrations"
  on public.registrations
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete registrations" on public.registrations;
create policy "Admins can delete registrations"
  on public.registrations
  for delete
  to authenticated
  using (public.is_admin());

-- Admin Users policies: only the user themselves can check their own admin row
drop policy if exists "Users can view own admin row" on public.admin_users;
create policy "Users can view own admin row"
  on public.admin_users
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Audit Logs policies: Admins read-only
drop policy if exists "Admins can view audit logs" on public.security_audit_logs;
create policy "Admins can view audit logs"
  on public.security_audit_logs
  for select
  to authenticated
  using (public.is_admin());

-- Rate limits table: NO policies for anon/authenticated -> completely inaccessible except service_role!
