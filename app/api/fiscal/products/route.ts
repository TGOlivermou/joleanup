import {limitOperation} from '@/lib/security/server';
import {auditEntry} from '@/lib/security/policy';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {securityAuditEvents,fiscalProductProfiles as fiscal,shopeeProducts as products,shopeeConnections as connections} from '@/db/schema';
import {and,eq,asc,count,sql} from 'drizzle-orm';
import {activeCompany} from '@/lib/companies/server';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {productInput} from '@/lib/fiscal/input';
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const company=await activeCompany(user.userId),db=getDb(),raw=new URL(request.url).searchParams.get('offset')??'0',offset=Number(raw);
 if(!/^\d{1,6}$/.test(raw)||!Number.isSafeInteger(offset)||offset>100000)return json({error:'invalid_offset'},400);
 const scope=and(eq(connections.actorId,user.userId),eq(connections.companyId,company.id));
 const join=and(eq(fiscal.companyId,company.id),eq(fiscal.connectionId,products.connectionId),eq(fiscal.itemId,products.itemId));
 const [rows,totals]=await Promise.all([
  db.select({connectionId:products.connectionId,itemId:products.itemId,name:products.name,sku:products.sku,hasModels:products.hasModels,ncm:fiscal.ncm,cest:fiscal.cest,origin:fiscal.origin,unit:fiscal.unit,updatedAt:fiscal.updatedAt}).from(products).innerJoin(connections,eq(connections.id,products.connectionId)).leftJoin(fiscal,join).where(scope).orderBy(asc(products.name),asc(products.connectionId),asc(products.itemId)).limit(20).offset(offset),
  db.select({total:count(),complete:sql<number>`coalesce(sum(case when ${fiscal.ncm} <> '' and ${fiscal.origin} <> '' and ${fiscal.unit} <> '' then 1 else 0 end),0)`}).from(products).innerJoin(connections,eq(connections.id,products.connectionId)).leftJoin(fiscal,join).where(scope)
 ]);
 return json({companyId:company.id,products:rows,total:Number(totals[0].total),complete:Number(totals[0].complete),offset,hasNext:offset+rows.length<Number(totals[0].total)});
}
export async function PUT(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let body:Record<string,unknown>,input:ReturnType<typeof productInput>;
 try{body=await readCredentialBody(request) as Record<string,unknown>;input=productInput(body)}catch(e){return json({error:e instanceof Error?e.message:'invalid_body'},400)}
 const company=await activeCompany(user.userId);if(body.companyId!==company.id)return json({error:'company_changed'},409);const db=getDb();
 const [owned]=await db.select({id:products.itemId}).from(products).innerJoin(connections,eq(connections.id,products.connectionId)).where(and(eq(connections.actorId,user.userId),eq(connections.companyId,company.id),eq(products.connectionId,input.connectionId),eq(products.itemId,input.itemId))).limit(1);
 if(!owned)return json({error:'product_not_found'},404);
 const limited=await limitOperation(user.userId,company.id,'fiscal_write');if(limited)return limited;
 const values={...input,updatedAt:new Date().toISOString()};await db.batch([db.insert(fiscal).values({companyId:company.id,...values}).onConflictDoUpdate({target:[fiscal.companyId,fiscal.connectionId,fiscal.itemId],set:values}),db.insert(securityAuditEvents).values(auditEntry(user.userId,company.id,'fiscal_product_saved'))]);return json({ok:true});
}
