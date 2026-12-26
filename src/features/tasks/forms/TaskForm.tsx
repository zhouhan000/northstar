import { useId, useState, type FormEvent } from 'react';
import type { Task } from '@/domain/types';
import { areaLabels, priorityLabels } from '@/domain/selectors/priority';
import { saveTask, useStore } from '@/store';
import {
  Button,
  DateInput,
  Dialog,
  Field,
  Select,
  Textarea,
  TextInput,
  Checkbox,
} from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { TimeForm } from './TimeForm';

export const statusLabels = {
  todo: '待办',
  doing: '进行中',
  done: '已完成',
  dropped: '已放弃',
} as const;
export function taskPath(id: string) {
  return `/tasks?task=${encodeURIComponent(id)}`;
}

export function TaskForm({
  task,
  defaults,
  onClose,
}: {
  task?: Task;
  defaults?: Partial<Task>;
  onClose: () => void;
}) {
  const { store, notify } = useWorkspace();
  const data = useStore(store, (state) => state.data);
  const initial = task ?? defaults;
  const [project, setProject] = useState(initial?.projectId ?? '');
  const [milestone, setMilestone] = useState(initial?.milestoneId ?? '');
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState<Task>();
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    const title = get('title');
    const estimate = get('estimateMin');
    const estimateField = event.currentTarget.elements.namedItem('estimateMin');
    const invalid: Record<string, string> = {};
    if (!title) invalid.title = '请输入标题。';
    const dateField = event.currentTarget.elements.namedItem('dueDate');
    if (dateField instanceof HTMLInputElement && dateField.validity.badInput)
      invalid.dueDate = '请输入有效的日历日期。';
    if (
      (estimateField instanceof HTMLInputElement &&
        estimateField.validity.badInput) ||
      (estimate &&
        (!Number.isSafeInteger(Number(estimate)) || Number(estimate) < 1))
    )
      invalid.estimateMin = '请输入大于 0 的整数分钟。';
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      const field = event.currentTarget.elements.namedItem(
        Object.keys(invalid)[0]!,
      );
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    const outcome = store.dispatch(
      saveTask(
        {
          title,
          notes: get('notes') || undefined,
          status: (get('status') || 'todo') as Task['status'],
          priority: Number(get('priority') || 2) as Task['priority'],
          kind: (get('kind') || 'general') as Task['kind'],
          dueDate: get('dueDate') || undefined,
          estimateMin: estimate ? Number(estimate) : undefined,
          area: (get('area') || undefined) as Task['area'],
          goalId: get('goalId') || (task?.goalId === null ? null : undefined),
          courseId:
            get('courseId') || (task?.courseId === null ? null : undefined),
          projectId: project || (task?.projectId ? null : task?.projectId),
          milestoneId:
            milestone || (task?.milestoneId === null ? null : undefined),
          skillIds: form.getAll('skillIds').map(String),
        },
        task?.id,
      ),
    );
    if (outcome.kind !== 'ok') {
      const issues = outcome.kind === 'invalid' ? outcome.issues : [];
      setErrors(
        Object.fromEntries([
          [
            'form',
            issues.length
              ? '请检查输入和关联记录。'
              : '当前无法保存任务，请稍后重试。',
          ],
          ...issues.map(({ path, message }) => [
            path.split('.').at(-1)!,
            message,
          ]),
        ]),
      );
      return;
    }
    const added = task?.id ?? outcome.data.tasks.at(-1)?.id;
    const saved = outcome.data.tasks.find(({ id }) => id === added);
    const justCompleted = saved?.status === 'done' && task?.status !== 'done';
    if (justCompleted) {
      notify('已完成任务。');
      setCompleted(saved);
    } else {
      notify(
        task ? '已更新任务。' : '已添加任务。',
        added && !task ? <a href={`#${taskPath(added)}`}>查看</a> : undefined,
      );
      onClose();
    }
  }

  const milestones = data.milestones.filter(
    (item) => !project || item.projectId === project,
  );
  const entities = [
    {
      key: 'goalId',
      label: '关联目标',
      items: data.goals.map(({ id, title }) => ({ id, label: title })),
    },
    {
      key: 'courseId',
      label: '关联课程',
      items: data.courses.map(({ id, name }) => ({ id, label: name })),
    },
  ] as const;

  if (completed)
    return (
      <TimeForm
        task={completed}
        afterCompletion
        onClose={(recorded) => {
          if (!task) {
            notify(
              recorded ? '已添加任务并记录用时。' : '已添加任务。',
              <a href={`#${taskPath(completed.id)}`}>查看</a>,
            );
          }
          onClose();
        }}
      />
    );

  return (
    <Dialog
      title={task ? '编辑任务' : '添加任务'}
      dirty={dirty}
      submitFormId={id}
      onClose={onClose}
      footer={(requestClose) => (
        <div className="actions">
          <Button type="submit" form={id}>
            {task ? '保存修改' : '添加任务'}
          </Button>
          <Button variant="secondary" onClick={requestClose}>
            取消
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
        <Field label="任务标题" error={errors.title} announceError>
          {(attrs) => (
            <TextInput
              {...attrs}
              data-autofocus
              name="title"
              defaultValue={initial?.title}
              required
            />
          )}
        </Field>
        <div className="field-pair">
          <Field label="优先级">
            {(attrs) => (
              <Select
                {...attrs}
                name="priority"
                defaultValue={initial?.priority ?? 2}
              >
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="截止日期" error={errors.dueDate}>
            {(attrs) => (
              <DateInput
                {...attrs}
                name="dueDate"
                defaultValue={initial?.dueDate}
              />
            )}
          </Field>
        </div>
        <div className="field-pair">
          <Field label="预估分钟" error={errors.estimateMin}>
            {(attrs) => (
              <TextInput
                {...attrs}
                type="number"
                min={1}
                step={1}
                name="estimateMin"
                defaultValue={initial?.estimateMin}
              />
            )}
          </Field>
          <Field label="状态">
            {(attrs) => (
              <Select
                {...attrs}
                name="status"
                defaultValue={initial?.status ?? 'todo'}
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>{' '}
        <details
          className="task-details"
          open={Boolean(
            initial?.notes ||
            initial?.goalId ||
            initial?.projectId ||
            initial?.courseId ||
            initial?.milestoneId ||
            initial?.skillIds?.length ||
            errors.projectId ||
            errors.milestoneId ||
            errors.courseId ||
            errors.goalId,
          )}
        >
          <summary>关联与备注</summary>
          <div className="stack">
            <Field label="备注">
              {(attrs) => (
                <Textarea
                  {...attrs}
                  name="notes"
                  defaultValue={initial?.notes}
                />
              )}
            </Field>
            <div className="field-pair">
              {' '}
              <Field label="领域">
                {(attrs) => (
                  <Select
                    {...attrs}
                    name="area"
                    defaultValue={initial?.area ?? ''}
                  >
                    <option value="">按关联判断</option>
                    {Object.entries(areaLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="任务类型">
                {(attrs) => (
                  <Select
                    {...attrs}
                    name="kind"
                    defaultValue={initial?.kind ?? 'general'}
                  >
                    <option value="general">普通任务</option>
                    <option value="review">复习任务</option>
                  </Select>
                )}
              </Field>
              {entities.map(({ key, label, items }) => (
                <Field key={key} label={label} error={errors[key]}>
                  {(attrs) => (
                    <Select
                      {...attrs}
                      name={key}
                      defaultValue={initial?.[key] ?? ''}
                    >
                      <option value="">
                        {items.length ? '不关联' : '暂无可关联记录'}
                      </option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              ))}
              <Field label="关联项目" error={errors.projectId}>
                {(attrs) => (
                  <Select
                    {...attrs}
                    name="projectId"
                    value={project}
                    onChange={(event) => {
                      const value = event.target.value;
                      setProject(value);
                      if (
                        value &&
                        data.milestones.find((item) => item.id === milestone)
                          ?.projectId !== value
                      )
                        setMilestone('');
                    }}
                  >
                    <option value="">
                      {data.projects.length ? '不关联' : '暂无项目'}
                    </option>
                    {data.projects.map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="关联里程碑" error={errors.milestoneId}>
                {(attrs) => (
                  <Select
                    {...attrs}
                    name="milestoneId"
                    value={milestone}
                    onChange={(event) => setMilestone(event.target.value)}
                  >
                    <option value="">
                      {milestones.length ? '不关联' : '暂无里程碑'}
                    </option>
                    {milestones.map(({ id, title }) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <fieldset className="form-group">
              <legend>关联技能</legend>
              {data.skills.length ? (
                <div className="skill-options">
                  {data.skills.map(({ id, name }) => (
                    <Checkbox
                      key={id}
                      name="skillIds"
                      value={id}
                      defaultChecked={initial?.skillIds?.includes(id)}
                    >
                      {name}
                    </Checkbox>
                  ))}
                </div>
              ) : (
                <p className="small muted">暂无可关联技能。</p>
              )}
            </fieldset>
          </div>
        </details>
        {errors.form && (
          <p role="alert" className="error-text">
            {errors.form}
          </p>
        )}
      </form>
    </Dialog>
  );
}
