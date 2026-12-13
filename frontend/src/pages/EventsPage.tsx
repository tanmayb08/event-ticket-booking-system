import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, MapPin, Minus, Plus, Search, SlidersHorizontal, Ticket } from 'lucide-react'
import { bookingsApi, eventsApi } from '../api/modules'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { Toast } from '../components/Toast'
import { formatEventDate, formatPrice } from '../lib/format'
import type { EventCategory, EventRecord } from '../types'

const categoryLabels: Record<EventCategory, string> = {
  CONCERT: 'Music',
  CONFERENCE: 'Technology',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
}

function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

function EventCard({ event, onBook }: { event: EventRecord; onBook: (event: EventRecord) => void }) {
  const started = new Date(event.dateTime) <= new Date()
  const soldOut = event.seatsAvailable === 0
  const seatsTone = soldOut ? 'text-red-300' : event.seatsAvailable < 10 ? 'text-amber-300' : 'text-emerald-300'
  return (
    <article className="glass group overflow-hidden rounded-3xl transition hover:-translate-y-1 hover:border-white/20">
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#7a3442] via-[#3a1821] to-[#16090c]">
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_70%_20%,#ead8b4_0,transparent_30%),linear-gradient(135deg,transparent_45%,rgba(255,255,255,.12)_46%,transparent_47%)]" />
        <span className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs font-semibold text-cream-200 backdrop-blur">
          {categoryLabels[event.category]}
        </span>
        {(soldOut || started) && (
          <span className="absolute right-4 top-4 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
            {soldOut ? 'SOLD OUT' : 'STARTED'}
          </span>
        )}
      </div>
      <div className="p-5">
        <h3 className="truncate text-lg font-bold">{event.name}</h3>
        <div className="mt-3 space-y-2 text-sm text-white/60">
          <p className="flex items-center gap-2"><CalendarDays size={15} /> {formatEventDate(event.dateTime)}</p>
          <p className="flex items-center gap-2"><MapPin size={15} /> {event.venue}</p>
        </div>
        <div className="mt-5 flex items-end justify-between border-t border-white/8 pt-4">
          <div>
            <p className="text-xl font-bold text-cream-200">{formatPrice(event.priceCents)}</p>
            <p className={`mt-1 text-xs ${seatsTone}`}>{soldOut ? 'No seats left' : `${event.seatsAvailable} seats available`}</p>
          </div>
          <Button onClick={() => onBook(event)} disabled={soldOut || started} className="min-h-10 px-4">
            {soldOut ? 'Sold out' : started ? 'Started' : 'Book'}
          </Button>
        </div>
      </div>
    </article>
  )
}

