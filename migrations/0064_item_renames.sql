update items set name = 'Norson Pork Belly' where id = 'i038';
update items set name = 'Panko(Donkatsu) 습식빵코' where id = 'i063';
update items set name = 'Beef Bulgogi(전각살)' where id = 'i036';
update items set name = '6칸 Banchan Togo' where id = 'i161';

update items
set sort_order = sort_order + 1
where sort_order > (select sort_order from items where id = 'i161');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor, brand)
select 'i204', supplier_id, '6칸 Banchan Togo Lid', unit, sort_order + 1, true, jetro, vendor, brand
from items
where id = 'i161'
on conflict (id) do nothing;
