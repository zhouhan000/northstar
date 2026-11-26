import { z } from 'zod';
import { timestampSchema } from '../domain/schema.ts';
import { decodeEnvelope } from './validate.ts';
import type { VersionedEnvelope } from './storage/envelope.ts';

const backupSchema = z.strictObject({
  reason: z.enum(['import', 'reset', 'migration']),
  at: timestampSchema,
  envelope: z.unknown(),
});

export type BackupReason = z.infer<typeof backupSchema>['reason'];
export interface BackupEntry {
  reason: BackupReason;
  at: string;
  envelope: VersionedEnvelope;
}

export function decodeBackup(input: unknown) {
  const result = backupSchema.safeParse(input);
  if (!result.success)
    return { kind: 'corrupt', reason: '备份信封无效' } as const;
  const decoded = decodeEnvelope(result.data.envelope);
  if (decoded.kind === 'invalid') {
    return {
      kind: 'corrupt',
      reason: decoded.issues
        .map(({ path, message }) => `${path}：${message}`)
        .join('，'),
    } as const;
  }
  return {
    kind: 'ok',
    entry: { ...result.data, envelope: decoded.source },
    envelope: decoded.envelope,
  } as const;
}
