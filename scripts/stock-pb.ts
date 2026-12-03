/**
 * 매일 아침 GitHub Actions에서 실행: 섹터·종목별 PB 포지션 생성
 * 사용: npx tsx scripts/stock-pb.ts [섹터명 ...]
 */
import { runStockPB } from "../src/lib/server/stock-pb";

runStockPB({ sectors: process.argv.slice(2) })
  .then((r) => {
    console.log(JSON.stringify(r));
    if (r.stocks === 0) process.exit(1);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
