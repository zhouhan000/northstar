import { z } from 'zod';
import { timestampSchema } from '../../domain/schema.ts';
import type { AppData } from '../../domain/types.ts';
import { CURRENT_SCHEMA_VERSION } from '../migrations/index.ts';

export const headerSchema = z.object({
  app: z.literal('northstar'),
  schemaVersion: z.int().nonnegative(),
  data: z.unknown(),
});

export const metadataSchema = z
  .strictObject({
    ...headerSchema.shape,
    savedAt: timestampSchema.optional(),
    exportedAt: timestampSchema.optional(),
    appVersion: z.string().optional(),
  })
  .refine(
    (value) => value.savedAt !== undefined || value.exportedAt !== undefined,
    {
      path: ['savedAt'],
      message: '缺少保存或导出时间',
    },
  );

export type VersionedEnvelope = z.infer<typeof metadataSchema>;

export interface Envelope extends VersionedEnvelope {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  savedAt: string;
  data: AppData;
}

export function currentEnvelope(data: AppData, savedAt: string): Envelope {
  return {
    app: 'northstar',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    savedAt,
    data,
  };
}
