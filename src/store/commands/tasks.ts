import type { EntityFields, Task } from '../../domain/types.ts';
import { createEntity, updateEntity, type DataCommand } from './index.ts';

type Fields = Omit<EntityFields<'tasks'>, 'completedAt'>;

export function saveTask(fields: Fields, id?: string): DataCommand {
  return (data, context) => {
    const current = data.tasks.find((task) => task.id === id);
    const completedAt =
      fields.status === 'done'
        ? ((current?.status === 'done' ? current.completedAt : undefined) ??
          context.clock().toISOString())
        : undefined;
    const next = { ...fields, completedAt };
    return (
      id === undefined
        ? createEntity('tasks', next)
        : updateEntity('tasks', id, next)
    )(data, context);
  };
}

export function setTaskStatus(id: string, status: Task['status']): DataCommand {
  return (data, context) => {
    const task = data.tasks.find((entry) => entry.id === id);
    if (!task)
      return {
        kind: 'invalid',
        issues: [{ path: 'tasks', message: '此任务已不存在。' }],
      };
    const completedAt =
      status === 'done'
        ? ((task.status === 'done' ? task.completedAt : undefined) ??
          context.clock().toISOString())
        : undefined;
    return updateEntity('tasks', id, { status, completedAt })(data, context);
  };
}

export function completeTask(id: string, complete = true) {
  return setTaskStatus(id, complete ? 'done' : 'todo');
}
