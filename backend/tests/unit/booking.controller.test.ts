import type { Request, RequestHandler, Response } from 'express';
import { BookingController } from '../../src/modules/bookings/booking.controller';
import { ValidationError } from '../../src/shared/errors';

describe('BookingController', () => {
  function run(handler: RequestHandler, req: Partial<Request>, res: Partial<Response>) {
    return handler(req as Request, res as Response, () => undefined);
  }

  it('rejects invalid direct controller input with validation details', async () => {
    const service = {
      book: jest.fn(),
      mine: jest.fn(),
      cancel: jest.fn(),
    };
    const controller = new BookingController(service as never);
    const req = {
      body: { tickets: '2' },
      params: { id: ['event-1'] },
      user: { id: 'user-1', role: 'USER' as const },
    };

    await expect(
      run(controller.book, req, { status: jest.fn(), json: jest.fn() }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('uses array and scalar route ids and delegates mine/cancel', async () => {
    const service = {
      book: jest.fn().mockResolvedValue({ id: 'booking-1' }),
      mine: jest.fn().mockResolvedValue([]),
      cancel: jest.fn().mockResolvedValue({ id: 'booking-1', status: 'CANCELLED' }),
    };
    const controller = new BookingController(service as never);
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });

    await run(
      controller.book,
      { body: { tickets: 2 }, params: { id: ['event-1'] }, user: { id: 'user-1', role: 'USER' as const } },
      { status, json },
    );
    await run(
      controller.mine,
      { user: { id: 'user-1', role: 'USER' as const } },
      { status, json },
    );
    await run(
      controller.cancel,
      { params: { id: 'booking-1' }, user: { id: 'user-1', role: 'USER' as const } },
      { status, json },
    );

    expect(service.book).toHaveBeenCalledWith('user-1', 'event-1', 2);
    expect(service.mine).toHaveBeenCalledWith('user-1');
    expect(service.cancel).toHaveBeenCalledWith('user-1', 'booking-1');
  });
});
