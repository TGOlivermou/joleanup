export const STATES=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const stateCodes:Record<string,string>={AC:'12',AL:'27',AP:'16',AM:'13',BA:'29',CE:'23',DF:'53',ES:'32',GO:'52',MA:'21',MT:'51',MS:'50',MG:'31',PA:'15',PB:'25',PR:'41',PE:'26',PI:'22',RJ:'33',RN:'24',RS:'43',RO:'11',RR:'14',SC:'42',SP:'35',SE:'28',TO:'17'};
export const PROFILE_FIELDS=['legalName','stateRegistration','taxRegime','street','number','complement','district','city','state','municipalityCode','postalCode','homologationSeries'] as const;
export type FiscalProfileInput=Record<typeof PROFILE_FIELDS[number],string>;
function textField(value:unknown,max=120){if(value===undefined||value===null)return '';if(typeof value!=='string'||value.length>max||/[\u0000-\u001f<>]/.test(value))throw Error('invalid_field');return value.trim()}
function object(value:unknown,allowed:string[]){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_body');const body=value as Record<string,unknown>;if(Object.keys(body).some(k=>!allowed.includes(k)))throw Error('unknown_field');return body}
export function profileInput(value:unknown):FiscalProfileInput{
 const body=object(value,['companyId',...PROFILE_FIELDS]),out=Object.fromEntries(PROFILE_FIELDS.map(k=>[k,textField(body[k],k==='complement'?60:120)])) as FiscalProfileInput;
 out.state=out.state.toUpperCase();out.stateRegistration=out.stateRegistration.toUpperCase().replace(/[.\s-]/g,'');out.postalCode=out.postalCode.replace(/[ -]/g,'');
 if(out.state&&!STATES.includes(out.state))throw Error('invalid_state');
 if(out.taxRegime&&!['1','2','3','4'].includes(out.taxRegime))throw Error('invalid_tax_regime');
 if(out.stateRegistration&&!/^(\d{2,14}|ISENTO)$/.test(out.stateRegistration))throw Error('invalid_ie');
 if(out.postalCode&&!/^\d{8}$/.test(out.postalCode))throw Error('invalid_postal_code');
 if(out.municipalityCode&&!/^\d{7}$/.test(out.municipalityCode))throw Error('invalid_municipality');
 if(out.state&&out.municipalityCode&&!out.municipalityCode.startsWith(stateCodes[out.state]))throw Error('municipality_state_mismatch');
 if(out.homologationSeries&&!/^\d{1,3}$/.test(out.homologationSeries))throw Error('invalid_series');
 if(out.homologationSeries)out.homologationSeries=String(Number(out.homologationSeries));
 return out;
}
export function productInput(value:unknown){
 const body=object(value,['companyId','connectionId','itemId','ncm','cest','origin','unit']);
 const ncm=textField(body.ncm,8),cest=textField(body.cest,7),origin=textField(body.origin,1),unit=textField(body.unit,6).toUpperCase();
 if(ncm&&!/^\d{8}$/.test(ncm))throw Error('invalid_ncm');if(cest&&!/^\d{7}$/.test(cest))throw Error('invalid_cest');
 if(origin&&!/^[0-8]$/.test(origin))throw Error('invalid_origin_code');if(unit&&!/^[A-Z][A-Z0-9]{0,5}$/.test(unit))throw Error('invalid_unit');
 if(typeof body.connectionId!=='string'||body.connectionId.length>200||!Number.isSafeInteger(body.itemId)||Number(body.itemId)<=0)throw Error('invalid_product');
 return {connectionId:body.connectionId,itemId:Number(body.itemId),ncm,cest,origin,unit};
}
export function profilePending(profile:Partial<FiscalProfileInput>|null,cnpj:string|null){
 const required:Partial<Record<typeof PROFILE_FIELDS[number],string>>={legalName:'Razão social',stateRegistration:'Inscrição estadual',taxRegime:'Regime tributário',street:'Logradouro',number:'Número',district:'Bairro',city:'Município',state:'UF',municipalityCode:'Código IBGE do município',postalCode:'CEP',homologationSeries:'Série de homologação'};
 const pending=Object.entries(required).filter(([k])=>!profile?.[k as keyof FiscalProfileInput]).map(([,label])=>label!);
 if(!cnpj)pending.unshift('CNPJ no cadastro da empresa');return pending;
}
