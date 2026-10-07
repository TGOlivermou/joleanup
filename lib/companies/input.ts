export function companyInput(value:unknown){
 const b=value&&typeof value==='object'?value as Record<string,unknown>:{};
 if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>120||/[\u0000-\u001f]/.test(b.name))throw Error('invalid_company');
 if(!['ecommerce','servicos','both'].includes(String(b.activity)))throw Error('invalid_activity');
 let cnpj:string|null=null;
 if(b.cnpj!==undefined&&b.cnpj!==null&&b.cnpj!==''){
  if(typeof b.cnpj!=='string'||b.cnpj.length>32||!/^[\d./\s-]+$/.test(b.cnpj))throw Error('invalid_cnpj');
  cnpj=b.cnpj.replace(/\D/g,'');if(!/^\d{14}$/.test(cnpj)||/^(\d)\1+$/.test(cnpj))throw Error('invalid_cnpj');
  for(const length of [12,13]){const weights=length===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];const sum=weights.reduce((s,w,i)=>s+w*Number(cnpj![i]),0),r=sum%11;if(Number(cnpj[length])!==(r<2?0:11-r))throw Error('invalid_cnpj')}
 }
 return {name:b.name.trim(),cnpj,activity:String(b.activity)};
}
