import { COLLECTION_PREFIXES } from '../../domain/constants.ts';
import type { Clock } from '../../domain/clock.ts';
import type { NewId } from '../../domain/ids.ts';
import { appDataSchema } from '../../domain/schema.ts';
import type {
  AppData,
  Collection,
  Entity,
  EntityFields,
  Settings,
} from '../../domain/types.ts';
import { inspectReferences, type Issue } from '../../data/integrity.ts';
import { validationIssues } from '../../data/validate.ts';
import { inverseRemoval, type UndoEntry } from '../undo.ts';

interface CommandContext {
  clock: Clock;
  newId: NewId;
}

export type CommandResult =
  | {
      kind: 'ok';
      data: AppData;
      restore?: UndoEntry['restore'];
      evidenceChanges?: readonly {
        skillId: string;
        before: number;
        after: number;
      }[];
    }
  | { kind: 'invalid'; issues: readonly Issue[] };

export type DataCommand = (
  data: AppData,
  context: CommandContext,
) => CommandResult;

export function validateChange(
  input: AppData,
  repairOptional = false,
): CommandResult {
  const parsed = appDataSchema.safeParse(input);
  if (!parsed.success)
    return { kind: 'invalid', issues: validationIssues(parsed.error) };
  const verified = inspectReferences(parsed.data, repairOptional);
  if (verified.issues.length)
    return { kind: 'invalid', issues: verified.issues.slice(0, 5) };
  return { kind: 'ok', data: verified.data };
}

function missing(path: string): CommandResult {
  return { kind: 'invalid', issues: [{ path, message: '记录不存在' }] };
}

export function createEntity<K extends Collection>(
  key: K,
  fields: NoInfer<EntityFields<K>>,
): DataCommand {
  return (data, { clock, newId }) => {
    const at = clock().toISOString();
    const row = {
      ...fields,
      id: newId(COLLECTION_PREFIXES[key]),
      createdAt: at,
      updatedAt: at,
      origin: 'user',
    };
    return validateChange({ ...data, [key]: [...data[key], row] });
  };
}

export function updateEntity<K extends Collection>(
  key: K,
  id: string,
  patch: NoInfer<Partial<EntityFields<K>>>,
): DataCommand {
  return (data, { clock }) => {
    const rows: Entity[] = [...data[key]];
    const index = rows.findIndex((row) => row.id === id);
    const current = rows[index];
    if (!current) return missing(key);
    const updated = {
      ...current,
      ...patch,
      id,
      createdAt: current.createdAt,
      origin: current.origin,
      updatedAt: clock().toISOString(),
    };
    if (key === 'roles') {
      const prior = current as Entity<'roles'>;
      const role = updated as Entity<'roles'>;
      role.requirements = role.requirements.map((requirement) => {
        const old = prior.requirements.find(
          (entry) => entry.id === requirement.id,
        );
        return old?.origin === 'seed' &&
          (old.requiredLevel !== requirement.requiredLevel ||
            old.importance !== requirement.importance ||
            old.skillId !== requirement.skillId ||
            old.sourceNote !== requirement.sourceNote)
          ? { ...requirement, origin: 'user' }
          : requirement;
      });
    }
    rows[index] = updated;
    return validateChange({ ...data, [key]: rows });
  };
}

export function updateSettings(patch: Partial<Settings>): DataCommand {
  return (data) =>
    validateChange({ ...data, settings: { ...data.settings, ...patch } });
}

export function removeEntity(
  key: Collection,
  id: string,
  options: {
    removeLinkedTasks?: boolean;
    confirmedSkillHistory?: boolean;
  } = {},
): DataCommand {
  return (data, { clock }) => {
    if (!data[key].some((row) => row.id === id)) return missing(key);
    const at = clock().toISOString();
    const next = { ...data, [key]: data[key].filter((row) => row.id !== id) };

    if (key === 'courses') {
      next.knowledgePoints = next.knowledgePoints.filter(
        (row) => row.courseId !== id,
      );
      next.mistakes = next.mistakes.filter((row) => row.courseId !== id);
    }
    if (key === 'projects')
      next.milestones = next.milestones.filter((row) => row.projectId !== id);
    if (key === 'applications')
      next.interviews = next.interviews.filter(
        (row) => row.applicationId !== id,
      );
    if (key === 'skills') {
      if (options.confirmedSkillHistory)
        next.skillChanges = next.skillChanges.filter(
          (row) => row.skillId !== id,
        );
      next.roles = next.roles.map((row) =>
        row.requirements.some((item) => item.skillId === id)
          ? {
              ...row,
              requirements: row.requirements.filter(
                (item) => item.skillId !== id,
              ),
              updatedAt: at,
            }
          : row,
      );
      next.outcomes = next.outcomes.map((row) =>
        row.skillClaims.some((item) => item.skillId === id)
          ? {
              ...row,
              skillClaims: row.skillClaims.filter(
                (item) => item.skillId !== id,
              ),
              updatedAt: at,
            }
          : row,
      );
    }
    if (options.removeLinkedTasks) {
      const removedMilestones = new Set(
        data.milestones
          .filter((row) => row.projectId === id)
          .map((row) => row.id),
      );
      next.tasks = next.tasks.filter(
        (task) =>
          !(
            (key === 'courses' && task.courseId === id) ||
            (key === 'projects' &&
              (task.projectId === id ||
                (task.milestoneId != null &&
                  removedMilestones.has(task.milestoneId)))) ||
            (key === 'goals' && task.goalId === id) ||
            (key === 'milestones' && task.milestoneId === id) ||
            (key === 'skills' && task.skillIds.includes(id))
          ),
      );
    }

    const verified = validateChange(next, true);
    if (verified.kind !== 'ok') return verified;
    // Set timestamps on retained rows whose links the delete operation changed.
    for (const collection of Object.keys(COLLECTION_PREFIXES) as Collection[]) {
      const previous = new Map(
        data[collection].map((row) => [row.id, JSON.stringify(row)]),
      );
      verified.data[collection].forEach((row) => {
        if (previous.get(row.id) !== JSON.stringify(row)) row.updatedAt = at;
      });
    }

    return { ...verified, restore: inverseRemoval(data, verified.data) };
  };
}
