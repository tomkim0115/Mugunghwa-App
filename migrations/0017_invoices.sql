create table if not exists invoices (
  id text primary key,
  store_id text not null references stores (id),
  image text not null,
  created_at timestamptz not null default now()
);

create index if not exists invoices_store_idx on invoices (store_id, created_at desc);
