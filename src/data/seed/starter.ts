import { systemClock, type Clock } from '../../domain/clock.ts';
import type { AppData } from '../../domain/types.ts';
import { createEmpty } from './empty.ts';

const skills = {
  python: ['Python', 'language'],
  algorithms: ['数据结构与算法', 'cs'],
  http: ['HTTP 与 REST', 'backend'],
  fastapi: ['FastAPI', 'backend'],
  sql: ['SQL', 'data'],
  sqlite: ['SQLite', 'data'],
  databases: ['MySQL/PostgreSQL', 'data'],
  git: ['Git 与 GitHub', 'tools'],
  linux: ['Linux 基础', 'tools'],
  docker: ['Docker 基础', 'tools'],
  pytest: ['pytest 测试', 'tools'],
  redis: ['Redis', 'backend'],
  async: ['异步编程', 'backend'],
  llm: ['LLM API 调用', 'ai'],
  prompts: ['提示词与结构化输出', 'ai'],
  retrieval: ['Embedding 与向量检索', 'ai'],
  rag: ['RAG 流程', 'ai'],
  evaluation: ['评估与调试', 'ai'],
  cleaning: ['数据清洗', 'data'],
} as const satisfies Record<
  string,
  readonly [string, AppData['skills'][number]['category']]
>;

type Requirement = readonly [
  keyof typeof skills,
  number,
  AppData['roles'][number]['requirements'][number]['importance'],
];

export function createStarter(clock: Clock = systemClock): AppData {
  const data = createEmpty();
  const now = clock().toISOString();
  const record = (id: string) => ({
    id,
    createdAt: now,
    updatedAt: now,
    origin: 'seed' as const,
  });
  data.goals = [
    {
      ...record('goal_seed_exam'),
      title: '完成本学期期末考试',
      area: 'academic',
      status: 'active',
    },
    {
      ...record('goal_seed_internship'),
      title: '2027 暑期技术实习投递准备',
      area: 'career',
      status: 'active',
      targetDate: '2027-03-01',
    },
    {
      ...record('goal_seed_showcase'),
      title: '让 competition-hub 达到可展示版本',
      area: 'tech',
      status: 'active',
    },
    {
      ...record('goal_seed_python'),
      title: '掌握 Python 数据结构与算法基础',
      area: 'tech',
      status: 'active',
    },
    {
      ...record('goal_seed_tool'),
      title: '做出第一个可交付的 Python 工具',
      area: 'income',
      status: 'active',
    },
  ];
  data.projects = [
    'student-data-platform',
    'competition-hub',
    'python-ai-growth-archive',
  ].map((name) => ({
    ...record(`prj_seed_${name}`),
    name,
    kind: 'portfolio',
    status: 'active',
    stack: ['Python'],
  }));
  data.skills = Object.entries(skills).map(([key, [name, category]]) => ({
    ...record(`skill_seed_${key}`),
    name,
    category,
    selfLevel: null,
  }));
  const role = (
    key: string,
    name: string,
    requirements: readonly Requirement[],
  ): AppData['roles'][number] => ({
    ...record(`role_seed_${key}`),
    name,
    status: 'watching',
    requirements: requirements.map(([skill, requiredLevel, importance]) => ({
      id: `req_seed_${key}_${skill}`,
      skillId: `skill_seed_${skill}`,
      requiredLevel,
      importance,
      origin: 'seed',
      sourceNote: '通用起点，非实时招聘数据，请用真实 JD 替换',
    })),
  });
  data.roles = [
    role('backend', 'Python Backend Developer', [
      ['python', 3, 'must'],
      ['http', 3, 'must'],
      ['fastapi', 3, 'must'],
      ['sql', 3, 'must'],
      ['algorithms', 2, 'important'],
      ['sqlite', 2, 'important'],
      ['databases', 2, 'important'],
      ['git', 2, 'important'],
      ['linux', 2, 'important'],
      ['pytest', 2, 'important'],
      ['docker', 2, 'bonus'],
      ['redis', 2, 'bonus'],
    ]),
    role('ai', 'AI Application Developer', [
      ['python', 3, 'must'],
      ['llm', 3, 'must'],
      ['prompts', 3, 'must'],
      ['rag', 3, 'must'],
      ['retrieval', 2, 'important'],
      ['evaluation', 2, 'important'],
      ['fastapi', 2, 'important'],
      ['cleaning', 2, 'important'],
      ['git', 2, 'important'],
      ['async', 2, 'bonus'],
    ]),
  ];
  data.incomeDirections = [
    {
      ...record('dir_seed_excel'),
      name: 'Excel 批量合并与去重工具',
      status: 'idea',
    },
    {
      ...record('dir_seed_automation'),
      name: 'Python 自动化脚本',
      status: 'idea',
    },
    { ...record('dir_seed_cleaning'), name: '数据整理与清洗', status: 'idea' },
  ];
  return data;
}
