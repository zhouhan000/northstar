import type { TaskScore } from '@/domain/selectors/priority';
export function TaskReasons({ reasons }: { reasons: TaskScore['reasons'] }) {
  return (
    <ul className="task-reasons">
      {reasons.map(({ label, points }) => (
        <li key={label}>
          <span>{label}</span>
          <span>
            {points >= 0 ? '+' : ''}
            {points}
          </span>
        </li>
      ))}
    </ul>
  );
}
