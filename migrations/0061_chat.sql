create table if not exists chat_messages (
  id text primary key,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_created_idx on chat_messages (created_at);
