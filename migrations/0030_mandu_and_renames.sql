update items set name = 'Seaweed(김가루)' where id = 'i051';
update items set name = 'Capsaicin Powder' where id = 'i119';

update items
set sort_order = sort_order + 3
where sort_order > (select sort_order from items where id = 'i042');

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i196', supplier_id, 'Pork Mandu', 'BOX', sort_order + 1, true, false, 'Bizzup'
from items
where id = 'i042'
on conflict (id) do nothing;

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i197', supplier_id, 'Kimchi Mandu', 'BOX', sort_order + 2, true, false, 'Bizzup'
from items
where id = 'i042'
on conflict (id) do nothing;

insert into items (id, supplier_id, name, unit, sort_order, active, jetro, vendor)
select 'i198', supplier_id, 'Vege Mandu', 'BOX', sort_order + 3, true, false, 'Bizzup'
from items
where id = 'i042'
on conflict (id) do nothing;
