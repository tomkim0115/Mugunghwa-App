create table if not exists stores (
  id text primary key,
  name text not null,
  sort_order integer not null
);

create table if not exists suppliers (
  id text primary key,
  name text not null,
  sort_order integer not null
);

create table if not exists items (
  id text primary key,
  supplier_id text not null references suppliers (id),
  name text not null,
  unit text not null,
  sort_order integer not null,
  active boolean not null default true
);

create table if not exists cycles (
  id text primary key,
  order_date date not null unique,
  created_at timestamptz not null default now()
);

create table if not exists line_requests (
  id text primary key,
  cycle_id text not null references cycles (id),
  store_id text not null references stores (id),
  item_id text not null references items (id),
  qty double precision not null check (qty >= 0 and qty <= 999),
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (cycle_id, store_id, item_id)
);

create index if not exists line_requests_cycle_idx on line_requests (cycle_id);

create table if not exists submissions (
  cycle_id text not null references cycles (id),
  store_id text not null references stores (id),
  memo text not null default '',
  submitted_at timestamptz,
  primary key (cycle_id, store_id)
);

create table if not exists supplier_orders (
  cycle_id text not null references cycles (id),
  supplier_id text not null references suppliers (id),
  ordered_at timestamptz,
  primary key (cycle_id, supplier_id)
);

insert into stores (id, name, sort_order) values
  ('s1', 'El Cerrito', 1),
  ('s2', 'Oakland', 2),
  ('s3', 'Castro Valley', 3)
on conflict (id) do nothing;

insert into suppliers (id, name, sort_order) values
  ('v-veg', '한빛청과', 1),
  ('v-meat', '서울정육', 2),
  ('v-sea', '바다수산', 3),
  ('v-pantry', '고향식품', 4),
  ('v-supply', '클린용품', 5)
on conflict (id) do nothing;

insert into items (id, supplier_id, name, unit, sort_order) values
  ('i01', 'v-veg', '배추', 'kg', 1),
  ('i02', 'v-veg', '무', 'kg', 2),
  ('i03', 'v-veg', '대파', '단', 3),
  ('i04', 'v-veg', '쪽파', '단', 4),
  ('i05', 'v-veg', '양파', 'kg', 5),
  ('i06', 'v-veg', '마늘', 'kg', 6),
  ('i07', 'v-veg', '생강', 'kg', 7),
  ('i08', 'v-veg', '풋고추', 'kg', 8),
  ('i09', 'v-veg', '청양고추', 'kg', 9),
  ('i10', 'v-veg', '상추', '봉', 10),
  ('i11', 'v-veg', '깻잎', '단', 11),
  ('i12', 'v-veg', '오이', 'kg', 12),
  ('i13', 'v-veg', '당근', 'kg', 13),
  ('i14', 'v-veg', '콩나물', 'kg', 14),
  ('i15', 'v-veg', '숙주나물', 'kg', 15),
  ('i16', 'v-veg', '팽이버섯', '봉', 16),
  ('i17', 'v-veg', '애호박', '개', 17),
  ('i18', 'v-veg', '감자', 'kg', 18),
  ('i19', 'v-veg', '양배추', '통', 19),
  ('i20', 'v-meat', '삼겹살', 'kg', 20),
  ('i21', 'v-meat', '목살', 'kg', 21),
  ('i22', 'v-meat', '항정살', 'kg', 22),
  ('i23', 'v-meat', '갈비', 'kg', 23),
  ('i24', 'v-meat', '불고기용 소고기', 'kg', 24),
  ('i25', 'v-meat', '양지', 'kg', 25),
  ('i26', 'v-meat', '닭고기', 'kg', 26),
  ('i27', 'v-meat', '차돌박이', 'kg', 27),
  ('i28', 'v-sea', '오징어', 'kg', 28),
  ('i29', 'v-sea', '새우', 'kg', 29),
  ('i30', 'v-sea', '꽃게', 'kg', 30),
  ('i31', 'v-sea', '조개', 'kg', 31),
  ('i32', 'v-sea', '멸치', 'kg', 32),
  ('i33', 'v-sea', '김', '톳', 33),
  ('i34', 'v-pantry', '쌀', '포', 34),
  ('i35', 'v-pantry', '고추장', 'kg', 35),
  ('i36', 'v-pantry', '된장', 'kg', 36),
  ('i37', 'v-pantry', '간장', 'L', 37),
  ('i38', 'v-pantry', '고춧가루', 'kg', 38),
  ('i39', 'v-pantry', '참기름', '병', 39),
  ('i40', 'v-pantry', '식용유', '통', 40),
  ('i41', 'v-pantry', '설탕', 'kg', 41),
  ('i42', 'v-pantry', '소금', 'kg', 42),
  ('i43', 'v-pantry', '쌈장', 'kg', 43),
  ('i44', 'v-pantry', '계란', '판', 44),
  ('i45', 'v-pantry', '두부', '모', 45),
  ('i46', 'v-pantry', '떡볶이떡', '봉', 46),
  ('i47', 'v-pantry', '배추김치', 'kg', 47),
  ('i48', 'v-pantry', '당면', '봉', 48),
  ('i49', 'v-supply', '위생장갑', '박스', 49),
  ('i50', 'v-supply', '일회용 숟가락', '박스', 50),
  ('i51', 'v-supply', '일회용 젓가락', '박스', 51),
  ('i52', 'v-supply', '냅킨', '박스', 52),
  ('i53', 'v-supply', '위생백', '묶음', 53),
  ('i54', 'v-supply', '랩', '개', 54),
  ('i55', 'v-supply', '호일', '개', 55),
  ('i56', 'v-supply', '쓰레기봉투', '묶음', 56),
  ('i57', 'v-supply', '주방세제', '통', 57)
on conflict (id) do nothing;
