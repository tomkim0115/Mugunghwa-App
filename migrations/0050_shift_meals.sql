alter table close_shifts add column if not exists lunch_hours numeric not null default 0;
alter table close_shifts add column if not exists dinner_hours numeric not null default 0;

update close_shifts
set dinner_hours = hours
where lunch_hours = 0 and dinner_hours = 0 and hours > 0;
