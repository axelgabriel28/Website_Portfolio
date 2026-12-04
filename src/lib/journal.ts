import { getCollection, type CollectionEntry } from 'astro:content';

export async function newestFirst(): Promise<CollectionEntry<'journal'>[]> {
  return (await getCollection('journal')).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

// UTC, because a plain date in a Markdown file is read as midnight UTC.
const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const longDate = (date: Date): string => format.format(date);
export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);
