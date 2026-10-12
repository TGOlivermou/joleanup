import {maskCnpj} from '@/lib/companies/privacy';
import {limitOperation} from '@/lib/security/server';
import {auditEntry} from '@/lib/security/policy';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {companies,companyBranding,securityAuditEvents} from '@/db/schema';
import {and,eq,asc,count} from 'drizzle-orm';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {activeCompany,selectedCompanyCookie,primaryCompanyId} from '@/lib/companies/server';
import {companyInput} from '@/lib/companies/input';
import {logoUrl} from '@/lib/companies/logo';
export async function GET(){const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);try{const active=await activeCompany(user.userId),list=await getDb().select({company:companies,version:companyBranding.version}).from(companies).leftJoin(companyBranding,eq(companyBranding.companyId,companies.id)).where(eq(companies.actorId,user.userId)).orderBy(asc(companies.createdAt));return json({companies:list.map(({company:{actorId,...c},version})=>({...c,cnpj:maskCnpj(c.cnpj),primary:c.id===primaryCompanyId(user.userId),logoUrl:logoUrl(c.id,version)})),activeCompanyId:active.id})}catch{return json({error:'invalid_company_context'},409)}}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let input:ReturnType<typeof companyInput>;try{input=companyInput(await readCredentialBody(request))}catch(error){return json({error:error instanceof Error?error.message:'invalid_company'},400)}
 const active=await activeCompany(user.userId),limited=await limitOperation(user.userId,active.id,'company_write');if(limited)return limited;const db=getDb(),[total]=await db.select({value:count()}).from(companies).where(eq(companies.actorId,user.userId));if(total.value>=20)return json({error:'company_limit'},409);
 const [sameName]=await db.select({id:companies.id}).from(companies).where(and(eq(companies.actorId,user.userId),eq(companies.name,input.name))).limit(1);if(sameName)return json({error:'company_already_exists'},409);
 const id=crypto.randomUUID(),now=new Date().toISOString();try{await db.batch([db.insert(companies).values({id,actorId:user.userId,...input,createdAt:now,updatedAt:now}),db.insert(securityAuditEvents).values(auditEntry(user.userId,id,'company_created'))]);return new Response(JSON.stringify({ok:true,id}),{status:201,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Set-Cookie':selectedCompanyCookie(id)}})}catch{return json({error:'company_save_failed_or_cnpj_duplicate'},409)}
}
export async function PATCH(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 try{const body=await readCredentialBody(request) as Record<string,unknown>;if(typeof body.id!=='string'||body.id.length>200)return json({error:'invalid_company'},400);const db=getDb(),scope=and(eq(companies.id,body.id),eq(companies.actorId,user.userId)),[company]=await db.select().from(companies).where(scope).limit(1);if(!company)return json({error:'company_not_found'},404);
 if(body.action==='select')return new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Set-Cookie':selectedCompanyCookie(company.id)}});
 const input=companyInput({...body,cnpj:body.cnpj===undefined?company.cnpj:(body as Record<string,unknown>).cnpj}),limited=await limitOperation(user.userId,company.id,'company_write');if(limited)return limited;await db.batch([db.update(companies).set({...input,updatedAt:new Date().toISOString()}).where(scope),db.insert(securityAuditEvents).values(auditEntry(user.userId,company.id,'company_updated'))]);return json({ok:true});
 }catch(error){return json({error:error instanceof Error&&['invalid_cnpj','invalid_company','invalid_activity'].includes(error.message)?error.message:'invalid_company_or_duplicate_cnpj'},400)}
}
