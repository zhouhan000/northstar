/* eslint jsx-a11y/no-noninteractive-tabindex: ["error", { "roles": ["region"] }] -- The scrollable import ledger needs a keyboard tab stop. */
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { MAX_IMPORT_BYTES, previewImport } from '@/data/importExport';
import type { SeedMode } from '@/data/seed';
import type { UsageResult } from '@/data/storage/PersistenceAdapter';
import type { Collection } from '@/domain';
import { useStore } from '@/store';
import {
  Banner,
  Button,
  Dialog,
  Field,
  Ledger,
  LiveRegion,
  TextInput,
} from './primitives';
import { downloadFile, useWorkspace } from './workspace';

const collectionLabels: Record<Collection, string> = {
  goals: '目标',
  tasks: '任务',
  timeLogs: '工时记录',
  courses: '课程',
  knowledgePoints: '知识点',
  mistakes: '错题',
  projects: '项目',
  milestones: '里程碑',
  outcomes: '成果',
  skills: '技能',
  skillChanges: '技能变更',
  roles: '岗位',
  applications: '投递',
  interviews: '面试',
  incomeDirections: '副业方向',
  incomeIdeas: '副业想法',
  orders: '订单',
  weeklyReviews: '周复盘',
};

const resetOptions = [
  {
    id: 'starter',
    title: '恢复初始配置',
    detail: '重新载入默认偏好和预置项目。',
  },
  {
    id: 'demo',
    title: '载入演示数据',
    detail: '在内存中预览示例，个人记录和备份保持不变。',
  },
  {
    id: 'empty',
    title: '清空全部数据',
    detail: '清除全部记录，恢复默认偏好。',
  },
] as const;

type Import = Extract<ReturnType<typeof previewImport>, { kind: 'ok' }>;
type Operation =
  | { kind: 'import'; imported: Import; name: string }
  | { kind: 'reset'; mode: SeedMode; title: string }
  | { kind: 'restore' }
  | { kind: 'migration' };

