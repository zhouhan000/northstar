import { exportData } from '../data/importExport.ts';
import type { BackupReason } from '../data/backup.ts';
import type { Issue } from '../data/integrity.ts';
import { seeds, type SeedMode } from '../data/seed/index.ts';
import { decodeEnvelope } from '../data/validate.ts';
import { currentEnvelope, type Envelope } from '../data/storage/envelope.ts';
import { createLocalStorageAdapter } from '../data/storage/localStorageAdapter.ts';
import { createMemoryAdapter } from '../data/storage/memoryAdapter.ts';
import type {
  PersistenceAdapter,
  SaveResult,
  UsageResult,
} from '../data/storage/PersistenceAdapter.ts';
import type { StorageUsage } from '../data/storage/usage.ts';
import { systemClock, type Clock } from '../domain/clock.ts';
import { createId, type NewId } from '../domain/ids.ts';
import type { AppData } from '../domain/types.ts';
import {
  bootingState,
  type PersistenceError,
  type StoreState,
} from './bootGate.ts';
import {
  validateChange,
  type CommandResult,
  type DataCommand,
} from './commands/index.ts';
import { UNDO_MS, type UndoEntry } from './undo.ts';

const SAVE_DELAY_MS = 250;

interface Lifecycle {
  document: Pick<
    Document,
    'addEventListener' | 'removeEventListener' | 'visibilityState'
  >;
  window: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

interface StoreOptions {
  adapter?: PersistenceAdapter;
  clock?: Clock;
  newId?: NewId;
  lifecycle?: Lifecycle | null;
  appVersion?: string;
}

interface Confirmation {
  confirmed: boolean;
  acknowledgeCapacity?: boolean;
}

type Blocked = { kind: 'busy' } | { kind: 'unavailable' };
type ChangeResult = CommandResult | Blocked;
type ReplacementResult =
  | { kind: 'ok' }
  | Blocked
  | { kind: 'cancelled' }
  | { kind: 'invalid'; issues: readonly Issue[] }
  | ({ kind: 'failed' } & PersistenceError)
  | {
      kind: 'capacity';
      usage: StorageUsage;
      export?: ReturnType<typeof exportData>;
    };

function failureReason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function write(action: () => Promise<SaveResult>): Promise<SaveResult> {
  try {
    return await action();
  } catch (error) {
    return { kind: 'error', reason: failureReason(error) };
  }
}

export function createStore({
  adapter = createLocalStorageAdapter(),
  clock = systemClock,
  newId = createId(),
  appVersion = '0.0.0',
  lifecycle = typeof window === 'undefined' ? null : { document, window },
}: StoreOptions = {}) {
  let storage = adapter;
  let state = bootingState(adapter.mode);
  const listeners = new Set<() => void>();
  let startPromise: Promise<void> | undefined;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let undoTimer: ReturnType<typeof setTimeout> | undefined;
  let undoEntry: UndoEntry | undefined;
  let saving: Promise<SaveResult> | undefined;
  let revision = 0;
  let savedRevision = 0;
  let pauseAutomaticSave = false;
  let disposed = false;

  function publish(patch: Partial<StoreState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  }

  function persistence(patch: Partial<StoreState['persistence']>) {
    publish({ persistence: { ...state.persistence, ...patch } });
  }

  function stopTimer() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }

  let personal: StoreState | undefined;
  let expected: string | null = null;
  function conflict() {
    stopTimer();
    persistence({ stale: true });
  }
  function onStorage(event: StorageEvent) {
    if (
      !personal &&
      state.persistence.mode === 'local' &&
      (event.key === null || event.key === 'northstar:v1:data') &&
      storage.isCurrent?.() !== true
    )
      conflict();
  }
  function schedule() {
    stopTimer();
    if (state.persistence.stale || personal) return;
    saveTimer = setTimeout(() => {
      void flush();
    }, SAVE_DELAY_MS);
  }

  function acceptSave(
    result: SaveResult,
    writtenRevision: number,
    envelope: Envelope,
  ) {
    if (result.kind === 'ok') {
      expected = envelope.savedAt;
      savedRevision = writtenRevision;
      if (state.persistence.mode === 'local') {
        persistence({
          lastSavedAt: envelope.savedAt,
          error: undefined,
          pending: revision !== savedRevision,
        });
      } else {
        persistence({ pending: revision !== savedRevision });
      }
    } else {
      if (result.kind === 'conflict') conflict();
      else
        persistence({
          error: { step: 'save', failure: result },
          pending: true,
        });
    }
  }

