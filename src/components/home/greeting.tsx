"use client";

import { useEffect, useState } from "react";

const NEUTRAL = "오늘 시장을 5분 안에 정리해 드릴게요.";

/** 시간대에 맞는 인사 (새벽·밤에 '좋은 아침'이 나오지 않게) — 서버 렌더는 중립 문구 */
export function Greeting() {
  const [text, setText] = useState(NEUTRAL);
  useEffect(() => {
    const k = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const h = k.getHours();
    const weekend = k.getDay() === 0 || k.getDay() === 6;
    if (weekend) setText("주말에도 다음 장을 미리 정리해 드릴게요.");
    else if (h >= 5 && h < 11) setText(`좋은 아침입니다. ${NEUTRAL}`);
    else if (h >= 11 && h < 16) setText("오늘 아침 판단과 장중에 확인할 것을 정리해 드릴게요.");
    else setText("오늘 시장을 돌아보고 내일을 미리 준비해 드릴게요.");
  }, []);
  return <h1 className="mt-0.5 text-[22px] font-bold tracking-[-0.02em] text-fg md:text-2xl">{text}</h1>;
}
