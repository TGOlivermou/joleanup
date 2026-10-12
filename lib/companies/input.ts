import {normalizeCnpj,validCnpj} from './cnpj';
export function companyInput(value:unknown){
 const b=value&&typeof value==='object'?value as Record<string,unknown>:{};
 if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>120||/[\u0000-\u001f]/.test(b.name))throw Error('invalid_company');
 if(!['ecommerce','servicos','both'].includes(String(b.activity)))throw Error('invalid_activity');
 let cnpj:string|null=null;
 if(b.cnpj!==undefined&&b.cnpj!==null&&b.cnpj!==''){
  if(typeof b.cnpj!=='string'||b.cnpj.length>32||!validCnpj(b.cnpj))throw Error('invalid_cnpj');
  cnpj=normalizeCnpj(b.cnpj);
 }
 return {name:b.name.trim(),cnpj,activity:String(b.activity)};
}
