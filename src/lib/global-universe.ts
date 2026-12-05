/**
 * 해외 종목·ETF 목록 (공개 화면 검색·투자의견 대상).
 * 나스닥100 구성 종목(2026년 말 기준)과 미국 주요 ETF. 국내 ETF는 공공데이터 수집으로 채운다.
 */
export interface GlobalItem {
  ticker: string;
  name: string; // 한글 이름(검색용)
  nameEn: string;
  sector: string; // MY PB 섹터 이름
  market: "NASDAQ" | "US_ETF";
  /** ETF: 무엇을 따라가는지 한 줄 */
  desc?: string;
}

const S = (sector: string, rows: [string, string, string][]): GlobalItem[] =>
  rows.map(([ticker, name, nameEn]) => ({ ticker, name, nameEn, sector, market: "NASDAQ" as const }));

export const US_STOCKS: GlobalItem[] = [
  ...S("미국 반도체", [
    ["NVDA", "엔비디아", "Nvidia"],
    ["AVGO", "브로드컴", "Broadcom"],
    ["AMD", "AMD", "Advanced Micro Devices"],
    ["ASML", "ASML", "ASML Holding"],
    ["ARM", "Arm", "Arm Holdings"],
    ["QCOM", "퀄컴", "Qualcomm"],
    ["TXN", "텍사스인스트루먼트", "Texas Instruments"],
    ["ADI", "아날로그디바이스", "Analog Devices"],
    ["AMAT", "어플라이드머티리얼즈", "Applied Materials"],
    ["LRCX", "램리서치", "Lam Research"],
    ["KLAC", "KLA", "KLA Corporation"],
    ["MU", "마이크론", "Micron Technology"],
    ["INTC", "인텔", "Intel"],
    ["MRVL", "마벨", "Marvell Technology"],
    ["MCHP", "마이크로칩", "Microchip Technology"],
    ["NXPI", "NXP", "NXP Semiconductors"],
    ["MPWR", "모놀리식파워", "Monolithic Power Systems"],
    ["ALAB", "아스테라랩스", "Astera Labs"],
    ["TER", "테라다인", "Teradyne"],
    ["SNDK", "샌디스크", "Sandisk"],
    ["STX", "시게이트", "Seagate Technology"],
    ["WDC", "웨스턴디지털", "Western Digital"],
    ["LITE", "루멘텀", "Lumentum"],
  ]),
  ...S("미국 빅테크·플랫폼", [
    ["AAPL", "애플", "Apple"],
    ["MSFT", "마이크로소프트", "Microsoft"],
    ["GOOGL", "알파벳A", "Alphabet Class A"],
    ["GOOG", "알파벳C", "Alphabet Class C"],
    ["AMZN", "아마존", "Amazon"],
    ["META", "메타", "Meta Platforms"],
    ["NFLX", "넷플릭스", "Netflix"],
    ["TSLA", "테슬라", "Tesla"],
    ["PDD", "PDD홀딩스", "PDD Holdings"],
    ["MELI", "메르카도리브레", "Mercado Libre"],
    ["SHOP", "쇼피파이", "Shopify"],
    ["BKNG", "부킹홀딩스", "Booking Holdings"],
    ["ABNB", "에어비앤비", "Airbnb"],
    ["DASH", "도어대시", "DoorDash"],
    ["APP", "앱러빈", "AppLovin"],
  ]),
  ...S("미국 소프트웨어·AI 인프라", [
    ["PLTR", "팔란티어", "Palantir Technologies"],
    ["ADBE", "어도비", "Adobe"],
    ["INTU", "인튜이트", "Intuit"],
    ["CRWD", "크라우드스트라이크", "CrowdStrike"],
    ["PANW", "팔로알토네트웍스", "Palo Alto Networks"],
    ["FTNT", "포티넷", "Fortinet"],
    ["DDOG", "데이터독", "Datadog"],
    ["WDAY", "워크데이", "Workday"],
    ["ADSK", "오토데스크", "Autodesk"],
    ["CDNS", "케이던스", "Cadence Design Systems"],
    ["SNPS", "시놉시스", "Synopsys"],
    ["ROP", "로퍼테크놀로지스", "Roper Technologies"],
    ["TRI", "톰슨로이터", "Thomson Reuters"],
    ["MSTR", "마이크로스트래티지", "MicroStrategy"],
    ["CRWV", "코어위브", "CoreWeave"],
    ["NBIS", "네비우스", "Nebius Group"],
    ["CSCO", "시스코", "Cisco"],
    ["EA", "일렉트로닉아츠", "Electronic Arts"],
    ["TTWO", "테이크투", "Take-Two Interactive"],
  ]),
  ...S("미국 헬스케어", [
    ["AMGN", "암젠", "Amgen"],
    ["GILD", "길리어드", "Gilead Sciences"],
    ["VRTX", "버텍스", "Vertex Pharmaceuticals"],
    ["REGN", "리제네론", "Regeneron Pharmaceuticals"],
    ["ALNY", "앨나일람", "Alnylam Pharmaceuticals"],
    ["ISRG", "인튜이티브서지컬", "Intuitive Surgical"],
    ["IDXX", "아이덱스", "Idexx Laboratories"],
    ["DXCM", "덱스콤", "DexCom"],
    ["GEHC", "GE헬스케어", "GE HealthCare"],
  ]),
  ...S("미국 소비재·유통", [
    ["COST", "코스트코", "Costco"],
    ["WMT", "월마트", "Walmart"],
    ["PEP", "펩시코", "PepsiCo"],
    ["MDLZ", "몬덜리즈", "Mondelez International"],
    ["MNST", "몬스터베버리지", "Monster Beverage"],
    ["KDP", "큐리그닥터페퍼", "Keurig Dr Pepper"],
    ["KHC", "크래프트하인즈", "Kraft Heinz"],
    ["CCEP", "코카콜라유로퍼시픽", "Coca-Cola Europacific Partners"],
    ["SBUX", "스타벅스", "Starbucks"],
    ["MAR", "메리어트", "Marriott International"],
    ["ORLY", "오라일리", "O'Reilly Automotive"],
    ["ROST", "로스스토어", "Ross Stores"],
    ["CPRT", "코파트", "Copart"],
    ["WBD", "워너브라더스디스커버리", "Warner Bros. Discovery"],
    ["CMCSA", "컴캐스트", "Comcast"],
    ["TMUS", "T모바일", "T-Mobile US"],
  ]),
  ...S("미국 산업재·금융서비스", [
    ["HON", "하니웰", "Honeywell"],
    ["ADP", "ADP", "Automatic Data Processing"],
    ["PAYX", "페이첵스", "Paychex"],
    ["PYPL", "페이팔", "PayPal"],
    ["CTAS", "신타스", "Cintas"],
    ["FAST", "파스널", "Fastenal"],
    ["CSX", "CSX", "CSX Corporation"],
    ["ODFL", "올드도미니언", "Old Dominion Freight Line"],
    ["PCAR", "팩카", "Paccar"],
    ["AXON", "액손", "Axon Enterprise"],
    ["FER", "페로비알", "Ferrovial"],
    ["RKLB", "로켓랩", "Rocket Lab"],
    ["LIN", "린데", "Linde"],
  ]),
  ...S("미국 에너지·유틸리티", [
    ["CEG", "컨스텔레이션에너지", "Constellation Energy"],
    ["AEP", "아메리칸일렉트릭파워", "American Electric Power"],
    ["EXC", "엑셀론", "Exelon"],
    ["XEL", "엑셀에너지", "Xcel Energy"],
    ["BKR", "베이커휴즈", "Baker Hughes"],
    ["FANG", "다이아몬드백에너지", "Diamondback Energy"],
  ]),
];

