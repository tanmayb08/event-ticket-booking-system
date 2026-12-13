export type Role = 'USER' | 'ADMIN'

export type AuthUser = {
  id: string
  name: string
  email: string
  role: Role
}

export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'

export type EventRecord = {
  id: string
  code: string
  name: string
  venue: string
  category: EventCategory
  dateTime: string
  priceCents: number
  totalSeats: number
  seatsAvailable: number
  createdAt: string
  updatedAt: string
}

export type EventInput = {
  code: string
  name: string
  venue: string
  category: EventCategory
  dateTime: string
  priceCents: number
  totalSeats: number
}

export type Booking = {
  id: string
  userId: string
  eventId: string
  tickets: number
  unitPriceCents: number
  totalPriceCents: number
  status: 'CONFIRMED' | 'CANCELLED'
  bookedAt: string
  cancelledAt: string | null
  event: {
    name: string
    venue: string
    dateTime: string
    code: string
  }
  canCancel: boolean
}
