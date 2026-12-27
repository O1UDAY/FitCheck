-- What a person turned down (an outfit from their clothes, or one suggested piece) and how many tries a taken suggestion needed. Wearing, planning and saving are already stored elsewhere.
create table choices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  item_ids uuid[] not null default '{}',
  piece jsonb,
  -- Set when a suggested outfit was taken: how many were turned down before it. Shows whether suggestions get better.
  tries int,
  created_at timestamptz not null default now()
);
create index choices_user on choices(user_id, created_at desc);
-- Choices before this moment are no longer learned from.
alter table profiles add column taste_since timestamptz;
