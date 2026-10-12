import {normalizeCnpj,validCnpj} from './cnpj';
import type {CompanyDocument} from './document';
export function registryFields(value:unknown,cnpj:string):CompanyDocument{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('registry_invalid');const b=value as Record<string,unknown>;
 const str=(key:string,max=120)=>{const v=b[key];if(v===undefined||v===null)return '';if(typeof v!=='string'||v.length>max||/[\u0000-\u001f<>]/.test(v))throw Error('registry_invalid');return v.trim()};
 if(normalizeCnpj(str('cnpj',32))!==cnpj||!validCnpj(cnpj))throw Error('registry_invalid');const legalName=str('razao_social');if(!legalName)throw Error('registry_invalid');
 const state=str('uf',2),postalCode=str('cep',9).replace(/\D/g,''),code=String(b.codigo_municipio_ibge??'');
 if(state&&!/^[A-Z]{2}$/.test(state)||postalCode&&!/^\d{8}$/.test(postalCode)||code&&!/^\d{7}$/.test(code))throw Error('registry_invalid');
 return {cnpj,legalName,street:[str('descricao_tipo_de_logradouro',30),str('logradouro')].filter(Boolean).join(' ').slice(0,120),number:str('numero'),complement:str('complemento',60),district:str('bairro'),city:str('municipio'),state,postalCode,municipalityCode:code};
}
