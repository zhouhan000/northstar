import { useState } from 'react';
import type { Task } from '@/domain/types';
import { completeTask, removeEntity, setTaskStatus } from '@/store';
import { Button } from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { TimeForm } from '../forms/TimeForm';

export function useTaskActions() {
  const { store, notify } = useWorkspace();
  const [timing, setTiming] = useState<{ task?: Task }>();
  function complete(task: Task, value: boolean) {
    const result = store.dispatch(completeTask(task.id, value));
    if (result.kind !== 'ok') {
      notify('暂时无法更新任务。');
      return;
    }
    notify(value ? '已完成任务。' : '已恢复为待办。');
    if (value) setTiming({ task });
  }
  function start(task: Task) {
    const result = store.dispatch(setTaskStatus(task.id, 'doing'));
    notify(result.kind === 'ok' ? '任务已开始。' : '暂时无法更新任务。');
  }
  function remove(key: 'tasks' | 'timeLogs', id: string, label: string) {
    if (store.dispatch(removeEntity(key, id)).kind !== 'ok') {
      notify('暂时无法删除记录。');
      return;
    }
    const expiresAt = store.getState().undo?.expiresAt;
    notify(
      key === 'tasks' ? `已删除任务《${label}》。` : '已删除用时记录。',
      <Button
        className="toast-action"
        variant="text"
        onClick={() => {
          const state = store.getState();
          if (!state.undo || state.undo.expiresAt !== expiresAt) {
            notify('这次删除的撤销时间已结束。');
            return;
          }
          const result = store.undo();
          notify(result.kind === 'ok' ? '已撤销删除。' : '无法撤销这次删除。');
        }}
      >
        撤销
      </Button>,
      true,
    );
  }
  return {
    complete,
    start,
    remove,
    record: (task?: Task) => setTiming({ task }),
    timeDialog: timing ? (
      <TimeForm task={timing.task} onClose={() => setTiming(undefined)} />
    ) : null,
  };
}
