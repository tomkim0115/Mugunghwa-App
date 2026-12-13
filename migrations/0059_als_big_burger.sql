alter table stores add column if not exists brand text not null default 'mugunghwa';
alter table items add column if not exists brand text not null default 'mugunghwa';

insert into stores (id, name, sort_order, brand)
values ('s4', 'Al''s Big Burger', 4, 'als')
on conflict (id) do update
set name = excluded.name, sort_order = excluded.sort_order, brand = excluded.brand;
