export function maskCnpj(value:string|null|undefined){
 if(!value)return null;const raw=value.toUpperCase().replace(/[.\/\s-]/g,'');
 return /^[A-Z0-9]{12}\d{2}$/.test(raw)?`**.***.***/${raw.slice(8,12)}-**`:'CNPJ oculto';
}
export function maskFiscal<T extends Record<string,unknown>>(profile:T){
 const result={...profile};
 for(const key of ['legalName','stateRegistration','street','number','complement','district','city','postalCode'])if(typeof profile[key]==='string'&&profile[key])Object.assign(result,{[key]:key==='postalCode'?'*****-***':'••••••••'});
 return result;
}
