import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const journal = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/journal' }),
  schema: z.object({
    title: z.string(),
    // Only YYYY-MM-DD. Other spellings are read in the computer's own time zone and can come out a day early.
    date: z.date({ error: 'Write the date as YYYY-MM-DD, without quotes' }),
  }),
});

export const collections = { journal };
