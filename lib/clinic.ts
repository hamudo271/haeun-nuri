import photos from './clinic_photos.json';
import { loadPage, type Section } from './content';
import { SITE } from './site';

/**
 * 진료과목 7쪽(자동차사고·척추관절·내과·여성·피부·정신건강·다이어트)을
 * 통이미지 대신 HTML/CSS 로 그리기 위한 데이터.
 * - 글: content/sub_clinic_pageNN.json (원본 이미지와 글자 단위 대조 완료)
 * - 사진: tools/clinic_photos.py 가 원본에서 다시 잘라 낸 것(lib/clinic_photos.json)
 */
type Pic = { src: string; wh: [number, number] };
type PhotoRec = {
  main?: string;
  box?: number[];
  callout?: number[];
  wh?: number[];
  band?: string;
  bandWh?: number[];
  items?: { src: string; wh: number[]; side?: string }[];
};
const PHOTOS = photos as unknown as Record<string, Record<string, PhotoRec>>;

export type ClinicItem = { num?: string; title?: string; text?: string; photo?: Pic };
export type ClinicSection = Omit<Section, 'items' | 'photo'> & {
  photo?: Pic;
  /** 원본 설명 박스 위치(사진 왼쪽 기준 x, 폭) — 블록마다 조금씩 다르다 */
  co?: { x: number; w: number };
  band?: Pic;
  items: ClinicItem[];
  side?: string[];
};
/** 질환 탭 하나 = 제 주소·제목을 가진 페이지 하나(/sub/clinic/page02/back/). 검색은 '해운대 허리디스크 한의원'처럼 질환 이름으로 들어온다 */
export type ClinicTab = { label: string; slug: string; href: string; names: string[]; title: string; full: string; description: string };
export type ClinicPage = { slug: string; href: string; title: string; sections: ClinicSection[]; tabs: string[]; tabInfo: ClinicTab[] };

export const CLINIC_PAGES = ['page01', 'page02', 'page03', 'page04', 'page05', 'page06', 'page07'];

export function isClinic(group: string, page: string) {
  return group === 'clinic' && CLINIC_PAGES.includes(page);
}

const pic = (src?: string, wh?: number[]): Pic | undefined => (src && wh ? { src, wh: [wh[0], wh[1]] } : undefined);

// 여러 질환을 묶은 탭(척추관절의 부위 탭)의 주소. 질환 하나짜리 탭은 그 질환의 id 를 주소로 쓴다
const TAB_SLUG: Record<string, string> = {
  목: 'neck',
  허리: 'back',
  어깨관절: 'shoulder',
  무릎관절: 'knee',
  '발·발목': 'foot-ankle',
  팔꿈치: 'elbow',
  '손목·손': 'wrist-hand',
  기타통증질환: 'other-pain',
};
const clip = (t: string, n = 150) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);

/** 탭마다 주소·검색 제목·설명. 제목과 설명은 원고(질환 이름·한 줄 설명·증상 목록)에 있는 글로만 만든다 */
export function clinicTabs(page: string): ClinicTab[] {
  const data = loadPage(`sub_clinic_${page}`);
  const out: ClinicTab[] = [];
  for (const s of data.sections) {
    if (!s.tab || out.some((t) => t.label === s.tab)) continue;
    const mine = data.sections.filter((x) => x.tab === s.tab);
    const names = mine.map((x) => (x.title ?? '').replace(/\n/g, ' ').trim()).filter(Boolean);
    const slug = TAB_SLUG[s.tab] ?? s.id;
    const head = names.slice(0, 3).join('·').replace(/\//g, '·');
    const title = `${/(치료|다이어트)$/.test(head) ? head : `${head} 치료`} | 해운대 ${data.title} 한의원`;
    const first = mine[0] as Section & { eyebrow?: string; checklist?: string[] };
    const signs = (first.checklist ?? []).slice(0, 3).join(', ');
    const description = clip(
      [`${SITE.name} ${names.join(', ')} 안내.`, first.eyebrow ? `${first.eyebrow} ${names[0]}.` : '', signs ? `이런 증상이 있다면: ${signs}.` : '', '증상과 치료 방법을 확인하세요.']
        .filter(Boolean)
        .join(' '),
    );
    out.push({ label: s.tab, slug, href: `/sub/clinic/${page}/${slug}/`, names, title, full: `${title} | ${SITE.name}`, description });
  }
  return out.length > 1 ? out : [];
}

export function loadClinic(page: string): ClinicPage {
  const slug = `sub_clinic_${page}`;
  const data = loadPage(slug);
  const ph = PHOTOS[slug] ?? {};
  const tabs: string[] = [];
  const sections = data.sections.map((s) => {
    const p = ph[s.id] ?? {};
    if (s.tab && !tabs.includes(s.tab)) tabs.push(s.tab);
    const items = (s.items ?? []).map((it, i) => {
      const ip = p.items?.[i];
      return { num: it.num, title: it.title, text: it.text, photo: pic(ip?.src, ip?.wh) };
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { photo: _p, items: _i, ...rest } = s;
    return {
      ...rest,
      photo: pic(p.main, p.wh),
      co: p.callout && p.box ? { x: p.callout[0] - p.box[0], w: p.callout[2] } : undefined,
      band: pic(p.band, p.bandWh),
      items,
      side: p.items?.map((x) => x.side ?? ''),
    } as ClinicSection;
  });
  return { slug, href: `/sub/clinic/${page}/`, title: data.title, sections, tabs, tabInfo: clinicTabs(page) };
}
