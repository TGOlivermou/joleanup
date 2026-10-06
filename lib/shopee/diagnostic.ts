// Only known error identifiers leave the server. Never expose upstream messages or bodies.
const SAFE_ERRORS=new Set(['error_sign','error_signature','error_param','error_params','error_auth','error_partner_id','error_partner_key','error_code','error_shop_id','error_ip','error_ip_whitelist','error_permission','error_not_found','invalid_code','invalid_partner_id','invalid_signature','invalid_sign','invalid_param','invalid_shop_id','invalid_partner_key','invalid_access_token','code_expired','code_used','error_token','error_server','error_unknown']);
export function tokenDiagnostic(status:number,value:unknown){
 const data=value&&typeof value==='object'?value as Record<string,unknown>:null;
 const raw=data?.error;
 const upstreamError=typeof raw==='string'&&SAFE_ERRORS.has(raw)?raw:raw?'unrecognized_error_redacted':null;
 return {stage:'token_exchange',httpStatus:status,upstreamError,responseFormat:data?'json':'non_json',accessTokenPresent:typeof data?.access_token==='string'&&!!data.access_token,refreshTokenPresent:typeof data?.refresh_token==='string'&&!!data.refresh_token,expiryValid:typeof data?.expire_in==='number'&&Number.isFinite(data.expire_in)&&data.expire_in>0};
}
