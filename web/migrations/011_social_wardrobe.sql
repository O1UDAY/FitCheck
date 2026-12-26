-- Clothes can be packed away for the season, or be gone for good. Both stay out of outfits.
alter table items drop constraint if exists items_laundry_check;
alter table items add constraint items_laundry_check check (laundry in ('clean','dirty','washing','away','stored','gone'));
alter table items add column gone_on date;
alter table items add column preloved boolean not null default false;
alter table profiles add column home jsonb;
-- One row for each piece and day it was worn, so numbers can be shown for any period.
create table wears (
  user_id uuid not null,
  item_id uuid not null,
  date date not null,
  primary key (item_id, date),
  foreign key (user_id, item_id) references items(user_id, id) on delete cascade
);
create index wears_user on wears(user_id, date);
create table plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  outfit_id uuid,
  item_ids uuid[] not null default '{}',
  occasion text not null default '',
  worn boolean not null default false,
  selfie_file uuid,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, outfit_id) references outfits(user_id, id) on delete set null (outfit_id),
  foreign key (user_id, selfie_file) references files(user_id, id) on delete set null (selfie_file)
);
create index plans_user on plans(user_id, date);
create table wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  list text not null default 'Wishlist',
  name text not null,
  category text not null check (category in ('tops','bottoms','footwear','accessories')),
  subcategory text not null,
  colour text not null default '#888888',
  brand text not null default '',
  price numeric,
  currency text not null default '',
  url text not null default '',
  note text not null default '',
  image_file uuid,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, image_file) references files(user_id, id) on delete set null (image_file)
);
create index wishes_user on wishes(user_id);
create table boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create table pins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  board_id uuid not null,
  file_id uuid,
  outfit_id uuid,
  item_id uuid,
  note text not null default '',
  position int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (user_id, board_id) references boards(user_id, id) on delete cascade,
  foreign key (user_id, file_id) references files(user_id, id) on delete cascade,
  foreign key (user_id, outfit_id) references outfits(user_id, id) on delete cascade,
  foreign key (user_id, item_id) references items(user_id, id) on delete cascade
);
create index pins_board on pins(board_id, position);
-- A row lets friend_id see the clothes of user_id, as long as "shows" is on. Both people get a row when an invitation is accepted.
create table friends (
  user_id uuid not null references users(id) on delete cascade,
  friend_id uuid not null references users(id) on delete cascade,
  shows boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create table invites (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
-- An outfit that one person made from the clothes of another.
create table looks_for (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references users(id) on delete cascade,
  to_id uuid not null references users(id) on delete cascade,
  name text not null,
  note text not null default '',
  item_ids uuid[] not null,
  created_at timestamptz not null default now()
);
create index looks_for_to on looks_for(to_id);
