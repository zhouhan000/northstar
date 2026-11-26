import type { Collection, Settings } from './types.ts';

export const COLLECTION_PREFIXES = {
  goals: 'goal',
  tasks: 'task',
  timeLogs: 'time',
  courses: 'course',
  knowledgePoints: 'kp',
  mistakes: 'mis',
  projects: 'prj',
  milestones: 'ms',
  outcomes: 'out',
  skills: 'skill',
  skillChanges: 'sc',
  roles: 'role',
  applications: 'app',
  interviews: 'iv',
  incomeDirections: 'dir',
  incomeIdeas: 'idea',
  orders: 'ord',
  weeklyReviews: 'wr',
} satisfies Record<Collection, string>;

export const COLLECTIONS = Object.keys(COLLECTION_PREFIXES) as Collection[];

export function defaultSettings(): Settings {
  return {
    weekStartsOn: 1,
    timezone: 'Asia/Shanghai',
    examMode: 'auto',
    examLeadDays: 14,
    sideWeeklyHours: { min: 4, max: 6 },
    sideMonthlyIncome: { min: 300, max: 1000 },
    currency: 'CNY',
    internshipWindow: {
      label: '2027 暑期',
      start: '2027-06-01',
      end: '2027-09-30',
    },
    cities: ['上海', '杭州'],
    checklistDismissed: false,
  };
}
