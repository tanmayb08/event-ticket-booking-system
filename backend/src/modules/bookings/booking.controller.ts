import type { Request, RequestHandler } from 'express';
import { ValidationError } from '../../shared/errors';
import { z } from 'zod';
import { BookingService } from './booking.service';
import { bookSchema } from './booking.schemas';

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      'Validation failed',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

function getId(request: Request): string {
  const { id } = request.params;
  return Array.isArray(id) ? id[0] : id;
}

export class BookingController {
  constructor(private readonly service: BookingService) {}

  readonly book: RequestHandler = async (req, res) => {
    const { tickets } = parse(bookSchema, req.body);
    res.status(201).json(await this.service.book(req.user!.id, getId(req), tickets));
  };

  readonly mine: RequestHandler = async (req, res) => {
    res.status(200).json(await this.service.mine(req.user!.id));
  };

  readonly cancel: RequestHandler = async (req, res) => {
    res.status(200).json(await this.service.cancel(req.user!.id, getId(req)));
  };
}
