export function Toast({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  if (!message) return null
  return (
    <div className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl border px-5 py-3 text-sm font-semibold shadow-xl ${tone === 'success' ? 'border-emerald-400/20 bg-emerald-950 text-emerald-100' : 'border-red-400/20 bg-red-950 text-red-100'}`}>
      {message}
    </div>
  )
}
