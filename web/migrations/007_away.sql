-- A piece can be somewhere else: lent, at another home, at the tailor. It then stays out of new outfits and trips.
alter table items drop constraint if exists items_laundry_check;
alter table items add constraint items_laundry_check check (laundry in ('clean','dirty','washing','away'));
alter table items add column away_note text not null default '';
