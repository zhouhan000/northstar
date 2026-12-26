import { createEmpty } from '../data/seed/empty.ts';
import type { Issue } from '../data/integrity.ts';
import type { Envelope, VersionedEnvelope } from '../data/storage/envelope.ts';
import type { SaveResult } from '../data/storage/PersistenceAdapter.ts';
import type { AppData } from '../domain/types.ts';
import type { UndoEntry } from './undo.ts';

export type SaveFailure = Exclude<SaveResult, { kind: 'ok' }>;
export type WriteStep = 'save' | 'backup' | 'main' | 'quarantine';
export type PersistenceError = { step: WriteStep; failure: SaveFailure };

export type Recovery =
  | {
      kind: 'corrupt';
      raw: string;
      reason: string;
      preserved: boolean;
      backupAvailable: boolean;
    }
  | {
      kind: 'migration';
      source: VersionedEnvelope;
      envelope: Envelope;
      warnings: Issue[];
    };

export interface StoreState {
  phase: 'booting' | 'ready' | 'recovery';
  data: AppData;
  persistence: {
    mode: 'local' | 'memory';
    lastSavedAt?: string;
    error?: PersistenceError;
    pending: boolean;
    stale?: boolean;
    demo?: boolean;
    replacing: boolean;
  };
  warnings: Issue[];
  recovery?: Recovery;
  undo?: Pick<UndoEntry, 'expiresAt'>;
}

export function bootingState(
  mode: StoreState['persistence']['mode'] = 'local',
): StoreState {
  return {
    phase: 'booting',
    data: createEmpty(),
    persistence: { mode, pending: false, replacing: false },
    warnings: [],
  };
}
