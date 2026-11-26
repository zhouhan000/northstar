import { useEffect, type ReactNode } from 'react';

export function PageHeader({
  title,
  titleLanguage,
  summary,
  action,
}: {
  title: string;
  titleLanguage?: string;
  summary: string;
  action?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} - NORTHSTAR`;
  }, [title]);
  return (
    <header className="page-heading">
      <div>
        <h1 lang={titleLanguage}>{title}</h1>
        <p className="prose muted">{summary}</p>
      </div>
      {action}
    </header>
  );
}
