-- Sademy Servicios y Oficios - Esquema PostgreSQL / Supabase listo para producción
-- Ejecutar en Supabase SQL Editor para activar persistencia cloud multi-instancia

create table if not exists public.sademy_state (
  id text primary key default 'prod_main',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.sademy_users (
  id text primary key,
  name text not null,
  email text unique not null,
  role text not null check (role in ('client', 'pro', 'admin')),
  pro_plan text not null default 'basic' check (pro_plan in ('basic', 'gold', 'platinum')),
  billing_cycle text not null default 'monthly',
  phone text,
  trade text,
  dni text,
  matricula text,
  zone text,
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.sademy_orders (
  id text primary key,
  client_id text references public.sademy_users(id),
  pro_id text,
  title text not null,
  category text,
  address text,
  status text not null,
  total_escrow_ars integer not null default 0,
  platform_fee_ars integer not null default 0,
  paid boolean not null default false,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.sademy_state enable row level security;
alter table public.sademy_users enable row level security;
alter table public.sademy_orders enable row level security;
