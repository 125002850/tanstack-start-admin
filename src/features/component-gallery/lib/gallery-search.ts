import { z } from 'zod';

export const gallerySearch = z.object({
  component: z.string().optional().catch(undefined),
  example: z.string().optional().catch(undefined)
});
