'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Tab = { label: string; href: string; title: string };

/**
 * 진료과목 질환 탭(목·허리·어깨…). 탭마다 제 주소와 제목이 있다(/sub/clinic/page02/back/ = '허리디스크·… 치료').
 * - 탭은 진짜 링크라 검색엔진이 탭 페이지를 따라가 수집한다.
 * - 누르면 화면은 예전처럼 그 자리에서 바뀌고, 주소와 브라우저 탭 제목만 그 탭의 것으로 바뀐다.
 * - 대분류 페이지에는 모든 탭의 본문이 이미 있다. 탭 페이지에는 제 본문만 있으므로 다른 탭은 그 탭 페이지에서 본문을 가져온다
 *   (가져오지 못하면 그 주소로 그냥 이동한다).
 * 밑바탕이 미끄러지는 알약 모양은 기존 상세 탭과 같다.
 */
export default function ClinicTabs({ tabs, home, cur: first, children }: { tabs: Tab[]; home: { href: string; title: string }; cur: number; children: React.ReactNode }) {
  const [cur, setCur] = useState(first);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const ul = useRef<HTMLUListElement>(null);
  const ind = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const k = hover ?? cur;
    const li = ul.current?.querySelectorAll<HTMLElement>('li')[k];
    if (!li || !ind.current) return;
    ind.current.style.width = `${li.offsetWidth}px`;
    ind.current.style.transform = `translateX(${li.offsetLeft}px)`;
  }, [cur, hover]);

  useEffect(() => {
    box.current?.querySelectorAll<HTMLElement>('[data-pane]').forEach((p) => {
      p.hidden = p.dataset.pane !== String(cur);
    });
    // 새로 보인 묶음의 등장 연출을 다시 걸기 위해 스크롤 이벤트를 한 번 흘린다
    requestAnimationFrame(() => window.dispatchEvent(new Event('scroll')));
  }, [cur]);

  /** 그 탭의 본문이 화면에 없으면(탭 페이지로 들어온 경우) 그 탭 페이지에서 가져와 붙인다 */
  const ensure = useCallback(
    async (k: number) => {
      if (box.current?.querySelector(`[data-pane="${k}"]`)) return true;
      try {
        const res = await fetch(tabs[k].href, { credentials: 'same-origin' });
        if (!res.ok) return false;
        const got = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector(`.cx-tabs [data-pane="${k}"]`);
        if (!got || !more.current) return false;
        const pane = document.importNode(got, true) as HTMLElement;
        pane.hidden = true;
        // 등장 연출(Motion)은 처음 그린 요소만 지켜보므로, 가져온 본문은 바로 보이는 상태로 둔다
        pane.querySelectorAll('[data-rv]').forEach((el) => el.classList.add('is-in'));
        more.current.appendChild(pane);
        return true;
      } catch {
        return false;
      }
    },
    [tabs],
  );

  // 뒤로·앞으로: 주소에 맞는 탭을 다시 보여 준다(대분류 주소면 첫 탭)
  useEffect(() => {
    const onPop = async () => {
      const here = location.pathname.replace(/\/?$/, '/');
      const k = Math.max(0, tabs.findIndex((t) => t.href === here));
      if (!(await ensure(k))) return location.reload();
      document.title = here === home.href ? home.title : tabs[k].title;
      setCur(k);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [tabs, home, ensure]);

  const pick = async (e: React.MouseEvent, k: number) => {
    // 새 탭·새 창으로 열기는 브라우저에 맡긴다
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (!(await ensure(k))) {
      location.href = tabs[k].href;
      return;
    }
    if (location.pathname.replace(/\/?$/, '/') !== tabs[k].href) history.pushState(null, '', tabs[k].href);
    document.title = tabs[k].title;
    setCur(k);
    const top = box.current ? box.current.getBoundingClientRect().top + window.scrollY - 150 : 0;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <div className="cx-tabs" ref={box}>
      <nav className="dt-nav" aria-label="질환 선택">
        <ul ref={ul} onMouseLeave={() => setHover(null)}>
          <span className="dt-ind" ref={ind} aria-hidden="true" />
          {tabs.map((t, k) => (
            <li key={t.href}>
              <a href={t.href} aria-current={cur === k ? 'true' : undefined} className={cur === k ? 'is-on' : ''} onClick={(e) => pick(e, k)} onMouseEnter={() => setHover(k)}>
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {children}
      <div ref={more} />
    </div>
  );
}
