import { and, desc, eq, ilike, inArray, lte, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { wantedProducts, users, universities } from '@/db/schema';
import { requireMarketplaceUser } from '@/lib/marketplace-user';
import { enforceUserRateLimit } from '@/lib/rate-limit';
import { hasAcceptedCurrentLegalTerms } from '@/lib/legal';
import { r2PublicUrl } from '@/lib/r2';
export const dynamic = 'force-dynamic';
const createSchema = z.object({
 title:z.string().trim().min(2).max(140),category:z.enum(['books','electronics','clothes','utensils','other']),
 description:z.string().trim().min(10).max(1500),minBudgetTsh:z.number().int().nonnegative().max(1000000000).nullable().optional(),
 maxBudgetTsh:z.number().int().positive().max(1000000000).nullable().optional(),preferredLocation:z.string().trim().min(2).max(180),
 condition:z.enum(['any','new','like_new','used','refurbished']).default('any'),deadlineAt:z.string().datetime().nullable().optional(),photoUrls:z.array(z.string().url().max(1500)).max(3).optional()
});
export async function GET(request:Request){
 const url=new URL(request.url),mine=url.searchParams.get('mine')==='1';
 const user=mine?await requireMarketplaceUser():null;
 if(mine&&!user)return NextResponse.json({error:'unauthorized'},{status:401});
 await db.update(wantedProducts).set({status:'expired',updatedAt:new Date()}).where(and(inArray(wantedProducts.status,['open','negotiating']),lte(wantedProducts.deadlineAt,new Date())));
 const q=url.searchParams.get('q')?.trim().slice(0,80),universityId=url.searchParams.get('universityId'),location=url.searchParams.get('location')?.trim().slice(0,80);
 const rows=await db.select({
  id:wantedProducts.id,title:wantedProducts.title,category:wantedProducts.category,description:wantedProducts.description,
  minBudgetTsh:wantedProducts.minBudgetTsh,maxBudgetTsh:wantedProducts.maxBudgetTsh,preferredLocation:wantedProducts.preferredLocation,
  condition:wantedProducts.condition,status:wantedProducts.status,createdAt:wantedProducts.createdAt,deadlineAt:wantedProducts.deadlineAt,
  buyerUsername:users.username,university:universities.acronym,
  offerCount:sql<number>`(SELECT count(*)::int FROM wanted_product_offers o WHERE o.request_id=${wantedProducts.id} AND o.status IN ('pending','accepted'))`
 }).from(wantedProducts).innerJoin(users,eq(wantedProducts.buyerId,users.id)).leftJoin(universities,eq(wantedProducts.universityId,universities.id))
 .where(and(inArray(wantedProducts.status,['open','negotiating']),mine&&user?eq(wantedProducts.buyerId,user.id):undefined,
 universityId?eq(wantedProducts.universityId,universityId):undefined,location?ilike(wantedProducts.preferredLocation,`%${location}%`):undefined,
 q?ilike(wantedProducts.title,`%${q}%`):undefined)).orderBy(desc(wantedProducts.createdAt)).limit(100);
 return NextResponse.json({requests:rows},{headers:{'Cache-Control':'private, no-store, max-age=0'}});
}
export async function POST(request:Request){
 const user=await requireMarketplaceUser();if(!user)return NextResponse.json({error:'unauthorized'},{status:401});
 if(!(await hasAcceptedCurrentLegalTerms(user.id)))return NextResponse.json({error:'terms_required'},{status:428});
 if(!(await enforceUserRateLimit(request,'wanted-request-create',user.id,5,12,3600)))return NextResponse.json({error:'rate_limited'},{status:429});
 const parsed=createSchema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:'invalid_request',details:parsed.error.flatten()},{status:400});
 const v=parsed.data;if(v.minBudgetTsh!=null&&v.maxBudgetTsh!=null&&v.minBudgetTsh>v.maxBudgetTsh)return NextResponse.json({error:'invalid_budget_range'},{status:400});const imagePrefix=r2PublicUrl? r2PublicUrl+'/listings/'+user.id+'/':'';if((v.photoUrls??[]).some(url=>!imagePrefix||!url.startsWith(imagePrefix)||!url.endsWith('.webp')))return NextResponse.json({error:'invalid_image_url'},{status:400});
 const deadline=v.deadlineAt?new Date(v.deadlineAt):null;if(deadline&&(deadline<=new Date()||deadline.getTime()>Date.now()+90*86400000))return NextResponse.json({error:'invalid_deadline'},{status:400});
 const [created]=await db.insert(wantedProducts).values({buyerId:user.id,title:v.title,category:v.category,description:v.description,minBudgetTsh:v.minBudgetTsh??null,maxBudgetTsh:v.maxBudgetTsh??null,universityId:user.universityId??null,preferredLocation:v.preferredLocation,condition:v.condition,deadlineAt:deadline,photoUrls:v.photoUrls??[]}).returning({id:wantedProducts.id});
 return NextResponse.json({id:created.id},{status:201});
}
