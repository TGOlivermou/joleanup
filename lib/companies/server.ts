import {cookies} from 'next/headers';
import {getDb} from '@/db';
import {companies,shopeeConnections} from '@/db/schema';
import {and,eq,isNull} from 'drizzle-orm';
export const COMPANY_COOKIE='jolean_company';
export const primaryCompanyId=(actorId:string)=>`primary:${actorId}`;
export async function ensurePrimaryCompany(actorId:string){
 const db=getDb(),id=primaryCompanyId(actorId),now=new Date().toISOString();
 await db.insert(companies).values({id,actorId,name:'Jolean Modas',activity:'ecommerce',createdAt:now,updatedAt:now}).onConflictDoNothing();
 await db.update(shopeeConnections).set({companyId:id}).where(and(eq(shopeeConnections.actorId,actorId),isNull(shopeeConnections.companyId)));
 return id;
}
export async function activeCompany(actorId:string){
 const fallback=await ensurePrimaryCompany(actorId),cookie=(await cookies()).get(COMPANY_COOKIE)?.value;
 const [company]=await getDb().select().from(companies).where(and(eq(companies.id,cookie?decodeURIComponent(cookie):fallback),eq(companies.actorId,actorId))).limit(1);
 if(!company)throw Error('invalid_company_context');return company;
}
export async function companyScope(actorId:string){const company=await activeCompany(actorId);return and(eq(shopeeConnections.actorId,actorId),eq(shopeeConnections.companyId,company.id))}
export function selectedCompanyCookie(id:string){return `${COMPANY_COOKIE}=${encodeURIComponent(id)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`}
