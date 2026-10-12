import {limitOperation} from '@/lib/security/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {companies,securityAuditEvents} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {json} from '@/lib/shopee/server';
import {auditEntry} from '@/lib/security/policy';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);const {id}=await params,db=getDb();
 const [company]=await db.select({id:companies.id,cnpj:companies.cnpj}).from(companies).where(and(eq(companies.id,id),eq(companies.actorId,user.userId))).limit(1);
 if(!company)return json({error:'not_found'},404);const limited=await limitOperation(user.userId,id,'private_read');if(limited)return limited;
 await db.insert(securityAuditEvents).values(auditEntry(user.userId,id,'company_private_viewed'));
 return json({companyId:id,cnpj:company.cnpj});
}