  async function flush(): Promise<SaveResult | undefined> {
    if (personal || state.persistence.stale) return;
    if (disposed || state.phase !== 'ready' || state.persistence.replacing)
      return;
    stopTimer();
    if (saving) return saving;
    if (revision === savedRevision) return;
    const writtenRevision = revision;
    const envelope = currentEnvelope(state.data, clock().toISOString());
    if (storage.saveSync) {
      let result: SaveResult;
      try {
        result = storage.saveSync(envelope, expected);
      } catch (error) {
        result = { kind: 'error', reason: failureReason(error) };
      }
      acceptSave(result, writtenRevision, envelope);
      return result;
    }

    saving = write(() => storage.save(envelope, expected)).then((result) => {
      saving = undefined;
      acceptSave(result, writtenRevision, envelope);
      if (
        revision !== writtenRevision &&
        !state.persistence.replacing &&
        !disposed &&
        saveTimer === undefined
      )
        schedule();
      return result;
    });
    return saving;
  }

  function onPageHide() {
    if (!pauseAutomaticSave) void flush();
  }
  function onVisibility() {
    if (lifecycle?.document.visibilityState === 'hidden') onPageHide();
  }

  async function boot() {
    const loaded = await storage.load().catch((error: unknown) => ({
      kind: 'unavailable' as const,
      reason: failureReason(error),
    }));
    if (disposed) return;
    if (loaded.kind === 'ok') {
      expected = loaded.migrationSource ? null : loaded.envelope.savedAt;
      if (loaded.migrationSource) {
        publish({
          phase: 'recovery',
          recovery: {
            kind: 'migration',
            source: loaded.migrationSource,
            envelope: loaded.envelope,
            warnings: loaded.warnings,
          },
        });
        return;
      }
      publish({
        phase: 'ready',
        data: loaded.envelope.data,
        warnings: loaded.warnings,
        persistence: {
          ...state.persistence,
          lastSavedAt:
            state.persistence.mode === 'local'
              ? loaded.envelope.savedAt
              : undefined,
        },
      });
      return;
    }
    if (loaded.kind === 'corrupt') {
      const preserved = await write(() => storage.writeCorrupt(loaded.raw));
      const backup = await storage
        .readBackup()
        .catch(() => ({ kind: 'unavailable' as const }));
      publish({
        phase: 'recovery',
        recovery: {
          kind: 'corrupt',
          raw: loaded.raw,
          reason: loaded.reason,
          preserved: preserved.kind === 'ok',
          backupAvailable: backup.kind === 'ok',
        },
        persistence: {
          ...state.persistence,
          error:
            preserved.kind === 'ok'
              ? undefined
              : { step: 'quarantine', failure: preserved },
        },
      });
      return;
    }

    const mode =
      loaded.kind === 'unavailable' ? 'memory' : state.persistence.mode;
    if (loaded.kind === 'unavailable') storage = createMemoryAdapter();
    revision += 1;
    publish({
      phase: 'ready',
      data: seeds.starter(clock),
      persistence: {
        ...state.persistence,
        mode,
        pending: true,
        error:
          loaded.kind === 'unavailable'
            ? { step: 'save', failure: loaded }
            : undefined,
      },
    });
    await flush();
  }

  function start() {
    if (!startPromise && !disposed) {
      lifecycle?.window.addEventListener('storage', onStorage);
      lifecycle?.window.addEventListener('pagehide', onPageHide);
      lifecycle?.document.addEventListener('visibilitychange', onVisibility);
      startPromise = boot();
    }
    return startPromise ?? Promise.resolve();
  }

  function ready(): Blocked | undefined {
    if (state.persistence.replacing) return { kind: 'busy' };
    if (state.phase !== 'ready' || disposed) return { kind: 'unavailable' };
  }

  function clearUndoTimer() {
    clearTimeout(undoTimer);
    undoEntry = undefined;
  }

  function change(result: CommandResult): ChangeResult {
    if (result.kind !== 'ok') return result;
    if (result.restore) {
      clearUndoTimer();
      undoEntry = {
        restore: result.restore,
        expiresAt: clock().getTime() + UNDO_MS,
      };
      undoTimer = setTimeout(() => {
        clearUndoTimer();
        publish({ undo: undefined });
      }, UNDO_MS);
    }
    pauseAutomaticSave = false;
    revision += 1;
    publish({
      data: result.data,
      undo:
        undoEntry &&
        (result.restore ? { expiresAt: undoEntry.expiresAt } : state.undo),
      persistence: { ...state.persistence, pending: true },
    });
    if (!state.persistence.replacing && !disposed) schedule();
    return result;
  }

