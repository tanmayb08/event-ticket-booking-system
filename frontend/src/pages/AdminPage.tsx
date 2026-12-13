import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Plus, Trash2, Pencil, Armchair } from 'lucide-react'
import { eventsApi } from '../api/modules'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { Toast } from '../components/Toast'
import { formatEventDate, formatPrice } from '../lib/format'
import type { EventInput, EventRecord } from '../types'

type FormState = Omit<EventInput, 'dateTime'> & { dateTime: string; price: string }

const emptyForm: FormState = {
  code: '',
  name: '',
  venue: '',
  category: 'CONCERT',
  dateTime: '',
  priceCents: 0,
  totalSeats: 100,
  price: '',
}

export function AdminPage() {
  const queryClient = useQueryClient()
  const events = useQuery({ queryKey: ['events'], queryFn: eventsApi.list })
  const [form, setForm] = useState<FormState | null>(null)
  const [editing, setEditing] = useState<EventRecord | null>(null)
  const [deleteEvent, setDeleteEvent] = useState<EventRecord | null>(null)
  const [seatEvent, setSeatEvent] = useState<EventRecord | null>(null)
  const [seats, setSeats] = useState('10')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  function openCreate() {
    setEditing(null)
    setError('')
    setForm({ ...emptyForm })
  }
  function openEdit(event: EventRecord) {
    setEditing(event)
    setError('')
    setForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: new Date(event.dateTime).toISOString().slice(0, 16),
      priceCents: event.priceCents,
      totalSeats: event.totalSeats,
      price: (event.priceCents / 100).toFixed(2),
    })
  }

  const save = useMutation({
    mutationFn: async (input: EventInput) =>
      editing ? eventsApi.update(editing.id, input) : eventsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setForm(null)
      setToast(editing ? 'Event updated' : 'Event created')
      window.setTimeout(() => setToast(''), 2600)
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'Unable to save event'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => eventsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setDeleteEvent(null)
      setToast('Event deleted')
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : 'Unable to delete event'),
  })
  const addSeats = useMutation({
    mutationFn: () => seatEvent ? eventsApi.addSeats(seatEvent.id, Number(seats)) : Promise.reject(new Error()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setSeatEvent(null)
      setToast('Seats added')
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    const input: EventInput = {
      code: form.code,
      name: form.name,
      venue: form.venue,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      priceCents: Math.round(Number(form.price) * 100),
      totalSeats: Number(form.totalSeats),
    }
    save.mutate(input)
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-sm text-cream-400">Administration</p><h1 className="mt-1 text-3xl font-bold sm:text-4xl">Manage events</h1></div>
        <Button onClick={openCreate}><Plus size={18} /> Create</Button>
      </div>
      {events.isLoading ? (
        <div className="mt-8 space-y-3">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-24 animate-pulse rounded-2xl bg-white/5" />)}</div>
      ) : (
        <div className="glass mt-8 overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 text-white/45"><tr><th className="px-5 py-4">Event</th><th className="px-5 py-4">Date</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Seats</th><th className="px-5 py-4"></th></tr></thead>
              <tbody>
                {events.data?.map((event) => (
                  <tr key={event.id} className="border-b border-white/5 last:border-0">
                    <td className="px-5 py-4"><p className="font-bold">{event.name}</p><p className="mt-1 text-xs text-white/40">{event.code} · {event.category}</p></td>
                    <td className="px-5 py-4 text-white/65">{formatEventDate(event.dateTime)}</td>
                    <td className="px-5 py-4 text-cream-200">{formatPrice(event.priceCents)}</td>
                    <td className="px-5 py-4">{event.seatsAvailable}/{event.totalSeats}</td>
                    <td className="px-5 py-4"><div className="flex justify-end gap-2">
                      <button aria-label={`Edit ${event.name}`} onClick={() => openEdit(event)} className="grid size-9 place-items-center rounded-lg border border-white/10 hover:bg-white/10"><Pencil size={15} /></button>
                      <button aria-label={`Add seats to ${event.name}`} onClick={() => { setSeatEvent(event); setSeats('10') }} className="grid size-9 place-items-center rounded-lg border border-white/10 hover:bg-white/10"><Armchair size={15} /></button>
                      <button aria-label={`Delete ${event.name}`} onClick={() => setDeleteEvent(event)} className="grid size-9 place-items-center rounded-lg border border-red-400/20 text-red-300 hover:bg-red-500/10"><Trash2 size={15} /></button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {form && (
        <Modal title={editing ? 'Edit event' : 'Create event'} onClose={() => setForm(null)}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Input label="Event code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
            <Input label="Event name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            <Input label="Venue" value={form.venue} onChange={(event) => setForm({ ...form, venue: event.target.value })} />
            <label className="block"><span className="mb-2 block text-sm font-medium text-white/80">Category</span><select className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as EventInput['category'] })}><option className="text-black/80" value="CONCERT">Music</option><option className="text-black/80" value="CONFERENCE">Technology</option><option className="text-black/80" value="SPORTS">Sports</option><option className="text-black/80" value="THEATRE">Theatre</option></select></label>
            <Input label="Date and time" type="datetime-local" value={form.dateTime} onChange={(event) => setForm({ ...form, dateTime: event.target.value })} />
            <Input label="Price (INR)" type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
            <Input label="Total seats" type="number" min="1" value={form.totalSeats} onChange={(event) => setForm({ ...form, totalSeats: Number(event.target.value) })} />
            {error && <p role="alert" className="sm:col-span-2 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
            <div className="sm:col-span-2 flex gap-3"><Button variant="ghost" type="button" className="flex-1" onClick={() => setForm(null)}>Cancel</Button><Button type="submit" loading={save.isPending} className="flex-1">{editing ? 'Save changes' : 'Create event'}</Button></div>
          </form>
        </Modal>
      )}
      {deleteEvent && <Modal title="Delete event?" onClose={() => setDeleteEvent(null)}><p className="text-white/65">Delete <strong className="text-white">{deleteEvent.name}</strong>? Events with bookings cannot be deleted.</p>{error && <p className="mt-4 text-sm text-red-300">{error}</p>}<div className="mt-6 flex gap-3"><Button variant="ghost" className="flex-1" onClick={() => setDeleteEvent(null)}>Keep event</Button><Button variant="danger" loading={remove.isPending} className="flex-1" onClick={() => remove.mutate(deleteEvent.id)}>Delete</Button></div></Modal>}
      {seatEvent && <Modal title="Add seats" onClose={() => setSeatEvent(null)}><p className="text-sm text-white/60">{seatEvent.name}</p><Input label="Additional seats" type="number" min="1" value={seats} onChange={(event) => setSeats(event.target.value)} /><Button loading={addSeats.isPending} className="mt-5 w-full" onClick={() => addSeats.mutate()}>Add seats</Button></Modal>}
      <Toast message={toast} />
    </div>
  )
}
