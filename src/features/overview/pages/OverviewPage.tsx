import { useCompact } from '@/ui/useCompact';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { overviewModel } from '@/domain/selectors/overview';
import { areaLabels, taskArea } from '@/domain/selectors/priority';
import { COLLECTIONS } from '@/domain/constants';
import { currentEnvelope } from '@/data/storage';
import {
  TaskForm,
  TaskReasons,
  taskPath,
  useTaskActions,
} from '@/features/tasks';
import { updateSettings, useStore, useToday } from '@/store';
import { PageHeader } from '@/ui/layout/PageHeader';
import {
  Banner,
  Button,
  Dialog,
  EmptyState,
  Numeral,
  Tag,
} from '@/ui/primitives';
import { useWorkspace } from '@/ui/workspace';
import { NorthAxis } from '../components/NorthAxis';
import { FocusBreak } from '../components/FocusBreak';
import { ChoicePicker } from '../components/ChoicePicker';
import { NextExamPanel, Phase4Status } from '../components/Phase4Summary';

const setup = [
  { id: 'courses', label: '添加课程与考试日期', path: '/academic' },
  { id: 'selfReview', label: '为技能做自评', path: '/career/skills' },
  { id: 'requirements', label: '用真实 JD 替换岗位要求', path: '/career' },
  { id: 'export', label: '导出一次备份', path: '/settings' },
] as const;
const weekday = new Intl.DateTimeFormat('zh-CN', {
  weekday: 'short',
  timeZone: 'UTC',
});

