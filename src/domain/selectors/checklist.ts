import type { AppData } from '../types.ts';
export function onboardingChecklist(data: AppData) {
  return {
    courses: data.courses.some(({ examDate }) => Boolean(examDate)),
    selfReview: data.skills.some(({ selfLevel }) => selfLevel !== null),
    requirements: data.roles.some(({ requirements }) =>
      requirements.some(({ origin }) => origin === 'user'),
    ),
    export: Boolean(data.settings.lastExportedAt),
  };
}
