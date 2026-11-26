import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useStore } from '@/store';
import { Banner, Button, Dialog, LiveRegion } from '../primitives';
import { useWorkspace } from '../workspace';
import { BottomNav, Brand, NavRail, TopNav } from './navigation';

export function AppShell() {
  const { store, exportCurrent } = useWorkspace();
  const { phase, persistence, data } = useStore(store, (state) => state);
  const [overlay, setOverlay] = useState<'shortcuts' | 'quick'>();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const recovering = phase === 'recovery';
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
  const status =
    phase === 'booting'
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
    recovering || error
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
        onHelp={() => setOverlay('shortcuts')}
        recovering={recovering}
      />
      <header className="compact-header">
        <div className="compact-header__bar">
          <Brand link={!recovering} />
          <div className="compact-header__tools">
            {statusView}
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
      >
        {phase === 'ready' && (
          <>
            {persistence.mode === 'memory' && (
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
              <dd>打开快速添加预览</dd>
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
        <Dialog title="快速添加" onClose={() => setOverlay(undefined)}>
          <div className="stack">
            <p className="prose">
              任务表单将在阶段 3 开放。当前可以查看本地数据或编辑偏好。
            </p>
            <div>
              <Link
                to="/settings"
                className="button button--secondary"
                onClick={() => setOverlay(undefined)}
              >
                打开设置与数据
              </Link>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
