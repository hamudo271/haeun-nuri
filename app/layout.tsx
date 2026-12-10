import type { Metadata, Viewport } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import QuickDock from '@/components/QuickDock';
import Motion from '@/components/Motion';
import { SITE, ORIGIN } from '@/lib/site';
import { clinicGraph, ld } from '@/lib/seo';
import './fonts.css';
import './globals.css';

/* 영문 세리프(Cormorant Garamond): 글꼴 파일을 저장소에 넣어 두고 직접 내보낸다(app/globals.css, public/fonts/cormorant).
   next/font/google 은 빌드할 때마다 구글 서버에서 글꼴을 받는데, 그 접속이 한 번 실패하면 빌드 전체가 실패했다
   (Railway 배포 실패 2026-11-26, 2026-12-10: "next/font/google queries have exactly one entry") */

/* 한글 세리프(메인 첫 화면 제목·의료진 문구): 쓰는 글자만 담은 32KB 글꼴을 직접 내보낸다(app/globals.css 'HN KSerif',
   scripts/fonts/kserif-subset.py). Google 의 Noto Serif KR 은 조각 12개(약 470KB)를 받아 모바일 첫 화면을 늦췄다 */

const DESCRIPTION = '부산 장산역 1번 출구, 해운대 일대를 아우르는 해운누리한의원 | 원인을 치료하는 환자 중심 서비스';

/** 운영 빌드만 검색 수집을 연다: NEXT_PUBLIC_SITE_ENV=production npm run build (빌드 시점에 결정) */
const IS_PROD = process.env.NEXT_PUBLIC_SITE_ENV === 'production';

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description: DESCRIPTION,
  keywords:
    '해운누리한의원,해운대한의원,해운대야간진료,좌동야간진료,장산역야간진료,해운대주말진료,해운대365진료,좌동주말진료,해운대공휴일진료,좌동공휴일진료,장산역공휴일진료,장산역한의원,해운대주말한의원,해운대물리치료,좌동물리치료,장산역물리치료,부산야간진료',
  formatDetection: { telephone: false },
  // 소유 확인: 구글 서치콘솔 · 네이버 서치어드바이저 (지우면 두 곳에서 사이트 확인이 풀린다)
  verification: {
    google: 'yjrIv8R9LRfh11fnDxrmy1S8Ptzk8ETiUssNnAWWntw',
    other: { 'naver-site-verification': 'c3793888820e37cbfb27b4527826ec1c042dc72d' },
  },
  // 파비콘: 구글 검색 결과는 48px 이상(여기선 192)만 쓴다. 원본은 public/icons/mark.svg(로고 무늬), scripts/icons.mjs 로 PNG 생성
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icons/mark.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  // 기본값(페이지가 자기 값을 주지 않을 때). og:url 은 두지 않는다 — 하위 페이지가 홈 주소를 물려받지 않게. 페이지별 값은 lib/seo.ts pageMeta
  openGraph: { type: 'website', locale: 'ko_KR', title: SITE.name, description: DESCRIPTION, siteName: SITE.name, images: [{ url: '/og/home.jpg', width: 1200, height: 630, alt: SITE.name }] },
  twitter: { card: 'summary_large_image', images: ['/og/home.jpg'] },
  // 스테이징은 수집 차단. 운영은 robots 메타를 아예 넣지 않는다(기본값이 index·follow 이고,
  // 404 에는 Next 가 noindex 를 자동으로 한 번 넣으므로 레이아웃 값과 겹치지 않게)
  ...(IS_PROD ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2b2019' };

// 병원 정보(MedicalClinic)·사이트(WebSite) 구조화 데이터 — 페이지별 것은 각 페이지(lib/seo.ts pageGraph)
const JSON_LD = clinicGraph();

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <head>
        {/* RSS 자동 발견: 네이버·구글·피드 리더가 /rss.xml 을 찾는다. 페이지마다 alternates.canonical 을 쓰므로 metadata 대신 여기에 둔다 */}
        <link rel="alternate" type="application/rss+xml" title="해운누리한의원 소식·전문칼럼" href={`${ORIGIN}/rss.xml`} />
        {/* 병원 공식 계정(유튜브·인스타그램·스레드·워드프레스 블로그): 화면에는 안 보이고 소스(Ctrl+U)·검색엔진에 링크로 남는다.
            rel="me" = 이 계정이 이 사이트와 같은 주인. 네이버 플레이스는 계정이 아니라 지도 페이지라 구조화 데이터 sameAs 에만 둔다 */}
        {SITE.profiles
          .filter((u) => !u.includes('map.naver.com'))
          .sort((x, y) => Number(!x.includes('youtube.com')) - Number(!y.includes('youtube.com')))
          .map((u) => (
            <link key={u} rel="me" href={u} />
          ))}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(JSON_LD) }} />
      </head>
      <body id="top">
        <div className="progress" aria-hidden="true">
          <i />
        </div>
        <Header />
        <main>{children}</main>
        <Footer />
        <QuickDock />
        <Motion />
      </body>
    </html>
  );
}
