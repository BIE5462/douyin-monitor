import * as React from 'react';
import { cn } from '@renderer/lib/cn';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'min-h-[120px] w-full rounded-xl border border-app-line bg-white px-3 py-3 text-sm text-app-text outline-none transition placeholder:text-stone-400 focus:border-app-coral focus:ring-2 focus:ring-app-coral/20',
        className
      )}
      {...props}
    />
  )
);

Textarea.displayName = 'Textarea';