const E = (sector: string, rows: [string, string, string, string][]): GlobalItem[] =>
  rows.map(([ticker, name, nameEn, desc]) => ({ ticker, name, nameEn, sector, desc, market: "US_ETF" as const }));

export const US_ETFS: GlobalItem[] = [
  ...E("미국 지수 ETF", [
    ["SPY", "SPDR S&P500", "SPDR S&P 500 ETF", "미국 S&P500 지수"],
    ["VOO", "뱅가드 S&P500", "Vanguard S&P 500 ETF", "미국 S&P500 지수"],
    ["IVV", "iShares S&P500", "iShares Core S&P 500 ETF", "미국 S&P500 지수"],
    ["QQQ", "인베스코 QQQ", "Invesco QQQ Trust", "나스닥100 지수"],
    ["DIA", "SPDR 다우존스", "SPDR Dow Jones Industrial Average ETF", "다우존스 30 지수"],
    ["IWM", "iShares 러셀2000", "iShares Russell 2000 ETF", "미국 중소형주(러셀2000)"],
    ["VTI", "뱅가드 토탈마켓", "Vanguard Total Stock Market ETF", "미국 주식시장 전체"],
    ["TQQQ", "프로셰어즈 QQQ 3배", "ProShares UltraPro QQQ", "나스닥100 일간 수익률 3배 (레버리지)"],
    ["SQQQ", "프로셰어즈 QQQ 인버스 3배", "ProShares UltraPro Short QQQ", "나스닥100 일간 수익률 -3배 (인버스 레버리지)"],
  ]),
  ...E("미국 섹터·테마 ETF", [
    ["SOXX", "iShares 반도체", "iShares Semiconductor ETF", "미국 반도체 기업"],
    ["SMH", "반에크 반도체", "VanEck Semiconductor ETF", "글로벌 대형 반도체 기업"],
    ["SOXL", "디렉시온 반도체 3배", "Direxion Daily Semiconductor Bull 3X", "반도체 지수 일간 수익률 3배 (레버리지)"],
    ["XLK", "기술주 섹터 SPDR", "Technology Select Sector SPDR", "S&P500 정보기술 섹터"],
    ["XLF", "금융 섹터 SPDR", "Financial Select Sector SPDR", "S&P500 금융 섹터"],
    ["XLE", "에너지 섹터 SPDR", "Energy Select Sector SPDR", "S&P500 에너지 섹터"],
    ["XLV", "헬스케어 섹터 SPDR", "Health Care Select Sector SPDR", "S&P500 헬스케어 섹터"],
    ["XLI", "산업재 섹터 SPDR", "Industrial Select Sector SPDR", "S&P500 산업재 섹터"],
    ["XLY", "경기소비재 섹터 SPDR", "Consumer Discretionary Select Sector SPDR", "S&P500 경기소비재 섹터"],
    ["XLP", "필수소비재 섹터 SPDR", "Consumer Staples Select Sector SPDR", "S&P500 필수소비재 섹터"],
    ["XLU", "유틸리티 섹터 SPDR", "Utilities Select Sector SPDR", "S&P500 유틸리티 섹터"],
    ["ARKK", "ARK 이노베이션", "ARK Innovation ETF", "파괴적 혁신 성장주 (액티브)"],
    ["SCHD", "슈왑 미국 배당", "Schwab U.S. Dividend Equity ETF", "미국 배당성장 우량주"],
    ["JEPI", "JP모건 프리미엄인컴", "JPMorgan Equity Premium Income ETF", "S&P500 + 커버드콜 월배당"],
    ["JEPQ", "JP모건 나스닥 프리미엄인컴", "JPMorgan Nasdaq Equity Premium Income ETF", "나스닥100 + 커버드콜 월배당"],
    ["VNQ", "뱅가드 리츠", "Vanguard Real Estate ETF", "미국 리츠(부동산)"],
  ]),
  ...E("해외 국가 ETF", [
    ["EEM", "iShares 신흥국", "iShares MSCI Emerging Markets ETF", "신흥국 주식"],
    ["EWY", "iShares 한국", "iShares MSCI South Korea ETF", "한국 주식 (MSCI Korea)"],
    ["EWJ", "iShares 일본", "iShares MSCI Japan ETF", "일본 주식"],
    ["FXI", "iShares 중국 대형주", "iShares China Large-Cap ETF", "중국 대형주"],
  ]),
  ...E("채권·원자재·가상자산 ETF", [
    ["TLT", "iShares 미국 장기국채", "iShares 20+ Year Treasury Bond ETF", "미국 국채 20년 이상"],
    ["IEF", "iShares 미국 중기국채", "iShares 7-10 Year Treasury Bond ETF", "미국 국채 7~10년"],
    ["SHY", "iShares 미국 단기국채", "iShares 1-3 Year Treasury Bond ETF", "미국 국채 1~3년"],
    ["SGOV", "iShares 초단기국채", "iShares 0-3 Month Treasury Bond ETF", "미국 국채 3개월 이하 (현금성)"],
    ["LQD", "iShares 투자등급 회사채", "iShares iBoxx Investment Grade Corporate Bond ETF", "미국 투자등급 회사채"],
    ["HYG", "iShares 하이일드 회사채", "iShares iBoxx High Yield Corporate Bond ETF", "미국 하이일드(투기등급) 회사채"],
    ["AGG", "iShares 미국 종합채권", "iShares Core U.S. Aggregate Bond ETF", "미국 채권시장 전체"],
    ["GLD", "SPDR 금", "SPDR Gold Shares", "금 현물"],
    ["SLV", "iShares 은", "iShares Silver Trust", "은 현물"],
    ["USO", "미국 원유", "United States Oil Fund", "WTI 원유 선물"],
    ["IBIT", "iShares 비트코인", "iShares Bitcoin Trust", "비트코인 현물"],
  ]),
];

export const GLOBAL_ITEMS = [...US_STOCKS, ...US_ETFS];
export const globalByTicker = new Map(GLOBAL_ITEMS.map((s) => [s.ticker, s]));
