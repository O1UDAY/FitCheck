-- Used only when FILES_IN_DB=1. Deleting a file row deletes its content too.
create table file_data (
  file_id uuid primary key references files(id) on delete cascade,
  data bytea not null
);
