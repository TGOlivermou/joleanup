import {activeCompany,primaryCompanyId} from '@/lib/companies/server';
import { env } from 'cloudflare:workers';
import {getDb} from '@/db';
import {shopeeCredentials} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {decryptSecret} from './crypto';
export const ORIGIN='https://joleanup.tgolivermou.chatgpt.site';
export const CALLBACK=ORIGIN+'/api/integrations/shopee/callback';
export function runtimeConfig(){
 const values=env as unknown as Record<string,string|undefined>;
 const partnerId=Number(values.SHOPEE_PARTNER_ID||'1246904');
 const master=values.SHOPEE_TOKEN_ENCRYPTION_KEY;
 return {partnerId,master,masterReady:!!master&&/^[a-f0-9]{64}$/i.test(master),partnerReady:Number.isSafeInteger(partnerId)&&partnerId>0};
}
export function credentialContext(actorId:string,partnerId:number){return `shopee-partner-key:v1:${actorId}:sandbox:${partnerId}`}
export async function config(actorId:string){
 const company=await activeCompany(actorId),c=runtimeConfig(),values=env as unknown as Record<string,string|undefined>;
 const [saved]=await getDb().select().from(shopeeCredentials).where(and(eq(shopeeCredentials.actorId,actorId),eq(shopeeCredentials.environment,'sandbox'))).limit(1);
 if(company.id!==primaryCompanyId(actorId))return {...c,secret:undefined,ready:false,credentialError:false,keySaved:false,company};
 let secret=values.SHOPEE_PARTNER_KEY;
 if(saved){
  if(!c.masterReady||saved.partnerId!==c.partnerId)return {...c,company,ready:false,secret:undefined,credentialError:true,keySaved:true};
  try{const decoded=await decryptSecret(c.master!,saved.keyCiphertext,credentialContext(actorId,c.partnerId));if(typeof decoded!=='string')throw Error();secret=decoded}catch{return {...c,company,ready:false,secret:undefined,credentialError:true,keySaved:true}}
 }
 return {...c,company,secret,ready:!!secret&&c.masterReady&&c.partnerReady,credentialError:false,keySaved:!!secret};
}
export function json(value:unknown,status=200){return Response.json(value,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})}
export function sameOrigin(request:Request){return request.headers.get('origin')===ORIGIN&&request.headers.get('sec-fetch-site')!=='cross-site'}
