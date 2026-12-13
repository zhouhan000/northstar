import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, diffDays } from '@/domain/dates';
import {
  areaLabels,
  compareTaskDates,
  priorityLabels,
  rankTasks,
  taskArea,
} from '@/domain/selectors/priority';
import {
  timeCategories,
  weekCompletion,
  weekTime,
} from '@/domain/selectors/weekStats';
import type { Task } from '@/domain/types';
import { useStore, useToday } from '@/store';
import { PageHeader } from '@/ui/layout/PageHeader';
import {
  Button,
  Checkbox,
  EmptyState,
  Field,
  Select,
  Tag,
} from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { TaskForm, statusLabels } from '../forms/TaskForm';
import { useTaskActions } from '../components/useTaskActions';
import { TaskReasons } from '../components/TaskReasons';

const ranges = {
  late: '已逾期',
  today: '今天截止',
  soon: '未来 7 天',
  none: '无截止日期',
};
const sorts = { score: '优先级得分', date: '截止日期', priority: '手动优先级' };
const defaults = {
  status: '',
  area: '',
  due: '',
  association: '',
  sort: 'score',
};
type Filter = keyof typeof defaults;
const orderKeys = ['todo', 'doing', 'done', 'dropped'];

export function TasksPage() {
  const { store } = useWorkspace();
  const data = useStore(store, (state) => state.data);
  const today = useToday(data.settings.timezone, store.clock);
  const [params, setParams] = useSearchParams();
  const source = params.get('task');
  const weekly = params.get('week') === '1';
  const [taskLimit, showTasks] = useState(24),
    [timeLimit, showTime] = useState(24);
  const logs = useMemo(
    () =>
      [...data.timeLogs].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.createdAt.localeCompare(a.createdAt),
      ),
    [data.timeLogs],
  );
  const titles = useMemo(
    () => new Map(data.tasks.map((t) => [t.id, t.title])),
    [data.tasks],
  );
  const [filters, setFilters] = useState(defaults);
  const [edit, setEdit] = useState<{ task?: Task }>();
  const { complete, remove, record, timeDialog } = useTaskActions();
  const scores = useMemo(
    () => new Map(rankTasks(data, today).map((row) => [row.task.id, row])),
    [data, today],
  );
  const week = useMemo(() => weekCompletion(data, today), [data, today]);
  const logged = useMemo(() => weekTime(data, today), [data, today]);
  const links = [
    ...data.goals.map((value) => ({
      key: `goalId:${value.id}`,
      label: `目标　${value.title}`,
    })),
    ...data.courses.map((value) => ({
      key: `courseId:${value.id}`,
      label: `课程　${value.name}`,
    })),
    ...data.projects.map((value) => ({
      key: `projectId:${value.id}`,
      label: `项目　${value.name}`,
    })),
    ...data.milestones.map((value) => ({
      key: `milestoneId:${value.id}`,
      label: `里程碑　${value.title}`,
    })),
    ...data.skills.map((value) => ({
      key: `skillIds:${value.id}`,
      label: `技能　${value.name}`,
    })),
  ];
  const [associationKey, ...associationIdParts] =
    filters.association.split(':');
  const associationId = associationIdParts.join(':');
  const tasks = data.tasks
    .filter((task) => {
      if (source) return task.id === source;
      if (weekly && !week.taskIds.includes(task.id)) return false;
      if (filters.status && task.status !== filters.status) return false;
      if (filters.area && taskArea(task, data) !== filters.area) return false;
      if (
        associationKey === 'skillIds' &&
        !task.skillIds.includes(associationId)
      )
        return false;
      if (
        (associationKey === 'goalId' ||
          associationKey === 'courseId' ||
          associationKey === 'projectId' ||
          associationKey === 'milestoneId') &&
        task[associationKey] !== associationId
      )
        return false;
      const due = task.dueDate;
      return (
        !filters.due ||
        (filters.due === 'none' && !due) ||
        Boolean(
          due &&
          ((filters.due === 'late' &&
            due < today &&
            (task.status === 'todo' || task.status === 'doing')) ||
            (filters.due === 'today' && due === today) ||
            (filters.due === 'soon' &&
              due >= today &&
              due <= addDays(today, 7))),
        )
      );
    })
    .sort((a, b) => {
      if (filters.sort === 'priority')
        return a.priority - b.priority || compareTaskDates(a, b);
      if (filters.sort === 'date') return compareTaskDates(a, b);
      const scoreA = scores.get(a.id)?.score ?? -Infinity,
        scoreB = scores.get(b.id)?.score ?? -Infinity;
      return (
        (scoreA === scoreB ? 0 : scoreB - scoreA) || compareTaskDates(a, b)
      );
    });

  const update = (key: Filter, value: string) => {
    showTasks(24);
    setFilters((previous) => ({ ...previous, [key]: value }));
  };
  const clear = () => {
    showTasks(24);
    setFilters(defaults);
    setParams({});
  };
  const filterFields = [
    [
      'status',
      '状态',
      '全部状态',
      orderKeys.map((key) => [key, statusLabels[key as Task['status']]]),
    ],
    ['area', '领域', '全部领域', Object.entries(areaLabels)],
    ['due', '截止日期', '全部日期', Object.entries(ranges)],
    [
      'association',
      '关联对象',
      '全部关联',
      links.map(({ key, label }) => [key, label]),
    ],
    ['sort', '排序', '', Object.entries(sorts)],
  ] as const;
  return (
    <>
      <PageHeader
        title="全部任务"
        summary="管理任务、截止日期和实际投入时间。"
        action={<Button onClick={() => setEdit({})}>添加任务</Button>}
      />
      <section
        aria-labelledby="task-ledger-heading"
        className="stack tasks-section"
      >
        <div className="section-heading">
          <h2 id="task-ledger-heading">
            {weekly ? '本周任务' : source ? '来源任务' : '任务台账'}
          </h2>
          <p className="small muted">
            {weekly ? `${week.start} 至 ${week.end} · ` : ''}
            {tasks.length} 条记录
          </p>
        </div>
        {!source && (
          <div className="task-filters">
            {filterFields.map(([key, label, empty, options]) => (
              <Field key={key} label={label}>
                {(attrs) => (
                  <Select
                    {...attrs}
                    value={filters[key]}
                    onChange={(event) => update(key, event.target.value)}
                  >
                    {empty && <option value="">{empty}</option>}
                    {options.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ))}
          </div>
        )}
        {(weekly || source) && (
          <div>
            <Button variant="text" onClick={() => setParams({})}>
              查看全部任务
            </Button>
          </div>
        )}
        {tasks.length === 0 ? (
          <EmptyState
            action={
              !source && data.tasks.length ? (
                <Button variant="secondary" onClick={clear}>
                  清除筛选
                </Button>
              ) : undefined
            }
          >
            {source
              ? '这条来源任务已不存在。'
              : data.tasks.length
                ? '没有符合筛选条件的任务。'
                : '还没有任务。添加一条，安排接下来的行动。'}
          </EmptyState>
        ) : (
          <ul className="task-ledger">
            {tasks.slice(0, taskLimit).map((task) => {
              const score = scores.get(task.id);
              const project = data.projects.find(
                ({ id }) => id === task.projectId,
              );
              const course = data.courses.find(
                ({ id }) => id === task.courseId,
              );
              const milestone = data.milestones.find(
                ({ id }) => id === task.milestoneId,
              );
              const goal = data.goals.find(({ id }) => id === task.goalId);
              const skills = data.skills
                .filter(({ id }) => task.skillIds.includes(id))
                .map(({ name }) => name);
              const affiliations = [
                goal?.title,
                course?.name,
                project?.name ??
                  (task.projectId === null ? '未关联项目' : undefined),
                milestone?.title,
                ...skills,
              ].filter(Boolean);
              const late =
                task.dueDate && score && diffDays(task.dueDate, today) < 0;
              return (
                <li className="task-row" key={task.id}>
                  <div className="task-row__main">
                    {task.status !== 'dropped' && (
                      <Checkbox
                        checked={task.status === 'done'}
                        aria-label={`${task.status === 'done' ? '取消完成' : '完成'}：${task.title}`}
                        onChange={(event) =>
                          complete(task, event.target.checked)
                        }
                      >
                        <span className="sr-only">完成</span>
                      </Checkbox>
                    )}
                    <div className="task-row__info">
                      <h3>{task.title}</h3>
                      <p className="small muted">
                        {[
                          areaLabels[taskArea(task, data)],
                          ...affiliations,
                        ].join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="task-row__meta">
                    <Tag
                      tone={
                        task.status === 'done'
                          ? 'completed'
                          : late
                            ? 'blocked'
                            : 'ongoing'
                      }
                    >
                      {statusLabels[task.status]}
                    </Tag>
                    <span className={late ? 'error-text' : undefined}>
                      {task.dueDate ? (
                        <time dateTime={task.dueDate}>{task.dueDate}</time>
                      ) : (
                        '未设截止日'
                      )}
                      {late ? ' · 已逾期' : ''}
                    </span>
                    <span>优先级 {priorityLabels[task.priority]}</span>
                  </div>
                  <div className="actions task-row__actions">
                    <Button variant="text" onClick={() => setEdit({ task })}>
                      编辑
                    </Button>
                    <Button variant="text" onClick={() => record(task)}>
                      记用时
                    </Button>
                    <Button
                      variant="text"
                      className="error-text"
                      onClick={() => remove('tasks', task.id, task.title)}
                    >
                      删除
                    </Button>
                  </div>
                  {score && (
                    <details className="task-details task-score">
                      <summary>得分 {score.score} · 查看理由</summary>
                      <TaskReasons reasons={score.reasons} />
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {tasks.length > taskLimit && (
          <Button variant="secondary" onClick={() => showTasks((n) => n + 24)}>
            查看更多任务（已显示 {taskLimit} / {tasks.length}）
          </Button>
        )}
      </section>
      <section className="stack tasks-section" aria-labelledby="time-heading">
        <div className="section-bar">
          <div>
            <h2 id="time-heading">工时记录</h2>
            <p className="small muted">
              {logged.count
                ? `本周记录 ${logged.total} 分钟（${logged.count} 条）`
                : '本周尚无工时记录。'}
            </p>
          </div>
          <Button variant="secondary" onClick={() => record()}>
            记录用时
          </Button>
        </div>
        {logged.count > 0 && (
          <dl className="time-totals">
            {Object.entries(logged.byCategory)
              .filter(([, minutes]) => minutes > 0)
              .map(([category, minutes]) => (
                <div key={category}>
                  <dt>
                    {timeCategories[category as keyof typeof timeCategories]}
                  </dt>
                  <dd>{minutes} 分钟</dd>
                </div>
              ))}
          </dl>
        )}
        {data.timeLogs.length > 0 && (
          <ul className="time-ledger">
            {logs.slice(0, timeLimit).map((log) => (
              <li key={log.id}>
                <div>
                  <strong>{timeCategories[log.category]}</strong>
                  <p className="small muted">
                    <time dateTime={log.date}>{log.date}</time>
                    {' · '}
                    {titles.get(log.taskId ?? '') ?? '未关联任务'}
                  </p>
                  {log.note && <p>{log.note}</p>}
                </div>
                <span>{log.minutes} 分钟</span>
                <Button
                  variant="text"
                  className="error-text"
                  onClick={() => remove('timeLogs', log.id, '')}
                >
                  删除用时
                </Button>
              </li>
            ))}
          </ul>
        )}
        {logs.length > timeLimit && (
          <Button variant="secondary" onClick={() => showTime((n) => n + 24)}>
            查看更多工时（已显示 {timeLimit} / {logs.length}）
          </Button>
        )}
      </section>
      {edit && <TaskForm task={edit.task} onClose={() => setEdit(undefined)} />}
      {timeDialog}
    </>
  );
}
