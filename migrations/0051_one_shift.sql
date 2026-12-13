alter table close_shifts add column if not exists shift text not null default 'dinner';

update close_shifts
set shift = 'lunch', hours = lunch_hours
where lunch_hours > 0 and dinner_hours = 0;

update close_shifts
set hours = dinner_hours
where shift = 'dinner' and dinner_hours > 0;

insert into close_shifts (id, report_id, area, staff_name, hours, lunch_hours, dinner_hours, tip, sort_order, shift)
select id || '-lunch', report_id, area, staff_name, lunch_hours, lunch_hours, 0, 0, sort_order, 'lunch'
from close_shifts
where lunch_hours > 0 and dinner_hours > 0 and shift <> 'lunch';

update close_shifts
set hours = dinner_hours, lunch_hours = 0, shift = 'dinner'
where lunch_hours > 0 and dinner_hours > 0 and shift <> 'lunch';
