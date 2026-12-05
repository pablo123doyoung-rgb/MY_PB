/**
 * 코스피 전 종목·나스닥100·ETF 투자의견 (GitHub Actions, 매일 아침 모닝 파이프라인 뒤)
 * 사용: npx tsx scripts/views.ts [--all] [--dry] [--markets=KOSPI,NASDAQ,ETF,US_ETF] [--limit=50] [--tickers=AAPL,005380]
 */
import { backfillPbLatest, loadPbLatest } from "../src/lib/server/pb-latest";
import { runStockViews } from "../src/lib/server/stock-views";

const args = process.argv.slice(2);
const val = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

(async () => {
  if ((await loadPbLatest((x) => x.tier === "core")).length < 50) console.log("요약 채움", await backfillPbLatest());
  const r = await runStockViews({
    all: args.includes("--all"),
    dryRun: args.includes("--dry"),
    markets: val("markets")?.split(",") as never,
    limit: val("limit") ? Number(val("limit")) : undefined,
    tickers: val("tickers")?.split(","),
  });
  console.log(JSON.stringify(r));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
