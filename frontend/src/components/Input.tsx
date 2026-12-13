import type { InputHTMLAttributes } from 'react'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}

export function Input({ label, error, id, className = '', ...props }: Props) {
  const inputId = id ?? props.name
  return (
    <label className={`block ${className}`} htmlFor={inputId}>
      <span className="mb-2 block text-sm font-medium text-white/80">{label}</span>
      <input
        id={inputId}
        {...props}
        className="h-12 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-white outline-none transition placeholder:text-white/35 focus:border-cream-400 focus:ring-2 focus:ring-cream-400/20"
      />
      {error && <span className="mt-1.5 block text-xs text-red-300">{error}</span>}
    </label>
  )
}
