update items set name = 'White Soup Togo Lid S' where id = 'i186';
update items set name = 'White Soup Togo Lid M' where id = 'i187';
update items set name = 'White Soup Togo Lid L' where id = 'i188';

update items
set sort_order = sort_order + 3
where sort_order > (select sort_order from items where id = 'i165')
  and id not in ('i186', 'i187', 'i188');

update items set sort_order = (select sort_order from items where id = 'i165') + 1 where id = 'i186';
update items set sort_order = (select sort_order from items where id = 'i165') + 2 where id = 'i187';
update items set sort_order = (select sort_order from items where id = 'i165') + 3 where id = 'i188';
