import {normalizeCnpj,validCnpj} from './cnpj';
export type CompanyDocument={cnpj:string;legalName:string;street?:string;number?:string;complement?:string;district?:string;city?:string;state?:string;postalCode?:string};
export function parseCompanyDocument(source:string):CompanyDocument{
 const lines=source.replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean);
 const label=(name:string)=>{const i=lines.findIndex(x=>x===name);return i<0?'':lines[i+1]||''};
 const candidates=[...source.matchAll(/\b[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}\b/g)].map(x=>normalizeCnpj(x[0]));const unique=[...new Set(candidates)];
 if(!/COMPROVANTE DE INSCRIÇÃO E DE SITUAÇÃO CADASTRAL/i.test(source)||unique.length!==1||!validCnpj(unique[0]))throw Error('document_not_recognized');
 const legalName=label('NOME EMPRESARIAL');if(!legalName||legalName.length>120)throw Error('document_not_recognized');
 const clean=(s:string)=>s==='********'?'':s;
 return {cnpj:unique[0],legalName,street:label('LOGRADOURO'),number:label('NÚMERO'),complement:clean(label('COMPLEMENTO')),district:label('BAIRRO/DISTRITO'),city:label('MUNICÍPIO'),state:label('UF'),postalCode:label('CEP').replace(/\D/g,'')};
}
