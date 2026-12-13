import { api } from './client'
import type { AuthUser, Booking, EventInput, EventRecord } from '../types'

export type AuthResult = { user: AuthUser; token: string }

export const authApi = {
  login: (email: string, password: string) =>
    api<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name: string, email: string, password: string) =>
    api<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),
}

export const eventsApi = {
  list: () => api<EventRecord[]>('/events'),
  search: (params: URLSearchParams) => api<EventRecord[]>(`/events/search?${params}`),
  create: (input: EventInput) =>
    api<EventRecord>('/events', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: Partial<EventInput>) =>
    api<EventRecord>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  delete: (id: string) => api<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: string, seats: number) =>
    api<EventRecord>(`/events/${id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats }) }),
}

export const bookingsApi = {
  mine: () => api<Booking[]>('/bookings/me'),
  book: (eventId: string, tickets: number) =>
    api<Booking>(`/events/${eventId}/book`, { method: 'POST', body: JSON.stringify({ tickets }) }),
  cancel: (bookingId: string) =>
    api<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST' }),
}
