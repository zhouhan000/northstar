import { decodeBackup, type BackupEntry } from '../backup.ts';
import { decodeEnvelope } from '../validate.ts';
import type { Envelope } from './envelope.ts';
import { storageKeys } from './keys.ts';
import type {
  BackupReadResult,
  LoadResult,
  PersistenceAdapter,
  SaveResult,
  Unavailable,
  UsageResult,
} from './PersistenceAdapter.ts';
import { estimateUsage } from './usage.ts';

export type StorageSource = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function reason(error: unknown) {
  return typeof error === 'object' && error !== null && 'message' in error
    ? String(error.message)
    : String(error);
}

function unavailable(error: unknown): Unavailable {
  return { kind: 'unavailable', reason: reason(error) };
}

export function createLocalStorageAdapter(
  getStorage: () => StorageSource = () => window.localStorage,
): PersistenceAdapter {
  function write(action: (storage: StorageSource) => void): SaveResult {
    try {
      action(getStorage());
      return { kind: 'ok' };
    } catch (error) {
      const name =
        typeof error === 'object' && error !== null && 'name' in error
          ? error.name
          : '';
      if (name === 'SecurityError') return unavailable(error);
      return {
        kind: name === 'QuotaExceededError' ? 'quota' : 'error',
        reason: reason(error),
      };
    }
  }

  function read(key: string): string | null | Unavailable {
    try {
      return getStorage().getItem(key);
    } catch (error) {
      return unavailable(error);
    }
  }

  let baseline: string | null | undefined;
  function isCurrent() {
    return baseline === undefined || read(storageKeys.main) === baseline;
  }
  function saveSync(
    envelope: Envelope,
    expectedSavedAt?: string | null,
  ): SaveResult {
    const current = read(storageKeys.main);
    if (current !== null && typeof current !== 'string') return current;
    let latestSavedAt: string | undefined;
    try {
      latestSavedAt = current ? JSON.parse(current)?.savedAt : undefined;
    } catch {
      /* Corrupt snapshots are compared byte for byte. */
    }
    if (
      expectedSavedAt !== undefined &&
      ((baseline !== undefined && baseline !== current) ||
        (expectedSavedAt !== null && expectedSavedAt !== latestSavedAt) ||
        (expectedSavedAt === null &&
          baseline === undefined &&
          current !== null))
    )
      return {
        kind: 'conflict',
        latestSavedAt,
        reason: '另一标签页已更新数据',
      };
    return write((storage) => {
      const raw = JSON.stringify(envelope);
      storage.setItem(storageKeys.main, raw);
      baseline = raw;
    });
  }
  return {
    isCurrent,
    async load(): Promise<LoadResult> {
      const raw = read(storageKeys.main);
      if (typeof raw === 'string' || raw === null) baseline = raw;
      if (raw === null) return { kind: 'empty' };
      if (typeof raw !== 'string') return raw;
      let input: unknown;
      try {
        input = JSON.parse(raw);
      } catch {
        return { kind: 'corrupt', raw, reason: '主数据不是有效的 JSON' };
      }
      const result = decodeEnvelope(input);
      if (result.kind === 'invalid') {
        return {
          kind: 'corrupt',
          raw,
          reason: result.issues
            .map(({ path, message }) => `${path}：${message}`)
            .join('，'),
        };
      }
      return {
        kind: 'ok',
        envelope: result.envelope,
        warnings: result.warnings,
        migrationSource:
          result.source.schemaVersion === result.envelope.schemaVersion
            ? undefined
            : result.source,
      };
    },
    saveSync,
    async save(envelope, expected) {
      return saveSync(envelope, expected);
    },
    async readBackup(): Promise<BackupReadResult> {
      const raw = read(storageKeys.backup);
      if (raw === null) return { kind: 'empty' };
      if (typeof raw !== 'string') return raw;
      let input: unknown;
      try {
        input = JSON.parse(raw);
      } catch {
        return { kind: 'corrupt', reason: '备份不是有效的 JSON' };
      }
      return decodeBackup(input);
    },
    async writeBackup(entry: BackupEntry) {
      const checked = decodeBackup(entry);
      if (checked.kind !== 'ok')
        return { kind: 'error', reason: checked.reason };
      return write((storage) =>
        storage.setItem(storageKeys.backup, JSON.stringify(entry)),
      );
    },
    async writeCorrupt(raw) {
      return write((storage) => storage.setItem(storageKeys.corrupt, raw));
    },
    async clear() {
      return write((storage) => storage.removeItem(storageKeys.main));
    },
    async estimateUsage(): Promise<UsageResult> {
      try {
        const storage = getStorage();
        const entries = Object.values(storageKeys).map(
          (key) => [key, storage.getItem(key)] as const,
        );
        return { kind: 'ok', ...estimateUsage(entries) };
      } catch (error) {
        return unavailable(error);
      }
    },
  };
}
