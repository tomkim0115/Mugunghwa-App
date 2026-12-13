update items set name = 'Sponge(철수세미)' where id = 'i178';

update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i178');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i203', supplier_id, 'Sponge(스폰지)', unit, sort_order + 1, true, jetro, vendor
from items
where id = 'i178'
on conflict (id) do nothing;
