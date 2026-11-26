import { useEffect, type ReactNode } from 'react';

export function PageHeader({
  title,
  summary,
  action,
}: {
  title: string;
  summary: string;
  action?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} - NORTHSTAR`;
  }, [title]);
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p className="prose muted">{summary}</p>
      </div>
      {action}
    </header>
  );
}
