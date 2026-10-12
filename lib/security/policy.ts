export const AUDIT_ACTIONS=['company_created','company_updated','fiscal_company_saved','fiscal_product_saved','company_logo_saved','company_logo_removed','company_private_viewed','fiscal_private_viewed','fiscal_test_summary_imported'] as const;
export type AuditAction=typeof AUDIT_ACTIONS[number];
export function auditEntry(actorId:string,companyId:string,action:AuditAction){
 if(!AUDIT_ACTIONS.includes(action))throw Error('invalid_audit_action');
 return {id:crypto.randomUUID(),actorId,companyId,action,createdAt:new Date().toISOString()};
}
export const OPERATION_LIMITS={registry_lookup:6,fiscal_import:10,private_read:30,company_write:30,fiscal_write:30,logo_write:10,labels:15,order_import:10,product_import:10,store_import:6} as const;
export type Operation=keyof typeof OPERATION_LIMITS;
export function rateWindow(now:number){const windowStart=Math.floor(now/60000)*60000;return {windowStart,expiresAt:windowStart+120000,retryAfter:Math.max(1,Math.ceil((windowStart+60000-now)/1000))}}