  function dispatch(command: DataCommand): ChangeResult {
    return ready() ?? change(command(state.data, { clock, newId }));
  }

  function undo(): ChangeResult {
    const blocked = ready();
    if (blocked) return blocked;
    if (!undoEntry || clock().getTime() >= undoEntry.expiresAt)
      return { kind: 'unavailable' };
    const candidate = undoEntry.restore(state.data);
    if (!candidate)
      return {
        kind: 'invalid',
        issues: [{ path: 'undo', message: '关联记录已变更，无法安全撤销' }],
      };
    const result = validateChange(candidate);
    if (result.kind === 'ok') clearUndoTimer();
    return change(result);
  }

  function exportSnapshot(version = appVersion) {
    const data =
      state.phase === 'ready'
        ? state.data
        : state.recovery?.kind === 'migration'
          ? state.recovery.envelope.data
          : undefined;
    if (!data) return;
    const now = clock();
    return exportData(currentEnvelope(data, now.toISOString()), now, version);
  }

  function recoveryDownload() {
    if (state.recovery?.kind !== 'corrupt') return;
    return {
      filename: 'northstar-corrupt.json',
      mediaType: 'application/octet-stream',
      text: state.recovery.raw,
    };
  }

  function fail(
    step: PersistenceError['step'],
    failure: PersistenceError['failure'],
  ): ReplacementResult {
    pauseAutomaticSave = true;
    persistence({ error: { step, failure } });
    return { kind: 'failed', step, failure };
  }

  async function estimateUsage(): Promise<UsageResult> {
    return storage.estimateUsage().catch((error: unknown) => ({
      kind: 'unavailable',
      reason: failureReason(error),
    }));
  }

  async function replace(
    data: AppData,
    reason: BackupReason,
    warnings: Issue[],
    acknowledgeCapacity = false,
  ): Promise<ReplacementResult> {
    if (state.persistence.replacing) return { kind: 'busy' };
    if (disposed || state.phase === 'booting') return { kind: 'unavailable' };

    // Lock before any await so a timer or lifecycle event cannot start another save.
    const resumeTimer = saveTimer !== undefined || saving !== undefined;
    stopTimer();
    persistence({ replacing: true });
    try {
      await saving;
      const usage = await estimateUsage();
      if (usage.kind === 'ok' && usage.nearLimit && !acknowledgeCapacity) {
        return { kind: 'capacity', usage, export: exportSnapshot() };
      }

      if (
        personal ||
        state.persistence.stale ||
        storage.isCurrent?.() === false
      ) {
        if (!personal) conflict();
        return { kind: 'unavailable' };
      }
      const recovery = state.recovery;
      if (recovery?.kind === 'corrupt' && !recovery.preserved) {
        const raw = await write(() => storage.writeCorrupt(recovery.raw));
        if (raw.kind !== 'ok') return fail('quarantine', raw);
        publish({ recovery: { ...recovery, preserved: true } });
      }

      const now = clock().toISOString();
      const previous =
        recovery?.kind === 'migration'
          ? recovery.source
          : state.phase === 'ready'
            ? currentEnvelope(state.data, now)
            : undefined;
      if (previous) {
        const backup = await write(() =>
          storage.writeBackup({ reason, at: now, envelope: previous }),
        );
        if (backup.kind !== 'ok') return fail('backup', backup);
      }

      const replacement = currentEnvelope(data, now);
      const result = await write(() => storage.save(replacement, expected));
      if (result.kind === 'conflict') conflict();
      if (result.kind !== 'ok') return fail('main', result);
      expected = now;

      clearUndoTimer();
      savedRevision = ++revision;
      pauseAutomaticSave = false;
      publish({
        phase: 'ready',
        data,
        warnings,
        recovery: undefined,
        undo: undefined,
        persistence: {
          ...state.persistence,
          pending: false,
          lastSavedAt: state.persistence.mode === 'local' ? now : undefined,
          error:
            state.persistence.mode === 'local'
              ? undefined
              : state.persistence.error,
        },
      });
      return { kind: 'ok' };
    } finally {
      persistence({ replacing: false });
      if (
        resumeTimer &&
        !pauseAutomaticSave &&
        !disposed &&
        state.phase === 'ready' &&
        revision !== savedRevision
      )
        schedule();
    }
  }

