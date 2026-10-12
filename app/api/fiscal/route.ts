import {maskFiscal} from '@/lib/companies/privacy';
import {limitOperation} from '@/lib/security/server';
import {auditEntry} from '@/lib/security/policy';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {fiscalCompanyProfiles as profiles,securityAuditEvents} from '@/db/schema';
import {eq} from 'drizzle-orm';
import {activeCompany} from '@/lib/companies/server';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {profileInput,profilePending} from '@/lib/fiscal/input';
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const company=await activeCompany(user.userId),[profile]=await getDb().select().from(profiles).where(eq(profiles.companyId,company.id)).limit(1);
 const details=new URL(request.url).searchParams.get('details')==='1';if(details){const limited=await limitOperation(user.userId,company.id,'private_read');if(limited)return limited;await getDb().insert(securityAuditEvents).values(auditEntry(user.userId,company.id,'fiscal_private_viewed'));}
 return json({companyId:company.id,redacted:!details,profile:profile?(details?profile:maskFiscal(profile)):null,pending:profilePending(profile??null,company.cnpj),environment:'homologation',emissionEnabled:false,certificateConfigured:false,emitterConnected:false});
}
export async function PUT(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let body:Record<string,unknown>,input:ReturnType<typeof profileInput>;
 try{body=await readCredentialBody(request) as Record<string,unknown>;input=profileInput(body)}catch(e){return json({error:e instanceof Error?e.message:'invalid_body'},400)}
 const company=await activeCompany(user.userId);if(body.companyId!==company.id)return json({error:'company_changed'},409);
 const limited=await limitOperation(user.userId,company.id,'fiscal_write');if(limited)return limited;
 const values={...input,updatedAt:new Date().toISOString()};
 const db=getDb();await db.batch([db.insert(profiles).values({companyId:company.id,...values}).onConflictDoUpdate({target:profiles.companyId,set:values}),db.insert(securityAuditEvents).values(auditEntry(user.userId,company.id,'fiscal_company_saved'))]);
 return json({ok:true,pending:profilePending(input,company.cnpj),emissionEnabled:false});
}
