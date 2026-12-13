-- Split the Jetro shopping list into kinds, in shopping order.

update suppliers set name = 'Jetro · 식품', sort_order = 11 where id = 'v-jetro';

insert into suppliers (id, name, sort_order) values
  ('v-jetro-sauce', 'Jetro · 양념', 12),
  ('v-jetro-drink', 'Jetro · 음료', 13),
  ('v-jetro-alc', 'Jetro · 주류', 14),
  ('v-jetro-sup', 'Jetro · 소모품', 15),
  ('v-jetro-gas', 'Jetro · 가스', 16)
on conflict (id) do update set name = excluded.name, sort_order = excluded.sort_order;

update items set supplier_id = 'v-jetro' where id in ('i069', 'i074', 'i075');
update items set supplier_id = 'v-jetro-sauce' where id in (
  'i083', 'i096', 'i097', 'i110', 'i111', 'i112', 'i121', 'i122', 'i123', 'i124', 'i125', 'i127'
);
update items set supplier_id = 'v-jetro-drink' where id in (
  'i128', 'i129', 'i130', 'i131', 'i132', 'i133'
);
update items set supplier_id = 'v-jetro-alc' where id in ('i155', 'i156');
update items set supplier_id = 'v-jetro-sup' where id in (
  'i172', 'i174', 'i175', 'i176', 'i177', 'i178', 'i179', 'i180', 'i185', 'i189', 'i190'
);
update items set supplier_id = 'v-jetro-gas' where id in ('i192', 'i193');