  async function replaceAll(
    input: unknown,
    confirmation: Confirmation,
  ): Promise<ReplacementResult> {
    if (!confirmation.confirmed) return { kind: 'cancelled' };
    const checked = decodeEnvelope(input);
    if (checked.kind === 'invalid') return checked;
    return replace(
      checked.envelope.data,
      'import',
      checked.warnings,
      confirmation.acknowledgeCapacity,
    );
  }

  function enterDemo(): ReplacementResult {
    if (
      personal ||
      state.phase !== 'ready' ||
      state.persistence.replacing ||
      saving ||
      state.persistence.stale
    )
      return { kind: 'unavailable' };
    stopTimer();
    clearUndoTimer();
    personal = { ...state, undo: undefined };
    publish({
      data: seeds.demo(clock),
      undo: undefined,
      warnings: [],
      persistence: {
        mode: 'memory',
        demo: true,
        pending: false,
        replacing: false,
      },
    });
    return { kind: 'ok' };
  }
  function exitDemo() {
    if (!personal) return;
    clearUndoTimer();
    const original = personal;
    personal = undefined;
    publish(original);
    if (storage.isCurrent?.() === false) conflict();
    else if (original.persistence.pending && !pauseAutomaticSave) schedule();
    else savedRevision = revision;
  }
  async function reloadLatest() {
    if (
      personal ||
      state.persistence.replacing ||
      saving ||
      !state.persistence.stale
    )
      return;
    stopTimer();
    clearUndoTimer();
    expected = null;
    pauseAutomaticSave = false;
    publish({
      ...bootingState(storage.mode),
      undo: undefined,
      recovery: undefined,
    });
    await boot();
  }
  async function inspectBackup() {
    if (personal) return;
    const b = await storage.readBackup();
    if (b.kind === 'ok')
      return {
        at: b.entry.at,
        reason: b.entry.reason,
        count: Object.values(b.envelope.data).reduce<number>(
          (n, v) => n + (Array.isArray(v) ? v.length : 0),
          0,
        ),
      };
  }
  async function resetTo(
    mode: SeedMode,
    confirmation: string,
    acknowledgeCapacity = false,
  ): Promise<ReplacementResult> {
    if (confirmation !== 'RESET') return { kind: 'cancelled' };
    if (mode === 'demo') return enterDemo();
    const checked = validateChange(seeds[mode](clock));
    if (checked.kind === 'invalid') return checked;
    return replace(checked.data, 'reset', [], acknowledgeCapacity);
  }

  async function restoreBackup(
    confirmation: Confirmation,
  ): Promise<ReplacementResult> {
    if (!confirmation.confirmed) return { kind: 'cancelled' };
    if (
      personal ||
      (state.phase !== 'ready' && state.recovery?.kind !== 'corrupt')
    )
      return { kind: 'unavailable' };
    const backup = await storage.readBackup().catch((error: unknown) => ({
      kind: 'unavailable' as const,
      reason: failureReason(error),
    }));
    if (backup.kind !== 'ok')
      return {
        kind: 'invalid',
        issues: [
          {
            path: 'backup',
            message: backup.kind === 'empty' ? '没有可用备份' : backup.reason,
          },
        ],
      };
    if (personal) return { kind: 'unavailable' };
    return replace(
      backup.envelope.data,
      'import',
      [],
      confirmation.acknowledgeCapacity,
    );
  }

  async function confirmMigration(
    confirmation: Confirmation,
  ): Promise<ReplacementResult> {
    if (!confirmation.confirmed) return { kind: 'cancelled' };
    const migration = state.recovery;
    if (migration?.kind !== 'migration') return { kind: 'unavailable' };
    return replace(
      migration.envelope.data,
      'migration',
      migration.warnings,
      confirmation.acknowledgeCapacity,
    );
  }

  return {
    clock,
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start,
    dispatch,
    undo,
    flush,
    replaceAll,
    enterDemo,
    exitDemo,
    reloadLatest,
    inspectBackup,
    resetTo,
    restoreBackup,
    confirmMigration,
    estimateUsage,
    exportSnapshot,
    recoveryDownload,
    dispose() {
      disposed = true;
      stopTimer();
      clearUndoTimer();
      lifecycle?.window.removeEventListener('storage', onStorage);
      lifecycle?.window.removeEventListener('pagehide', onPageHide);
      lifecycle?.document.removeEventListener('visibilitychange', onVisibility);
      listeners.clear();
    },
  };
}

export type Store = ReturnType<typeof createStore>;
