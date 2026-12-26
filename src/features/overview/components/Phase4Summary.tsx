import { useCompact } from '@/ui/useCompact';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { overviewModel } from '@/domain/selectors/overview';
import { taskPath } from '@/features/tasks';
import { Button, Dialog, EmptyState, Ledger, Numeral } from '@/ui/primitives';

type Model = ReturnType<typeof overviewModel>;
export function NextExamPanel({ model }: { model: Model }) {
  const next = model.nextExam;
  const compact = useCompact();
  if (compact && model.exam.active)
    return (
      <section aria-label="下一场考试" className="exam-strip small">
        <strong>考试期</strong>
        {next ? (
          <>
            <Link to={'/academic/' + encodeURIComponent(next.course.id)}>
              {next.course.name}
            </Link>
            <span>
              {next.review.total ? (
                '复习 ' + next.review.done + '/' + next.review.total
              ) : (
                <Link to={'/academic/' + encodeURIComponent(next.course.id)}>
                  尚无复习任务
                </Link>
              )}
            </span>
            <strong>{next.days === 0 ? '今天' : next.days + ' 天'}</strong>
          </>
        ) : (
          <span>尚无考试日期</span>
        )}
        <Link to="/settings" aria-label="调整考试期设置">
          设置
        </Link>
      </section>
    );
  const radius = 44;
  const arcLen = 2 * Math.PI * radius * (240 / 360);
  const urgencyRatio = next
    ? Math.max(
        0.12,
        Math.min(
          1,
          1 - next.days / Math.max(model.exam.threshold, next.days + 1),
        ),
      )
    : 0;
  const dashOffset = arcLen * (1 - urgencyRatio);
  const reviewPct =
    next && next.review.total
      ? Math.round((next.review.done / next.review.total) * 100)
      : 0;

  return (
    <section
      className={`next-exam stack${model.exam.active ? ' next-exam--urgent' : ''}`}
      aria-labelledby="next-exam-heading"
    >
      <h2 id="next-exam-heading">下一场考试</h2>
      {next ? (
        <>
          <Link
            className="exam-source"
            to={`/academic/${encodeURIComponent(next.course.id)}`}
          >
            {next.course.name}
          </Link>
          <div className="next-exam__countdown">
            <div className="exam-orbital">
              <svg
                className="exam-orbital__ring"
                viewBox="0 0 112 112"
                aria-hidden="true"
              >
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="var(--rule)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={`${arcLen.toFixed(1)} 400`}
                  transform="rotate(150 56 56)"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke={model.exam.active ? 'var(--brick)' : 'var(--cobalt)'}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={`${arcLen.toFixed(1)} 400`}
                  strokeDashoffset={dashOffset.toFixed(1)}
                  transform="rotate(150 56 56)"
                />
              </svg>
              {next.days === 0 ? (
                <p className="exam-today">今天</p>
              ) : (
                <Numeral
                  value={next.days}
                  unit="天"
                  description={`考试日期 ${next.course.examDate}`}
                />
              )}
            </div>
          </div>
          <p className="next-exam__meta">
            {next.course.examTime ?? '尚未设置考试时间'}；
            {next.course.location ?? '尚未设置考试地点'}
          </p>
          {next.review.total === 0 ? (
            <p>
              尚无复习任务 ·{' '}
              <Link to={'/academic/' + encodeURIComponent(next.course.id)}>
                去添加
              </Link>
            </p>
          ) : (
            <div className="next-exam__review-block">
              <p className="next-exam__review">
                复习任务 {next.review.done} / {next.review.total}
              </p>
              <div className="exam-meter" aria-hidden="true">
                <span style={{ width: `${reviewPct}%` }} />
              </div>
            </div>
          )}
          <Link
            className="exam-source next-exam__action"
            to={`/academic/${encodeURIComponent(next.course.id)}`}
          >
            打开课程复习
          </Link>
        </>
      ) : (
        <EmptyState
          action={
            <Link className="button button--secondary" to="/academic">
              添加考试日期
            </Link>
          }
        >
          尚无未来考试。添加日期后可查看倒计时。
        </EmptyState>
      )}
    </section>
  );
}

