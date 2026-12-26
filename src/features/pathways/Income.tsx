import { useId, useRef, useState, useLayoutEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWorkspace } from '@/ui/workspace';
import { useStore, useToday } from '@/store';
import { PageHeader } from '@/ui/layout/PageHeader';
import { Button } from '@/ui/primitives';
import { incomeMonthStats, bandPosition } from '@/domain/selectors/pathways';
import { timeCategories, type weekTime } from '@/domain/selectors/weekStats';
import { projectProgress } from '@/domain/selectors/projects';
import { convertIdeaToToolProject } from '@/store/commands/pathways';
import type { Entity } from '@/domain/types';
import { Edit, Delete, choose, text, refs } from './Editor';
import './pathways.css';
const states = {
  idea: '想法',
  validating: '验证中',
  building: '开发中',
  selling: '销售中',
  paused: '暂停',
};
const ideas = {
  new: '新想法',
  validating: '验证中',
  validated: '已验证',
  rejected: '未采纳',
  building: '开发中',
};
const statuses = {
  inquiry: '咨询',
  quoted: '已报价',
  in_progress: '进行中',
  delivered: '已交付',
  paid: '已收款',
  cancelled: '取消',
};
function Direction({ row }: { row?: Entity<'incomeDirections'> }) {
  return (
    <Edit
      collection="incomeDirections"
      label="方向"
      row={row}
      fields={[
        text('name', '方向名称', true),
        choose('status', '方向状态', states, 'idea'),
        text('description', '说明', false, 'textarea'),
        text('targetCustomer', '目标客户'),
      ]}
    />
  );
}
function useDirection() {
  const { store } = useWorkspace();
  return choose(
    'directionId',
    '关联方向',
    refs(useStore(store, (s) => s.data.incomeDirections)),
  );
}
function Idea({ row }: { row?: Entity<'incomeIdeas'> }) {
  const direction = useDirection();
  return (
    <Edit
      collection="incomeIdeas"
      label="想法"
      row={row}
      fields={[
        text('title', '想法标题', true),
        direction,
        choose('status', '想法状态', ideas, 'new'),
        text('problem', '问题', false, 'textarea'),
        text('hypothesis', '假设', false, 'textarea'),
        text('validationSteps', '验证步骤', false, 'textarea'),
      ]}
    />
  );
}
function Order({ row }: { row?: Entity<'orders'> }) {
  const direction = useDirection();
  return (
    <Edit
      collection="orders"
      label="订单"
      row={row}
      fields={[
        text('title', '订单标题', true),
        text('clientLabel', '客户称呼'),
        text('source', '来源'),
        direction,
        choose('status', '订单状态', statuses, 'inquiry'),
        {
          ...text('quotedAmount', '报价（元）', false, 'number'),
          min: 0,
          step: 0.01,
        },
        {
          ...text('receivedAmount', '实收（元）', false, 'number'),
          min: 0,
          step: 0.01,
        },
        text('receivedOn', '收款日', false, 'date'),
      ]}
      validate={(v) => {
        const errors: Record<string, string> = {};
        if (v.status === 'paid') {
          if (!v.receivedAmount) errors.receivedAmount = '请输入实际收款金额。';
          if (!v.receivedOn) errors.receivedOn = '请选择收款日。';
        }
        return errors;
      }}
    />
  );
}
type Band = { min: number; max: number };
function BandMeter({
  value,
  band,
  unit,
  title,
}: {
  value: number | null;
  band: Band;
  unit: string;
  title: string;
}) {
  const x = (n: number) => 8 + (284 * n) / Math.max(1, band.max, value ?? 0);
  return (
    <div>
      <h3>{title}</h3>
      <p className="small muted">
        目标区间 {band.min}–{band.max} {unit}
      </p>
      {value === null ? (
        <p>{unit === '小时' ? '本周尚无副业工时记录' : '尚无收入记录'}</p>
      ) : (
        <>
          <svg viewBox="0 0 300 62" width="100%" aria-hidden="true">
            <path d="M8 14H292" stroke="var(--edge)" />
            <rect
              y="8"
              x={x(band.min)}
              width={x(band.max) - x(band.min)}
              height="12"
              fill="var(--forest-tint)"
            />
            {[band.min, band.max].map((v, i) => (
              <path
                key={i}
                d={'M' + x(v) + ' 6v16'}
                stroke="var(--forest)"
                strokeWidth="2"
              />
            ))}
            {[band.min, band.max].map((v, i) => (
              <text
                key={i}
                x={Math.max(36, Math.min(264, x(v)))}
                y={i && x(band.max) - x(band.min) < 80 ? 57 : 40}
                textAnchor="middle"
                fill="var(--ink-muted)"
                fontFamily="var(--font-mono)"
                fontSize="var(--t-small)"
              >
                {v}
              </text>
            ))}
            <circle
              cx={x(value)}
              cy="14"
              r="5"
              fill={
                unit === '小时' && bandPosition(value, band) === '高于区间'
                  ? 'var(--ochre)'
                  : 'var(--ink)'
              }
            />
          </svg>
          <p>
            <strong>
              {Number(value.toFixed(2))} {unit}
            </strong>{' '}
            · {bandPosition(value, band)}
          </p>
        </>
      )}
    </div>
  );
}
export function TimeBar({
  budget,
  time,
  label,
}: {
  budget: Band;
  time: ReturnType<typeof weekTime>;
  label: string;
}) {
  const id = useId();
  const bar = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [time.total]);
  const rows = Object.entries(time.byCategory);
  return (
    <div>
      <p>
        {label} · {time.start} 至 {time.end}
      </p>
      {!time.total ? (
        <p className="muted">尚无工时记录。</p>
      ) : (
        <>
          <svg ref={bar} width="100%" height="22" aria-hidden="true">
            <defs>
              {['var(--paper)', 'var(--ochre-tint)'].map((color, i) => (
                <pattern
                  id={id + i}
                  key={i}
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="6" height="6" fill={color} />
                  <path
                    d="M0 6L6 0"
                    stroke={i ? 'var(--ink)' : 'var(--forest)'}
                    strokeWidth="2"
                  />
                </pattern>
              ))}
            </defs>
            {rows.map(([key, n], i) => (
              <rect
                key={key}
                x={
                  (100 * rows.slice(0, i).reduce((sum, x) => sum + x[1], 0)) /
                    time.total +
                  '%'
                }
                width={(100 * n) / time.total + '%'}
                height="22"
                fill={
                  [
                    'var(--academic)',
                    'var(--forest)',
                    'url(#' + id + '0)',
                    'url(#' + id + '1)',
                    'var(--edge)',
                  ][i]
                }
              />
            ))}
            {rows.map(
              ([k, n], idx) =>
                (n / time.total) * width >= 56 && (
                  <text
                    key={k}
                    x={
                      (100 *
                        (rows.slice(0, idx).reduce((sum, x) => sum + x[1], 0) +
                          n / 2)) /
                        time.total +
                      '%'
                    }
                    y="16"
                    textAnchor="middle"
                    stroke={idx < 2 ? 'var(--ink)' : 'var(--paper)'}
                    strokeWidth="3"
                    paintOrder="stroke"
                    fill={idx < 2 ? 'var(--paper)' : 'var(--ink)'}
                    fontSize="var(--t-caption)"
                  >
                    {Number((n / 60).toFixed(1))}h
                  </text>
                ),
            )}
          </svg>
          <p className="small muted">
            副业周预算〔{budget.min}–{budget.max} 小时〕
          </p>
          <p className="small muted">
            {rows
              .filter(([, n]) => n)
              .map(
                ([k, n]) =>
                  timeCategories[k as keyof typeof timeCategories] +
                  ' ' +
                  n +
                  ' 分钟',
              )
              .join(' · ')}
          </p>
        </>
      )}
    </div>
  );
}
export function Income() {
  const { store, notify } = useWorkspace(),
    d = useStore(store, (s) => s.data),
    today = useToday(d.settings.timezone, store.clock);
  const m = incomeMonthStats(d, today),
    tools = d.projects.filter((p) => p.kind === 'tool'),
    navigate = useNavigate();
  function convert(id: string) {
    const a = store.dispatch(convertIdeaToToolProject(id));
    if (a.kind === 'ok') {
      notify('已创建工具项目。');
      navigate('/projects/' + encodeURIComponent(a.data.projects.at(-1)!.id));
    } else notify('未能创建项目，请检查想法状态。');
  }
  const direction = (id?: string | null) =>
    d.incomeDirections.find((x) => x.id === id)?.name ?? '未关联方向';
  return (
    <>
      <PageHeader
        title="Income"
        titleLanguage="en"
        summary="按收款日核对实收，结合工时判断投入。"
        action={<Order />}
      />
      <div className="stack module-content">
        <section className="stack path-section">
          <div className="section-heading">
            <h2>{m.month} 实收与投入</h2>
            <Link className="record-back" to="/settings">
              调整目标区间
            </Link>
          </div>
          <div className="path-meters">
            <BandMeter
              value={m.paid.length ? m.total : null}
              band={m.incomeBand}
              title="本月实收"
              unit="元"
            />
            <BandMeter
              value={m.week || null}
              band={m.hourBand}
              title="本周副业工时"
              unit="小时"
            />
          </div>
          <p>
            本月有效时薪{' '}
            <strong>{m.rate === null ? '—' : '¥' + m.rate + '/小时'}</strong> ·{' '}
            {m.paid.length} 笔已收款订单 / {Number(m.hours.toFixed(2))}{' '}
            小时副业工时
          </p>
          <div className="section-heading">
            <h3>工时分配</h3>
            <Link className="record-back" to="/tasks">
              查看工时记录
            </Link>
          </div>
          <TimeBar budget={m.hourBand} time={m.time} label="本周" />
          <TimeBar budget={m.hourBand} time={m.previous} label="上周" />
        </section>
        <section className="stack path-section">
          <div className="section-heading">
            <h2>副业方向</h2>
            <Direction />
          </div>
          {!d.incomeDirections.length && <p>尚未添加方向。</p>}
          <ul className="record-list">
            {d.incomeDirections.map((r) => (
              <li key={r.id}>
                <div>
                  <h3>
                    {r.name} · {states[r.status]}
                  </h3>
                  <p>{r.description}</p>
                  {r.targetCustomer && <p>目标客户：{r.targetCustomer}</p>}
                </div>
                <div className="actions">
                  <Direction row={r} />
                  <Delete
                    collection="incomeDirections"
                    row={r}
                    label={r.name}
                  />
                </div>
              </li>
            ))}
          </ul>
          <div className="section-heading">
            <h2>待验证想法</h2>
            <Idea />
          </div>
          {!d.incomeIdeas.length && <p>还没有想法。从一个待验证的问题开始。</p>}
          <ul className="record-list">
            {d.incomeIdeas.map((r) => (
              <li className="stack" key={r.id}>
                <h3>
                  {r.title} · {ideas[r.status]}
                </h3>
                <p className="small muted">{direction(r.directionId)}</p>
                {r.problem && <p>问题：{r.problem}</p>}
                {r.hypothesis && <p>假设：{r.hypothesis}</p>}
                {r.validationSteps && <p>验证步骤：{r.validationSteps}</p>}
                <div className="actions">
                  {!r.directionId && r.status !== 'building' && (
                    <p>请先编辑想法并关联方向，再转为工具项目。</p>
                  )}
                  {r.directionId && r.status !== 'building' && (
                    <Button variant="secondary" onClick={() => convert(r.id)}>
                      转为工具项目
                    </Button>
                  )}
                  <Idea row={r} />
                  <Delete collection="incomeIdeas" row={r} label={r.title} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="stack path-section">
          <h2>工具开发进度</h2>
          {!tools.length && <p>把想法转为工具项目后，可在这里跟踪里程碑。</p>}
          <ul className="record-list">
            {tools.map((p) => {
              const m = projectProgress(d, p.id).milestoneCount;
              return (
                <li key={p.id}>
                  <Link
                    className="record-back"
                    to={'/projects/' + encodeURIComponent(p.id)}
                  >
                    {p.name}
                  </Link>
                  <span>
                    {direction(p.directionId)} ·{' '}
                    {m.total
                      ? '里程碑 ' + m.done + ' / ' + m.total
                      : '暂无里程碑'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="stack path-section">
          <div className="section-heading">
            <h2>订单台账</h2>
            <Order />
          </div>
          {!d.orders.length && (
            <p>还没有订单。第一笔订单登记后，这里才会出现收入统计。</p>
          )}
          <ul className="record-list">
            {d.orders.map((r) => (
              <li key={r.id}>
                <div>
                  <h3>
                    {r.title} · {statuses[r.status]}
                  </h3>
                  <p>
                    {[direction(r.directionId), r.clientLabel, r.source]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p>
                    {r.quotedAmount != null
                      ? '报价 ¥' + r.quotedAmount
                      : '未报价'}{' '}
                    ·{' '}
                    {r.receivedAmount != null
                      ? (r.status === 'paid' && r.receivedOn
                          ? '实收 ¥'
                          : '未计入实收 ¥') + r.receivedAmount
                      : '无实收金额'}{' '}
                    {r.receivedOn}
                  </p>
                </div>
                <div className="actions">
                  <Order row={r} />
                  <Delete collection="orders" row={r} label={r.title} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
