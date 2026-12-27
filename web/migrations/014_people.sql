-- An outfit that someone put together by hand in a trip. It teaches the taste like a worn one does. One per activity, so changing it again replaces it.
alter table choices add column spot text;
create unique index choices_spot on choices(user_id, spot) where spot is not null;
-- Whether this person lets what they wear together count, as numbers only, for everyone here. Off until they turn it on.
alter table profiles add column share_taste boolean not null default false;
