-- Weather is kept per place as well as per day, because one day can have activities in two towns.
alter table trip_weather add column place text not null default '';
alter table trip_weather drop constraint trip_weather_pkey;
alter table trip_weather add primary key (trip_id, date, place);
alter table outfits add column favourite boolean not null default false;
