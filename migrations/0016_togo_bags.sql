update items set name = 'Togo Bag(Mugunghwa)' where id = 'i184';

update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i184');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i195', supplier_id, 'Togo Bag(Thank you)', unit, sort_order + 1, true, jetro, vendor
from items
where id = 'i184'
on conflict (id) do nothing;
