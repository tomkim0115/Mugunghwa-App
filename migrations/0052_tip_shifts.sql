alter table close_reports add column if not exists tip_lunch_card numeric not null default 0;
alter table close_reports add column if not exists tip_lunch_cash numeric not null default 0;
alter table close_reports add column if not exists tip_lunch_service numeric not null default 0;
alter table close_reports add column if not exists tip_dinner_card numeric not null default 0;
alter table close_reports add column if not exists tip_dinner_cash numeric not null default 0;
alter table close_reports add column if not exists tip_dinner_service numeric not null default 0;

update close_reports
set tip_dinner_card = tip_card,
    tip_dinner_cash = tip_cash,
    tip_dinner_service = tip_service
where tip_lunch_card = 0
  and tip_lunch_cash = 0
  and tip_lunch_service = 0
  and tip_dinner_card = 0
  and tip_dinner_cash = 0
  and tip_dinner_service = 0
  and (tip_card > 0 or tip_cash > 0 or tip_service > 0);
