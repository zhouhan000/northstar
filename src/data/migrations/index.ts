export const CURRENT_SCHEMA_VERSION = 1;

export interface Migration {
  from: number;
  to: number;
  migrate(data: unknown): unknown;
}

export const migrations: readonly Migration[] = [];

export function migrateData(
  from: number,
  to: number,
  initial: unknown,
  steps: readonly Migration[],
) {
  let version = from;
  let data = initial;
  while (version < to) {
    const step = steps.find((entry) => entry.from === version);
    if (!step || step.to <= version || step.to > to) {
      return { ok: false, reason: `不支持从版本 ${version} 迁移` } as const;
    }
    try {
      data = step.migrate(data);
    } catch {
      return { ok: false, reason: `版本 ${version} 迁移失败` } as const;
    }
    version = step.to;
  }
  return { ok: true, data } as const;
}
