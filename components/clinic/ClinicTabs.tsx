'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Tab = { label: string; href: string; title: string };
/** 제 페이지가 있는 질환(여러 질환을 묶은 탭 안의 질환): 본문 블록의 id, 그 질환 페이지의 주소·제목, 속한 탭 번호 */
type Spot = { id: string; href: string; title: string; k: number };
type Addr = { href: string; title: string };

const here = () => location.pathname.replace(/\/?$/, '/');

/**
 * 진료과목 질환 탭(목·허리·어깨…). 탭마다, 질환마다 제 주소와 제목이 있다
 * (/sub/clinic/page02/back/ = 허리, /sub/clinic/page02/spinal-stenosis/ = 척추관협착증).
 * - 탭은 진짜 링크라 검색엔진이 탭 페이지를 따라가 수집한다.
 * - 누르면 화면은 예전처럼 그 자리에서 바뀌고, 주소와 브라우저 탭 제목만 그 탭의 것으로 바뀐다.
 * - 한 탭에 질환이 여럿이면, 스크롤해서 보고 있는 질환의 주소·제목으로 바뀐다(허리디스크 → 척추관협착증).
 * - 대분류 페이지에는 모든 탭의 본문이 이미 있다. 탭·질환 페이지에는 제 본문만 있으므로 다른 탭은 그 탭 페이지에서 본문을 가져온다
 *   (가져오지 못하면 그 주소로 그냥 이동한다).
 * 밑바탕이 미끄러지는 알약 모양은 기존 상세 탭과 같다.
 */
export default function ClinicTabs({ tabs, home, spots, cur: first, children }: { tabs: Tab[]; home: Addr; spots: Spot[]; cur: number; children: React.ReactNode }) {
  const [cur, setCur] = useState(first);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const ul = useRef<HTMLUListElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  // 지금 화면의 '바탕' 주소: 보고 있는 질환이 없을 때(탭 위쪽) 돌아갈 주소·제목. 처음 들어온 주소에서 시작해 탭을 누르면 그 탭이 된다
  const base = useRef<Addr | null>(null);

  useEffect(() => {
    const k = hover ?? cur;
    const li = ul.current?.querySelectorAll<HTMLElement>('li')[k];
    if (!li || !ind.current) return;
    ind.current.style.width = `${li.offsetWidth}px`;
    ind.current.style.transform = `translateX(${li.offsetLeft}px)`;
  }, [cur, hover]);

  /** k 번 탭의 본문만 보이게 */
  const show = useCallback((k: number) => {
    box.current?.querySelectorAll<HTMLElement>('[data-pane]').forEach((p) => {
      p.hidden = p.dataset.pane !== String(k);
    });
    // 새로 보인 묶음의 등장 연출을 다시 걸기 위해 스크롤 이벤트를 한 번 흘린다
    requestAnimationFrame(() => window.dispatchEvent(new Event('scroll')));
  }, []);
  useEffect(() => show(cur), [cur, show]);

  /** 그 탭의 본문 전부가 화면에 없으면(탭·질환 페이지로 들어온 경우) 그 탭 페이지에서 가져와 붙인다 */
  const ensure = useCallback(
    async (k: number) => {
      const have = box.current?.querySelector<HTMLElement>(`[data-pane="${k}"]`);
      if (have && have.dataset.part === undefined) return true;
      try {
        const res = await fetch(tabs[k].href, { credentials: 'same-origin' });
        if (!res.ok) return false;
        const got = new DOMParser().parseFromString(await res.text(), 'text/html').querySelector(`.cx-tabs [data-pane="${k}"]`);
        if (!got || !more.current) return false;
        const pane = document.importNode(got, true) as HTMLElement;
        pane.hidden = true;
        // 등장 연출(Motion)은 처음 그린 요소만 지켜보므로, 가져온 본문은 바로 보이는 상태로 둔다
        pane.querySelectorAll('[data-rv]').forEach((el) => el.classList.add('is-in'));
        // 질환 하나만 있던 조각은 치워 두고(React 가 그린 것이라 지우지 않는다) 전부가 든 것으로 바꾼다
        if (have) {
          have.hidden = true;
          have.dataset.pane = 'part';
          have.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        }
        more.current.appendChild(pane);
        return true;
      } catch {
        return false;
      }
    },
    [tabs],
  );

  // 스크롤: 보고 있는 질환의 주소·제목으로(기록은 쌓지 않는다). 질환이 화면 가운데쯤에 없으면 바탕 주소로 돌아간다
  useEffect(() => {
    if (!spots.length) return;
    base.current ??= { href: here(), title: document.title };
    let wait = 0;
    const look = () => {
      wait = 0;
      const line = window.innerHeight * 0.4;
      let now: Addr | null = base.current;
      for (const s of spots) {
        if (s.k !== cur) continue;
        const r = document.getElementById(s.id)?.getBoundingClientRect();
        if (r && r.height && r.top <= line && r.bottom > line) now = s;
      }
      if (!now) return;
      if (here() !== now.href) history.replaceState(null, '', now.href);
      if (document.title !== now.title) document.title = now.title;
    };
    const on = () => {
      wait ||= window.setTimeout(look, 120);
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      window.clearTimeout(wait);
    };
  }, [spots, cur]);

  // 뒤로·앞으로: 주소에 맞는 탭을 다시 보여 준다(대분류 주소면 첫 탭, 질환 주소면 그 질환이 든 탭)
  useEffect(() => {
    const onPop = async () => {
      const at = here();
      const spot = spots.find((s) => s.href === at);
      const k = spot ? spot.k : Math.max(0, tabs.findIndex((t) => t.href === at));
      if (!(await ensure(k))) return location.reload();
      base.current = at === home.href ? home : tabs[k];
      document.title = spot ? spot.title : base.current.title;
      setCur(k);
      show(k);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [tabs, home, spots, ensure, show]);

  const pick = async (e: React.MouseEvent, k: number) => {
    // 새 탭·새 창으로 열기는 브라우저에 맡긴다
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (!(await ensure(k))) {
      location.href = tabs[k].href;
      return;
    }
    base.current = tabs[k];
    if (here() !== tabs[k].href) history.pushState(null, '', tabs[k].href);
    document.title = tabs[k].title;
    setCur(k);
    show(k); // 같은 탭이어도(질환 페이지에서 제 탭을 누름) 새로 가져온 본문으로 바꿔 보인다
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
