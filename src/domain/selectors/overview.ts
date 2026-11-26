import type { AppData } from '../types.ts';
import { COLLECTIONS } from '../constants.ts';
import { getTodayFocus, rankTasks } from './priority.ts';
import { onboardingChecklist } from './checklist.ts';
import { buildTimelineEvents, nextTarget } from './timeline.ts';
import { weekCompletion } from './weekStats.ts';

export function overviewModel(data: AppData, today: string) {
  return {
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
