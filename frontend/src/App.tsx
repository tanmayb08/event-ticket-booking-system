import { Link, Route, Routes } from 'react-router-dom'

function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-6 py-8 sm:px-10">
      <header className="flex items-center justify-between border-b border-slate-200 pb-5">
        <Link className="text-xl font-bold tracking-tight text-indigo-700" to="/">
          Evently
        </Link>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
          Ticket booking
        </span>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
          Find your next experience
        </p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
          Great events start here.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
          The event booking experience is coming soon. Browse, book, and keep
          track of your tickets in one place.
        </p>
      </section>
      <footer className="border-t border-slate-200 py-5 text-center text-sm text-slate-500">
        Evently · Event Ticket Booking System
      </footer>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <h1 className="text-4xl font-bold text-slate-900">Page not found</h1>
      <Link className="mt-4 font-medium text-indigo-700 underline" to="/">
        Return home
      </Link>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
