export const normalizeCnpj=(value:string)=>value.toUpperCase().replace(/[.\/\s-]/g,'');
export function formatCnpj(value:string){
 const raw=value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,14);
 return raw.slice(0,2)+(raw.length>2?'.'+raw.slice(2,5):'')+(raw.length>5?'.'+raw.slice(5,8):'')+(raw.length>8?'/'+raw.slice(8,12):'')+(raw.length>12?'-'+raw.slice(12):'');
}
export function validCnpj(value:string){
 if(!/^[A-Za-z0-9.\/\s-]+$/.test(value))return false;
 const raw=normalizeCnpj(value);if(!/^[A-Z0-9]{12}\d{2}$/.test(raw)||/^(\d)\1+$/.test(raw))return false;
 for(const length of [12,13]){
  const weights=length===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];
  const remainder=weights.reduce((sum,w,i)=>sum+w*(raw.charCodeAt(i)-48),0)%11;
  if(Number(raw[length])!==(remainder<2?0:11-remainder))return false;
 }
 return true;
}
