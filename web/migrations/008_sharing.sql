-- One private link per outfit. Whoever has the link sees that outfit and nothing else, until the owner turns it off.
create table shares (
  token text primary key,
  user_id uuid not null references users(id) on delete cascade,
  outfit_id uuid not null unique,
  created_at timestamptz not null default now(),
  foreign key (user_id, outfit_id) references outfits(user_id, id) on delete cascade
);
-- What went wrong on the site, without any personal details. Old rows are cleared.
create table faults (id bigint generated always as identity primary key, place text not null, message text not null, hits int not null default 1, first_at timestamptz not null default now(), last_at timestamptz not null default now(), unique (place, message));
