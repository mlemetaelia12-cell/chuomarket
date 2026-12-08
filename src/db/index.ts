import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

// Preview and production database URLs are supplied by their respective Vercel environments.
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required to initialize the database.');

export const db = drizzle(neon(databaseUrl), { schema });
export { schema };
