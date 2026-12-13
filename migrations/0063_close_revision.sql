alter table close_reports add column if not exists revision integer not null default 1;
