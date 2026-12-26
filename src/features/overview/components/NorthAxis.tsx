import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { claimAxisAnimation } from '@/data/storage/axisSession';
import { diffDays } from '@/domain/dates';
import { buildAxisModel, type AxisEvent } from '@/domain/selectors/timeline';
import type { AppData } from '@/domain/types';
import { taskPath } from '@/features/tasks';
import { Button, Dialog, Segmented } from '@/ui/primitives';

type Range = '30' | '90' | 'target';
const axisOptions = [
  { value: '30', label: '30 天' },
  { value: '90', label: '90 天' },
  { value: 'target', label: '到目标日期' },
] as const;
const kindNames = {
  target: '目标日期',
  task: '任务截止',
  exam: '考试',
  milestone: '里程碑',
  application: '投递截止',
  interview: '面试',
};
const shortDate = (date: string) => date.slice(5).replace('-', '/');
const compactQuery = '(width < 640px)';

function eventLabel(event: AxisEvent) {
  return `${event.date} ${kindNames[event.kind]}：${event.title}`;
}

export function NorthAxis({
  today,
  events,
  target,
  goals,
}: {
  today: string;
  events: AxisEvent[];
  target?: AppData['goals'][number];
  goals: AppData['goals'];
}) {
  const [range, setRange] = useState<Range>('30');
  const [showAll, setShowAll] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [list, setList] = useState(false);
  const [expanded, setExpanded] = useState<number>();
  const [compact, setCompact] = useState(
    () =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia(compactQuery).matches,
  );
  const [selectedGoal, setSelectedGoal] = useState<string>();
  const [width, setWidth] = useState(1000);
  const widthProbe = useRef<HTMLDivElement>(null);
  const groupPanel = useRef<HTMLDivElement>(null);
  const groupOpener = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const [drawing, setDrawing] = useState(false);
  const id = useId();
  const targetDays = target?.targetDate
    ? diffDays(target.targetDate, today)
    : undefined;
  const days = range === 'target' ? (targetDays ?? 30) : Number(range);
  const model = useMemo(
    () => buildAxisModel(events, today, width, days),
    [events, today, width, days],
  );
  const goal = goals.find((entry) => entry.id === selectedGoal);
  const options =
    targetDays === undefined ? axisOptions.slice(0, 2) : axisOptions;
  const selectedGroup =
    expanded === undefined ? undefined : model.groups[expanded];

  const showList = list || compact;
  const beyond = events
    .filter(
      (e) =>
        (e.kind === 'application' || e.kind === 'interview') &&
        diffDays(e.date, today) > days,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const futureEvents = model.events.filter(({ date }) => date >= today);
  const overdueEvents = model.events.filter(({ date }) => date < today);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(compactQuery);
    function update() {
      setCompact(query.matches);
      setExpanded(undefined);
    }
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    const node = widthProbe.current;
    if (!node) return;
    function measure() {
      if (node?.clientWidth) setWidth(node.clientWidth);
    }
    measure();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(node);
    return () => observer?.disconnect();
  }, [showList]);
  useEffect(() => {
    if (claimAxisAnimation()) setDrawing(true);
  }, []);
  useEffect(() => {
    if (!drawing) return;
    const timer = setTimeout(() => setDrawing(false), 700);
    return () => clearTimeout(timer);
  }, [drawing]);

  function link(
    event: AxisEvent,
    children: React.ReactNode,
    className?: string,
    onKeyDown?: (event: KeyboardEvent) => void,
  ) {
    const short = Array.from(event.title);
    const visible =
      short.slice(0, 14).join('') + (short.length > 14 ? '…' : '');
    const label =
      className === 'axis-node'
        ? shortDate(event.date) + ' ' + visible + '，' + eventLabel(event)
        : eventLabel(event) +
          (className === 'axis-list__source' && event.date < today
            ? ' · 已逾期'
            : '');
    const source =
      event.kind === 'application' || event.kind === 'interview'
        ? '/career/applications?application=' +
          encodeURIComponent(event.sourceId ?? event.id)
        : event.kind === 'task'
          ? taskPath(event.id)
          : event.kind === 'exam'
            ? `/academic/${encodeURIComponent(event.id)}`
            : event.kind === 'milestone'
              ? `/projects/${encodeURIComponent(event.sourceId ?? '')}?tab=milestones&milestone=${encodeURIComponent(event.id)}`
              : undefined;
    return source ? (
      <Link
        className={className}
        to={source}
        aria-label={label}
        title={event.title}
        onKeyDown={onKeyDown}
      >
        {children}
      </Link>
    ) : (
      <button
        type="button"
        className={className}
        aria-label={label}
        title={event.title}
        onKeyDown={onKeyDown}
        onClick={() => setSelectedGoal(event.id)}
      >
        {children}
      </button>
    );
  }

  function closeGroup() {
    setExpanded(undefined);
    returning.current = true;
    groupOpener.current?.focus();
    returning.current = false;
  }

  function listRow(event: AxisEvent) {
    return (
      <li
        key={`${event.kind}:${event.id}`}
        className={`axis-list__${event.kind}`}
      >
        <span className="axis-list__mark" aria-hidden="true" />
        <time dateTime={event.date}>{shortDate(event.date)}</time>
        {link(
          event,
          <>
            <small>{kindNames[event.kind]}：</small>
            <span>
              {event.title}
              {event.date < today ? ' · 已逾期' : ''}
            </span>
          </>,
          'axis-list__source',
        )}
      </li>
    );
  }

  return (
    <section className="north-axis stack" aria-labelledby="north-axis-title">
      <div className="axis-head">
        <div className="section-heading">
          <h2 id="north-axis-title">北轴</h2>
          <p className="small muted">考试、里程碑与任务截止日</p>
        </div>
        <div className="axis-controls">
          <Segmented
            label="北轴范围"
            name={`${id}-range`}
            value={range === 'target' && !targetDays ? '30' : range}
            options={options}
            onChange={(value) => {
              setRange(value);
              setExpanded(undefined);
            }}
          />
          {!compact && (
            <Button
              variant="text"
              aria-pressed={list}
              onClick={() => {
                setList(!list);
                setExpanded(undefined);
              }}
            >
              {list ? '返回时间轴' : '以列表查看'}
            </Button>
          )}
        </div>
      </div>
      <div className="axis-context">
        <span>
          <strong>今天</strong> <time dateTime={today}>{today}</time>
        </span>
        {target?.targetDate && targetDays !== undefined && (
          <span>
            距 <time dateTime={target.targetDate}>{target.targetDate}</time>{' '}
            还有{' '}
            <strong>
              {targetDays >= 7
                ? `${Math.floor(targetDays / 7)} 周`
                : `${targetDays} 天`}
            </strong>
          </span>
        )}
      </div>
      <div ref={widthProbe} className="axis-measure">
        {!showList && (
          <div
            className={`axis-board ${model.events.length ? '' : 'axis-board--empty'} ${drawing ? 'axis-board--draw' : ''}`}
            aria-label="北轴横向时间线"
            style={
              { '--axis-label-width': `${model.labelWidth}px` } as CSSProperties
            }
          >
            <svg
              className="axis-graphic"
              aria-hidden="true"
              viewBox={
                model.events.length ? `0 0 ${width} 196` : `0 32 ${width} 100`
              }
              preserveAspectRatio="none"
            >
              <defs>
                <pattern
                  id={`${id}-past`}
                  width="7"
                  height="7"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M-2 2 2 -2 M0 7 7 0 M5 9 9 5"
                    className="axis-hatch"
                  />
                </pattern>
              </defs>
              {model.events.length > 0 && (
                <rect
                  x="0"
                  y="76"
                  width={model.todayX}
                  height="16"
                  fill={`url(#${id}-past)`}
                />
              )}
              {model.events.length === 0 && (
                <g className="axis-calendar">
                  {model.ticks.map(({ date, x, kind }, i) => {
                    const previous = model.ticks[i - 1];
                    const label =
                      x - model.todayX > 56 &&
                      (!previous || x - previous.x > 56);
                    return (
                      <g key={date}>
                        <line
                          x1={x}
                          x2={x}
                          y1={kind === 'month' ? 68 : 80}
                          y2="100"
                          className="axis-tick"
                        />
                        {label && (
                          <text
                            x={x}
                            y="125"
                            textAnchor={width - x < 26 ? 'end' : 'middle'}
                          >
                            {shortDate(date)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <text x={model.todayX} textAnchor="middle" y="50">
                    今天
                  </text>
                </g>
              )}
              <line x1="0" x2={width} y1="92" y2="92" className="axis-line" />
              {model.events.length > 0 &&
                model.ticks.map(({ date, x, kind }) => (
                  <g key={date}>
                    <line
                      x1={x}
                      x2={x}
                      y1="92"
                      y2={kind === 'month' ? 106 : 99}
                      className="axis-tick"
                    />
                    {kind === 'month' && x < width - 17 && (
                      <text x={x + 3} y="120" className="axis-month">
                        {Number(date.slice(5, 7))} 月
                      </text>
                    )}
                  </g>
                ))}
              <path
                d={`M${model.todayX} 65 l-4 7 h8 Z M${model.todayX} 72 v26`}
                className="axis-origin"
              />
              {model.groups.map((group, index) => {
                const event = group.events[0]!;
                const y = group.lane === 0 ? 55 : 132;
                return (
                  <g
                    key={`${event.kind}:${event.id}`}
                    className="axis-rod"
                    style={
                      {
                        '--axis-delay': `calc(${Math.min(index, 10)} * var(--motion-axis-stagger))`,
                      } as CSSProperties
                    }
                  >
                    <path
                      d={`M${group.x} 92 V${group.lane === 0 ? 75 : 116} L${group.labelX} ${y}`}
                      className="axis-stem"
                    />
                    {group.events.length > 1 ? (
                      <circle
                        cx={group.x}
                        cy="92"
                        r="5"
                        className="axis-aggregate"
                      />
                    ) : event.kind === 'exam' ? (
                      <rect
                        x={group.x - 4}
                        y="88"
                        width="8"
                        height="8"
                        className="axis-exam"
                      />
                    ) : event.kind === 'milestone' ? (
                      <circle
                        cx={group.x}
                        cy="92"
                        r="4"
                        className="axis-milestone"
                      />
                    ) : event.kind === 'interview' ? (
                      <circle
                        cx={group.x}
                        cy="92"
                        r="5"
                        className="axis-interview"
                      />
                    ) : event.kind === 'target' ? (
                      <rect
                        x={group.x - 4}
                        y="88"
                        width="8"
                        height="8"
                        className="axis-goal"
                      />
                    ) : (
                      <path
                        d={`M${group.x} 87 l5 5 -5 5 -5 -5 Z`}
                        className={
                          event.kind === 'application'
                            ? 'axis-application'
                            : 'axis-task'
                        }
                      />
                    )}
                  </g>
                );
              })}
            </svg>
            {model.groups.map((group, index) => {
              const event = group.events[0]!;
              const short = Array.from(event.title);
              const labels = (
                <>
                  <span>{shortDate(event.date)}</span>
                  <strong>
                    {short.slice(0, 14).join('')}
                    {short.length > 14 ? '…' : ''}
                  </strong>
                </>
              );
              return (
                <div
                  key={`${event.kind}:${event.id}`}
                  className={`axis-point axis-point--${group.lane}${group.labelX > width * 0.75 ? ' axis-point--right' : ''}`}
                  style={{ left: `${(group.labelX / width) * 100}%` }}
                >
                  {group.events.length > 1 ? (
                    <button
                      type="button"
                      className="axis-node axis-node--group"
                      aria-controls={
                        expanded === index ? `${id}-group` : undefined
                      }
                      aria-expanded={expanded === index}
                      aria-label={`${shortDate(event.date)} +${group.events.length}，${group.events.length} 个聚合节点，自 ${event.date}`}
                      onFocus={(event) => {
                        if (returning.current) return;
                        groupOpener.current = event.currentTarget;
                        setExpanded(index);
                      }}
                      onClick={(event) => {
                        groupOpener.current = event.currentTarget;
                        setExpanded(index);
                      }}
                      onKeyDown={(event) => {
                        if (expanded !== index) return;
                        if (event.key === 'Escape') closeGroup();
                        if (event.key === 'Tab' && !event.shiftKey) {
                          const source =
                            groupPanel.current?.querySelector<HTMLElement>(
                              '.axis-group__source',
                            );
                          if (source) {
                            event.preventDefault();
                            source.focus();
                          }
                        }
                      }}
                    >
                      <span>{shortDate(event.date)}</span>
                      <strong>+{group.events.length}</strong>
                    </button>
                  ) : (
                    <>
                      {link(event, labels, 'axis-node')}
                      <span className="axis-node__full" aria-hidden="true">
                        {event.title}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {showList && (model.events.length > 0 || compact) && (
          <ol
            className={`axis-list${compact ? ' axis-list--mobile' : ''}${drawing && compact ? ' axis-list--draw' : ''}`}
          >
            {compact ? (
              <>
                <li className="axis-list__today">
                  <span className="axis-list__mark" aria-hidden="true" />
                  <strong>今天</strong>
                  <time dateTime={today}>{shortDate(today)}</time>
                </li>
                {(showAll ? futureEvents : futureEvents.slice(0, 5)).map(
                  listRow,
                )}
                {futureEvents.length > 5 && (
                  <li>
                    <Button
                      variant="text"
                      aria-expanded={showAll}
                      onClick={() => setShowAll(!showAll)}
                    >
                      {showAll
                        ? '收起节点'
                        : '展开其余 ' + (futureEvents.length - 5) + ' 个节点'}
                    </Button>
                  </li>
                )}
                {overdueEvents.length > 0 && (
                  <li className="axis-list__past">
                    <Button
                      variant="text"
                      aria-expanded={showPast}
                      onClick={() => setShowPast(!showPast)}
                    >
                      逾期 {overdueEvents.length} 项 ·{' '}
                      {showPast ? '收起' : '展开'}
                    </Button>
                  </li>
                )}
                {showPast && overdueEvents.map(listRow)}
              </>
            ) : (
              model.events.map(listRow)
            )}
          </ol>
        )}
      </div>
      {!showList && selectedGroup && (
        <div className="axis-group stack" id={`${id}-group`} ref={groupPanel}>
          <h3>{selectedGroup.events.length} 个相邻节点</h3>
          <ul className="axis-group__list">
            {selectedGroup.events.map((event, index) => (
              <li key={`${event.kind}:${event.id}`}>
                <time dateTime={event.date}>{event.date}</time>
                {link(event, event.title, 'axis-group__source', (key) => {
                  if (
                    key.key === 'Escape' ||
                    (index === 0 && key.shiftKey && key.key === 'Tab')
                  ) {
                    key.preventDefault();
                    closeGroup();
                  }
                })}
              </li>
            ))}
          </ul>
          <div>
            <Button
              variant="text"
              onClick={closeGroup}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  closeGroup();
                }
                if (event.key === 'Tab' && !event.shiftKey) {
                  const next =
                    groupOpener.current?.parentElement?.nextElementSibling?.querySelector<HTMLElement>(
                      '.axis-node',
                    );
                  if (next) {
                    event.preventDefault();
                    setExpanded(undefined);
                    next.focus();
                  }
                }
              }}
            >
              收起节点
            </Button>
          </div>
        </div>
      )}
      {model.events.length ? (
        <div className="axis-legend small muted">
          <span>
            <i aria-hidden="true" className="axis-legend__application" />
            投递截止
          </span>
          <span>
            <i aria-hidden="true" className="axis-legend__interview" />
            面试
          </span>
          <span>
            <i aria-hidden="true" className="axis-legend__exam" />
            考试
          </span>
          <span>
            <i aria-hidden="true" className="axis-legend__milestone" />
            里程碑
          </span>
          <span>
            <i aria-hidden="true" className="axis-legend__goal" />
            目标日期
          </span>
          <span>
            <i aria-hidden="true" className="axis-legend__task" />
            任务截止
          </span>
        </div>
      ) : (
        <p className="small muted">
          这段时间内暂无节点。添加日期后，安排会显示在北轴上。
        </p>
      )}
      {beyond.length > 0 && (
        <div className="stack">
          <h3>范围外的投递与面试</h3>
          <ul className="record-list">
            {beyond.map((e) => (
              <li key={e.kind + e.id}>
                {link(e, eventLabel(e), 'record-back')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {goal && (
        <Dialog title="目标记录" onClose={() => setSelectedGoal(undefined)}>
          <div className="stack">
            <h3>{goal.title}</h3>
            <p>
              目标日期 <time dateTime={goal.targetDate}>{goal.targetDate}</time>
            </p>
            {goal.description && <p className="prose">{goal.description}</p>}
          </div>
        </Dialog>
      )}
    </section>
  );
}
