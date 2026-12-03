"use client";

import { useEffect, useState } from "react";
import { fmtDateLong, fmtTime } from "@/lib/utils";

/** 현재 한국 시간 (서버 렌더와 어긋나지 않게 마운트 후 표시) */
export function TodayLabel() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date().toISOString());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="h-5 text-[13px] text-fg-muted">
      {now && (
        <>
          {fmtDateLong(now)} · <span className="num">{fmtTime(now)}</span>
        </>
      )}
    </p>
  );
}
