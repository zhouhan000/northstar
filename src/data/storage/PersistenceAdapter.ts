import type { BackupEntry, decodeBackup } from '../backup.ts';
import type { Issue } from '../integrity.ts';
import type { Envelope, VersionedEnvelope } from './envelope.ts';
import type { StorageUsage } from './usage.ts';

export type Unavailable = { kind: 'unavailable'; reason: string };
export type SaveResult =
  | { kind: 'conflict'; latestSavedAt?: string; reason: string }
  | { kind: 'ok' }
  | { kind: 'quota' | 'error'; reason: string }
  | Unavailable;
export type LoadResult =
  | { kind: 'empty' }
  | {
      kind: 'ok';
      envelope: Envelope;
      warnings: Issue[];
      migrationSource?: VersionedEnvelope;
    }
  | { kind: 'corrupt'; raw: string; reason: string }
  | Unavailable;
export type BackupReadResult =
  ReturnType<typeof decodeBackup> | { kind: 'empty' } | Unavailable;
export type UsageResult = ({ kind: 'ok' } & StorageUsage) | Unavailable;

export interface PersistenceAdapter {
  isCurrent?(): boolean;
  readonly mode?: 'memory';
  load(): Promise<LoadResult>;
  save(
    envelope: Envelope,
    expectedSavedAt?: string | null,
  ): Promise<SaveResult>;
  saveSync?(envelope: Envelope, expectedSavedAt?: string | null): SaveResult;
  readBackup(): Promise<BackupReadResult>;
  writeBackup(entry: BackupEntry): Promise<SaveResult>;
  writeCorrupt(raw: string): Promise<SaveResult>;
  clear(): Promise<SaveResult>;
  estimateUsage(): Promise<UsageResult>;
}
