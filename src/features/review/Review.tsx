import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addDays, weekStart } from '@/domain/dates';
import { statsSchema } from '@/domain/schema';
import {
  historyWeeks,
  weekStats,
  supportedWeek,
  validReviewStart,
} from '@/domain/selectors/review';
import { timeCategories, weeklyHours } from '@/domain/selectors/weekStats';
import { useStore, useToday } from '@/store';
import {
  writeReview,
  addPriority,
  convertPriorityToTask,
  removePriority,
  finalizeWeek,
} from '@/store/commands/review';
import { PageHeader } from '@/ui/layout/PageHeader';
import { useWorkspace } from '@/ui/workspace';
import { Button, Dialog, Field, Textarea, Ledger } from '@/ui/primitives';
import { RecordEditor } from '@/ui/RecordEditor';
import { taskPath } from '@/features/tasks';
import './review.css';

function Summary({ stats: s }: { stats: ReturnType<typeof weekStats> }) {
  return (
    <>
      <div className="review-pair">
        <section>
          <h3>完成任务 · {s.completed.length} 项</h3>
          {s.completed.length ? (
            <ul>
              {s.completed.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          ) : (
            <p>本周尚无完成的任务。</p>
          )}
        </section>
        <section>
          <h3>项目进展</h3>
          {s.projects.length ? (
            <ul>
              {s.projects.map((x, i) => (
                <li key={i}>
                  {x.name} · 完成里程碑 {x.milestones} 项、任务 {x.tasks} 项
                </li>
              ))}
            </ul>
          ) : (
            <p>尚无完成的里程碑或项目任务。</p>
          )}
        </section>
      </div>
      <h3>工时对照</h3>
      {Object.values(s.time).some(Boolean) ||
      Object.values(s.previous).some(Boolean) ? (
        <Ledger
          stacked={true}
          label="每周工时"
          columns={[
            { title: '类别' },
            { title: '本周', numeric: true },
            { title: '上周', numeric: true },
            { title: '较上周', numeric: true },
          ]}
          rows={(
            Object.keys(timeCategories) as (keyof typeof timeCategories)[]
          ).map((k) => ({
            key: k,
            cells: [
              timeCategories[k],
              ...weeklyHours(s.time[k], s.previous[k]),
            ],
          }))}
        />
      ) : (
        <p>这两周尚无工时记录。</p>
      )}
      <div className="review-pair">
        <section>
          <h3>技能变更</h3>
          {s.changes.length ? (
            <ul>
              {s.changes.map((x, i) => (
                <li key={i}>
                  {x.name} · {x.from ?? '未评估'} → {x.to} · {x.date} {x.note}
                </li>
              ))}
            </ul>
          ) : (
            <p>本周没有自评变更。</p>
          )}
        </section>
        <section>
          <h3>新增成果</h3>
          {s.outcomes.length ? (
            <ul>
              {s.outcomes.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          ) : (
            <p>本周没有新增成果。</p>
          )}
        </section>
      </div>
      <p>
        副业投入 {s.time.income} 分钟 ·{' '}
        {s.income === null ? '尚无收入记录' : '本周实收 ¥' + s.income}
      </p>
    </>
  );
}
const labels = { wins: '做得好的', blockers: '卡住的', lessons: '学到的' };
function Week({ start, future }: { start: string; future: boolean }) {
  const { store, notify } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const persistence = useStore(store, (s) => s.persistence);
  const r = d.weeklyReviews.find((x) => x.weekStart === start),
    final = r?.status === 'finalized',
    items = r?.nextPriorities ?? [];
  const [adding, add] = useState(false),
    [confirm, set] = useState(false);
  const snapshot = useMemo(() => {
    if (!final) return weekStats(d, start);
    const result = statsSchema.safeParse(r.snapshot);
    return result.success &&
      result.data.start === start &&
      result.data.end === addDays(start, 6)
      ? result.data
      : null;
  }, [d, start, r, final]);
  function remove(id: string) {
    const a = store.dispatch(removePriority(start, id));
    if (a.kind !== 'ok') {
      notify('未能移除优先事项。');
      return;
    }
    const entry = store.getState().undo;
    notify(
      '已移除优先事项。原任务保留。',
      <Button
        variant="text"
        onClick={() =>
          notify(
            entry &&
              entry === store.getState().undo &&
              store.undo().kind === 'ok'
              ? '已撤销移除。'
              : '无法撤销，请检查本周记录。',
          )
        }
      >
        撤销
      </Button>,
      true,
    );
  }
  return (
    <>
      <section className="stack review-section">
        <div className="section-heading">
          <h2>本周统计</h2>
          <span className="muted small">由本地数据统计</span>
        </div>
        {final && (
          <p>
            定稿于{' '}
            {r.finalizedAt
              ? new Date(r.finalizedAt).toLocaleString('zh-CN', {
                  timeZone: d.settings.timezone,
                })
              : '未知时间'}{' '}
            的快照
          </p>
        )}
        {snapshot ? (
          <Summary stats={snapshot} />
        ) : (
          <p role="alert">
            这份历史快照无法读取。原始数据和手写内容仍保留，请导出备份核对。
          </p>
        )}
      </section>
      <section className="stack review-section">
        <h2>手写复盘</h2>
        {r && (
          <p className="small muted" role="status">
            {persistence.stale || persistence.error
              ? '尚未保存到本地'
              : persistence.mode === 'memory'
                ? '仅保留在内存中'
                : persistence.pending
                  ? '正在保存…'
                  : persistence.lastSavedAt
                    ? '本地保存于 ' +
                      new Date(persistence.lastSavedAt).toLocaleString(
                        'zh-CN',
                        { timeZone: d.settings.timezone },
                      )
                    : '尚未保存'}
          </p>
        )}
        <p className="small muted">
          输入后自动保存。定稿只锁定统计，文字仍可修改。
        </p>
        <div className="review-notes">
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
            <Field label={labels[k]} key={k}>
              {(attrs) => (
                <Textarea
                  {...attrs}
                  value={r?.[k] ?? ''}
                  onChange={(e) => {
                    if (
                      store.dispatch(
                        writeReview(start, { [k]: e.target.value }),
                      ).kind !== 'ok'
                    )
                      notify('当前无法更新复盘，请稍后重试。');
                  }}
                />
              )}
            </Field>
          ))}
        </div>
      </section>
      <section className="stack review-section">
        <div className="section-heading">
          <h2>下周优先事项 · {items.length} / 3</h2>
          {items.length < 3 ? (
            <Button variant="secondary" onClick={() => add(true)}>
              添加优先事项
            </Button>
          ) : (
            <p>已达三条上限，移除一条后可继续添加。</p>
          )}
        </div>
        {!items.length && <p>选择已有任务，或写下一件最重要的事。</p>}
        <ol className="record-list">
          {items.map((x) => (
            <li key={x.id}>
              <strong>{x.text}</strong>
              <div className="actions">
                {x.taskId ? (
                  <Link className="record-back" to={taskPath(x.taskId)}>
                    查看任务
                  </Link>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      notify(
                        store.dispatch(convertPriorityToTask(start, x.id))
                          .kind === 'ok'
                          ? '已创建并关联任务。'
                          : '未能转换，请检查已有任务。',
                      )
                    }
                  >
                    转为任务
                  </Button>
                )}
                <Button variant="text" onClick={() => remove(x.id)}>
                  移除
                </Button>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {future && !final && <p>可以提前写草稿，进入该周后才能定稿。</p>}
      {!future && !final && (
        <div className="actions">
          <Button onClick={() => set(true)}>定稿</Button>
        </div>
      )}
      {!future && confirm && (
        <Dialog
          title="定稿本周复盘"
          onClose={() => set(false)}
          footer={
            <>
              <Button
                variant="secondary"
                data-autofocus
                onClick={() => set(false)}
              >
                取消
              </Button>
              <Button
                onClick={() => {
                  const a = store.dispatch(finalizeWeek(start));
                  set(false);
                  notify(
                    a.kind === 'ok'
                      ? '已锁定本周统计。'
                      : '未能定稿，请检查本周记录。',
                  );
                }}
              >
                确认定稿
              </Button>
            </>
          }
        >
          将锁定 {start} 至 {addDays(start, 6)}{' '}
          的统计。之后修改源数据不会更新这份快照，手写文字仍可编辑。
        </Dialog>
      )}
      {adding && (
        <RecordEditor
          title="添加优先事项"
          fields={[
            {
              name: 'taskId',
              label: '已有任务',
              type: 'select',
              options: [
                { label: '自行输入', value: '' },
                ...d.tasks
                  .filter(
                    (t) =>
                      !items.some((x) => x.taskId === t.id) &&
                      t.status !== 'dropped' &&
                      t.status !== 'done',
                  )
                  .map((t) => ({ value: t.id, label: t.title })),
              ],
            },
            {
              name: 'text',
              label: '事项内容',
              hint: '选择已有任务或输入一条新事项。',
            },
          ]}
          onClose={() => add(false)}
          validate={(v) => {
            const error: Record<string, string> = {};
            if (!v.taskId && !v.text) error.text = '请输入事项或选择任务。';
            if (v.taskId && v.text)
              error.text = '已选择任务，请清空自行输入的内容。';
            return error;
          }}
          command={(v) => addPriority(start, v.text ?? '', v.taskId)}
        />
      )}
    </>
  );
}
export function Review() {
  const { store } = useWorkspace(),
    d = useStore(store, (s) => s.data);
  const today = useToday(d.settings.timezone, store.clock),
    current = weekStart(today, d.settings.weekStartsOn);
  const { weekStart: requested } = useParams();
  const start =
    requested && supportedWeek(requested) && !validReviewStart(d, requested)
      ? weekStart(requested, d.settings.weekStartsOn)
      : (requested ?? current);
  const history = useMemo(() => historyWeeks(d), [d]);
  if (!supportedWeek(start))
    return (
      <>
        <PageHeader title="周日期无效" summary="请选择有效的复盘日期。" />
        <Link to="/review">回到本周</Link>
      </>
    );
  const final = d.weeklyReviews.some(
    (r) => r.weekStart === start && r.status === 'finalized',
  );
  return (
    <>
      <PageHeader
        title="Weekly Review"
        titleLanguage="en"
        summary={
          start +
          ' 至 ' +
          addDays(start, 6) +
          ' · ' +
          (final ? '已定稿' : '草稿')
        }
      />
      <div className="stack module-content">
        <nav className="actions review-nav" aria-label="复盘周选择">
          <Link to={'/review/' + addDays(start, -7)}>上一周</Link>
          <Link to="/review">回到本周</Link>
          <Link to={'/review/' + addDays(start, 7)}>下一周</Link>
        </nav>
        <Week key={start} start={start} future={start > today} />
        <section className="review-section">
          <h2>历史周</h2>
          {!history.length ? (
            <p>记录任务、工时或复盘后，可在这里查阅。</p>
          ) : (
            <ul className="record-list">
              {history.map((w) => (
                <li key={w}>
                  <Link className="record-back" to={'/review/' + w}>
                    {w} 至 {addDays(w, 6)}
                  </Link>
                  <span>
                    {d.weeklyReviews.find((r) => r.weekStart === w)?.status ===
                    'finalized'
                      ? '已定稿'
                      : d.weeklyReviews.some((r) => r.weekStart === w)
                        ? '草稿'
                        : '有统计记录'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