function readFile(file: File) {
  if (typeof file.text === 'function') return file.text();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function DataTools({ recovery = false }: { recovery?: boolean }) {
  const { store, notify, exportCurrent } = useWorkspace();
  const state = useStore(store, (snapshot) => snapshot);
  const { persistence, data, recovery: recoveryState } = state;
  const [backup, setBackup] =
    useState<Awaited<ReturnType<typeof store.inspectBackup>>>();
  const [usage, setUsage] = useState<UsageResult>();
  const [operation, setOperation] = useState<Operation>();
  const [reading, setReading] = useState(false);
  const [confirmedText, setConfirmedText] = useState('');
  const [fileError, setFileError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [capacity, setCapacity] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const importTrigger = useRef<HTMLButtonElement>(null);
  const resetInput = useRef<HTMLInputElement>(null);
  const formId = useId();
  useEffect(() => {
    let active = true;
    void store.inspectBackup().then((b) => {
      if (active) setBackup(b);
    });
    void store.estimateUsage().then((result) => {
      if (active) setUsage(result);
    });
    return () => {
      active = false;
    };
  }, [
    store,
    data,
    persistence.lastSavedAt,
    persistence.error,
    persistence.replacing,
  ]);

  function open(next: Operation) {
    setDialogError('');
    setDownloadNotice('');
    setConfirmedText('');
    setCapacity(false);
    setOperation(next);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setFileError('');
    if (file.size > MAX_IMPORT_BYTES) {
      setFileError('文件超过 5 MiB，当前无法直接重新导入。');
      return;
    }
    setReading(true);
    try {
      const result = previewImport(await readFile(file));
      if (result.kind === 'invalid')
        setFileError(
          result.issues
            .map(({ path, message }) => `${path}：${message}`)
            .join('；'),
        );
      else open({ kind: 'import', imported: result, name: file.name });
    } catch {
      setFileError('无法读取所选文件。请重新选择可读取的 JSON 文件。');
    } finally {
      setReading(false);
    }
  }

  async function confirm() {
    if (!operation || persistence.replacing) return;
    if (operation.kind === 'reset' && confirmedText !== 'RESET') {
      setDialogError('请输入大写 RESET。');
      resetInput.current?.focus();
      return;
    }
    setDialogError('');
    const confirmation = { confirmed: true, acknowledgeCapacity: capacity };
    const result =
      operation.kind === 'import'
        ? await store.replaceAll(operation.imported.source, confirmation)
        : operation.kind === 'reset'
          ? await store.resetTo(operation.mode, confirmedText, capacity)
          : operation.kind === 'restore'
            ? await store.restoreBackup(confirmation)
            : await store.confirmMigration(confirmation);

    if (result.kind === 'capacity') {
      setCapacity(true);
      return;
    }
    if (result.kind === 'ok') {
      setOperation(undefined);
      const action =
        operation.kind === 'import'
          ? '已导入数据'
          : operation.kind === 'restore'
            ? '已从备份恢复数据'
            : operation.kind === 'migration'
              ? '已迁移数据'
              : operation.mode === 'demo'
                ? '已进入演示工作区'
                : '已重置数据';
      notify(
        store.getState().persistence.mode === 'memory'
          ? `${action}。本次改动仅保留在内存中。`
          : `${action}。`,
      );
      return;
    }
    if (result.kind === 'failed') {
      const reason =
        result.failure.kind === 'quota'
          ? '存储空间已满'
          : result.failure.reason;
      const step =
        result.step === 'backup'
          ? '无法写入备份'
          : result.step === 'quarantine'
            ? '无法另存损坏原文'
            : '无法写入主数据';
      setDialogError(`${step}（${reason}）。现有数据已保留。`);
    } else if (result.kind === 'invalid') {
      setDialogError(
        result.issues
          .map(({ path, message }) => `${path}：${message}`)
          .join('；'),
      );
    } else {
      setDialogError('暂时无法替换数据，请关闭后重试。');
    }
  }

  function exportBeforeReplacement() {
    const file = store.exportSnapshot() ?? store.recoveryDownload();
    if (!file) return;
    const bytes = downloadFile(file);
    setDownloadNotice(
      bytes > MAX_IMPORT_BYTES
        ? '已发起下载。文件超过 5 MiB，当前无法直接重新导入。'
        : '已发起下载。',
    );
  }

  const progress =
    usage?.kind === 'ok' && persistence.mode !== 'memory' ? usage : undefined;
  const migration = recoveryState?.kind === 'migration';
  const canExportInDialog =
    !recovery || recoveryState?.kind === 'corrupt' || migration;
  const fileDisabled = reading ? '正在读取文件' : undefined;
  const busy = persistence.replacing;
  const remainder =
    recoveryState?.kind === 'corrupt' && !recoveryState.preserved;
  const title =
    operation?.kind === 'import'
      ? '导入预览'
      : operation?.kind === 'reset'
        ? operation.title
        : operation?.kind === 'restore'
          ? '从上次备份恢复'
          : '迁移数据';
  const fileInfo =
    operation?.kind === 'import' ? operation.imported.preview : undefined;

  if (persistence.demo) return <p>退出演示后可管理个人记录和备份。</p>;
  return (
    <section
      id="local-data"
      aria-labelledby="data-heading"
      className="data-tools stack"
    >
      <div className="section-heading">
        <h2 id="data-heading" tabIndex={-1}>
          {recovery ? '恢复选项' : '数据与备份'}
        </h2>
        {!recovery && (
          <p className="small muted prose">
            数据保存在当前浏览器。导出 JSON
            可在清空、迁移或更换浏览器前保留一份副本。
          </p>
        )}
      </div>
      {progress && !recovery && (
        <div className="usage">
          <div>
            <span>存储占用估算</span>
            <strong>
              {new Intl.NumberFormat('zh-CN', {
                style: 'percent',
                maximumFractionDigits: 1,
              }).format(progress.ratio)}
            </strong>
          </div>
          <meter
            aria-label="存储占用估算"
            min={0}
            max={progress.budget}
            high={progress.budget * 0.8}
            value={Math.min(progress.bytes, progress.budget)}
          />
          <p className="small muted numeric">
            {(progress.bytes / 1024).toFixed(1)} KiB /{' '}
            {(progress.budget / 1024 / 1024).toFixed(0)} MiB
          </p>
        </div>
      )}
      {progress?.nearLimit && (
        <Banner
          tone="notice"
          title="接近存储上限"
          action={
            !recovery ? (
              <Button variant="secondary" onClick={exportCurrent}>
                导出数据
              </Button>
            ) : undefined
          }
        >
          请在替换数据前导出备份。
        </Banner>
      )}
      {!progress && !recovery && (
        <p className="small muted">
          {persistence.mode === 'memory'
            ? '内存模式下无法估算浏览器存储。'
            : '暂无法读取存储占用。'}
        </p>
      )}
      <input
        type="file"
        accept=".json,application/json"
        ref={input}
        onChange={(event) => {
          void chooseFile(event);
        }}
        hidden
        aria-label="选择 JSON 文件"
      />
      <div className="actions">
        {migration && (
          <Button onClick={() => open({ kind: 'migration' })}>迁移数据</Button>
        )}
        {recoveryState?.kind === 'corrupt' && (
          <Button
            variant="secondary"
            disabledReason={
              !recoveryState.backupAvailable ? '没有可用备份' : undefined
            }
            onClick={() => open({ kind: 'restore' })}
          >
            从备份恢复
          </Button>
        )}
        <Button
          variant="secondary"
          ref={importTrigger}
          disabledReason={fileDisabled}
          onClick={() => input.current?.click()}
        >
          导入文件
        </Button>
      </div>
      {fileError && (
        <Banner tone="error" title="导入失败">
          {fileError} 现有数据没有改动。
        </Banner>
      )}
      {remainder && (
        <Banner tone="error" title="未能另存损坏原文">
          应用保留了原存储键。请下载原文，再尝试释放存储空间。
        </Banner>
      )}
      {!recovery && (
        <section>
          <h3>最近自动备份</h3>
          {backup ? (
            <>
              <p>
                {new Date(backup.at).toLocaleString('zh-CN', {
                  timeZone: data.settings.timezone,
                })}{' '}
                ·{' '}
                {
                  { reset: '重置', migration: '迁移', import: '导入或恢复' }[
                    backup.reason
                  ]
                }{' '}
                · {backup.count} 条记录
              </p>
              <Button
                variant="secondary"
                onClick={() => open({ kind: 'restore' })}
              >
                从上次备份恢复
              </Button>
            </>
          ) : (
            <p>暂无可用备份</p>
          )}
        </section>
      )}
      <div className="reset-list">
        <h3>重置数据</h3>
        <p className="small muted prose">
          重置会替换本地数据。只有有效备份或导出文件可用于恢复。
        </p>
        {resetOptions
          .filter(({ id }) => !recovery || id !== 'demo')
          .map(({ id, title, detail }) => (
            <div className="reset-row" key={id}>
              <p className="small muted">{detail}</p>
              <Button
                variant={id === 'empty' ? 'danger' : 'secondary'}
                onClick={() => open({ kind: 'reset', mode: id, title })}
              >
                {title}
              </Button>
            </div>
          ))}
      </div>
      {operation && (
        <Dialog
          title={title}
          busy={busy}
          returnFocusTo={
            operation.kind === 'import' ? importTrigger : undefined
          }
          dirty={operation.kind === 'reset' && confirmedText !== ''}
          onClose={() => setOperation(undefined)}
          footer={
            <div className="actions">
              <Button
                variant="secondary"
                onClick={() => setOperation(undefined)}
                disabledReason={busy ? '正在处理' : undefined}
              >
                取消
              </Button>
              <Button
                variant="confirm-danger"
                type="submit"
                form={formId}
                disabledReason={busy ? '正在处理' : undefined}
              >
                {capacity
                  ? '确认继续替换'
                  : operation.kind === 'import'
                    ? '确认替换'
                    : operation.kind === 'migration'
                      ? '确认迁移'
                      : operation.kind === 'restore'
                        ? '确认恢复'
                        : '确认重置'}
              </Button>
            </div>
          }
        >
          <form
            id={formId}
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            {operation.kind === 'import' && fileInfo && (
              <div>
                <p className="import-name">{operation.name}</p>
                <p className="small muted">
                  数据版本 {fileInfo.schemaVersion}
                  {fileInfo.exportedAt
                    ? ` · 导出于 ${new Date(fileInfo.exportedAt).toLocaleString('zh-CN', { timeZone: data.settings.timezone })}`
                    : ' · 未记录导出时间'}
                </p>
              </div>
            )}
            <p className="prose">
              {operation.kind === 'reset' && operation.mode === 'demo'
                ? '进入临时演示，不会替换个人数据。'
                : recovery
                  ? '继续将替换当前主数据，已有有效备份将保留。'
                  : '此操作会替换当前数据。应用会先备份当前有效数据，只有备份或导出文件可用于恢复。'}
            </p>
            {operation.kind === 'import' && fileInfo && (
              <>
                {fileInfo.warnings.length > 0 && (
                  <Banner
                    title={`将修复 ${fileInfo.warnings.length} 处可选关联`}
                    tone="notice"
                  >
                    引用的记录已不存在或不匹配。确认后会解除关联，原记录会保留。
                  </Banner>
                )}
                {fileInfo.warnings.length > 0 && (
                  <details className="issue-details">
                    <summary>查看关联修复说明</summary>
                    <ul>
                      {fileInfo.warnings.map((warning) => (
                        <li key={warning.path}>
                          {warning.path}：{warning.message}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {/* The independently scrollable region needs keyboard focus. */}
                <div
                  className="import-ledger"
                  role="region"
                  aria-label="导入集合明细"
                  tabIndex={0}
                >
                  <Ledger
                    label="待导入记录"
                    columns={[
                      { title: '集合' },
                      { title: '条数', numeric: true },
                    ]}
                    rows={Object.entries(fileInfo.counts).map(
                      ([name, count]) => ({
                        key: name,
                        cells: [collectionLabels[name as Collection], count],
                      }),
                    )}
                  />
                </div>
              </>
            )}
            {operation.kind === 'reset' && (
              <Field
                label={
                  <>
                    输入 <code>RESET</code> 继续
                  </>
                }
                error={
                  dialogError && confirmedText !== 'RESET'
                    ? dialogError
                    : undefined
                }
              >
                {(attrs) => (
                  <TextInput
                    {...attrs}
                    data-autofocus
                    ref={resetInput}
                    autoComplete="off"
                    spellCheck={false}
                    value={confirmedText}
                    onChange={(event) => {
                      setConfirmedText(event.target.value);
                      setDialogError('');
                    }}
                  />
                )}
              </Field>
            )}
            {capacity && (
              <Banner
                title="接近存储上限"
                tone="notice"
                action={
                  canExportInDialog ? (
                    <Button
                      variant="secondary"
                      onClick={exportBeforeReplacement}
                    >
                      下载当前数据
                    </Button>
                  ) : undefined
                }
              >
                可先下载并取消，清理空间后再操作。
              </Banner>
            )}
            {downloadNotice && <LiveRegion>{downloadNotice}</LiveRegion>}
            {dialogError && (
              <p className="error-text prose" role="alert">
                {dialogError}
              </p>
            )}
          </form>
        </Dialog>
      )}
    </section>
  );
}
