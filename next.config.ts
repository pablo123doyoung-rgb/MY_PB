import type { NextConfig } from "next";

// STATIC_EXPORT=1 → 정적 HTML 미리보기용 빌드(out/). 기본 빌드는 서버 모드로,
// 추후 app/api/* Route Handler에서 API 키를 서버 측에서만 다루도록 확장합니다.
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isStatic ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}),
  reactStrictMode: true,
  // 예시 데이터로 만든 옛 화면은 공개하지 않고 실데이터 화면으로 보낸다
  ...(isStatic
    ? {}
    : {
        async redirects() {
          return [
            { source: "/briefing/:path*", destination: "/report/", permanent: false },
            { source: "/briefing", destination: "/report/", permanent: false },
            { source: "/ideas", destination: "/report/#ideas", permanent: false },
            { source: "/research", destination: "/report/", permanent: false },
            { source: "/ai-pb", destination: "/", permanent: false },
            { source: "/stocks", destination: "/pb/", permanent: false },
          ];
        },
      }),
};

export default nextConfig;
