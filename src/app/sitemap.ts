import type { MetadataRoute } from 'next';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { listings } from '@/db/schema';

const BASE_URL = 'https://chuobasket.vercel.app';
const LOCALES = ['en', 'sw'] as const;
const PUBLIC_PATHS = [
  '',
  '/about',
  '/help',
  '/trust',
  '/community',
  '/terms',
  '/privacy',
] as const;

export const revalidate = 3600;

function localizedEntries(path: string, lastModified: Date, priority: number): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => ({
    url: `${BASE_URL}/${locale}${path}`,
    lastModified,
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority,
    alternates: {
      languages: {
        en: `${BASE_URL}/en${path}`,
        sw: `${BASE_URL}/sw${path}`,
      },
    },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticEntries = PUBLIC_PATHS.flatMap((path) =>
    localizedEntries(path, now, path === '' ? 1 : path === '/about' ? 0.9 : 0.7),
  );

  let listingEntries: MetadataRoute.Sitemap = [];
  try {
    const publicListings = await db.query.listings.findMany({
      where: eq(listings.status, 'published'),
      columns: { id: true, updatedAt: true },
      orderBy: [desc(listings.updatedAt)],
      limit: 10000,
    });

    listingEntries = publicListings.flatMap((listing) =>
      localizedEntries(`/listing/${listing.id}`, listing.updatedAt, 0.65),
    );
  } catch {
    // Keep core public pages available in the sitemap if the listings database is temporarily unavailable.
  }

  return [...staticEntries, ...listingEntries];
}
