import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, MapPin, Ticket } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { bookingsApi } from '../api/modules'
import { Button } from '../components/Button'
import { Modal } from '../components/Modal'
import { Toast } from '../components/Toast'
import { formatEventDate, formatPrice } from '../lib/format'
import type { Booking } from '../types'

export function BookingsPage() {
  const [cancelBooking, setCancelBooking] = useState<Booking | null>(null)
  const [toast, setToast] = useState('')
  const [toastError, setToastError] = useState('')
  const queryClient = useQueryClient()
  const bookings = useQuery({ queryKey: ['bookings'], queryFn: bookingsApi.mine })
  const cancel = useMutation({
    mutationFn: (id: string) => bookingsApi.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setCancelBooking(null)
      setToast('Booking cancelled')
      window.setTimeout(() => setToast(''), 2600)
    },
    onError: (error) => {
      setToastError(error instanceof ApiError ? error.message : 'Unable to cancel booking')
      window.setTimeout(() => setToastError(''), 3000)
    },
  })

  return (
    <div>
      <p className="text-sm text-cream-400">Your tickets</p>
      <h1 className="mt-1 text-3xl font-bold sm:text-4xl">My bookings</h1>

      {bookings.isLoading ? (
        <div className="mt-8 space-y-4">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-36 animate-pulse rounded-3xl bg-white/5" />)}</div>
      ) : bookings.isError ? (
        <div className="glass mt-8 rounded-3xl p-10 text-center">
          <p className="text-red-200">Could not load bookings.</p>
          <Button variant="ghost" className="mt-4" onClick={() => bookings.refetch()}>Retry</Button>
        </div>
      ) : bookings.data?.length === 0 ? (
        <div className="glass mt-8 rounded-3xl p-12 text-center">
          <Ticket className="mx-auto text-cream-400" size={36} />
          <h2 className="mt-4 text-xl font-bold">No bookings yet</h2>
          <Link to="/" className="mt-5 inline-flex text-sm font-semibold text-cream-200 hover:text-cream-400">Browse events</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {bookings.data?.map((booking) => (
            <article key={booking.id} className="glass grid gap-5 rounded-3xl p-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${booking.status === 'CONFIRMED' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-white/50'}`}>{booking.status}</span>
                  <span className="text-xs text-white/40">{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
                </div>
                <h2 className="mt-3 text-xl font-bold">{booking.event.name}</h2>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/55">
                  <span className="flex items-center gap-2"><CalendarDays size={15} /> {formatEventDate(booking.event.dateTime)}</span>
                  <span className="flex items-center gap-2"><MapPin size={15} /> {booking.event.venue}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end">
                <span className="text-lg font-bold text-cream-200">{formatPrice(booking.totalPriceCents)}</span>
                {booking.canCancel && <Button variant="ghost" onClick={() => setCancelBooking(booking)}>Cancel</Button>}
              </div>
            </article>
          ))}
        </div>
      )}
      {cancelBooking && (
        <Modal title="Cancel booking?" onClose={() => setCancelBooking(null)}>
          <p className="text-white/65">Cancel <strong className="text-white">{cancelBooking.tickets} tickets</strong> for {cancelBooking.event.name}? Your seats will be released.</p>
          <div className="mt-6 flex gap-3">
            <Button variant="ghost" className="flex-1" onClick={() => setCancelBooking(null)}>Keep booking</Button>
            <Button variant="danger" loading={cancel.isPending} className="flex-1" onClick={() => cancel.mutate(cancelBooking.id)}>Cancel booking</Button>
          </div>
        </Modal>
      )}
      <Toast message={toast} />
      <Toast message={toastError} tone="error" />
    </div>
  )
}
