import type { z } from 'zod';
import { appDataSchema } from '../domain/schema.ts';
import { inspectReferences, type Issue } from './integrity.ts';
import {
  CURRENT_SCHEMA_VERSION,
  migrateData,
  migrations,
} from './migrations/index.ts';
import {
  currentEnvelope,
  headerSchema,
  metadataSchema,
  type Envelope,
  type VersionedEnvelope,
} from './storage/envelope.ts';

const readers: Readonly<Partial<Record<number, z.ZodType>>> = {
  [CURRENT_SCHEMA_VERSION]: appDataSchema,
};

export function invalid(path: string, message: string) {
  return { kind: 'invalid', issues: [{ path, message }] } as const satisfies {
    kind: 'invalid';
    issues: readonly Issue[];
  };
}

export function validationIssues(error: {
  issues: readonly { path: PropertyKey[]; message: string }[];
}): Issue[] {
  return error.issues.slice(0, 5).map(({ path, message }) => ({
    path:
      path.reduce<string>(
        (result, part) =>
          typeof part === 'number'
            ? `${result}[${part}]`
            : `${result ? `${result}.` : ''}${String(part)}`,
        '',
      ) || '$',
    message,
  }));
}

export type DecodeResult =
  | {
      kind: 'ok';
      envelope: Envelope;
      source: VersionedEnvelope;
      warnings: Issue[];
    }
  | { kind: 'invalid'; issues: readonly Issue[] };

export function decodeEnvelope(input: unknown): DecodeResult {
  const header = headerSchema.safeParse(input);
  if (!header.success)
    return { kind: 'invalid', issues: validationIssues(header.error) };

  const { schemaVersion } = header.data;
  if (schemaVersion > CURRENT_SCHEMA_VERSION)
    return invalid('schemaVersion', '该数据来自更新版本');
  const reader = readers[schemaVersion];
  if (!reader)
    return invalid('schemaVersion', `不支持的数据版本：${schemaVersion}`);

  const metadata = metadataSchema.safeParse(input);
  if (!metadata.success)
    return { kind: 'invalid', issues: validationIssues(metadata.error) };
  const sourceData = reader.safeParse(metadata.data.data);
  if (!sourceData.success) {
    return {
      kind: 'invalid',
      issues: validationIssues(sourceData.error).map((issue) => ({
        ...issue,
        path: issue.path === '$' ? 'data' : issue.path,
      })),
    };
  }
  const source = { ...metadata.data, data: sourceData.data };
  const migrated = migrateData(
    schemaVersion,
    CURRENT_SCHEMA_VERSION,
    source.data,
    migrations,
  );
  if (!migrated.ok) return invalid('schemaVersion', migrated.reason);
  const current = appDataSchema.safeParse(migrated.data);
  if (!current.success)
    return { kind: 'invalid', issues: validationIssues(current.error) };
  const integrity = inspectReferences(current.data, true);
  if (integrity.issues.length)
    return { kind: 'invalid', issues: integrity.issues.slice(0, 5) };
  const savedAt = metadata.data.savedAt ?? metadata.data.exportedAt!;
  return {
    kind: 'ok',
    source,
    envelope: currentEnvelope(integrity.data, savedAt),
    warnings: integrity.warnings,
  };
}
