import { useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { preloadModules } from '@/preload';
import { useStore } from '@/store';
import { TaskForm } from '@/features/tasks';
import { Banner, Button, Dialog, LiveRegion } from '../primitives';
import { useTheme } from '../useTheme';
import { useWorkspace } from '../workspace';
import { BottomNav, Brand, NavRail, ThemeToggle, TopNav } from './navigation';

export function AppShell() {
  const { store, exportCurrent } = useWorkspace();
  const { theme, toggleTheme } = useTheme();
  const { phase, persistence, data } = useStore(store, (state) => state);
  const [overlay, setOverlay] = useState<'shortcuts' | 'quick'>();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const recovering = phase === 'recovery';
  useEffect(() => {
    if (phase !== 'ready') return;
    const run = () => void preloadModules();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(run, 600);
    return () => clearTimeout(id);
  }, [phase]);
  const error = persistence.error;
  const savedAt = persistence.lastSavedAt;
  const time =
    savedAt &&
    new Intl.DateTimeFormat('zh-CN', {
      timeZone: data.settings.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(savedAt));
  const status = persistence.stale
    ? '保存冲突'
    : persistence.demo
      ? '演示模式'
      : phase === 'booting'
        ? '正在载入'
        : recovering
          ? '需要恢复'
          : persistence.mode === 'memory'
            ? '内存模式'
            : error
              ? '保存异常'
              : time
                ? `已保存 ${time}`
                : '尚未保存';
  const tone =
    recovering || persistence.stale || error
      ? 'error'
      : persistence.mode === 'memory'
        ? 'notice'
        : time
          ? 'saved'
          : '';
  const statusView = (
    <span className={`save-state save-state--${tone}`}>{status}</span>
  );

  useEffect(() => {
    if (recovering || phase !== 'ready') return;
    function onKey(event: KeyboardEvent) {
      const target =
        event.target instanceof HTMLElement ? event.target : undefined;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
        ) ||
        document.querySelector('dialog[open]')
      )
        return;
      if (event.key.toLowerCase() === 'q' || event.key === '?') {
        event.preventDefault();
        setOverlay(event.key === '?' ? 'shortcuts' : 'quick');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, recovering]);
  useEffect(() => {
    document.scrollingElement?.scrollTo?.({ top: 0 });
  }, [pathname]);

  if (recovering && pathname !== '/recover')
    return <Navigate to="/recover" replace />;

  return (
    <div className={`shell ${recovering ? 'shell--recovery' : ''}`}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        跳到主要内容
      </a>
      <NavRail
        status={statusView}
        theme={theme}
        onToggleTheme={toggleTheme}
        onHelp={() => setOverlay('shortcuts')}
        recovering={recovering}
      />
      <header className="compact-header">
        <div className="compact-header__bar">
          <Brand link={!recovering} />
          <div className="compact-header__tools">
            {statusView}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            {!recovering && (
              <Button
                variant="text"
                onClick={() => setOverlay('shortcuts')}
                aria-label="键盘快捷键"
              >
                快捷键
              </Button>
            )}
          </div>
        </div>
        {!recovering && <TopNav />}
      </header>
      <main
        id="main-content"
        ref={main}
        tabIndex={-1}
        className="workspace-main"
        data-area={pathname.split('/')[1]}
      >
        {phase === 'ready' && (
          <>
            {persistence.stale && (
              <Banner
                tone="notice"
                title="另一标签页已更新数据"
                action={
                  <>
                    <Button variant="secondary" onClick={exportCurrent}>
                      导出本页草稿
                    </Button>
                    <Button
                      onClick={() => {
                        if (
                          window.confirm(
                            '载入最新数据将放弃本页未保存的修改。确定继续？',
                          )
                        )
                          void store.reloadLatest();
                      }}
                    >
                      载入最新数据
                    </Button>
                  </>
                }
              >
                自动保存已暂停，请先导出需要保留的改动。
              </Banner>
            )}
            {persistence.demo && (
              <Banner
                tone="notice"
                title="当前处于演示工作区 · 个人记录已安全隔离"
                action={
                  <>
                    <Button variant="secondary" onClick={exportCurrent}>
                      先导出演示副本
                    </Button>
                    <Button
                      onClick={() => {
                        if (
                          !persistence.pending ||
                          window.confirm(
                            '演示改动会丢失。如需保留，请取消并先导出演示副本。确定退出？',
                          )
                        )
                          store.exitDemo();
                      }}
                    >
                      退出演示
                    </Button>
                  </>
                }
              >
                刷新或退出后将丢弃演示改动。
              </Banner>
            )}
            {!persistence.demo && persistence.mode === 'memory' && (
              <Banner
                title="本地存储不可用"
                tone="notice"
                action={
                  <Button variant="secondary" onClick={exportCurrent}>
                    导出数据
                  </Button>
                }
              >
                改动不会保存。请在关闭页面前导出备份。
              </Banner>
            )}
            {error &&
              !(
                persistence.mode === 'memory' &&
                error.failure.kind === 'unavailable'
              ) && (
                <Banner
                  tone="error"
                  title={error.step === 'backup' ? '备份失败' : '保存失败'}
                  action={
                    <Button variant="secondary" onClick={exportCurrent}>
                      导出数据
                    </Button>
                  }
                >
                  {error.failure.kind === 'quota'
                    ? '存储空间已满。'
                    : `${error.failure.reason}。`}
                  {error.step === 'backup' || error.step === 'main'
                    ? '现有数据和当前编辑均已保留。'
                    : '编辑仍在本页，请先导出备份。'}
                </Banner>
              )}
          </>
        )}
        {phase === 'booting' ? (
          <LiveRegion>正在载入本地数据</LiveRegion>
        ) : (
          <Outlet />
        )}
      </main>
      {!recovering && phase === 'ready' && (
        <BottomNav onQuick={() => setOverlay('quick')} />
      )}
      {overlay === 'shortcuts' && phase === 'ready' && (
        <Dialog title="键盘快捷键" onClose={() => setOverlay(undefined)}>
          <dl className="shortcut-list">
            <div>
              <dt>
                <kbd>Q</kbd>
              </dt>
              <dd>打开添加任务</dd>
            </div>
            <div>
              <dt>
                <kbd>?</kbd>
              </dt>
              <dd>打开键盘快捷键</dd>
            </div>
            <div>
              <dt>
                <kbd>Esc</kbd>
              </dt>
              <dd>关闭对话框</dd>
            </div>
          </dl>
        </Dialog>
      )}
      {overlay === 'quick' && phase === 'ready' && (
        <TaskForm onClose={() => setOverlay(undefined)} />
      )}
    </div>
  );
}
