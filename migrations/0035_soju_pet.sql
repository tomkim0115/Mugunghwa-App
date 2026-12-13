update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i144');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i199', supplier_id, 'Soju Pet(데꼬리)', 'BOX', sort_order + 1, true, false, 'Woobo'
from items
where id = 'i144'
on conflict (id) do nothing;
