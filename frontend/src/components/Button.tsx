import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'danger'
  loading?: boolean
  children: ReactNode
}

export function Button({ variant = 'primary', loading, disabled, children, className = '', ...props }: Props) {
  const styles = {
    primary: 'bg-cream-200 text-maroon-950 hover:bg-cream-400',
    ghost: 'border border-white/10 bg-white/5 text-white hover:bg-white/10',
    danger: 'bg-red-500/80 text-white hover:bg-red-500',
  }[variant]
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream-200 ${styles} ${className}`}
    >
      {loading ? 'Please wait...' : children}
    </button>
  )
}
