import { useState } from 'react';
import type { Collection } from '@/domain/types';
import { removalImpact } from '@/domain/selectors/removal';
import { removeEntity, useStore } from '@/store';
import { Button, Checkbox, Dialog, Ledger } from './primitives';
import { useWorkspace } from './workspace';

export function useRecordActions() {
  const { store, notify } = useWorkspace();
  function remove(
    key: Collection,
    id: string,
    label: string,
    removeLinkedTasks = false,
    confirmedSkillHistory = false,
  ) {
    const result = store.dispatch(
      removeEntity(key, id, { removeLinkedTasks, confirmedSkillHistory }),
    );
    if (result.kind !== 'ok') {
      notify('无法删除记录。请检查关联数据或稍后重试。');
      return false;
    }
    const entry = store.getState().undo;
    notify(
      `已删除《${label}》。`,
      <Button
        variant="text"
        className="toast-action"
        onClick={() => {
          if (!entry || store.getState().undo !== entry) {
            notify('这次删除的撤销时间已结束。');
            return;
          }
          const restored = store.undo();
          notify(
            restored.kind === 'ok'
              ? '已撤销删除。'
              : '无法撤销：关联记录已变化，请检查当前数据。',
          );
        }}
      >
        撤销
      </Button>,
      true,
    );
    return true;
  }
  return { remove };
}

export function RemovalDialog({
  collection,
  id,
  label,
  onClose,
  onRemoved,
}: {
  collection: 'courses' | 'projects' | 'milestones';
  id: string;
  label: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const { store } = useWorkspace();
  const data = useStore(store, (state) => state.data);
  const [removeTasks, setRemoveTasks] = useState(false);
  const [error, setError] = useState(false);
  const actions = useRecordActions();
  const impact = removalImpact(data, collection, id, removeTasks);
  return (
    <Dialog
      title={`删除${collection === 'courses' ? '课程' : collection === 'projects' ? '项目' : '里程碑'}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" data-autofocus onClick={onClose}>
            取消
          </Button>
          <Button
            variant="confirm-danger"
            onClick={() => {
              if (actions.remove(collection, id, label, removeTasks)) {
                onClose();
                onRemoved();
              } else setError(true);
            }}
          >
            确认删除
          </Button>
        </>
      }
    >
      <div className="stack">
        <p>将删除《{label}》。确认后可在八秒内撤销。</p>
        {error && (
          <p role="alert" className="error-text">
            删除未完成，当前记录保持不变。
          </p>
        )}
        <Ledger
          label="删除影响"
          columns={[
            { title: '处理方式' },
            { title: '记录' },
            { title: '条数', numeric: true },
          ]}
          rows={[
            ...impact.cascade.map((row) => ({
              key: row.label,
              cells: ['级联删除', row.label, row.count],
            })),
            ...(removeTasks
              ? [
                  {
                    key: 'tasks-delete',
                    cells: ['同时删除', '任务', impact.tasks],
                  },
                ]
              : []),
            ...impact.references.map((row) => ({
              key: row.label,
              cells: ['解除关联并保留', row.label, row.count],
            })),
          ]}
        />
        <Checkbox
          checked={removeTasks}
          onChange={(event) => setRemoveTasks(event.target.checked)}
        >
          同时删除关联任务（{impact.tasks} 条，默认保留）
        </Checkbox>
        <p className="small muted">
          成果记录与技能声明始终保留；工时也会保留。存储失败时以内存记录为准，请按顶部提示导出备份。
        </p>
      </div>
    </Dialog>
  );
}
