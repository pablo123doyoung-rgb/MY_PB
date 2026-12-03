/**
 * 30분마다 GitHub Actions에서 실행: 뉴스 수집 → 주요 기사 선별 + PB 코멘트
 * 사용: npx tsx scripts/pulse.ts
 */
import { runCollectors } from "../src/lib/server/collectors";
import { runPulse } from "../src/lib/server/news-pulse";

(async () => {
  const reports = await runCollectors(["news"]);
  for (const r of reports) console.log(`${r.job}\t${r.status}\t${r.rows}\t${r.note ?? ""}`);
  const result = await runPulse();
  console.log("pulse", JSON.stringify(result));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
