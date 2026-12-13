import { ConflictError, NotFoundError } from '../../src/shared/errors';
import { PrismaEventRepository } from '../../src/modules/events/event.prisma-repository';
import type { NewEvent } from '../../src/modules/events/event.repository';
import { prisma } from '../../src/config/prisma';
import { createUser } from '../helpers/factories';
import { disconnectDb, resetDb } from '../helpers/db';

const events = new PrismaEventRepository(prisma);

const eventData: NewEvent = {
  code: 'EVT-REPOSITORY',
  name: 'Repository Test',
  venue: 'Lumen Park',
  category: 'CONCERT',
  dateTime: new Date('2030-08-21T19:30:00Z'),
  priceCents: 4200,
  totalSeats: 100,
  seatsAvailable: 100,
};

describe('PrismaEventRepository', () => {
  beforeEach(resetDb);
  afterAll(disconnectDb);

  it('maps database duplicate-code errors to ConflictError on create', async () => {
    await events.create(eventData);

    await expect(events.create(eventData)).rejects.toBeInstanceOf(ConflictError);
  });

  it('maps database duplicate-code errors to ConflictError on update', async () => {
    const first = await events.create(eventData);
    const second = await events.create({ ...eventData, code: 'EVT-OTHER' });

    await expect(events.update(first.id, { code: second.code })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('maps updates of missing events to NotFoundError', async () => {
    await expect(events.update('missing', { name: 'Missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('maps deletion of missing events to NotFoundError', async () => {
    await expect(events.delete('missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('maps foreign-key violations on deletion to ConflictError', async () => {
    const event = await events.create(eventData);
    const user = await createUser();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        unitPriceCents: event.priceCents,
        totalPriceCents: event.priceCents,
      },
    });

    await expect(events.delete(event.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it('maps seat updates for missing events to NotFoundError', async () => {
    await expect(events.incrementSeats('missing', 5)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
