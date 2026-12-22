import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleHttp, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzleNodePostgres } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

// Preview and production database URLs are supplied by their respective Vercel environments.
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required to initialize the database.');

// Neon's serverless driver talks to Neon's HTTP endpoint. Local development
// (docker compose) points DATABASE_URL at a standard PostgreSQL server, which
// speaks the wire protocol instead. Set DATABASE_DRIVER=pg there; leaving it
// unset keeps the original Neon HTTP behaviour.
const useNodeDriver = process.env.DATABASE_DRIVER === 'pg';

type Database = NeonHttpDatabase<typeof schema>;

const nodeDb = useNodeDriver
  ? drizzleNodePostgres({ connection: databaseUrl, max: 10 }, { schema })
  : null;

export const db: Database = (
  nodeDb ?? drizzleHttp(neon(databaseUrl), { schema })
) as unknown as Database;

export { schema };
