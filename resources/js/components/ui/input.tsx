import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

export function Input({ className, type, ...props }: ComponentProps<'input'>) {
    return (
        <input
            type={type}
            data-slot="input"
            className={cn(
                'flex h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none',
                'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground',
                'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium',
                'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
                'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
                'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
                className,
            )}
            {...props}
        />
    );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                'flex min-h-16 w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none',
                'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
            {...props}
        />
    );
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
    return (
        <select
            data-slot="select"
            className={cn(
                'flex h-9 w-full appearance-none rounded-md border border-input bg-card bg-[length:16px] bg-[right_0.5rem_center] bg-no-repeat px-3 py-1 pr-8 text-sm shadow-xs transition-[color,box-shadow] outline-none',
                "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
                'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className,
            )}
            {...props}
        />
    );
}

export function Label({ className, ...props }: ComponentProps<'label'>) {
    return (
        <label
            data-slot="label"
            className={cn('flex select-none items-center gap-2 text-sm font-medium leading-none', className)}
            {...props}
        />
    );
}

export function Field({ className, ...props }: ComponentProps<'div'>) {
    return <div data-slot="field" className={cn('flex flex-col gap-1.5', className)} {...props} />;
}

export function FieldError({ className, children, ...props }: ComponentProps<'p'>) {
    if (!children) return null;

    return (
        <p data-slot="field-error" className={cn('text-xs font-medium text-destructive', className)} {...props}>
            {children}
        </p>
    );
}
