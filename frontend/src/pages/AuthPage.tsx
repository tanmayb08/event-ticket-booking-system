import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Armchair } from 'lucide-react'
import { authApi } from '../api/modules'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { useAuth } from '../context/AuthContext'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isLogin = mode === 'login'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!isLogin && name.trim().length === 0) nextErrors.name = 'Name is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = 'Enter a valid email'
    if (password.length < (isLogin ? 1 : 8)) nextErrors.password = isLogin ? 'Password is required' : 'Password must be at least 8 characters'
    setErrors(nextErrors)
    setSubmitError('')
    if (Object.keys(nextErrors).length) return

    setLoading(true)
    try {
      const result = isLogin
        ? await authApi.login(email, password)
        : await authApi.register(name, email, password)
      login(result.user, result.token)
      const state = location.state as { from?: string } | null
      navigate(state?.from ?? '/', { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message)
        const fieldErrors = Object.fromEntries(
          (error.details ?? []).flatMap((detail) => detail.field ? [[detail.field, detail.message]] : []),
        )
        setErrors(fieldErrors)
      } else setSubmitError('Unable to connect. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <section className="glass w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mb-8">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-cream-400">
            <Armchair size={18} />
            <span>Book My Seat</span>
          </p>
          <h1 className="mt-2 text-3xl font-bold">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        </div>
        <form onSubmit={submit} noValidate className="space-y-4">
          {!isLogin && <Input label="Full name" name="name" value={name} onChange={(event) => setName(event.target.value)} error={errors.name} />}
          <Input label="Email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} />
          <Input label="Password" name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} />
          {submitError && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{submitError}</p>}
          <Button type="submit" loading={loading} className="w-full">{isLogin ? 'Sign in' : 'Create account'}</Button>
        </form>
        <p className="mt-6 text-center text-sm text-white/60">
          {isLogin ? 'New here?' : 'Already have an account?'}{' '}
          <Link className="font-semibold text-cream-200 hover:text-cream-400" to={isLogin ? '/register' : '/login'}>
            {isLogin ? 'Create account' : 'Sign in'}
          </Link>
        </p>
      </section>
    </main>
  )
}
