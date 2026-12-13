import type { EntityFields, Entity } from '../../domain/types.ts';
import { toDateString } from '../../domain/dates.ts';
import { learningTask } from '../../domain/selectors/pathways.ts';
import { createEntity, updateEntity, type DataCommand } from './index.ts';
import { inverseRemoval } from '../undo.ts';
export function saveSkill(
  fields: EntityFields<'skills'>,
  id?: string,
  note?: string,
): DataCommand {
  return (d, c) => {
    const old = d.skills.find((s) => s.id === id)?.selfLevel ?? null;
    const res = (
      id ? updateEntity('skills', id, fields) : createEntity('skills', fields)
    )(d, c);
    if (
      res.kind !== 'ok' ||
      old === fields.selfLevel ||
      fields.selfLevel === null
    )
      return res;
    return createEntity('skillChanges', {
      skillId: id ?? res.data.skills.at(-1)!.id,
      date: toDateString(c.clock(), d.settings.timezone),
      from: old,
      to: fields.selfLevel,
      note,
    })(res.data, c);
  };
}
export function createTaskFromGap(skillId: string): DataCommand {
  return (d, c) => {
    const s = d.skills.find((s) => s.id === skillId);
    if (!s || learningTask(d, skillId))
      return {
        kind: 'invalid',
        issues: [{ path: 'skillId', message: '请检查已有学习任务。' }],
      };
    return createEntity('tasks', {
      title: '学习 ' + s.name,
      kind: 'general',
      area: 'career',
      priority: 2,
      status: 'todo',
      skillIds: [skillId],
    })(d, c);
  };
}
export function convertIdeaToToolProject(id: string): DataCommand {
  return (d, c) => {
    const idea = d.incomeIdeas.find((x) => x.id === id);
    if (
      !idea ||
      !d.incomeDirections.some((dir) => dir.id === idea.directionId) ||
      idea.status === 'building'
    )
      return {
        kind: 'invalid',
        issues: [{ path: 'id', message: '该想法不可重复转换。' }],
      };
    const r = createEntity('projects', {
      kind: 'tool',
      name: idea.title,
      directionId: idea.directionId,
      status: 'active',
      stack: [],
    })(d, c);
    return r.kind === 'ok'
      ? updateEntity('incomeIdeas', id, { status: 'building' })(r.data, c)
      : r;
  };
}
type Requirement = Entity<'roles'>['requirements'][number];
export function changeRequirement(
  roleId: string,
  fields?: Omit<Requirement, 'id' | 'origin'>,
  id?: string,
): DataCommand {
  return (d, c) => {
    const role = d.roles.find((r) => r.id === roleId);
    if (!role || (id && !role.requirements.some((q) => q.id === id)))
      return {
        kind: 'invalid',
        issues: [{ path: 'id', message: '要求已变化。' }],
      };
    const requirements = fields
      ? id
        ? role.requirements.map((q) => (q.id === id ? { ...q, ...fields } : q))
        : [
            ...role.requirements,
            { ...fields, id: c.newId('req'), origin: 'user' as const },
          ]
      : role.requirements.filter((q) => q.id !== id);
    const res = updateEntity('roles', roleId, { requirements })(d, c);
    return res.kind === 'ok' && !fields
      ? { ...res, restore: inverseRemoval(d, res.data) }
      : res;
  };
}