export function OverviewPage() {
  const { store, notify, exportCurrent } = useWorkspace();
  const data = useStore(store, (state) => state.data);
  const compact = useCompact();
  const sandbox = useStore(store, (s) => s.persistence.demo);
  const replacing = useStore(store, (state) => state.persistence.replacing);
  const today = useToday(data.settings.timezone);
  const model = useMemo(() => overviewModel(data, today), [data, today]);
  const [alternate, setAlternate] = useState<string>();
  const [form, setForm] = useState(false);
  const [purge, setPurge] = useState(false);
  const [capacity, setCapacity] = useState(false);
  const [problem, setProblem] = useState('');
  const focusHeading = useRef<HTMLHeadingElement>(null);
  const { complete, start, timeDialog } = useTaskActions();
  const current =
    model.focus.find(({ task }) => task.id === alternate) ?? model.focus[0];
  const candidates = model.focus.filter(
    ({ task }) => task.id !== current?.task.id,
  );
  const firstStep =
    !data.settings.checklistDismissed &&
    !data.tasks.length &&
    !data.courses.length &&
    setup.find(({ id }) => !model.checklist[id]);
  const maxDay = Math.max(
    1,
    ...model.week.days.map(({ completed }) => completed),
  );

  async function clearDemo() {
    const current = store.getState().data;
    const cleaned = { ...current };
    for (const key of COLLECTIONS)
      Object.assign(cleaned, {
        [key]: current[key].filter(({ origin }) => origin !== 'demo'),
      });
    const result = await store.replaceAll(
      currentEnvelope(cleaned, new Date().toISOString()),
      { confirmed: true, acknowledgeCapacity: capacity },
    );
    if (result.kind === 'ok') {
      setPurge(false);
      notify(
        store.getState().persistence.mode === 'memory'
          ? '已清除演示记录。改动仅在内存中。'
          : '已清除演示记录。',
      );
    } else if (result.kind === 'capacity') setCapacity(true);
    else if (result.kind === 'invalid')
      setProblem('演示记录仍被必填关联引用。解除这些关联后再清除。');
    else setProblem('未能清除演示数据，原有记录已保留。');
  }

  return (
    <>
      <PageHeader
        title="Overview"
        titleLanguage="en"
        summary={`${today} · ${weekday.format(new Date(`${today}T12:00:00Z`))}`}
        action={
          current && (
            <Button
              variant="secondary"
              className="overview-add--wide"
              onClick={() => setForm(true)}
            >
              添加任务
            </Button>
          )
        }
      />
      {!sandbox && model.demo && (
        <Banner
          title="当前包含演示数据"
          tone="notice"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setPurge(true);
                setProblem('');
                setCapacity(false);
              }}
            >
              清除演示数据
            </Button>
          }
        >
          清除演示记录前会备份当前数据，并保留个人记录。
        </Banner>
      )}
      {model.exam.active && !compact && (
        <Banner
          title={model.exam.reason === 'manual' ? '考试期：手动开启' : '考试期'}
          tone="exam"
          action={
            <Link
              className="button button--secondary"
              to="/settings"
              aria-label="调整考试期设置"
            >
              调整考试期设置
            </Link>
          }
        >
          {model.exam.next
            ? `下一场考试${model.exam.next.days === 0 ? '在今天' : `还有 ${model.exam.next.days} 天`}。复习优先。`
            : '手动开启；尚无阈值内考试。'}
        </Banner>
      )}
      <div
        className={`overview-command${model.exam.active ? ' overview-command--exam' : ''}`}
      >
        {model.exam.active && <NextExamPanel model={model} />}
        <div className="overview-focus stack">
          <section
            className={
              current
                ? 'focus-section stack'
                : 'focus-section focus-section--start'
            }
            aria-labelledby="focus-heading"
          >
            <h2 id="focus-heading" ref={focusHeading} tabIndex={-1}>
              今日焦点
            </h2>
            {!current ? (
              <>
                <time className="focus-date" dateTime={today}>
                  <span>{Number(today.slice(5, 7))} 月</span>
                  <strong>{today.slice(8)}</strong>
                </time>
                <EmptyState
                  action={
                    <div className="actions">
                      <Button onClick={() => setForm(true)}>
                        <span aria-hidden="true">＋</span>添加任务
                      </Button>
                      <Link to="/tasks">查看全部任务</Link>
                    </div>
                  }
                >
                  还没有待办任务。今天想先做什么？
                </EmptyState>
                {firstStep && (
                  <p>
                    下一步 · <Link to={firstStep.path}>{firstStep.label}</Link>
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="focus-task">
                  {current !== model.focus[0] && (
                    <div className="actions small">
                      候选 {model.focus.indexOf(current) + 1} /{' '}
                      {model.focus.length}
                      <Button
                        variant="text"
                        onClick={() => {
                          setAlternate(undefined);
                          focusHeading.current?.focus();
                        }}
                      >
                        回到首选
                      </Button>
                    </div>
                  )}
                  <p className="small muted">
                    {areaLabels[taskArea(current.task, data)]}
                    {current.task.dueDate
                      ? ` · ${current.task.dueDate} 截止`
                      : ''}
                    {current.task.status === 'doing' ? ' · 进行中' : ''}
                  </p>
                  <h3 className="focus-title">
                    <Link to={taskPath(current.task.id)}>
                      {current.task.title}
                    </Link>
                  </h3>
                </div>
                <div className="focus-explanation">
                  <h3>为什么是它</h3>
                  {compact ? (
                    <>
                      <p className="small">
                        {current.primaryReason} · 总分 {current.score}
                      </p>
                      <details key={current.task.id}>
                        <summary>展开打分明细</summary>
                        <TaskReasons reasons={current.reasons} />
                      </details>
                    </>
                  ) : (
                    <TaskReasons reasons={current.reasons} />
                  )}
                </div>
                <div className="actions">
                  <Button
                    variant={
                      current.task.status === 'doing' ? 'primary' : 'secondary'
                    }
                    onClick={() => {
                      focusHeading.current?.focus();
                      complete(current.task, true);
                    }}
                  >
                    完成
                  </Button>
                  {current.task.status === 'todo' && (
                    <Button
                      variant="primary"
                      onClick={() => {
                        focusHeading.current?.focus();
                        start(current.task);
                      }}
                    >
                      开始
                    </Button>
                  )}
                  {candidates.length > 0 && (
                    <Button
                      variant="text"
                      onClick={() => {
                        const index = model.focus.findIndex(
                          ({ task }) => task.id === current.task.id,
                        );
                        setAlternate(
                          model.focus[(index + 1) % model.focus.length]?.task
                            .id,
                        );
                      }}
                    >
                      换一个
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
          <FocusBreak />
          <ChoicePicker />
        </div>
        {!model.exam.active && <NextExamPanel model={model} />}
        {current && (
          <section
            className="focus-candidates stack"
            aria-labelledby="candidates-heading"
          >
            <div className="section-bar">
              <h2 id="candidates-heading">候选任务</h2>
              <Link to="/tasks">查看全部任务</Link>
            </div>
            {candidates.length ? (
              <ol className="candidate-ledger">
                {candidates.map(({ task, reasons, score, deferHint }) => (
                  <li key={task.id}>
                    <div className="candidate-main">
                      <Link to={taskPath(task.id)}>{task.title}</Link>
                      <span className="small muted">{score} 分</span>
                    </div>
                    <details className="task-details">
                      <summary>查看推荐理由</summary>
                      <TaskReasons reasons={reasons} />
                    </details>
                    {deferHint && <p className="small muted">{deferHint}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="small muted">当前没有其他候选。</p>
            )}
          </section>
        )}
      </div>
      <NorthAxis
        today={today}
        events={model.events}
        goals={data.goals}
        target={model.target}
      />
      <section
        className="stack overview-section"
        aria-labelledby="areas-heading"
      >
        <h2 id="areas-heading">各领域状态</h2>
        <Phase4Status model={model} />
      </section>
      <div className="overview-front overview-section">
        <section className="stack" aria-labelledby="week-heading">
          <h2 id="week-heading">本周完成情况</h2>
          <p className="small muted">
            {model.week.start} 至 {model.week.end}
          </p>
          {model.week.total ? (
            <>
              <Numeral
                value={model.week.completed}
                unit={`/ ${model.week.total} 项`}
                description="分母为本周到期或本周完成的任务。"
              />
              <ol className="week-ticks" aria-label="每日完成任务数">
                {model.week.days.map((day) => (
                  <li
                    className={
                      day.date === today ? 'week-ticks__today' : undefined
                    }
                    key={day.date}
                  >
                    <span>{day.completed}</span>
                    <div
                      className="week-tick-track"
                      style={
                        {
                          '--week-value': day.completed / maxDay,
                        } as React.CSSProperties
                      }
                      aria-hidden="true"
                    >
                      <span />
                    </div>
                    <time
                      dateTime={day.date}
                      aria-current={day.date === today ? 'date' : undefined}
                    >
                      {weekday.format(new Date(`${day.date}T12:00:00Z`))}
                    </time>
                  </li>
                ))}
              </ol>
              <Link className="week-source" to="/tasks?week=1">
                查看本周任务
              </Link>
            </>
          ) : (
            <p className="muted">本周尚无任务。</p>
          )}
        </section>
        {!data.settings.checklistDismissed && (
          <section className="stack setup-list" aria-labelledby="setup-heading">
            <div className="section-bar">
              <h2 id="setup-heading">设置清单</h2>
              <Button
                variant="text"
                onClick={() => {
                  if (
                    store.dispatch(updateSettings({ checklistDismissed: true }))
                      .kind === 'ok'
                  )
                    notify(
                      '已关闭设置清单。',
                      <Button
                        className="toast-action"
                        variant="text"
                        onClick={() => {
                          store.dispatch(
                            updateSettings({ checklistDismissed: false }),
                          );
                          notify('已恢复设置清单。');
                        }}
                      >
                        撤销
                      </Button>,
                    );
                }}
              >
                关闭清单
              </Button>
            </div>
            <ul>
              {setup.map(({ id, label, path }) => (
                <li key={id}>
                  <Link to={path}>{label}</Link>
                  <Tag tone={model.checklist[id] ? 'completed' : 'ongoing'}>
                    {model.checklist[id] ? '已完成' : '待完成'}
                  </Tag>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {form && <TaskForm onClose={() => setForm(false)} />}
      {timeDialog}
      {purge && (
        <Dialog
          title="清除演示数据"
          onClose={() => setPurge(false)}
          busy={replacing}
        >
          <div className="stack">
            <p className="prose">
              标注为演示的记录将被清除。个人记录会保留，清除前会备份现有数据。
            </p>
            {capacity && (
              <Banner
                title="接近存储上限"
                tone="notice"
                action={
                  <Button variant="secondary" onClick={exportCurrent}>
                    导出数据
                  </Button>
                }
              >
                可先导出备份并取消。
              </Banner>
            )}
            {problem && (
              <p role="alert" className="error-text">
                {problem}
              </p>
            )}
            <div className="actions">
              <Button
                variant="secondary"
                onClick={() => setPurge(false)}
                disabledReason={replacing ? '正在处理' : undefined}
              >
                取消
              </Button>
              <Button
                variant="confirm-danger"
                onClick={() => void clearDemo()}
                disabledReason={replacing ? '正在处理' : undefined}
              >
                {capacity ? '继续清除' : '确认清除'}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
