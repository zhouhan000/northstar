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
const moduleContent = [
  {
    title: 'Overview',
    summary: '查看个人工作区与近期计划。',
    heading: '总览将在阶段 3 开放',
    detail:
      '今日焦点、本周进度与北轴会在这里呈现。你现在可以设置日历和个人目标，或管理本地数据。',
  },
  {
    title: 'Academic',
    summary: '集中查看课程和考试准备。',
    heading: '学业将在阶段 4 开放',
    detail: '课程、考试倒计时与复习记录将在此管理。考试期偏好已经可以设置。',
  },
  {
    title: 'Projects',
    summary: '整理长期项目及其交付记录。',
    heading: '项目将在阶段 4 开放',
    detail: '项目、里程碑和成果管理将在阶段 4 接入。',
  },
  {
    title: 'Career',
    summary: '整理技能证据与实习准备。',
    heading: '实习准备将在阶段 5 开放',
    detail: '技能证据矩阵、岗位匹配与投递记录将在阶段 5 接入。',
  },
  {
    title: 'Income',
    summary: '记录副业方向与实际收入。',
    heading: '副业将在阶段 5 开放',
    detail: '订单管理、工时和收入区间将在阶段 5 接入。当前可设置目标区间。',
  },
  {
    title: 'Weekly Review',
    summary: '按周回看投入与成果。',
    heading: '每周复盘将在阶段 6 开放',
    detail: '周统计、复盘记录和历史周将在阶段 6 接入。',
  },
  {
    title: '全部任务',
    summary: '查看和管理任务记录。',
    heading: '任务将在阶段 3 开放',
    detail: '任务编辑、筛选与排序会在阶段 3 接入。',
  },
] as const;

type ModuleContent = (typeof moduleContent)[number];

function Placeholder({ module }: { module: ModuleContent }) {
  return (
    <>
      <PageHeader title={module.title} summary={module.summary} />
      <section className="placeholder" aria-labelledby="module-heading">
        <div className="placeholder__body">
          <h2 id="module-heading">{module.heading}</h2>
          <p className="prose muted">{module.detail}</p>
        </div>
        <div className="placeholder__utility">
          <h3>当前可用</h3>
          <Link to="/settings">打开设置与数据</Link>
        </div>
      </section>
    </>
  );
}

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
  const modules: RouteObject[] = moduleLinks.map(({ path }, index) => ({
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
        <Placeholder module={moduleContent[index]!} />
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
      element: <Placeholder module={moduleContent[5]} />,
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
