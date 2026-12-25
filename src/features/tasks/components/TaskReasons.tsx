import type { TaskScore } from '@/domain/selectors/priority';

function reasonTone(label: string, points: number) {
  if (points < 0) return 'neg';
  if (label.includes('考试')) return 'exam';
  if (label.includes('优先级')) return 'importance';
  if (label.includes('进行中') || label.includes('目标') || label.includes('里程碑'))
    return 'momentum';
  return 'urgency';
}

export function TaskReasons({ reasons }: { reasons: TaskScore['reasons'] }) {
  const positiveSum = Math.max(
    1,
    reasons
      .filter(({ points }) => points > 0)
      .reduce((sum, { points }) => sum + points, 0),
  );
  return (
    <div className="task-reasons-wrap">
      <div className="score-spectrum" aria-hidden="true">
        {reasons
          .filter(({ points }) => points > 0)
          .map(({ label, points }) => (
            <span
              key={label}
              className={`score-spectrum__seg score-spectrum__seg--${reasonTone(label, points)}`}
              style={{ width: `${(points / positiveSum) * 100}%` }}
            />
          ))}
      </div>
      <ul className="task-reasons">
        {reasons.map(({ label, points }) => (
          <li
            key={label}
            className={`task-reason--${reasonTone(label, points)}`}
          >
            <span>{label}</span>
            <span>
              {points >= 0 ? '+' : ''}
              {points}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
