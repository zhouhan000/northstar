import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Button, Sheet } from '../primitives';

export const moduleLinks = [
  { path: '/', title: 'Overview', cue: '总览' },
  { path: '/academic', title: 'Academic', cue: '学业' },
  { path: '/projects', title: 'Projects', cue: '项目' },
  { path: '/career', title: 'Career', cue: '实习准备' },
  { path: '/income', title: 'Income', cue: '副业' },
  { path: '/review', title: 'Weekly Review', cue: '每周复盘' },
] as const;

const utilities = [
  { path: '/tasks', title: '全部任务' },
  { path: '/settings', title: '设置与数据' },
];
type Item = { path: string; title: string; cue?: string };

export function Brand({ link = true }: { link?: boolean }) {
  const wordmark = (
    <>
      <svg aria-hidden="true" viewBox="0 0 20 24" fill="currentColor">
        <path d="M10 2 15 9H11.4V22H8.6V9H5Z" />
      </svg>
      <span lang="en">NORTHSTAR</span>
    </>
  );
  return link ? (
    <Link className="brand" to="/" aria-label="NORTHSTAR 总览">
      {wordmark}
    </Link>
  ) : (
    <div className="brand">{wordmark}</div>
  );
}

function MenuLinks({
  items,
  onClick,
}: {
  items: readonly Item[];
  onClick?: () => void;
}) {
  return items.map((item) => (
    <NavLink
      key={item.path}
      to={item.path}
      end={item.path === '/'}
      lang={item.cue ? 'en' : undefined}
      onClick={onClick}
    >
      {item.title}
    </NavLink>
  ));
}

export function NavRail({
  status,
  onHelp,
  recovering,
}: {
  status: ReactNode;
  onHelp: () => void;
  recovering: boolean;
}) {
  return (
    <aside className="rail">
      <Brand link={!recovering} />
      {!recovering && (
        <nav aria-label="主导航" className="rail__links">
          <MenuLinks items={moduleLinks} />
          <div className="rail__tools">
            <MenuLinks items={utilities} />
          </div>
        </nav>
      )}
      <footer className="rail__footer">
        {status}
        {!recovering && (
          <Button variant="text" onClick={onHelp} className="help-link">
            键盘快捷键
          </Button>
        )}
      </footer>
    </aside>
  );
}

export function TopNav() {
  const list = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const nav = list.current;
    if (!nav) return;
    function alignCurrent() {
      if (!nav || !nav.clientWidth) return;
      const link = nav.querySelector('[aria-current="page"]');
      if (!link) return;
      const bounds = nav.getBoundingClientRect();
      const item = link.getBoundingClientRect();
      if (item.right > bounds.right)
        nav.scrollLeft += item.right - bounds.right;
      else if (item.left < bounds.left)
        nav.scrollLeft -= bounds.left - item.left;
    }
    alignCurrent();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(alignCurrent);
    observer?.observe(nav);
    return () => observer?.disconnect();
  }, [pathname]);
  return (
    <nav className="top-nav" aria-label="主导航" ref={list}>
      <MenuLinks items={[...moduleLinks, ...utilities]} />
    </nav>
  );
}

export function BottomNav({ onQuick }: { onQuick: () => void }) {
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(width >= 640px)');
    const closeOnWiderViewport = () => {
      if (query.matches) setMore(false);
    };
    query.addEventListener('change', closeOnWiderViewport);
    return () => query.removeEventListener('change', closeOnWiderViewport);
  }, []);
  const { pathname } = useLocation();
  const moreItems = [...moduleLinks.slice(4), ...utilities];
  const moreActive = moreItems.some(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  );
  return (
    <>
      <div className="mobile-dock">
        <div className="mobile-dock__actions">
          <Button variant="secondary" className="quick-float" onClick={onQuick}>
            快速添加
          </Button>
        </div>
        <nav className="bottom-nav" aria-label="主导航">
          <MenuLinks items={moduleLinks.slice(0, 4)} />
          <button
            type="button"
            aria-expanded={more}
            aria-current={moreActive ? 'location' : undefined}
            aria-haspopup="dialog"
            className={moreActive ? 'is-current' : undefined}
            onClick={() => setMore(true)}
          >
            更多
          </button>
        </nav>
      </div>
      {more && (
        <Sheet title="更多页面" onClose={() => setMore(false)}>
          <nav className="more-menu" aria-label="更多导航">
            <MenuLinks items={moreItems} onClick={() => setMore(false)} />
          </nav>
        </Sheet>
      )}
    </>
  );
}
