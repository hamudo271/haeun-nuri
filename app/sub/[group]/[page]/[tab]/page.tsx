import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SubLayout from '@/components/SubLayout';
import SubOutro from '@/components/SubOutro';
import JsonLd from '@/components/JsonLd';
import ClinicPage from '@/components/clinic/ClinicPage';
import { CLINIC_PAGES, clinicTabs, loadClinic } from '@/lib/clinic';
import { ORIGIN, SITE } from '@/lib/site';
import { CLINIC_ID, SEO } from '@/lib/seo';

/**
 * 진료과목의 질환 탭 페이지 — /sub/clinic/page02/back/ (척추관절 > 허리).
 * 화면은 대분류 페이지에서 그 탭을 누른 모습과 같고, 제목·설명·대표 주소·구조화 데이터가 그 질환의 것이다.
 * 검색은 '해운대 척추 한의원'보다 '해운대 허리디스크 한의원'처럼 질환 이름으로 들어오므로 질환마다 제 페이지를 둔다.
 */
type Params = { group: string; page: string; tab: string };
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return CLINIC_PAGES.flatMap((page) => clinicTabs(page).map((t) => ({ group: 'clinic', page, tab: t.slug })));
}

const find = (p: Params) => (p.group === 'clinic' && CLINIC_PAGES.includes(p.page) ? clinicTabs(p.page).find((t) => t.slug === p.tab) : undefined);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  const t = find(p);
  if (!t) return {};
  const og = SEO[`/sub/clinic/${p.page}/`]?.og ?? '/og/home.jpg';
  return {
    title: t.title,
    description: t.description,
    alternates: { canonical: t.href },
    openGraph: { type: 'website', locale: 'ko_KR', siteName: SITE.name, url: t.href, title: t.full, description: t.description, images: [{ url: og, width: 1200, height: 630, alt: t.full }] },
    twitter: { card: 'summary_large_image', title: t.full, description: t.description, images: [og] },
  };
}

export default async function ClinicTabPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  const t = find(p);
  if (!t) notFound();
  const home = `/sub/clinic/${p.page}/`;
  const page = loadClinic(p.page);
  const url = `${ORIGIN}${t.href}`;
  // 다이어트는 질환이 아니라 치료 프로그램
  const kind = p.page === 'page07' ? 'MedicalTherapy' : 'MedicalCondition';
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        '@id': `${url}#webpage`,
        url,
        name: t.full,
        description: t.description,
        inLanguage: 'ko-KR',
        isPartOf: { '@id': `${ORIGIN}/#website` },
        about: t.names.flatMap((n) => n.split(/[/·]/)).map((n) => ({ '@type': kind, name: n.trim() })),
        breadcrumb: { '@id': `${url}#breadcrumb` },
        audience: { '@type': 'Patient' },
        provider: { '@id': CLINIC_ID },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: page.title, item: `${ORIGIN}${home}` },
          { '@type': 'ListItem', position: 3, name: t.label, item: url },
        ],
      },
    ],
  };
  return (
    <SubLayout href={home} detail ld={false}>
      <JsonLd data={graph} />
      <ClinicPage page={page} tab={t.slug} />
      <SubOutro href={home} />
    </SubLayout>
  );
}
