-- Put Jetro items back in their original sections, and only flag them.

alter table items add column if not exists jetro boolean not null default false;

update items set supplier_id = 'v-dry', jetro = true where id = 'i069';
update items set supplier_id = 'v-prep', jetro = true where id in ('i074', 'i075');
update items set supplier_id = 'v-sauce', jetro = true where id in (
  'i083', 'i096', 'i097', 'i110', 'i111', 'i112', 'i121', 'i122', 'i123', 'i124', 'i125', 'i127'
);
update items set supplier_id = 'v-drink', jetro = true where id in (
  'i128', 'i129', 'i130', 'i131', 'i132', 'i133'
);
update items set supplier_id = 'v-alc', jetro = true where id in ('i155', 'i156');
update items set supplier_id = 'v-sup', jetro = true where id in (
  'i172', 'i174', 'i175', 'i176', 'i177', 'i178', 'i179', 'i180', 'i185', 'i189', 'i190'
);
update items set supplier_id = 'v-gas', jetro = true where id in ('i192', 'i193');

delete from supplier_orders where supplier_id in (
  'v-jetro', 'v-jetro-sauce', 'v-jetro-drink', 'v-jetro-alc', 'v-jetro-sup', 'v-jetro-gas'
);
delete from suppliers where id in (
  'v-jetro', 'v-jetro-sauce', 'v-jetro-drink', 'v-jetro-alc', 'v-jetro-sup', 'v-jetro-gas'
);
