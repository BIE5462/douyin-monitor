import type { PropsWithChildren } from 'react';
import { cn } from '@renderer/lib/cn';

export function Modal({
  open,
  title,
  onClose,
  children,
  className
}: PropsWithChildren<{ open: boolean; title: string; onClose: () => void; className?: string }>) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6">
      <div className={cn('w-full max-w-xl rounded-2xl border border-app-line bg-white shadow-2xl', className)}>
        <div className="flex items-center justify-between border-b border-app-line px-5 py-4">
          <h3 className="font-display text-lg font-semibold">{title}</h3>
          <button className="rounded-lg px-2 py-1 text-sm text-app-muted hover:bg-stone-100" onClick={onClose}>
            关闭
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
