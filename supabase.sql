-- SENTINEL 3D — tables Supabase. À exécuter une fois dans « SQL Editor ».
-- Le serveur utilise la clé service_role. Row Level Security est activée sans aucune règle :
-- la clé publique (anon) ne peut donc rien lire ni écrire.

create table if not exists sentinel_users (
  email text primary key,
  data  jsonb not null
);

create table if not exists sentinel_sessions (
  h     text primary key,
  email text not null,
  exp   bigint not null
);
create index if not exists sentinel_sessions_exp on sentinel_sessions (exp);

create table if not exists sentinel_rl (
  k text   not null,
  t bigint not null
);
create index if not exists sentinel_rl_kt on sentinel_rl (k, t);

create table if not exists sentinel_fiches (
  id      bigint primary key,
  byemail text   not null,
  s       text   not null,
  data    jsonb  not null
);
create index if not exists sentinel_fiches_s on sentinel_fiches (s);
create index if not exists sentinel_fiches_by on sentinel_fiches (byemail);

create table if not exists sentinel_projects (
  id            text primary key,
  owner         text   not null,
  name          text   not null,
  members       jsonb  not null default '[]',
  member_emails text[] not null default '{}',
  rev           integer not null default 1,
  updated       bigint not null,
  data          jsonb  not null
);
create index if not exists sentinel_projects_owner on sentinel_projects (owner);
create index if not exists sentinel_projects_members on sentinel_projects using gin (member_emails);

create table if not exists sentinel_mc (
  id  bigint generated always as identity primary key,
  pid text not null,
  d   text not null,
  u   text not null,
  r   text not null,
  t   text not null
);
create index if not exists sentinel_mc_pid on sentinel_mc (pid, id);

alter table sentinel_users    enable row level security;
alter table sentinel_sessions enable row level security;
alter table sentinel_rl       enable row level security;
alter table sentinel_fiches   enable row level security;
alter table sentinel_projects enable row level security;
alter table sentinel_mc       enable row level security;
