import { createHashRouter, Link, type RouteObject } from 'react-router-dom';
import { OverviewPage } from '@/features/overview';
import { TasksPage } from '@/features/tasks';
import { AcademicPage, CoursePage } from '@/features/academic';
import { ProjectsPage, ProjectPage } from '@/features/projects';
import { SettingsPage } from '@/features/settings';
import { RecoverPage } from '@/features/recover';
import { AppShell } from '@/ui/layout/AppShell';
import { PageHeader } from '@/ui/layout/PageHeader';
import { moduleLinks } from '@/ui/layout/navigation';
import { Banner, Button, EmptyState } from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { useStore } from '@/store';

import { Career } from './features/pathways/Career';
import { Income } from './features/pathways/Income';
import { Review } from './features/review/Review';
function NotFound() {
  return (
    <>
      <PageHeader title="页面不存在" summary="检查页面地址，或返回总览继续。" />
      <EmptyState
        action={
          <Link to="/" className="button">
            返回 Overview
          </Link>
        }
      >
        找不到请求的页面。
      </EmptyState>
    </>
  );
}

export function RouteFallback() {
  const { store, exportCurrent } = useWorkspace();
  const canExport = useStore(
    store,
    (state) => state.phase === 'ready' || state.recovery?.kind === 'migration',
  );
  return (
    <div className="stack">
      <PageHeader
        title="页面载入失败"
        summary="可以返回总览，或导出当前数据后重新打开应用。"
      />
      <Banner tone="error" title="无法显示此页面">
        当前页面遇到了意外错误。
      </Banner>
      <div className="actions">
        <Link to="/" className="button">
          返回 Overview
        </Link>
        {canExport && (
          <Button variant="secondary" onClick={exportCurrent}>
            导出数据
          </Button>
        )}
      </div>
    </div>
  );
}

export function createAppRouter() {
  const modules: RouteObject[] = moduleLinks.map(({ path }) => ({
    path,
    element:
      path === '/career' ? (
        <Career />
      ) : path === '/income' ? (
        <Income />
      ) : path === '/projects' ? (
        <ProjectsPage />
      ) : path === '/academic' ? (
        <AcademicPage />
      ) : path === '/' ? (
        <OverviewPage />
      ) : (
        <Review />
      ),
  }));
  const children: RouteObject[] = [
    ...modules,
    {
      path: '/academic/:courseId',
      element: <CoursePage />,
    },
    {
      path: '/projects/:projectId',
      element: <ProjectPage />,
    },
    ...['/career/skills', '/career/roles/:roleId', '/career/applications'].map(
      (path) => ({
        path,
        element: <Career />,
      }),
    ),
    {
      path: '/review/:weekStart',
      element: <Review />,
    },
    { path: '/tasks', element: <TasksPage /> },
    { path: '/settings', element: <SettingsPage /> },
    { path: '/recover', element: <RecoverPage /> },
    { path: '*', element: <NotFound /> },
  ];
  return createHashRouter([
    {
      element: <AppShell />,
      errorElement: (
        <main className="workspace-main">
          <RouteFallback />
        </main>
      ),
      children: children.map((route) => ({
        ...route,
        errorElement: <RouteFallback />,
      })),
    },
  ]);
}
