import { createEmpty } from '../data/seed/empty.ts';
import type { AppData, Task } from '../domain/types.ts';

export const today = '2026-12-02';
const timestamp = '2026-11-26T04:00:00Z';
export const record = (id: string) => ({
  id,
  origin: 'user' as const,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export function fixedWeek(): AppData {
  const data = createEmpty();
  const task = (
    id: string,
    title: string,
    patch: Partial<Task> = {},
  ): Task => ({
    ...record(id),
    title,
    status: 'todo',
    kind: 'general',
    priority: 2,
    skillIds: [],
    ...patch,
  });
  data.courses = [
    {
      ...record('C1'),
      name: '离散数学',
      status: 'active',
      examDate: '2026-12-12',
    },
  ];
  data.projects = [
    {
      ...record('P1'),
      name: 'competition-hub',
      status: 'active',
      kind: 'portfolio',
      stack: [],
    },
  ];
  data.milestones = [
    {
      ...record('M1'),
      title: '竞赛爬虫去重模块',
      projectId: 'P1',
      status: 'todo',
      dueDate: '2026-12-15',
    },
  ];
  data.goals = [
    {
      ...record('G1'),
      title: '2027 暑期实习投递准备',
      area: 'career',
      status: 'active',
      targetDate: '2027-03-01',
    },
  ];
  data.tasks = [
    task('T1', '复习第 3 章', {
      courseId: 'C1',
      dueDate: '2026-12-05',
      kind: 'review',
    }),
    task('T2', '给爬虫加去重', {
      projectId: 'P1',
      dueDate: '2026-12-03',
      priority: 1,
    }),
    task('T3', '写路由', { projectId: 'P1', dueDate: '2026-12-20' }),
    task('T4', '交实验报告', {
      courseId: 'C1',
      dueDate: '2026-11-30',
      priority: 3,
      status: 'doing',
    }),
    task('T5', '完成笔记', {
      dueDate: '2026-12-01',
      status: 'done',
      completedAt: '2026-11-30T04:00:00Z',
    }),
    task('T6', '整理资料', { dueDate: '2026-12-04' }),
    task('T7', '完成复盘', {
      status: 'done',
      completedAt: '2026-12-01T04:00:00Z',
    }),
    task('T8', '弃用草稿', { status: 'dropped', dueDate: today }),
  ];
  data.skills = [
    { ...record('S1'), name: 'FastAPI', category: 'backend', selfLevel: 3 },
  ];
  data.roles = [
    {
      ...record('R1'),
      name: '后端岗（FX）',
      status: 'watching',
      requirements: [
        {
          id: 'req1',
          origin: 'user',
          skillId: 'S1',
          requiredLevel: 3,
          importance: 'must',
        },
      ],
    },
  ];
  data.timeLogs = [
    { ...record('L1'), date: '2026-12-01', category: 'income', minutes: 120 },
    { ...record('L2'), date: '2026-12-02', category: 'income', minutes: 180 },
    { ...record('L3'), date: '2026-12-01', category: 'academic', minutes: 90 },
    { ...record('L4'), date: '2026-11-30', category: 'tech', minutes: 60 },
  ];
  return data;
}
