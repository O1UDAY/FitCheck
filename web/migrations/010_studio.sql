-- The photographic outfit builder. Everything in it is set by hand: where the points of a garment are, and how it sits on a photo.
alter table items add column studio jsonb;
alter table items add column back_file uuid;
alter table items add column back_photo uuid;
alter table items add foreign key (user_id, back_file) references files(user_id, id) on delete set null (back_file);
alter table items add foreign key (user_id, back_photo) references files(user_id, id) on delete set null (back_photo);
alter table photos add column studio jsonb;
create table placements (
  user_id uuid not null,
  item_id uuid not null,
  person text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (item_id, person),
  foreign key (user_id, item_id) references items(user_id, id) on delete cascade
);
create index placements_user on placements(user_id);
