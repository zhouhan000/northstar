import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { MAX_IMPORT_BYTES } from '@/data/importExport';
import { updateSettings, type Store } from '@/store';
import { LiveRegion, Toast } from './primitives';

interface Download {
  filename: string;
  mediaType: string;
  text: string;
}

export function downloadFile(file: Download) {
  const blob = new Blob([file.text], { type: file.mediaType });
  const url = URL.createObjectURL(blob);
  const revoke = URL.revokeObjectURL.bind(URL);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing its object URL.
  setTimeout(() => revoke(url), 1000);
  return blob.size;
}

function useWorkspaceController(store: Store) {
  const [notice, setNotice] = useState<{
    text: string;
    action?: ReactNode;
    undo?: boolean;
  }>();
  const clearNotice = useCallback(() => setNotice(undefined), []);
  const notify = useCallback(
    (text: string, action?: ReactNode, undo = false) =>
      setNotice({ text, action, undo }),
    [],
  );
  const exportCurrent = useCallback(() => {
    const file = store.exportSnapshot();
    if (!file) return;
    const size = downloadFile(file);
    const { phase, persistence } = store.getState();
    // A backup download is read-only during a failure, pending save or replacement.
    if (
      phase === 'ready' &&
      !persistence.error &&
      !persistence.pending &&
      !persistence.replacing
    ) {
      store.dispatch(
        updateSettings({ lastExportedAt: new Date().toISOString() }),
      );
    }
    notify(
      size > MAX_IMPORT_BYTES
        ? '已发起下载。文件超过 5 MiB，当前无法直接重新导入。'
        : '已发起数据下载。',
    );
  }, [store, notify]);

  return { notice, clearNotice, exportCurrent, notify };
}

const Workspace = createContext<{
  store: Store;
  notify: (notice: string, action?: ReactNode, undo?: boolean) => void;
  exportCurrent: () => void;
} | null>(null);

export function WorkspaceProvider({
  store,
  children,
}: {
  store: Store;
  children: ReactNode;
}) {
  const { notice, clearNotice, exportCurrent, notify } =
    useWorkspaceController(store);
  return (
    <Workspace.Provider value={{ store, notify, exportCurrent }}>
      {children}
      <LiveRegion hidden>{notice?.text}</LiveRegion>
      {notice && (
        <Toast
          key={notice.text}
          message={notice.text}
          onDismiss={clearNotice}
          announce={false}
          action={notice.action}
          undo={notice.undo ? notice.action : undefined}
        />
      )}
    </Workspace.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(Workspace);
  if (!value) throw new Error('WorkspaceProvider is required.');
  return value;
}
