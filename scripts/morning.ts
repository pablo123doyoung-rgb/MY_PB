/**
 * 매일 아침 GitHub Actions에서 실행하는 모닝 파이프라인
 *  1) 뉴스 수집 (간밤 미국 장 마감 뉴스 포함)  2) 주요 기사 PB 코멘트
 *  3) 기본 브리핑·생각의 흐름 카드  4) PB 모닝 노트(초안 → 데스크 검토)  5) 섹터·종목 PB (노트를 하우스 뷰로 반영)
 * 사용: npx tsx scripts/morning.ts [--no-force] [--only=brief|note|podcast|stock] [--all] [--dry] [--sectors=반도체,조선]
 *  종목 PB는 새 재료가 있는 섹터만 Batch API(50% 할인)로 다시 판단. --all은 전 섹터, --dry는 고르기만.
 */
import { runCollectors } from "../src/lib/server/collectors";
import { generateAndSave, notify } from "../src/lib/server/generate";
import { runMorningNote } from "../src/lib/server/morning-note";
import { runPulse } from "../src/lib/server/news-pulse";
import { runPodcast } from "../src/lib/server/podcast";
import { runStockPB } from "../src/lib/server/stock-pb";

const args = process.argv.slice(2);
const force = !args.includes("--no-force"); // 아침 정규 실행은 그날 브리핑을 최신 데이터로 다시 만든다
const only = args.find((a) => a.startsWith("--only="))?.slice(7);
const dateArg = args.find((a) => a.startsWith("--date="))?.slice(7);
const sectorsArg = args.find((a) => a.startsWith("--sectors="))?.slice(10).split(",").filter(Boolean);
const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a);

(async () => {
  const failures: string[] = [];
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      log(name, "시작");
      log(name, JSON.stringify(await fn()).slice(0, 1500));
    } catch (e) {
      failures.push(`${name}: ${(e as Error).message.slice(0, 200)}`);
      log(name, "실패", (e as Error).message);
    }
  };

  if (!only) {
    await step("뉴스 수집", () => runCollectors(["news"]));
    await step("기사 코멘트", () => runPulse());
  }
  if (!only || only === "brief") await step("기본 브리핑", () => generateAndSave({ force }));
  if (!only || only === "note") await step("모닝 노트", () => runMorningNote());
  if (!only || only === "note" || only === "podcast") await step("팟캐스트", () => runPodcast({ date: dateArg }));
  if (!only || only === "stock") await step("종목 PB", () =>
      runStockPB({ concurrency: 4, batch: true, batchWaitMs: 40 * 60_000, all: args.includes("--all"), dryRun: args.includes("--dry"), sectors: sectorsArg }),
    );

  if (failures.length) {
    await notify(`[MY PB] 모닝 파이프라인 일부 실패\n${failures.join("\n")}`);
    if (failures.some((f) => f.startsWith("모닝 노트") || (only === "podcast" && f.startsWith("팟캐스트")))) process.exit(1);
  }
  log("완료");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
