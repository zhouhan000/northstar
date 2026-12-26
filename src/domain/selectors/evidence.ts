import type { AppData } from '../types.ts';

export function skillEvidenceLevel(data: AppData, skillId: string): number {
  return data.outcomes.reduce(
    (highest, outcome) =>
      Math.max(
        highest,
        ...outcome.skillClaims
          .filter((c) => c.skillId === skillId)
          .map((c) => c.level),
      ),
    0,
  );
}

export function skillEvidence(data: AppData, skillId: string) {
  const selfLevel =
    data.skills.find((s) => s.id === skillId)?.selfLevel ?? null;
  const level = skillEvidenceLevel(data, skillId);
  return {
    level,
    selfLevel,
    onlySelf: selfLevel !== null && selfLevel >= 2 && level === 0,
    outcomes: data.outcomes.filter((o) =>
      o.skillClaims.some((c) => c.skillId === skillId),
    ),
  };
}

export function evidenceChanges(
  before: AppData,
  after: AppData,
  skillIds: readonly string[],
) {
  return [...new Set(skillIds)].flatMap((skillId) => {
    const previous = skillEvidenceLevel(before, skillId);
    const next = skillEvidenceLevel(after, skillId);
    return previous === next
      ? []
      : [{ skillId, before: previous, after: next }];
  });
}

export function filterSkills(data: AppData, category: string, status: string) {
  return data.skills
    .filter((s) => !category || s.category === category)
    .map((s) => ({ s, e: skillEvidence(data, s.id) }))
    .filter(({ s, e }) => {
      switch (status) {
        case '仅自评待补证据':
          return s.selfLevel !== null && e.level === 0;
        case '已有证据':
          return e.level > 0;
        case '未评估':
          return s.selfLevel === null && e.level === 0;
        default:
          return true;
      }
    });
}
