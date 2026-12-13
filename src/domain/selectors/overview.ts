import type { AppData } from '../types.ts';
import { COLLECTIONS } from '../constants.ts';
import { getTodayFocus, rankTasks } from './priority.ts';
import { onboardingChecklist } from './checklist.ts';
import { buildTimelineEvents, nextTarget } from './timeline.ts';
import { weekCompletion } from './weekStats.ts';
import { weekTime } from './weekStats.ts';
import { addDays } from '../dates.ts';
import { academicModel, courseProgress } from './academic.ts';
import { projectsModel } from './projects.ts';

import { roleMatch, funnel, incomeMonthStats } from './pathways.ts';
export function overviewModel(data: AppData, today: string) {
  const academic = academicModel(data, today, false);
  const next = academic.exam.next;
  const time = weekTime(data, today);
  const start = addDays(today, -29);
  const outcomes = data.outcomes
    .filter((o) => o.date >= start && o.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const goals = data.goals
    .filter((g) => g.area === 'tech' && g.status === 'active')
    .map((goal) => {
      const tasks = data.tasks.filter(
        (t) => t.goalId === goal.id && t.status !== 'dropped',
      );
      return {
        goal,
        tasks,
        done: tasks.filter((t) => t.status === 'done').length,
        total: tasks.length,
      };
    });
  return {
    career: data.roles
      .filter((r) => r.status === 'watching')
      .map((r) => roleMatch(data, r)),
    funnel: funnel(data),
    income: incomeMonthStats(data, today),
    exam: academic.exam,
    nextExam: next
      ? { ...next, review: courseProgress(data, next.course.id).review }
      : undefined,
    academic: academic.courses,
    projects: projectsModel(data, 'active'),
    tech: {
      hours: time.byCategory.tech / 60,
      minutes: time.byCategory.tech,
      timeLogs: data.timeLogs.filter(
        (t) =>
          t.category === 'tech' && t.date >= time.start && t.date <= time.end,
      ),
      outcomes,
      goals,
      start,
      end: today,
    },
    focus: getTodayFocus(rankTasks(data, today)),
    week: weekCompletion(data, today),
    events: buildTimelineEvents(data),
    target: nextTarget(data.goals, today),
    checklist: onboardingChecklist(data),
    demo: COLLECTIONS.some((key) =>
      data[key].some(({ origin }) => origin === 'demo'),
    ),
  };
}
