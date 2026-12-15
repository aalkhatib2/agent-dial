// Postgres connection for the API functions in /api.
// DATABASE_URL is set by Vercel when a Postgres database (for example Neon) is
// connected to the project. Without it the site runs in demo mode.
import pg from "pg";

let pool = null;
let schemaReady = null;

export const isConfigured = () => Boolean(process.env.DATABASE_URL);

export function db() {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: false } });
  }
  return pool;
}

const schema = `
create table if not exists app_users (
  id serial primary key,
  username text not null unique,
  display_name text not null,
  role text not null check (role in ('Owner', 'Sales Rep', 'Sales Team Leader')),
  password_hash text not null,
  failed_logins int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists app_sessions (
  token_hash text primary key,
  user_id int not null references app_users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists leads (
  id serial primary key,
  lead_key text not null unique,
  name text not null,
  place text not null default '',
  phone text not null default '',
  address text not null default '',
  pack text not null default '',
  score int not null default 0,
  area text not null default '',
  status text not null default 'New',
  raw jsonb,
  assigned_to int references app_users(id) on delete set null,
  assigned_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists leads_assigned_to on leads(assigned_to);
create index if not exists leads_area on leads(area);
alter table leads add column if not exists status_at timestamptz;
alter table leads add column if not exists called_at timestamptz;
alter table leads add column if not exists called_by int references app_users(id) on delete set null;
create table if not exists dials (
  id serial primary key,
  user_id int not null references app_users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists dials_user_at on dials(user_id, at);
create table if not exists appointments (
  id serial primary key,
  lead_id int not null references leads(id) on delete cascade,
  user_id int not null references app_users(id) on delete cascade,
  day text not null,
  time text not null,
  created_at timestamptz not null default now(),
  unique (lead_id, user_id, day, time)
);
create table if not exists orders (
  id text primary key,
  lead_id int references leads(id) on delete set null,
  rep_id int references app_users(id) on delete set null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists settings (
  key text primary key,
  value jsonb not null
);
`;

/** Creates the tables on first use, so a fresh database needs no manual setup. */
export function ensureSchema() {
  if (!schemaReady) schemaReady = db().query(schema).catch((error) => { schemaReady = null; throw error; });
  return schemaReady;
}

export async function query(text, params) {
  await ensureSchema();
  return db().query(text, params);
}
