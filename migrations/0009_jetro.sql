-- These items are not ordered from a vendor. Each store buys them at Jetro.

insert into suppliers (id, name, sort_order) values
  ('v-jetro', 'Jetro · 직접 구매', 11)
on conflict (id) do update set name = excluded.name, sort_order = excluded.sort_order;

update items set supplier_id = 'v-jetro' where id in (
  'i069',
  'i074',
  'i075',
  'i083',
  'i096',
  'i097',
  'i110',
  'i111',
  'i112',
  'i121',
  'i122',
  'i123',
  'i124',
  'i125',
  'i127',
  'i128',
  'i129',
  'i130',
  'i131',
  'i132',
  'i133',
  'i155',
  'i156',
  'i172',
  'i174',
  'i175',
  'i176',
  'i177',
  'i178',
  'i179',
  'i180',
  'i185',
  'i189',
  'i190',
  'i192',
  'i193'
);
