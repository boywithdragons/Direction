import type { ReactNode } from 'react';

export function StatusPill({
  children,
  tone = 'neutral'
}: {
  children: ReactNode;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';
}) {
  const toneClass = {
    neutral: 'bg-white/5 text-muted border-white/10',
    positive: 'bg-positive/10 text-positive border-positive/25',
    warning: 'bg-warning/10 text-warning border-warning/25',
    danger: 'bg-danger/10 text-danger border-danger/25',
    accent: 'bg-accent/10 text-accent border-accent/25'
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${toneClass}`}>
      {children}
    </span>
  );
}
