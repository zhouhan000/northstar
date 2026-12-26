import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MAX_IMPORT_BYTES } from '@/data/importExport';
import { updateSettings, useStore, type Store } from '@/store';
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

interface Notice {
  id: number;
  text: string;
  action?: ReactNode;
}

function useWorkspaceController(store: Store) {
  const nextNotice = useRef(0);
  const [notice, setNotice] = useState<Notice>();
  const [undoNotice, setUndoNotice] = useState<
    Notice & { entry: ReturnType<Store['getState']>['undo'] }
  >();
  const undoState = useStore(store, (state) => state.undo);
  const clearNotice = useCallback(() => setNotice(undefined), []);
  const clearUndoNotice = useCallback(() => setUndoNotice(undefined), []);
  const notify = useCallback(
    (text: string, action?: ReactNode, undo = false) => {
      const next = { id: ++nextNotice.current, text, action };
      if (undo) {
        setNotice(undefined);
        setUndoNotice({ ...next, entry: store.getState().undo });
      } else setNotice(next);
    },
    [store],
  );
  const exportCurrent = useCallback(() => {
    const file = store.exportSnapshot();
    if (!file) return;
    const size = downloadFile(
      store.getState().persistence.stale
        ? { ...file, filename: file.filename.replace(/\.json$/, '-draft.json') }
        : file,
    );
    const { phase, persistence } = store.getState();
    // A backup download is read-only during a failure, pending save or replacement.
    if (
      phase === 'ready' &&
      !persistence.stale &&
      !persistence.demo &&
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

  return {
    notice,
    undoNotice:
      undoState && undoNotice?.entry === undoState ? undoNotice : undefined,
    clearNotice,
    clearUndoNotice,
    exportCurrent,
    notify,
  };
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
  const {
    notice,
    undoNotice,
    clearNotice,
    clearUndoNotice,
    exportCurrent,
    notify,
  } = useWorkspaceController(store);
  return (
    <Workspace.Provider value={{ store, notify, exportCurrent }}>
      {children}
      <LiveRegion hidden>{notice?.text ?? undoNotice?.text}</LiveRegion>
      {(notice || undoNotice) && (
        <div className="toast-stack">
          {notice && (
            <Toast
              key={notice.id}
              message={notice.text}
              onDismiss={clearNotice}
              announce={false}
              action={notice.action}
            />
          )}
          {undoNotice && (
            <Toast
              key={undoNotice.id}
              message={undoNotice.text}
              onDismiss={clearUndoNotice}
              announce={false}
              undo={undoNotice.action}
            />
          )}
        </div>
      )}
    </Workspace.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(Workspace);
  if (!value) throw new Error('WorkspaceProvider is required.');
  return value;
}
