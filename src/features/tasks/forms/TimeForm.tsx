import { useId, useState, type FormEvent } from 'react';
import { taskTimeCategory, timeCategories } from '@/domain/selectors/weekStats';
import type { Task } from '@/domain/types';
import { createEntity, useStore, useToday } from '@/store';
import {
  Button,
  DateInput,
  Dialog,
  Field,
  Select,
  Textarea,
  TextInput,
} from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';

type Category = keyof typeof timeCategories;

export function TimeForm({
  task,
  afterCompletion,
  onClose,
}: {
  task?: Task;
  afterCompletion: boolean;
  onClose: (recorded?: boolean) => void;
}) {
  const { store, notify } = useWorkspace();
  const data = useStore(store, (state) => state.data);
  const today = useToday(data.settings.timezone);
  const [taskId, setTaskId] = useState(task?.id ?? '');
  const [projectId, setProjectId] = useState(task?.projectId ?? '');
  const [courseId, setCourseId] = useState(task?.courseId ?? '');
  const [category, setCategory] = useState(taskTimeCategory(task, data));
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [dateError, setDateError] = useState('');
  const id = useId();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minutes = Number(form.get('minutes'));
    const date = String(form.get('date') ?? '');
    setDateError('');
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setMessage('请输入 1–1440 之间的整数分钟。');
      const input = event.currentTarget.elements.namedItem('minutes');
      if (input instanceof HTMLElement) input.focus();
      return;
    }
    if (!date) {
      setMessage('');
      setDateError('请输入有效的日历日期。');
      const input = event.currentTarget.elements.namedItem('date');
      if (input instanceof HTMLElement) input.focus();
      return;
    }
    const result = store.dispatch(
      createEntity('timeLogs', {
        minutes,
        date,
        category,
        taskId: taskId || undefined,
        projectId: projectId || undefined,
        courseId: courseId || undefined,
        orderId: String(form.get('orderId') || '') || undefined,
        directionId: String(form.get('directionId') || '') || undefined,
        note: String(form.get('note') ?? '').trim() || undefined,
      }),
    );
    if (result.kind !== 'ok') {
      setMessage('请检查日期及关联记录，再保存用时。');
      return;
    }
    notify('已记录用时。');
    onClose(true);
  }
  return (
    <Dialog
      title="记录用时"
      onClose={onClose}
      dirty={dirty}
      submitFormId={id}
      footer={(requestClose) => (
        <div className="actions">
          <Button form={id} type="submit">
            保存用时
          </Button>
          <Button variant="secondary" onClick={requestClose}>
            {afterCompletion ? '跳过' : '取消'}
          </Button>
        </div>
      )}
    >
      <form
        id={id}
        className="stack"
        noValidate
        onSubmit={submit}
        onChange={() => setDirty(true)}
      >
        {afterCompletion && task && (
          <p className="small muted">
            已完成任务《{task.title}》。可以记录实际用时，也可以跳过。
          </p>
        )}
        <div className="field-pair">
          <Field
            label="分钟"
            announceError
            hint="填写 1–1440 分钟。"
            error={message.startsWith('请输入') ? message : undefined}
          >
            {(attrs) => (
              <TextInput
                {...attrs}
                data-autofocus
                type="number"
                name="minutes"
                min={1}
                max={1440}
                step={1}
                defaultValue={
                  task?.estimateMin && task.estimateMin <= 1440
                    ? task.estimateMin
                    : undefined
                }
              />
            )}
          </Field>
          <Field label="日期" error={dateError} announceError>
            {(attrs) => (
              <DateInput {...attrs} name="date" defaultValue={today} />
            )}
          </Field>
        </div>
        <Field label="关联任务">
          {(attrs) => (
            <Select
              {...attrs}
              name="taskId"
              value={taskId}
              onChange={(event) => {
                setTaskId(event.target.value);
                const linked = data.tasks.find(
                  ({ id }) => id === event.target.value,
                );
                setProjectId(linked?.projectId ?? '');
                setCourseId(linked?.courseId ?? '');
                setCategory(taskTimeCategory(linked, data));
              }}
            >
              <option value="">不关联任务</option>
              {data.tasks.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="工时类别">
          {(attrs) => (
            <Select
              {...attrs}
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value as Category)}
            >
              {Object.entries(timeCategories).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <details className="task-details">
          <summary>更多关联和备注</summary>
          <div className="stack">
            {(
              [
                [
                  'projectId',
                  '关联项目',
                  data.projects.map(({ id, name }) => ({ id, label: name })),
                ],
                [
                  'courseId',
                  '关联课程',
                  data.courses.map(({ id, name }) => ({ id, label: name })),
                ],
                [
                  'orderId',
                  '关联订单',
                  data.orders.map(({ id, title }) => ({ id, label: title })),
                ],
                [
                  'directionId',
                  '关联副业方向',
                  data.incomeDirections.map(({ id, name }) => ({
                    id,
                    label: name,
                  })),
                ],
              ] as const
            ).map(([name, label, options]) => (
              <Field key={name} label={label}>
                {(attrs) => (
                  <Select
                    {...attrs}
                    name={name}
                    value={
                      name === 'projectId'
                        ? projectId
                        : name === 'courseId'
                          ? courseId
                          : undefined
                    }
                    onChange={
                      name === 'projectId'
                        ? (event) => setProjectId(event.target.value)
                        : name === 'courseId'
                          ? (event) => setCourseId(event.target.value)
                          : undefined
                    }
                  >
                    <option value="">
                      {options.length ? '不关联' : '暂无可关联记录'}
                    </option>
                    {options.map(({ id, label }) => (
                      <option value={id} key={id}>
                        {label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ))}
            <Field label="用时备注">
              {(attrs) => <Textarea {...attrs} name="note" />}
            </Field>
          </div>
        </details>
        {message && !message.startsWith('请输入') && (
          <p role="alert" className="error-text">
            {message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
