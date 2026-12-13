import type { Request, RequestHandler } from 'express';
import { ValidationError } from '../../shared/errors';
import type { EventService } from './event.service';
import {
  addSeatsSchema,
  createEventSchema,
  searchQuerySchema,
  updateEventSchema,
} from './event.schemas';
import { z } from 'zod';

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

function getEventId(request: Request): string {
  const { id } = request.params;
  return Array.isArray(id) ? id[0] : id;
}

export class EventController {
  constructor(private readonly service: EventService) {}

  readonly list: RequestHandler = async (_req, res) => {
    res.status(200).json(await this.service.listUpcoming());
  };

  readonly search: RequestHandler = async (req, res) => {
    const filter = parse(searchQuerySchema, req.query);
    res.status(200).json(await this.service.search(filter));
  };

  readonly create: RequestHandler = async (req, res) => {
    const input = parse(createEventSchema, req.body);
    res.status(201).json(await this.service.create(input));
  };

  readonly update: RequestHandler = async (req, res) => {
    const input = parse(updateEventSchema, req.body);
    res.status(200).json(await this.service.update(getEventId(req), input));
  };

  readonly remove: RequestHandler = async (req, res) => {
    await this.service.delete(getEventId(req));
    res.status(204).send();
  };

  readonly addSeats: RequestHandler = async (req, res) => {
    const { seats } = parse(addSeatsSchema, req.body);
    res.status(200).json(await this.service.addSeats(getEventId(req), seats));
  };
}
