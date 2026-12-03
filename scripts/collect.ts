/**
 * Vercel 밖(GitHub Actions)에서 수집기를 실행하는 스크립트.
 * SEC EDGAR는 Vercel 서버 주소를 403으로 막아서 여기서 돌림.
 * 사용: npx tsx scripts/collect.ts edgar
 */
import { runCollectors } from "../src/lib/server/collectors";
import type { JobName } from "../src/lib/server/collectors/types";

const jobs = process.argv.slice(2) as JobName[];

runCollectors(jobs)
  .then((reports) => {
    for (const r of reports) console.log(`${r.job}\t${r.status}\t${r.rows}\t${r.note ?? ""}`);
    if (reports.some((r) => r.status === "failed")) process.exit(1);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
