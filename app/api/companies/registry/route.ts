import {getChatGPTUser} from '@/app/chatgpt-auth';
import {activeCompany} from '@/lib/companies/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {json,sameOrigin} from '@/lib/shopee/server';
import {normalizeCnpj,validCnpj} from '@/lib/companies/cnpj';
import {registryFields} from '@/lib/companies/registry';
import {limitOperation} from '@/lib/security/server';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const company=await activeCompany(user.userId),limited=await limitOperation(user.userId,company.id,'registry_lookup');if(limited)return limited;
 let cnpj:string;try{const b=await readCredentialBody(request) as Record<string,unknown>;if(Object.keys(b).some(k=>k!=='cnpj')||typeof b.cnpj!=='string'||b.cnpj.length>32||!validCnpj(b.cnpj))throw Error();cnpj=normalizeCnpj(b.cnpj)}catch{return json({error:'invalid_cnpj'},400)}
 if(!/^\d{14}$/.test(cnpj))return json({error:'registry_alphanumeric_not_supported'},400);
 const control=new AbortController(),timeout=setTimeout(()=>control.abort(),12000);
 try{const r=await fetch('https://brasilapi.com.br/api/cnpj/v1/'+cnpj,{signal:control.signal,redirect:'error',headers:{Accept:'application/json'},cache:'no-store'});if(!r.ok)return json({error:r.status===404?'registry_not_found':'registry_unavailable'},r.status===404?404:502);
 if(!r.body)throw Error();const reader=r.body.getReader(),decoder=new TextDecoder();let text='',size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>131072)throw Error();text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{await reader.cancel()}
 const fields=registryFields(JSON.parse(text),cnpj);return json({fields,source:'BrasilAPI',checkedAt:new Date().toISOString(),requiresReview:true});
 }catch{return json({error:'registry_unavailable'},502)}finally{clearTimeout(timeout)}
}
