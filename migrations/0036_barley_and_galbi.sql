update items set name = 'Barley Tea(보리차)' where id = 'i137';
update items set name = 'Galbi Jjim(초이스)' where id = 'i027';

update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i027');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i200', supplier_id, 'Galbi Jjim(잘린것)', 'BOX', sort_order + 1, true, false, 'Bizzup'
from items
where id = 'i027'
on conflict (id) do nothing;
