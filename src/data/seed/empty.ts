import { defaultSettings } from '../../domain/constants.ts';
import type { AppData } from '../../domain/types.ts';

export function createEmpty(): AppData {
  return {
    settings: defaultSettings(),
    goals: [],
    tasks: [],
    timeLogs: [],
    courses: [],
    knowledgePoints: [],
    mistakes: [],
    projects: [],
    milestones: [],
    outcomes: [],
    skills: [],
    skillChanges: [],
    roles: [],
    applications: [],
    interviews: [],
    incomeDirections: [],
    incomeIdeas: [],
    orders: [],
    weeklyReviews: [],
  };
}
