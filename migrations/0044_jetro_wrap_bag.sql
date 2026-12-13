update items
set sort_order = sort_order + 2
where sort_order > (select max(sort_order) from items where supplier_id = 'v-sup');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i201', 'v-sup', 'Plastic Wrap', 'BOX', max(sort_order) + 1, true, true, null
from items
where supplier_id = 'v-sup'
on conflict (id) do nothing;

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i202', 'v-sup', 'Produce Bag(소분용)', 'BOX', max(sort_order) + 2, true, true, null
from items
where supplier_id = 'v-sup'
on conflict (id) do nothing;
