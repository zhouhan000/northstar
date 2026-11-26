import { systemClock, type Clock } from '../../domain/clock.ts';
import { addDays, toDateString } from '../../domain/dates.ts';
import type { AppData } from '../../domain/types.ts';
import { createEmpty } from './empty.ts';

export function createDemo(clock: Clock = systemClock): AppData {
  const data = createEmpty();
  const now = clock();
  const label = (value: string) => `[演示] ${value}`;
  const date = (offset: number) =>
    addDays(toDateString(now, data.settings.timezone), offset);
  const record = (id: string) => ({
    id,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    origin: 'demo' as const,
  });

  data.courses = ['离散数学', '数据库原理', '计算机网络'].map(
    (name, index) => ({
      ...record(`course_demo_${index}`),
      name: label(name),
      status: 'active',
      examDate: date(10 + index * 5),
    }),
  );
  data.goals = [
    {
      ...record('goal_demo_portfolio'),
      title: label('整理作品集'),
      area: 'tech',
      status: 'active',
      targetDate: date(35),
    },
  ];
  data.projects = [
    {
      ...record('prj_demo_toolkit'),
      name: label('数据处理练习'),
      kind: 'learning',
      status: 'active',
      stack: ['Python'],
    },
  ];
  data.skills = [
    {
      ...record('skill_demo_python'),
      name: label('Python'),
      category: 'language',
      selfLevel: 2,
    },
    {
      ...record('skill_demo_sql'),
      name: label('SQL'),
      category: 'data',
      selfLevel: null,
    },
  ];
  data.tasks = [
    '复习集合与关系',
    '整理图论笔记',
    '重做递推练习',
    '复习 SQL 查询',
    '总结事务边界',
    '练习索引设计',
    '复习 TCP 握手',
    '归纳 HTTP 状态码',
    '整理网络分层',
    '验证去重逻辑',
    '补充测试用例',
    '整理项目说明',
  ].map((title, index) => ({
    ...record(`task_demo_${index}`),
    title: label(title),
    dueDate: date(index - 2),
    priority: 2,
    kind: index < 9 ? 'review' : 'general',
    status: index === 0 ? 'done' : 'todo',
    completedAt: index === 0 ? now.toISOString() : undefined,
    courseId: index < 9 ? `course_demo_${Math.floor(index / 3)}` : undefined,
    projectId: index >= 9 ? 'prj_demo_toolkit' : undefined,
    skillIds: [],
  }));
  data.knowledgePoints = [
    '集合',
    '有向图',
    '联结',
    '事务',
    '传输层',
    '状态码',
  ].map((title, index) => ({
    ...record(`kp_demo_${index}`),
    courseId: `course_demo_${Math.floor(index / 2)}`,
    title: label(title),
    mastery: index % 3,
  }));
  data.mistakes = ['判断关系是否传递', '选择适当的联结', '识别重传条件'].map(
    (question, index) => ({
      ...record(`mis_demo_${index}`),
      courseId: `course_demo_${index}`,
      knowledgePointId: `kp_demo_${index * 2}`,
      question: label(question),
      cause: 'concept',
      status: 'open',
      reviewCount: 0,
    }),
  );
  data.timeLogs = [30, 45, 60].map((minutes, index) => ({
    ...record(`time_demo_${index}`),
    date: date(-index),
    minutes,
    category: index < 2 ? 'academic' : 'tech',
    taskId: `task_demo_${index < 2 ? index : 9}`,
    note: label('练习用时'),
  }));
  data.milestones = ['完成基础去重', '补齐文档'].map((title, index) => ({
    ...record(`ms_demo_${index}`),
    projectId: 'prj_demo_toolkit',
    title: label(title),
    dueDate: date(7 + index * 8),
    status: 'todo',
  }));
  data.outcomes = [
    {
      ...record('out_demo_script'),
      title: label('去重脚本'),
      kind: 'feature',
      date: date(-3),
      projectId: 'prj_demo_toolkit',
      skillClaims: [{ skillId: 'skill_demo_python', level: 2 }],
    },
    {
      ...record('out_demo_notes'),
      title: label('查询练习笔记'),
      kind: 'writing',
      date: date(-5),
      courseId: 'course_demo_1',
      skillClaims: [{ skillId: 'skill_demo_sql', level: 1 }],
    },
  ];
  data.applications = [
    {
      ...record('app_demo_plan'),
      company: label('示例单位'),
      roleTitle: label('技术实习'),
      status: 'planned',
      deadline: date(20),
    },
  ];
  return data;
}
