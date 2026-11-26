import { Navigate } from 'react-router-dom';
import { useStore } from '@/store';
import { DataTools } from '@/ui/DataTools';
import { PageHeader } from '@/ui/layout/PageHeader';
import { Banner, Button } from '@/ui/primitives';
import { downloadFile, useWorkspace } from '@/ui/workspace';

export function RecoverPage() {
  const { store, notify, exportCurrent } = useWorkspace();
  const recovery = useStore(store, (state) => state.recovery);

  if (!recovery) return <Navigate to="/settings" replace />;

  function downloadRaw() {
    const file = store.recoveryDownload();
    if (!file) return;
    downloadFile(file);
    notify('已发起损坏原文下载。');
  }

  return (
    <>
      <PageHeader
        title="恢复本地数据"
        summary={
          recovery.kind === 'corrupt'
            ? '本地数据无法读取。可以从上次备份恢复，或导入备份文件。'
            : '找到可迁移的旧版数据。确认后将备份原数据并更新数据格式。'
        }
        action={
          recovery.kind === 'corrupt' ? (
            <Button onClick={downloadRaw}>下载损坏原文</Button>
          ) : (
            <Button onClick={exportCurrent}>导出数据</Button>
          )
        }
      />
      <div className="recovery-grid">
        <div className="stack">
          {recovery.kind === 'corrupt' && (
            <Banner title="无法载入工作区" tone="error">
              {recovery.reason}
            </Banner>
          )}
          {recovery.kind === 'corrupt' && (
            <p className="prose muted">
              {recovery.preserved
                ? '损坏原文已另存。选择恢复、导入或重置来继续使用工作区。'
                : '损坏原文仍保留在原存储键。释放空间后可重试恢复。'}
            </p>
          )}
        </div>
        <DataTools recovery />
      </div>
    </>
  );
}
