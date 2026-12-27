-- Whether this person lets pictures of single garments go to Cloudflare to be redrawn. Empty until they are asked.
alter table profiles add column redraw boolean;
