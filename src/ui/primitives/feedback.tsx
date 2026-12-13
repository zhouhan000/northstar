import { useEffect, type ReactNode } from 'react';

export function LiveRegion({
  children,
  hidden = false,
}: {
  children?: ReactNode;
  hidden?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={hidden ? 'sr-only' : undefined}
    >
      {children}
    </div>
  );
}

export function Toast({
  message,
  onDismiss,
  undo,
  action,
  announce = true,
}: {
  message: string;
  onDismiss: () => void;
  undo?: ReactNode;
  action?: ReactNode;
  announce?: boolean;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, undo ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [message, onDismiss, undo]);
  return (
    <div className="toast">
      <>
        {announce ? (
          <LiveRegion>{message}</LiveRegion>
        ) : (
          <span aria-hidden="true">{message}</span>
        )}
      </>
      {undo ?? action}
    </div>
  );
}

export function Banner({
  title,
  children,
  action,
  tone = 'info',
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: 'info' | 'notice' | 'error' | 'exam';
}) {
  return (
    <div className={`banner banner--${tone}`}>
      <div role={tone === 'error' ? 'alert' : undefined}>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Tag({
  children,
  tone = 'ongoing',
}: {
  children: ReactNode;
  tone?: 'completed' | 'ongoing' | 'blocked';
}) {
  return (
    <span className={`tag tag--${tone}`}>
      {tone === 'blocked' ? (
        <svg viewBox="0 0 8 8" className="tag__mark" aria-hidden="true">
          <path
            d="M.5 4 4 .5M1 7 7 1M4 7.5 7.5 4"
            fill="none"
            stroke="currentColor"
          />
        </svg>
      ) : (
        <span aria-hidden="true" className="tag__mark" />
      )}
      {children}
    </span>
  );
}

export function EmptyState({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <p className="prose">{children}</p>
      {action}
    </div>
  );
}

type Column = { title: string; numeric?: boolean };
export function Ledger({
  stacked,
  label,
  columns,
  rows,
}: {
  label: string;
  stacked?: boolean;
  columns: readonly Column[];
  rows: readonly { key: string; cells: readonly ReactNode[] }[];
}) {
  return (
    <table
      role="table"
      className="ledger"
      data-stacked={(stacked ?? columns.length > 2) || undefined}
      aria-label={label}
    >
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              scope="col"
              key={column.title}
              className={column.numeric ? 'numeric' : undefined}
            >
              {column.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            {row.cells.map((cell, index) => (
              <td
                key={columns[index]?.title ?? index}
                data-label={columns[index]?.title}
                className={columns[index]?.numeric ? 'numeric' : undefined}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Numeral({
  value,
  unit,
  description,
}: {
  value: number;
  unit: string;
  description: string;
}) {
  return (
    <figure className="numeral">
      <div>
        <span>{new Intl.NumberFormat('zh-CN').format(value)}</span> {unit}
      </div>
      <figcaption>{description}</figcaption>
    </figure>
  );
}
