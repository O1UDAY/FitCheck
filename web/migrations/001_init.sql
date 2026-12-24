create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  email_verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table email_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('verify','reset')),
  expires_at timestamptz not null
);
create table outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  subject text not null,
  body text not null,
  sent boolean not null default false,
  created_at timestamptz not null default now()
);
create table rate_limits (key text primary key, hits int not null, reset_at timestamptz not null);

create table files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  path text not null,
  mime text not null,
  bytes int not null,
  width int, height int,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create table profiles (
  user_id uuid primary key references users(id) on delete cascade,
  display_name text not null default '',
  avatar_file uuid,
  height_cm int,
  measurements jsonb not null default '{}',
  styles text[] not null default '{}',
  colours text[] not null default '{}',
  temp_sensitivity int not null default 0 check (temp_sensitivity between -2 and 2),
  theme text not null default 'atelier',
  rules jsonb not null default '{}',
  foreign key (user_id, avatar_file) references files(user_id, id) on delete set null (avatar_file)
);
create table items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  category text not null check (category in ('tops','bottoms','footwear','accessories','basics')),
  subcategory text not null,
  colour text not null default '#888888',
  colours text[] not null default '{}',
  pattern text not null default 'plain',
  fabric text not null default '',
  brand text not null default '',
  size text not null default '',
  fit text not null default 'regular',
  seasons text[] not null default '{}',
  style_tags text[] not null default '{}',
  price numeric,
  purchase_date date,
  wear_count int not null default 0,
  last_worn date,
  favourite boolean not null default false,
  notes text not null default '',
  original_file uuid, cutout_file uuid, model_file uuid,
  anchors jsonb,
  phash text,
  sample_key text,
  warmth int check (warmth between 0 and 5),
  waterproof boolean,
  windproof boolean,
  breathability int check (breathability between 1 and 5),
  formality int check (formality between 1 and 5),
  activities text[] not null default '{}',
  weight_g int check (weight_g > 0),
  volume_l numeric check (volume_l > 0),
  rewear_limit int check (rewear_limit > 0),
  laundry text not null default 'clean' check (laundry in ('clean','dirty','washing')),
  quantity int not null default 1 check (quantity between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, original_file) references files(user_id, id) on delete set null (original_file),
  foreign key (user_id, cutout_file) references files(user_id, id) on delete set null (cutout_file),
  foreign key (user_id, model_file) references files(user_id, id) on delete set null (model_file)
);
create index items_user on items(user_id, category);
create table photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  file_id uuid not null,
  mask_file uuid,
  view text not null default 'front',
  pose jsonb,
  warnings text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, file_id) references files(user_id, id) on delete cascade,
  foreign key (user_id, mask_file) references files(user_id, id) on delete set null (mask_file)
);
create table outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  mode text not null check (mode in ('board','fitting')),
  tags text[] not null default '{}',
  photo_id uuid,
  cover_file uuid,
  background text not null default '',
  family uuid not null default gen_random_uuid(),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, photo_id) references photos(user_id, id) on delete set null (photo_id),
  foreign key (user_id, cover_file) references files(user_id, id) on delete set null (cover_file)
);
create table outfit_items (
  user_id uuid not null,
  outfit_id uuid not null,
  item_id uuid not null,
  z int not null,
  transform jsonb not null default '{}',
  primary key (outfit_id, item_id),
  foreign key (user_id, outfit_id) references outfits(user_id, id) on delete cascade,
  foreign key (user_id, item_id) references items(user_id, id) on delete cascade
);
create table lookbooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create table lookbook_outfits (
  user_id uuid not null,
  lookbook_id uuid not null,
  outfit_id uuid not null,
  position int not null default 0,
  primary key (lookbook_id, outfit_id),
  foreign key (user_id, lookbook_id) references lookbooks(user_id, id) on delete cascade,
  foreign key (user_id, outfit_id) references outfits(user_id, id) on delete cascade
);
create table jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  photo_id uuid,
  item_ids uuid[] not null,
  provider text not null,
  provider_id text,
  status text not null check (status in ('queued','running','done','failed')),
  error text,
  consent_at timestamptz not null,
  result_file uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, photo_id) references photos(user_id, id) on delete set null (photo_id),
  foreign key (user_id, result_file) references files(user_id, id) on delete set null (result_file)
);
create table trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  input jsonb not null,
  plan jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create table trip_weather (
  user_id uuid not null,
  trip_id uuid not null,
  date date not null,
  source text not null check (source in ('forecast','climate','manual','unavailable')),
  data jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (trip_id, date),
  foreign key (user_id, trip_id) references trips(user_id, id) on delete cascade
);
create table trip_outfits (
  user_id uuid not null,
  trip_id uuid not null,
  occasion text not null,
  item_ids uuid[] not null,
  locked boolean not null default false,
  primary key (trip_id, occasion),
  foreign key (user_id, trip_id) references trips(user_id, id) on delete cascade
);
create table trip_packing (
  user_id uuid not null,
  trip_id uuid not null,
  key text not null,
  packed boolean not null default false,
  position jsonb,
  primary key (trip_id, key),
  foreign key (user_id, trip_id) references trips(user_id, id) on delete cascade
);
create table weather_cache (key text primary key, data jsonb not null, fetched_at timestamptz not null default now());
