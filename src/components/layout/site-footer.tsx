"use client";

import { useEffect, useState } from "react";
import { SIMULATE_ERROR_KEY, DATA_SOURCE_MODE } from "@/lib/data-source";
import { Logo } from "./logo";

export function SiteFooter() {
  const [fail, setFail] = useState(false);
  useEffect(() => {
    try {
      setFail(localStorage.getItem(SIMULATE_ERROR_KEY) === "1");
    } catch {}
  }, []);
  const toggle = () => {
    const next = !fail;
    try {
      if (next) localStorage.setItem(SIMULATE_ERROR_KEY, "1");
      else localStorage.removeItem(SIMULATE_ERROR_KEY);
    } catch {}
    setFail(next);
    location.reload();
  };

  return (
    <footer className="mt-16 border-t border-line bg-surface-2 pb-20 md:pb-0">
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 text-xs leading-relaxed text-fg-subtle md:grid-cols-[1fr_auto] lg:px-6">
        <div className="space-y-2">
          <Logo />
          <p className="text-fg-muted">Everyone deserves a private banker. — 누구에게나 열려 있는 나만의 PB</p>
          <p className="max-w-3xl">
            MY PB는 누구나 무료로 쓰는 AI PB입니다. 모든 정보와 판단은 투자 참고용이며 수익을 보장하지 않고, 개인의 투자 성향·자금 상황을 고려한 권유가 아닙니다.
            현재는 시세·순위·리포트 일부가 <strong className="font-medium text-fg-muted">예시 데이터</strong>로 표시되며, 데이터 연동 후 매일 자동으로 갱신됩니다.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <p>
            데이터 소스 모드: <span className="num font-medium text-fg-muted">{DATA_SOURCE_MODE}</span>
          </p>
          <button onClick={toggle} className="rounded-sm border border-line-strong px-2 py-1 text-fg-muted hover:bg-surface">
            {fail ? "로딩 실패 시뮬레이션 끄기" : "로딩 실패 화면 시연하기"}
          </button>
          <p>© 2026 MY PB Prototype</p>
        </div>
      </div>
    </footer>
  );
}
