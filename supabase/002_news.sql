-- MY PB 추가 테이블 (뉴스·이슈 신호)
-- Supabase SQL Editor → New query에 붙여 넣고 Run. 여러 번 실행해도 안전합니다.

create table if not exists news_items (
  id            bigint generated always as identity primary key,
  source        text        not null,             -- fed, gdelt 등
  external_id   text        not null,             -- 원문 주소
  title         text        not null,
  url           text,
  publisher     text,                             -- 매체·기관 도메인 (내부용)
  lang          text,
  topic         text,                             -- market, chips, macro, korea, fed_press, fed_speech
  published_at  timestamptz not null,
  meta          jsonb       not null default '{}'::jsonb,
  collected_at  timestamptz not null default now(),
  unique (source, external_id)
);
create index if not exists news_items_published on news_items (published_at desc);

alter table news_items enable row level security;
grant select, insert, update, delete on news_items to service_role;
grant usage, select on all sequences in schema public to service_role;
