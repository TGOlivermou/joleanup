import { env } from 'cloudflare:workers';
export const ORIGIN='https://joleanup.tgolivermou.chatgpt.site';
export const CALLBACK=ORIGIN+'/api/integrations/shopee/callback';
export function config() {
 const values=env as unknown as Record<string,string|undefined>;
 const partnerId=Number(values.SHOPEE_PARTNER_ID||'1246904');
 const secret=values.SHOPEE_PARTNER_KEY;
 const master=values.SHOPEE_TOKEN_ENCRYPTION_KEY;
 return {partnerId,secret,master,ready:!!secret&&!!master&&/^[a-f0-9]{64}$/i.test(master)&&Number.isSafeInteger(partnerId)&&partnerId>0};
}
export function json(value:unknown,status=200){return Response.json(value,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}
export function sameOrigin(request:Request){return request.headers.get('origin')===ORIGIN}
