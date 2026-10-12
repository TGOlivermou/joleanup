import {getChatGPTUser} from '@/app/chatgpt-auth';
import {activeCompany} from '@/lib/companies/server';
import {getDb} from '@/db';
import {fiscalTestSummaries as summaries,securityAuditEvents} from '@/db/schema';
import {and,eq,desc,sql,count} from 'drizzle-orm';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {validateTestSummary} from '@/lib/fiscal/test-summary';
import {limitOperation} from '@/lib/security/server';
import {auditEntry} from '@/lib/security/policy';
import {digest} from '@/lib/shopee/crypto';
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);const company=await activeCompany(user.userId),raw=new URL(request.url).searchParams.get('offset')??'0',offset=Number(raw);if(!/^\d{1,6}$/.test(raw)||offset>100000)return json({error:'invalid_offset'},400);const db=getDb(),scope=eq(summaries.companyId,company.id);
 const [rows,totals]=await Promise.all([db.select({id:summaries.id,keyMasked:summaries.keyMasked,number:summaries.number,series:summaries.series,issuedAt:summaries.issuedAt,totalCents:summaries.totalCents,protocolMasked:summaries.protocolMasked,importedAt:summaries.importedAt}).from(summaries).where(scope).orderBy(desc(summaries.importedAt),desc(summaries.id)).limit(20).offset(offset),db.select({value:count()}).from(summaries).where(scope)]);
 return json({companyId:company.id,summaries:rows.map(r=>({...r,verification:'pending_external_check'})),total:totals[0].value,hasNext:offset+rows.length<totals[0].value,emissionEnabled:false});
}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);const company=await activeCompany(user.userId),limited=await limitOperation(user.userId,company.id,'fiscal_import');if(limited)return limited;
 let body:Record<string,unknown>,selected:ReturnType<typeof validateTestSummary>;try{body=await readCredentialBody(request) as Record<string,unknown>;if(body.companyId!==company.id)return json({error:'company_changed'},409);selected=validateTestSummary(body,company.cnpj)}catch(e){const allowed=['company_cnpj_required','invalid_summary','production_xml_not_allowed','model_not_supported','invalid_access_key','issuer_mismatch','invalid_number','invalid_issue_date','invalid_total','protocol_required','invalid_fingerprint'];return json({error:e instanceof Error&&allowed.includes(e.message)?e.message:'invalid_summary'},400)}
 const db=getDb(),keyHash=await digest(company.id+'|'+selected.key),id=crypto.randomUUID(),audit=auditEntry(user.userId,company.id,'fiscal_test_summary_imported');
 const [inserted]=await db.batch([
  db.insert(summaries).values({id,companyId:company.id,keyHash,keyMasked:selected.keyMasked,number:selected.number,series:selected.series,issuedAt:selected.issuedAt,totalCents:selected.totalCents,protocolMasked:selected.protocolMasked,sourceHash:selected.sourceHash,importedAt:new Date().toISOString()}).onConflictDoNothing().returning({id:summaries.id}),
  db.insert(securityAuditEvents).select(db.select({id:sql<string>`${audit.id}`.as('id'),companyId:sql<string>`${company.id}`.as('companyId'),actorId:sql<string>`${user.userId}`.as('actorId'),action:sql<string>`${audit.action}`.as('action'),createdAt:sql<string>`${audit.createdAt}`.as('createdAt')}).from(summaries).where(and(eq(summaries.id,id),eq(summaries.companyId,company.id))))
 ]);
 return json({ok:true,duplicate:!inserted.length,verification:'pending_external_check',emissionEnabled:false},inserted.length?201:200);
}
