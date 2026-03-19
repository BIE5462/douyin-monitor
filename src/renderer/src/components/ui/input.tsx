import * as React from 'react';
import { cn } from '@renderer/lib/cn';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-10 w-full rounded-xl border border-app-line bg-white px-3 text-sm text-app-text outline-none transition placeholder:text-stone-400 focus:border-app-coral focus:ring-2 focus:ring-app-coral/20',
      className
    )}
    {...props}
  />
));

Input.displayName = 'Input';
