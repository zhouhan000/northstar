import type { EntityFields } from '../../domain/types.ts';
import { evidenceChanges } from '../../domain/selectors/evidence.ts';
import { createEntity, updateEntity, type DataCommand } from './index.ts';

export function addOutcome(fields: EntityFields<'outcomes'>): DataCommand {
  return saveOutcome(fields);
}

export function saveOutcome(
  fields: EntityFields<'outcomes'>,
  id?: string,
): DataCommand {
  return (data, context) => {
    const result = (
      id === undefined
        ? createEntity('outcomes', fields)
        : updateEntity('outcomes', id, fields)
    )(data, context);
    if (result.kind !== 'ok') return result;
    const previous = data.outcomes.find((o) => o.id === id)?.skillClaims ?? [];
    return {
      ...result,
      evidenceChanges: evidenceChanges(
        data,
        result.data,
        [...previous, ...fields.skillClaims].map((c) => c.skillId),
      ),
    };
  };
}

export function saveMilestone(
  fields: Omit<EntityFields<'milestones'>, 'doneAt'>,
  id?: string,
): DataCommand {
  return (data, context) => {
    const current = data.milestones.find((m) => m.id === id);
    const doneAt =
      fields.status === 'done'
        ? ((current?.status === 'done' ? current.doneAt : undefined) ??
          context.clock().toISOString())
        : undefined;
    return (
      id === undefined
        ? createEntity('milestones', { ...fields, doneAt })
        : updateEntity('milestones', id, { ...fields, doneAt })
    )(data, context);
  };
}
