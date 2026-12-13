alter table close_reports add column if not exists card_sales numeric not null default 0;
alter table close_reports add column if not exists cash_sales numeric not null default 0;
alter table close_reports add column if not exists delivery_sales numeric not null default 0;

update close_reports
set card_sales = sales
where card_sales = 0 and cash_sales = 0 and delivery_sales = 0 and sales > 0;
