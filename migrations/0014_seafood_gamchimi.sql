update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i116');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro)
select 'i194', supplier_id, 'Seafood Gamchimi', 'BOX', sort_order + 1, true, false
from items
where id = 'i116'
on conflict (id) do nothing;