function BookModal({ event, onClose }: { event: EventRecord; onClose: () => void }) {
  const [tickets, setTickets] = useState(1)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => bookingsApi.book(event.id, tickets),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      setSuccess('Booking confirmed')
      window.setTimeout(onClose, 700)
    },
    onError: (reason) => {
      setError(reason instanceof ApiError ? reason.message : 'Unable to complete booking')
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
  return (
    <Modal title="Book tickets" onClose={onClose}>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-cream-400">{categoryLabels[event.category]}</p>
        <h3 className="mt-1 text-xl font-bold">{event.name}</h3>
        <p className="mt-2 text-sm text-white/60">{formatEventDate(event.dateTime)} · {event.venue}</p>
      </div>
      <div className="mt-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-white/60">Number of tickets</p>
          <p className="mt-1 font-medium">{tickets} {tickets === 1 ? 'ticket' : 'tickets'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button aria-label="Decrease tickets" disabled={tickets <= 1} onClick={() => setTickets((count) => Math.max(1, count - 1))} className="grid size-11 place-items-center rounded-xl border border-white/10 bg-white/5 disabled:opacity-40"><Minus size={18} /></button>
          <span className="w-6 text-center font-bold">{tickets}</span>
          <button aria-label="Increase tickets" disabled={tickets >= event.seatsAvailable} onClick={() => setTickets((count) => Math.min(event.seatsAvailable, count + 1))} className="grid size-11 place-items-center rounded-xl border border-white/10 bg-white/5 disabled:opacity-40"><Plus size={18} /></button>
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between rounded-2xl bg-black/15 p-4">
        <span className="text-sm text-white/60">{formatPrice(event.priceCents)} × {tickets} tickets</span>
        <span className="text-xl font-bold text-cream-200">{formatPrice(event.priceCents * tickets)}</span>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
      {success && <p role="status" className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{success}</p>}
      <Button loading={mutation.isPending} onClick={() => mutation.mutate()} className="mt-5 w-full">
        <Ticket size={18} /> Confirm booking
      </Button>
    </Modal>
  )
}

export function EventsPage() {
  const [selected, setSelected] = useState<EventRecord | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [q, setQ] = useState('')
  const [venue, setVenue] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const debouncedQ = useDebounced(q)
  const debouncedVenue = useDebounced(venue)
  const categories: Array<'ALL' | EventCategory> = ['ALL', 'CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']
  const [category, setCategory] = useState<'ALL' | EventCategory>('ALL')

  const eventsQuery = useQuery({
    queryKey: ['events', debouncedQ, debouncedVenue, category, from, to, minPrice, maxPrice],
    queryFn: () => {
      const params = new URLSearchParams()
      if (debouncedQ) params.set('q', debouncedQ)
      if (debouncedVenue) params.set('venue', debouncedVenue)
      if (category !== 'ALL') params.set('category', category)
      if (from) params.set('from', new Date(from).toISOString())
      if (to) params.set('to', new Date(to).toISOString())
      if (minPrice) params.set('minPrice', String(Math.round(Number(minPrice) * 100)))
      if (maxPrice) params.set('maxPrice', String(Math.round(Number(maxPrice) * 100)))
      return params.size ? eventsApi.search(params) : eventsApi.list()
    },
  })

  const filteredEvents = useMemo(
    () => eventsQuery.data?.filter((event) => category === 'ALL' || event.category === category) ?? [],
    [eventsQuery.data, category],
  )

  return (
    <div>
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-cream-400">Explore experiences</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Discover events</h1>
        </div>
        <button onClick={() => setFiltersOpen((open) => !open)} className="glass grid size-12 place-items-center rounded-xl text-cream-200" aria-label="Toggle filters"><SlidersHorizontal size={20} /></button>
      </header>

      {filtersOpen && (
        <div className="glass mt-6 rounded-2xl p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs text-white/55">Venue<input value={venue} onChange={(event) => setVenue(event.target.value)} className="field mt-2" placeholder="Any venue" /></label>
            <label className="text-xs text-white/55">From<input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} className="field mt-2" /></label>
            <label className="text-xs text-white/55">To<input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} className="field mt-2" /></label>
            <label className="text-xs text-white/55">Min price<input type="number" min="0" step="0.01" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} className="field mt-2" placeholder="₹0" /></label>
            <label className="text-xs text-white/55">Max price<input type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} className="field mt-2" placeholder="₹100" /></label>
          </div>
          <Button variant="ghost" className="mt-4" onClick={() => { setVenue(''); setFrom(''); setTo(''); setMinPrice(''); setMaxPrice(''); setCategory('ALL') }}>Clear filters</Button>
        </div>
      )}

      <div className="relative mt-8">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={19} />
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search events or venues..." className="field h-14 pl-12" />
      </div>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
        {categories.map((item) => (
          <button key={item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${category === item ? 'bg-cream-200 text-maroon-950' : 'border border-white/10 bg-white/5 text-white/70 hover:bg-white/10'}`}>
            {item === 'ALL' ? 'All events' : categoryLabels[item]}
          </button>
        ))}
      </div>

      {eventsQuery.isLoading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-96 animate-pulse rounded-3xl bg-white/5" />)}
        </div>
      ) : eventsQuery.isError ? (
        <div className="glass mt-8 rounded-3xl p-10 text-center">
          <p className="text-red-200">Could not load events.</p>
          <Button variant="ghost" className="mt-4" onClick={() => eventsQuery.refetch()}>Retry</Button>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="glass mt-8 rounded-3xl p-12 text-center">
          <Ticket className="mx-auto text-cream-400" size={34} />
          <h2 className="mt-4 text-xl font-bold">No events found</h2>
          <p className="mt-2 text-white/50">Try another search or category.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => <EventCard key={event.id} event={event} onBook={setSelected} />)}
        </div>
      )}
      {selected && <BookModal event={selected} onClose={() => setSelected(null)} />}
      <Toast message="" />
    </div>
  )
}
