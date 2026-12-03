-- MY PB 데이터베이스 구조
-- Supabase 대시보드 → SQL Editor → New query에 전체를 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 안전합니다(이미 있으면 건너뜀).
--
-- 보안: 모든 테이블에 RLS를 켜고 공개 정책은 만들지 않습니다.
-- 읽기·쓰기는 서버(Vercel 함수, 예약 실행)에서 secret key로만 합니다.

-- 1. 수집 실행 기록 ─ 언제 무엇을 몇 건 모았는지, 실패했는지
create table if not exists collector_runs (
  id           bigint generated always as identity primary key,
  job          text        not null,              -- 예: fred, eia, ecos, dart, edgar
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  status       text        not null default 'running' check (status in ('running','ok','partial','failed')),
  row_count    integer     not null default 0,
  error        text
);
create index if not exists collector_runs_job_started on collector_runs (job, started_at desc);

-- 2. 시계열 지표 ─ 금리, 환율, 유가, 물가 등 숫자 하나짜리 관측값
create table if not exists observations (
  id            bigint generated always as identity primary key,
  source        text        not null,             -- fred, ecos, eia
  series_id     text        not null,             -- 예: DGS10, 722Y001, PET.RWTC.D
  observed_on   date        not null,
  value         numeric,
  unit          text,
  meta          jsonb       not null default '{}'::jsonb,
  collected_at  timestamptz not null default now(),
  unique (source, series_id, observed_on)
);
create index if not exists observations_series on observations (source, series_id, observed_on desc);

-- 3. 공시 ─ 국내 DART, 미국 SEC EDGAR
create table if not exists filings (
  id            bigint generated always as identity primary key,
  source        text        not null check (source in ('dart','edgar')),
  external_id   text        not null,             -- DART 접수번호 / EDGAR accession number
  company       text        not null,
  ticker        text,
  form          text,                             -- 예: 주요사항보고서, 8-K, 10-Q
  title         text        not null,
  filed_at      timestamptz not null,
  url           text,
  meta          jsonb       not null default '{}'::jsonb,
  collected_at  timestamptz not null default now(),
  unique (source, external_id)
);
create index if not exists filings_filed on filings (filed_at desc);
create index if not exists filings_ticker on filings (ticker, filed_at desc);

-- 4. 텔레그램 신호 ─ 원문은 내부 처리용으로만 보관, 화면에 그대로 쓰지 않음
create table if not exists signals (
  id            bigint generated always as identity primary key,
  channel       text        not null,
  message_id    bigint      not null,
  posted_at     timestamptz not null,
  body          text,
  tickers       text[]      not null default '{}',
  keywords      text[]      not null default '{}',
  collected_at  timestamptz not null default now(),
  unique (channel, message_id)
);
create index if not exists signals_posted on signals (posted_at desc);

-- 5. 생각의 흐름 카드 ─ 사실 → 생각 → 질문
create table if not exists thought_cards (
  id            bigint generated always as identity primary key,
  card_date     date        not null,
  lens          text        not null check (lens in ('macro','earnings','industry')),
  topic         text,
  fact          text        not null,
  thought       text        not null,
  question      text        not null,
  durability    text        check (durability in ('noise','watch','trend')),
  source_refs   jsonb       not null default '[]'::jsonb,   -- 내부 검증용, 화면 비표시
  status        text        not null default 'draft' check (status in ('draft','published','rejected')),
  created_at    timestamptz not null default now(),
  published_at  timestamptz
);
create index if not exists thought_cards_date on thought_cards (card_date desc, lens);

-- 6. 모닝브리핑 ─ 하루 한 건
create table if not exists briefings (
  briefing_date date        primary key,
  content       jsonb       not null,
  status        text        not null default 'draft' check (status in ('draft','published')),
  model         text,
  created_at    timestamptz not null default now(),
  published_at  timestamptz,
  revised_at    timestamptz
);

-- 7. 종목 PB 판단 ─ 바뀔 때마다 한 줄씩 쌓아 이력으로 사용
create table if not exists stock_verdicts (
  id            bigint generated always as identity primary key,
  ticker        text        not null,
  action        text        not null check (action in ('buy','accumulate','hold','reduce','sell')),
  previous      text,
  reason        text        not null,
  invalidation  text,                              -- 이 판단이 틀리는 조건
  detail        jsonb       not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index if not exists stock_verdicts_ticker on stock_verdicts (ticker, created_at desc);

-- RLS 켜기 (정책 없음 = 공개 키로는 아무것도 못 읽고 못 씀)
alter table collector_runs  enable row level security;
alter table observations    enable row level security;
alter table filings         enable row level security;
alter table signals         enable row level security;
alter table thought_cards   enable row level security;
alter table briefings       enable row level security;
alter table stock_verdicts  enable row level security;

-- 서버 키(secret key = service_role)에만 테이블 권한 부여
-- 최근 Supabase 프로젝트는 SQL로 만든 테이블에 Data API 권한을 자동으로 주지 않음.
-- 공개 키(anon·authenticated)에는 권한을 주지 않음.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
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
