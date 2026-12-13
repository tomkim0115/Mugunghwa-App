create table if not exists close_reports (
  id text primary key,
  store_id text not null references stores (id),
  work_date date not null,
  sales numeric not null default 0,
  complaint text not null default '',
  note text not null default '',
  unique (store_id, work_date)
);

create table if not exists close_shifts (
  id text primary key,
  report_id text not null references close_reports (id) on delete cascade,
  area text not null,
  staff_name text not null,
  hours numeric not null default 0,
  tip numeric not null default 0,
  sort_order integer not null default 0
);
