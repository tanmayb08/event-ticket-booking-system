import { z } from 'zod';

export const bookSchema = z.object({
  tickets: z.number().int().min(1),
});