export function Phase4Status({ model }: { model: Model }) {
  const [source, setSource] = useState<'time' | 'outcomes' | 'goals'>();
  const academic = model.academic.length ? (
    <ul className="summary-records">
      {model.academic.map((c) => (
        <li key={c.course.id}>
          <Link to={`/academic/${encodeURIComponent(c.course.id)}`}>
            {c.course.name}
          </Link>
          <span>
            复习 {c.review.done} / {c.review.total}；未掌握错题 {c.openMistakes}
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <span className="muted">
      还没有课程。添加课程与考试日期，开始安排复习。
    </span>
  );
  const tech = (
    <div className="stack summary-tech">
      <div className="actions">
        <Button variant="text" onClick={() => setSource('time')}>
          本周技术工时{' '}
          {new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(
            model.tech.hours,
          )}{' '}
          小时
        </Button>
        <Button variant="text" onClick={() => setSource('outcomes')}>
          近 30 天新增成果 {model.tech.outcomes.length} 条
        </Button>
      </div>
      {model.tech.goals.length ? (
        model.tech.goals.map((g) => (
          <Button
            key={g.goal.id}
            variant="text"
            onClick={() => setSource('goals')}
          >
            {g.goal.title}：{g.done} / {g.total} 项
          </Button>
        ))
      ) : (
        <p className="small muted">尚无活跃技术目标。</p>
      )}
    </div>
  );
  const projects = model.projects.length ? (
    <ul className="summary-records">
      {model.projects.map((p) => (
        <li key={p.project.id}>
          <Link to={`/projects/${encodeURIComponent(p.project.id)}`}>
            {p.project.name}
          </Link>
          <span>
            {p.nextMilestone
              ? `下一里程碑：${p.nextMilestone.title}（${p.nextMilestone.dueDate ?? '未设日期'}）`
              : '尚无里程碑'}
            ；最近活动：{p.recentActivity ?? '暂无活动'}
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <span className="muted">当前没有进行中的项目。</span>
  );
  return (
    <>
      <Ledger
        label="各领域状态"
        columns={[{ title: '领域' }, { title: '状态' }, { title: '入口' }]}
        rows={[
          {
            key: 'academic',
            cells: [
              '学业',
              academic,
              <Link
                className="ledger-link"
                to="/academic"
                aria-label="打开学业"
              >
                打开学业
              </Link>,
            ],
          },
          {
            key: 'tech',
            cells: [
              '技术学习',
              tech,
              <Link className="ledger-link" to="/tasks">
                查看任务
              </Link>,
            ],
          },
          {
            key: 'projects',
            cells: [
              '项目',
              projects,
              <Link
                className="ledger-link"
                to="/projects"
                aria-label="打开项目"
              >
                打开项目
              </Link>,
            ],
          },
          {
            key: 'career',
            cells: [
              '实习准备',
              <div className="stack">
                {!model.career.length && <p>暂无关注中的岗位。</p>}
                {model.career.map((m) => (
                  <p key={m.role.id}>
                    {m.role.name} ·{' '}
                    {!m.hasAssessment
                      ? '尚无成果证据与技能自评（录入后显示匹配度）'
                      : m.evidence === null
                        ? '要求不足，暂不计算'
                        : '证据匹配 ' +
                          m.evidence +
                          '% · 自评匹配 ' +
                          m.self +
                          '%（基于 ' +
                          m.items.length +
                          ' 条要求、' +
                          m.count +
                          ' 条成果）'}
                  </p>
                ))}
                <Link className="ledger-link" to="/career/applications">
                  {model.funnel
                    .filter((s) => s.count)
                    .map((s) => s.label + ' ' + s.count)
                    .join(' · ') || '暂无投递记录'}
                </Link>
              </div>,
              <Link className="ledger-link" to="/career">
                查看实习准备
              </Link>,
            ],
          },
          {
            key: 'income',
            cells: [
              '副业',
              <span>
                {model.income.paid.length
                  ? '本月实收 ¥' + model.income.total
                  : '尚无收入记录'}
                （目标 {model.income.incomeBand.min}–
                {model.income.incomeBand.max} 元） · 本周副业工时{' '}
                {Number(model.income.week.toFixed(2))} 小时（预算{' '}
                {model.income.hourBand.min}–{model.income.hourBand.max} 小时）
              </span>,
              <Link className="ledger-link" to="/income">
                查看副业
              </Link>,
            ],
          },
        ]}
      />
      {source && (
        <Dialog
          title={
            source === 'time'
              ? '本周技术工时来源'
              : source === 'outcomes'
                ? '近 30 天成果来源'
                : '技术目标关联任务'
          }
          onClose={() => setSource(undefined)}
          footer={
            <Button variant="secondary" onClick={() => setSource(undefined)}>
              关闭来源
            </Button>
          }
        >
          <div className="stack">
            {source === 'time' &&
              (model.tech.timeLogs.length ? (
                <ul className="record-list">
                  {model.tech.timeLogs.map((log) => (
                    <li key={log.id}>
                      <div>
                        <p>
                          {log.date}：{log.minutes} 分钟
                        </p>
                        {log.note && (
                          <p className="preserve-lines">{log.note}</p>
                        )}
                      </div>
                      {log.taskId ? (
                        <Link to={taskPath(log.taskId)}>查看关联任务</Link>
                      ) : log.projectId ? (
                        <Link
                          to={`/projects/${encodeURIComponent(log.projectId)}`}
                        >
                          查看关联项目
                        </Link>
                      ) : (
                        <span className="small muted">未关联任务或项目</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>本周尚无技术类工时记录。</p>
              ))}
            {source === 'outcomes' && (
              <>
                <p className="small muted">
                  {model.tech.start} 至 {model.tech.end}，共{' '}
                  {model.tech.outcomes.length} 条；来自全部真实成果记录。
                </p>
                {model.tech.outcomes.length ? (
                  <ul className="record-list">
                    {model.tech.outcomes.map((o) => (
                      <li className="stack" key={o.id}>
                        <h3>{o.title}</h3>
                        <p>{o.date}</p>
                        {o.description && (
                          <p className="preserve-lines">{o.description}</p>
                        )}
                        {o.projectId && (
                          <Link
                            to={`/projects/${encodeURIComponent(o.projectId)}?tab=outcomes`}
                          >
                            打开项目成果
                          </Link>
                        )}
                        {o.url && (
                          <a
                            href={o.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            打开成果链接
                          </a>
                        )}
                        <p className="small muted">
                          技能声明 {o.skillClaims.length} 项；
                          {o.projectId
                            ? '项目关联仍有效'
                            : '未关联项目，成果与技能证据保留'}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>近 30 天尚无成果记录。</p>
                )}
              </>
            )}
            {source === 'goals' &&
              model.tech.goals.map((g) => (
                <section className="stack" key={g.goal.id}>
                  <h3>{g.goal.title}</h3>
                  <p>
                    {g.done} / {g.total} 项
                  </p>
                  {g.tasks.length ? (
                    <ul className="record-list">
                      {g.tasks.map((t) => (
                        <li key={t.id}>
                          <Link to={taskPath(t.id)}>{t.title}</Link>
                          <span>
                            {t.status === 'done'
                              ? '已完成'
                              : t.status === 'doing'
                                ? '进行中'
                                : '待办'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>此目标尚无关联任务。</p>
                  )}
                </section>
              ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
