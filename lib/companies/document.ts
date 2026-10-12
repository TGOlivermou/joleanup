import {normalizeCnpj,validCnpj} from './cnpj';
export type CompanyDocument={cnpj:string;legalName:string;street?:string;number?:string;complement?:string;district?:string;city?:string;state?:string;postalCode?:string;municipalityCode?:string};
const fold=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
export function parseCompanyDocument(source:string):CompanyDocument{
 const lines=source.replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean);
 const label=(names:string[])=>{for(let i=0;i<lines.length;i++){for(const name of names){const key=fold(name),line=fold(lines[i]);if(line===key||line===key+':')return lines[i+1]||'';if(line.startsWith(key+':'))return lines[i].slice(lines[i].indexOf(':')+1).trim()}}return ''};
 const candidates=[...source.toUpperCase().matchAll(/\b(?:[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}|\d{14})\b/g)].map(x=>normalizeCnpj(x[0]));const unique=[...new Set(candidates)];
 const normalized=fold(source),mei=/CERTIFICADO (?:DA |DE )?CONDICAO (?:DE |DO )?MICROEMPREENDEDOR INDIVIDUAL|\bCCMEI\b/.test(normalized);
 if(!mei&&!normalized.includes('COMPROVANTE DE INSCRICAO E DE SITUACAO CADASTRAL'))throw Error('document_not_recognized');
 if(unique.length!==1||!validCnpj(unique[0]))throw Error('document_not_recognized');
 const legalName=label(['NOME EMPRESARIAL','RAZÃO SOCIAL']);if(legalName.length>120||(!legalName&&!mei))throw Error('document_not_recognized');
 const clean=(s:string)=>/^\*+$/.test(s)?'':s;
 return {cnpj:unique[0],legalName,street:label(['LOGRADOURO']),number:label(['NÚMERO']),complement:clean(label(['COMPLEMENTO'])),district:label(['BAIRRO/DISTRITO','BAIRRO']),city:label(['MUNICÍPIO']),state:label(['UF']),postalCode:label(['CEP']).replace(/\D/g,'')};
}
