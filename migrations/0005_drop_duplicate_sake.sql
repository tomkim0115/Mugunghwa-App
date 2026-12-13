-- The paper lists "Sake" twice. Keep the seasoning one; drop the extra.
delete from line_requests where item_id = 'i157';
delete from items where id = 'i157';
