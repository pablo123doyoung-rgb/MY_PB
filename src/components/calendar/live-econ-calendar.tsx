"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * 실시간 경제 캘린더 — Investing.com이 사이트에 붙이라고 무료로 제공하는 위젯(iframe).
 * 위젯 아래 한 줄 표기는 무료 위젯 이용 조건이라 남겨 둡니다.
 */
const COUNTRY_SETS = {
  core: { label: "주요국", ids: [5, 11, 37, 35, 72, 4, 17] }, // 미국·한국·중국·일본·유로존·영국·독일
  kr_us: { label: "미국·한국", ids: [5, 11] },
  all: { label: "전체", ids: [110, 43, 17, 42, 5, 178, 32, 12, 26, 36, 4, 72, 10, 14, 48, 35, 37, 6, 122, 41, 22, 11, 25, 39] },
} as const;
type CountrySet = keyof typeof COUNTRY_SETS;

const RANGES = { day: "오늘", week: "이번 주" } as const;
const IMPORTANCE = { all: { label: "모든 지표", v: "" }, mid: { label: "중요도 2 이상", v: "2,3" }, high: { label: "핵심만", v: "3" } } as const;

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: Record<T, string>; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md border border-line p-0.5">
      {(Object.keys(options) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          aria-pressed={value === k}
          className={cn("rounded px-2.5 py-1 text-xs font-medium", value === k ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
        >
          {options[k]}
        </button>
      ))}
    </div>
  );
}

export function LiveEconCalendar() {
  const [range, setRange] = useState<keyof typeof RANGES>("week");
  const [countries, setCountries] = useState<CountrySet>("core");
  const [imp, setImp] = useState<keyof typeof IMPORTANCE>("mid");

  const src = useMemo(() => {
    const p = new URLSearchParams({
      columns: "exc_flags,exc_currency,exc_importance,exc_actual,exc_forecast,exc_previous",
      features: "datepicker,timezone",
      countries: COUNTRY_SETS[countries].ids.join(","),
      calType: range,
      timeZone: "88",
      lang: "18",
    });
    if (IMPORTANCE[imp].v) p.set("importance", IMPORTANCE[imp].v);
    return `https://sslecal2.investing.com?${p.toString().replace(/%2C/g, ",")}`;
  }, [range, countries, imp]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Seg label="기간" value={range} options={RANGES} onChange={setRange} />
          <Seg label="국가" value={countries} options={{ core: "주요국", kr_us: "미국·한국", all: "전체" }} onChange={setCountries} />
          <Seg label="중요도" value={imp} options={{ all: "모든 지표", mid: "중요도 2 이상", high: "핵심만" }} onChange={setImp} />
        </div>
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          <iframe key={src} src={src} title="경제 캘린더" className="block h-[640px] w-full" frameBorder={0} loading="lazy" />
        </div>
        <p className="mt-1.5 text-[11px] text-fg-subtle">
          실시간 캘린더 제공{" "}
          <a href="https://kr.investing.com/" rel="nofollow noopener noreferrer" target="_blank" className="underline">
            Investing.com 한국어
          </a>
        </p>
      </div>

      <aside className="space-y-4 text-sm">
        <section className="rounded-lg border border-line p-4">
          <h2 className="font-semibold text-fg">PB가 캘린더를 읽는 법</h2>
          <ul className="mt-2 space-y-2 leading-relaxed text-fg-muted">
            <li>
              <b className="font-semibold text-fg">실제치 vs 예상치</b>가 핵심이에요. 숫자 자체보다 예상과 얼마나 어긋났는지가 시장을 움직입니다.
            </li>
            <li>
              시간은 <b className="font-semibold text-fg">한국 시간</b> 기준이에요. 미국 지표는 대부분 밤 10시 30분 전후에 나와 다음 날 아침 국내 장에 반영됩니다.
            </li>
            <li>
              황소 머리 3개(핵심)는 금리·환율을 한 번에 움직일 수 있는 일정이에요. 이런 날은 장 초반 변동성을 염두에 두세요.
            </li>
          </ul>
        </section>
        <section className="rounded-lg border border-line p-4">
          <h2 className="font-semibold text-fg">국내 증시에 특히 중요한 일정</h2>
          <dl className="mt-2 space-y-2.5 leading-relaxed">
            {[
              ["미국 CPI·PCE 물가", "예상보다 높으면 미 금리·달러 상승 → 외국인 수급과 성장주에 부담"],
              ["FOMC·연준 의장 발언", "금리 경로가 바뀌면 원·달러와 코스피 밸류에이션이 같이 움직임"],
              ["미국 고용(비농업·실업률)", "경기 강약 신호. 너무 강해도 금리 부담으로 해석될 수 있음"],
              ["한국 수출입(1일·21일 잠정)", "반도체 수출이 코스피 이익 전망의 선행 지표"],
              ["한은 금통위", "국고채 금리·환율, 은행·증권·건설 업종에 직접 영향"],
              ["중국 PMI·실물지표", "화학·철강·2차전지 소재 등 중국 수요 업종의 방향"],
            ].map(([t, d]) => (
              <div key={t}>
                <dt className="font-medium text-fg">{t}</dt>
                <dd className="text-[13px] text-fg-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </div>
  );
}
