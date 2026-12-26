import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { ThemeMode } from '@/data/storage';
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
      <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
        <circle
          cx="14"
          cy="14"
          r="11.5"
          stroke="currentColor"
          strokeOpacity="0.38"
          strokeWidth="1.2"
        />
        <path
          d="M14 2 16.3 11.7 26 14 16.3 16.3 14 26 11.7 16.3 2 14 11.7 11.7Z"
          fill="currentColor"
        />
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

const navPaths: Record<string, string> = {
  '/': 'M3 3h7v10H3z M14 3h7v6h-7z M3 17h7v4H3z M14 13h7v8h-7z',
  '/academic': 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  '/projects': 'M3 5h7l2 3h9v12H3z M3 11h18',
  '/career': 'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0 M12 13v3',
  '/income': 'M3 4v16h18 M7 15l5-6 3 3 6-8 M16 4h5v5',
  '/review': 'M6 3v4 M18 3v4 M3 5h18v16H3z M3 10h18 M9 15l2 2 4-4',
  '/tasks': 'M3 6l2 2 3-4 M11 6h10 M3 13l2 2 3-4 M11 13h10 M11 20h10 M4 20h2',
  '/settings':
    'M3 7h5m4 0h9 M3 17h10m4 0h4 M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  more: 'M4 12h1m6 0h1m6 0h1',
};
function NavIcon({ path }: { path: string }) {
  return (
    <svg
      className="nav-icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={navPaths[path]} />
    </svg>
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

      onClick={onClick}
    >
      <NavIcon path={item.path} />
      <span>{item.cue ?? item.title}</span>
      {item.cue && (
        <span className="nav-english" lang="en">
          {item.path === '/review' ? 'Review' : item.title}
        </span>
      )}
    </NavLink>
  ));
}

export function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: ThemeMode;
  onToggle: () => void;
}) {
  const dark = theme === 'dark';
  return (
    <Button
      variant="text"
      className="theme-toggle"
      onClick={onToggle}
      aria-pressed={dark}
      aria-label={dark ? '切换到浅色模式' : '切换到深色模式'}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {dark ? (
          <path d="M12 4V2m0 20v-2m6.36-13.64 1.42-1.42M4.22 19.78l1.42-1.42M20 12h2M2 12h2m14.36 6.36 1.42 1.42M4.22 4.22l1.42 1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
        ) : (
          <path d="M20.2 14.8A8.2 8.2 0 1 1 9.2 3.8a6.6 6.6 0 0 0 11 11Z" />
        )}
      </svg>
      <span>{dark ? '浅色模式' : '深色模式'}</span>
    </Button>
  );
}

export function NavRail({
  status,
  theme,
  onToggleTheme,
  onHelp,
  recovering,
}: {
  status: ReactNode;
  theme: ThemeMode;
  onToggleTheme: () => void;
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
        <div className="rail__footer-actions">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {!recovering && (
            <Button variant="text" onClick={onHelp} className="help-link">
              键盘快捷键
            </Button>
          )}
        </div>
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
          <Button
            variant="secondary"
            className="quick-float"
            aria-label="快速添加任务"
            onClick={onQuick}
          >
            ＋ 任务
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
            <NavIcon path="more" />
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
