alter table chat_messages add column if not exists image text;
alter table chat_messages alter column body set default '';
