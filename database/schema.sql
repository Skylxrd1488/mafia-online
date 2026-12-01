-- Mafia Online: начальная схема базы Supabase.
-- Выполни весь файл в Supabase -> SQL Editor -> New query.
-- Доступ к таблицам закрыт для anon/authenticated: к ним обращается только Worker
-- с секретным service-role ключом. Никогда не помещай этот ключ в frontend.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  created_by bigint not null,
  status text not null default 'lobby' check (status in ('lobby','playing','finished')),
  max_players integer not null default 16 check (max_players between 4 and 16),
  current_round integer not null default 0,
  current_phase text not null default 'lobby',
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  telegram_id bigint not null,
  display_name text not null check (char_length(display_name) between 1 and 24),
  is_alive boolean not null default true,
  is_connected boolean not null default true,
  created_at timestamptz not null default now(),
  unique(room_id, telegram_id)
);

-- Секретные роли хранятся отдельно от публичного списка игроков.
create table if not exists public.player_roles (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null unique references public.players(id) on delete cascade,
  role_key text not null,
  private_data jsonb not null default '{}'::jsonb
);

create table if not exists public.game_actions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  round_no integer not null,
  phase text not null,
  action_type text not null,
  target_player_id uuid references public.players(id),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.game_chat (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.game_history (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  event_type text not null,
  public_text text,
  private_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.player_roles enable row level security;
alter table public.game_actions enable row level security;
alter table public.game_chat enable row level security;
alter table public.game_history enable row level security;

-- Политики для публичного доступа намеренно не создаём.
