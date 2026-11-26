import { COLLECTIONS } from '../domain/constants.ts';
import type { AppData, Entity } from '../domain/types.ts';

export const UNDO_MS = 8000;

type Undo = (current: AppData) => AppData | undefined;

function sameValue(a: unknown, b: unknown) {
  return Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);
}

export function inverseRemoval(before: AppData, after: AppData): Undo {
  const collections = COLLECTIONS.flatMap((key) => {
    const current = new Map<string, Entity>(
      after[key].map((row) => [row.id, row]),
    );
    const previousRows: Entity[] = before[key];
    const changes = previousRows.flatMap<{
      previous: Entity;
      row: Entity | undefined;
      index: number;
    }>((previous, index) => {
      const row = current.get(previous.id);
      if (!row) return [{ previous, row, index }];
      return sameValue(previous, row) ? [] : [{ previous, row, index }];
    });
    return changes.length ? [{ key, changes }] : [];
  });

  return (current) => {
    const candidate = { ...current };
    for (const { key, changes } of collections) {
      const rows: Entity[] = [...candidate[key]];
      for (const { previous, row, index } of changes) {
        const position = rows.findIndex(({ id }) => id === previous.id);
        if (!row) {
          if (position !== -1) return undefined;
          rows.splice(index, 0, previous);
          continue;
        }
        const latest = rows[position];
        if (!latest) return undefined;
        if (sameValue(row, latest)) {
          rows[position] = previous;
          continue;
        }
        const originalFields = Object.entries(previous);
        const removedFields = new Map(Object.entries(row));
        const latestFields = new Map(Object.entries(latest));
        const restored: Record<string, unknown> = { ...latest };
        for (const [field, original] of originalFields) {
          if (
            field === 'updatedAt' ||
            sameValue(original, removedFields.get(field))
          )
            continue;
          if (!sameValue(latestFields.get(field), removedFields.get(field)))
            return undefined;
          restored[field] = original;
        }
        rows[position] = restored as Entity;
      }
      Object.assign(candidate, { [key]: rows });
    }
    return candidate;
  };
}

export interface UndoEntry {
  expiresAt: number;
  restore: Undo;
}
