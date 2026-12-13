alter table close_reports add column if not exists tip_card numeric not null default 0;
alter table close_reports add column if not exists tip_cash numeric not null default 0;
alter table close_reports add column if not exists tip_service numeric not null default 0;
