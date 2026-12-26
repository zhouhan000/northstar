import type { AppData, Entity, Collection } from '../types.ts';
import { skillEvidenceLevel } from './evidence.ts';
import { weekTime } from './weekStats.ts';
import { addDays } from '../dates.ts';
export const stages = {
  planned: '计划投递',
  applied: '已投递',
  assessment: '笔试',
  interview: '面试',
  offer: '录用',
  rejected: '未通过',
  withdrawn: '已撤回',
};
export function funnel(d: AppData) {
  return Object.entries(stages).map(([status, label]) => ({
    status,
    label,
    count: d.applications.filter((a) => a.status === status).length,
  }));
}
export function roleMatch(d: AppData, r: Entity<'roles'>) {
  const ids = new Set(r.requirements.map((q) => q.skillId));
  const count = d.outcomes.filter((o) =>
    o.skillClaims.some((c) => ids.has(c.skillId)),
  ).length;
  let total = 0,
    self = 0,
    evidence = 0;
  const items = r.requirements.map((q) => {
    const s = d.skills.find((s) => s.id === q.skillId)!;
    const weight = { must: 3, important: 2, bonus: 1 }[q.importance];
    const level = skillEvidenceLevel(d, s.id);
    const covered = weight * Math.min(level / q.requiredLevel, 1);
    total += weight;
    evidence += covered;
    self += weight * Math.min((s.selfLevel ?? 0) / q.requiredLevel, 1);
    return { ...q, name: s.name, level, gap: weight - covered };
  });
  const percent = (v: number) =>
    items.length < 3 ? null : Math.round((100 * v) / total);
  return {
    role: r,
    hasAssessment:
      count > 0 || d.skills.some((s) => ids.has(s.id) && s.selfLevel !== null),
    count,
    items,
    evidence: percent(evidence),
    self: percent(self),
    gaps: items.filter((i) => i.gap > 0).sort((a, b) => b.gap - a.gap),
  };
}
export function learningTask(d: AppData, id: string) {
  return d.tasks.find(
    (t) =>
      t.skillIds.includes(id) &&
      (t.area === 'career' || t.area === 'tech') &&
      (t.status === 'todo' || t.status === 'doing'),
  );
}
export function bandPosition(v: number, b: { min: number; max: number }) {
  return v < b.min ? '低于区间' : v > b.max ? '高于区间' : '在区间内';
}
export function paidTotal(orders: AppData['orders']) {
  return (
    orders.reduce((n, o) => n + Math.round((o.receivedAmount ?? 0) * 100), 0) /
    100
  );
}
export function incomeMonthStats(d: AppData, today: string) {
  const month = today.slice(0, 7);
  const paid = d.orders.filter(
    (o) =>
      o.status === 'paid' &&
      o.receivedOn?.startsWith(month) &&
      o.receivedAmount != null,
  );
  const total = paidTotal(paid);
  const hours =
    d.timeLogs
      .filter((t) => t.category === 'income' && t.date.startsWith(month))
      .reduce((n, t) => n + t.minutes, 0) / 60;
  const time = weekTime(d, today);
  return {
    month,
    paid,
    total,
    hours,
    time,
    previous: weekTime(d, addDays(today, -7)),
    week: time.byCategory.income / 60,
    rate: hours && total ? Math.round((total * 100) / hours) / 100 : null,
    incomeBand: d.settings.sideMonthlyIncome,
    hourBand: d.settings.sideWeeklyHours,
  };
}
export function impactText(
  d: AppData,
  k: Collection,
  id: string,
  removeTasks = false,
) {
  switch (k) {
    case 'skills': {
      const tasks = new Set(
        d.tasks.filter((t) => t.skillIds.includes(id)).map((t) => t.id),
      );
      const affected = removeTasks
        ? '一并删除。另解除关联并保留工时 ' +
          d.timeLogs.filter((t) => t.taskId && tasks.has(t.taskId)).length +
          ' 条、复盘优先事项 ' +
          d.weeklyReviews
            .flatMap((r) => r.nextPriorities)
            .filter((p) => p.taskId && tasks.has(p.taskId)).length +
          ' 条。'
        : '解除关联并保留。';
      return (
        '同时删除自评历史 ' +
        d.skillChanges.filter((c) => c.skillId === id).length +
        ' 条、岗位要求 ' +
        d.roles.flatMap((r) => r.requirements).filter((q) => q.skillId === id)
          .length +
        ' 条、成果声明 ' +
        d.outcomes.flatMap((o) => o.skillClaims).filter((c) => c.skillId === id)
          .length +
        ' 条。成果保留。关联任务 ' +
        tasks.size +
        ' 条，' +
        affected
      );
    }
    case 'roles':
      return (
        '同时删除岗位要求 ' +
        d.roles.find((r) => r.id === id)!.requirements.length +
        ' 条，解除投递关联 ' +
        d.applications.filter((a) => a.roleId === id).length +
        ' 条。'
      );
    case 'applications':
      return (
        '同时删除面试记录 ' +
        d.interviews.filter((i) => i.applicationId === id).length +
        ' 条。'
      );
    case 'incomeDirections':
      return (
        '解除关联并保留：' +
        (['incomeIdeas', 'projects', 'orders', 'outcomes', 'timeLogs'] as const)
          .map(
            (key, i) =>
              ['想法', '项目', '订单', '成果', '工时'][i] +
              ' ' +
              d[key].filter((x) => x.directionId === id).length,
          )
          .join('、') +
        '。'
      );
    case 'orders':
      return (
        '解除并保留工时记录 ' +
        d.timeLogs.filter((t) => t.orderId === id).length +
        ' 条。收入统计将同步更新。'
      );
    case 'outcomes':
      return '移除该成果的技能声明并重新计算证据等级。';
    default:
      return '确认后可在八秒内撤销。';
  }
}
