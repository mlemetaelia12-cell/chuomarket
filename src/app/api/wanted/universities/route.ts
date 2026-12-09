import { asc,eq } from 'drizzle-orm';import { NextResponse } from 'next/server';import { db } from '@/db';import { universities } from '@/db/schema';
export const dynamic='force-dynamic';
export async function GET(){const rows=await db.select({id:universities.id,name:universities.name,acronym:universities.acronym}).from(universities).where(eq(universities.active,true)).orderBy(asc(universities.sortOrder),asc(universities.name));return NextResponse.json({universities:rows},{headers:{'Cache-Control':'public,max-age=300,stale-while-revalidate=600'}});}
