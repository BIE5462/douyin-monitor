import type { PropsWithChildren } from 'react';
import { cn } from '@renderer/lib/cn';

export function Card({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <section className={cn('rounded-2xl border border-app-line bg-app-panel shadow-panel', className)}>{children}</section>;
}

export function CardHeader({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <header className={cn('flex items-center justify-between border-b border-app-line px-5 py-4', className)}>{children}</header>;
}

export function CardTitle({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <div className={cn('font-display text-base font-semibold text-app-text', className)}>{children}</div>;
}

export function CardContent({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <div className={cn('p-5', className)}>{children}</div>;
}
