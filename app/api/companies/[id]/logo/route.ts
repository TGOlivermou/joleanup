import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {companies,companyBranding as branding} from '@/db/schema';
import {and,eq,lte} from 'drizzle-orm';
import {json,sameOrigin} from '@/lib/shopee/server';
import {logoUrl,readLogo} from '@/lib/companies/logo';
type Context={params:Promise<{id:string}>};
async function owned(context:Context){const user=await getChatGPTUser();if(!user)return null;const {id}=await context.params;const [company]=await getDb().select({id:companies.id}).from(companies).where(and(eq(companies.id,id),eq(companies.actorId,user.userId))).limit(1);return company??null}
export async function GET(_request:Request,context:Context){
 const company=await owned(context);if(!company)return json({error:'not_found'},404);
 const [record]=await getDb().select().from(branding).where(eq(branding.companyId,company.id)).limit(1);if(!record?.imageKey||!env.BUCKET)return json({error:'not_found'},404);
 const image=await env.BUCKET.get(record.imageKey);if(!image)return json({error:'not_found'},404);
 return new Response(image.body,{headers:{'Content-Type':'image/png','Content-Length':String(image.size),'Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':'inline; filename="company-logo.png"'}});
}
async function mutate(request:Request,context:Context,remove:boolean){
 const company=await owned(context);if(!company)return json({error:'not_found'},404);if(!sameOrigin(request))return json({error:'invalid_origin'},403);const bucket=env.BUCKET;if(!bucket)return json({error:'logo_storage_unavailable'},503);
 let bytes:Uint8Array|undefined;if(!remove){try{bytes=await readLogo(request)}catch(e){return json({error:e instanceof Error?e.message:'invalid_logo'},400)}}
 const db=getDb(),key=eq(branding.companyId,company.id),leaseId=crypto.randomUUID();await db.insert(branding).values({companyId:company.id}).onConflictDoNothing();
 const [lease]=await db.update(branding).set({lockUntil:Date.now()+120000,leaseId}).where(and(key,lte(branding.lockUntil,Date.now()))).returning();if(!lease)return json({error:'logo_busy'},409);
 let createdKey:string|null=null,committed=false;
 try{
  const version=remove?null:crypto.randomUUID();createdKey=version?`company-logos/${company.id}/${version}.png`:null;
  if(createdKey)await bucket.put(createdKey,bytes!,{httpMetadata:{contentType:'image/png'}});
  await db.update(branding).set({imageKey:createdKey,version,updatedAt:new Date().toISOString()}).where(and(key,eq(branding.leaseId,leaseId)));committed=true;
  if(lease.imageKey)try{await bucket.delete(lease.imageKey)}catch{console.info('company_logo_cleanup_pending')}
  return json({ok:true,logoUrl:logoUrl(company.id,version)});
 }catch{if(createdKey&&!committed)try{await bucket.delete(createdKey)}catch{}return json({error:'logo_save_failed'},503)}
 finally{await db.update(branding).set({lockUntil:0,leaseId:null}).where(and(key,eq(branding.leaseId,leaseId)))}
}
export async function PUT(request:Request,context:Context){return mutate(request,context,false)}
export async function DELETE(request:Request,context:Context){return mutate(request,context,true)}
