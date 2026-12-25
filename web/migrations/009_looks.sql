-- Finished photos of a person wearing an outfit. The key names the exact pieces and pictures, so a changed piece gets a new photo.
create table looks (
  user_id uuid not null references users(id) on delete cascade,
  key text not null,
  item_ids uuid[] not null,
  file_id uuid not null references files(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
