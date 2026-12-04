/**
 * 서버 전용 환경변수 읽기.
 * 이 파일과 src/lib/server/* 는 Route Handler(app/api/*)에서만 import 합니다.
 * 클라이언트 컴포넌트에서 import 하면 키가 번들에 섞일 수 있으니 금지.
 */
if (typeof window !== "undefined") {
  throw new Error("src/lib/server/* 는 서버에서만 사용할 수 있습니다.");
}

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

/** "https://xxx.supabase.co/rest/v1/" 처럼 경로가 붙어 들어와도 주소 앞부분만 사용 */
function origin(v: string | undefined): string | undefined {
  if (!v) return undefined;
  try {
    return new URL(v).origin;
  } catch {
    return v;
  }
}

export const env = {
  supabaseUrl: origin(read("SUPABASE_URL")),
  // 새 키 체계(sb_secret_) 우선, 예전 이름도 허용
  supabaseSecret: read("SUPABASE_SECRET_KEY") ?? read("SUPABASE_SERVICE_ROLE_KEY"),
  fred: read("FRED_API_KEY"),
  ecos: read("ECOS_API_KEY"),
  eia: read("EIA_API_KEY"),
  dart: read("OPEN_DART_API_KEY"),
  /** 공공데이터포털 일반 인증키(Decoding) — 금융위원회_주식시세정보 (개인 모드 전용) */
  dataGoKr: read("DATA_GO_KR_KEY"),
  secEmail: read("SEC_CONTACT_EMAIL"),
  cronSecret: read("CRON_SECRET"),
  telegramBot: read("TELEGRAM_BOT_TOKEN"),
  telegramChat: read("TELEGRAM_ALERT_CHAT_ID"),
};
