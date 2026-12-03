-- MY PB: AI가 고른 주요 기사 + PB 코멘트
-- Supabase SQL Editor → New query에 붙여 넣고 Run. 여러 번 실행해도 안전합니다.

create table if not exists news_picks (
  id            bigint generated always as identity primary key,
  picked_at     timestamptz not null default now(),
  story_key     text        not null,             -- 같은 사건 중복 방지용 키
  headline      text        not null,             -- AI가 자기 말로 쓴 한 줄 요약
  comment       text        not null,             -- PB 코멘트 (시장 파장)
  impact        text        not null default 'neutral' check (impact in ('positive','neutral','negative')),
  importance    text        not null default 'medium' check (importance in ('high','medium','low')),
  category      text        not null default 'market',
  tickers       text[]      not null default '{}',
  url           text,                             -- 원문 링크
  published_at  timestamptz,
  model         text,
  unique (story_key)
);
create index if not exists news_picks_picked on news_picks (picked_at desc);

alter table news_picks enable row level security;
grant select, insert, update, delete on news_picks to service_role;
grant usage, select on all sequences in schema public to service_role;
