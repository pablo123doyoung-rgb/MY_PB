import type { MetadataRoute } from "next";

/** 휴대폰 홈 화면에 추가할 수 있게 하는 정보 — 오프라인 캐시(서비스 워커)는 쓰지 않아 오래된 시세가 남지 않음 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MY PB — 누구나 무료로 쓰는 나만의 PB",
    short_name: "MY PB",
    description: "매일 아침 시장 판단·투자의견·모닝 브리핑",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0e1a33",
    lang: "ko",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
