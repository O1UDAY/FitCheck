-- Gallery is the look new accounts start with. Accounts that never moved away from the old first look follow it; every look can still be chosen under Account.
alter table profiles alter column theme set default 'gallery';
update profiles set theme = 'gallery' where theme = 'atelier';
