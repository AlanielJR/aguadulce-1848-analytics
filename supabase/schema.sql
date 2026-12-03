-- Aguadulce 1848 Analytics · esquema inicial
-- Ejecuta este script en Supabase → SQL Editor.

-- JSON original de cada partido, tal como lo devuelve EA. Nunca se borra.
create table if not exists public.raw_matches (
  platform        text        not null default 'common-gen5',
  match_id        text        not null,
  club_id         text        not null,
  match_type      text        not null check (match_type in ('leagueMatch','playoffMatch','friendlyMatch')),
  match_timestamp timestamptz not null,
  payload         jsonb       not null,
  source          text        not null default 'manual',
  first_seen_at   timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  primary key (platform, match_id)
);
create index if not exists raw_matches_club_time_idx on public.raw_matches (club_id, match_timestamp desc);

-- Análisis generado por IA (uno por partido).
create table if not exists public.match_analyses (
  platform   text        not null,
  match_id   text        not null,
  model      text        not null,
  content    jsonb       not null,
  created_at timestamptz not null default now(),
  primary key (platform, match_id),
  foreign key (platform, match_id) references public.raw_matches (platform, match_id) on delete cascade
);

-- Registro de importaciones y sincronizaciones.
create table if not exists public.sync_logs (
  id         bigint generated always as identity primary key,
  source     text        not null,
  status     text        not null check (status in ('ok','error')),
  received   int         not null default 0,
  inserted   int         not null default 0,
  updated    int         not null default 0,
  message    text,
  created_at timestamptz not null default now()
);

-- Row Level Security: el público solo puede LEER partidos y análisis.
-- Las escrituras las hace el servidor con la clave secreta (que ignora RLS).
alter table public.raw_matches    enable row level security;
alter table public.match_analyses enable row level security;
alter table public.sync_logs      enable row level security;

drop policy if exists "lectura publica partidos" on public.raw_matches;
create policy "lectura publica partidos" on public.raw_matches for select to anon, authenticated using (true);

drop policy if exists "lectura publica analisis" on public.match_analyses;
create policy "lectura publica analisis" on public.match_analyses for select to anon, authenticated using (true);
-- sync_logs: sin políticas → solo accesible con la clave secreta.

-- Última copia de los datos de liga (Virtual Pro Network), enviada por el puente.
-- Sin políticas: solo la lee y escribe el servidor con la clave secreta.
create table if not exists public.league_snapshot (
  id         text        primary key default 'current',
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);
alter table public.league_snapshot enable row level security;
