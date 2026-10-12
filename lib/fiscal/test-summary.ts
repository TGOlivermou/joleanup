export const XML_MAX_BYTES=512*1024;
export type TestSummaryInput={key:string;issuerCnpj:string;environment:string;protocolEnvironment:string;protocolKey:string;model:string;number:string;series:string;issuedAt:string;total:string;protocol:string;status:string;signaturePresent:boolean;sourceHash:string};
export function validateTestSummary(value:unknown,companyCnpj:string|null){
 if(!companyCnpj)throw Error('company_cnpj_required');
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_summary');const b=value as Record<string,unknown>;
 const fields=['companyId','key','issuerCnpj','environment','protocolEnvironment','protocolKey','model','number','series','issuedAt','total','protocol','status','signaturePresent','sourceHash'];
 if(Object.keys(b).some(k=>!fields.includes(k)))throw Error('invalid_summary');
 if(b.environment!=='2'||b.protocolEnvironment!=='2')throw Error('production_xml_not_allowed');if(b.model!=='55')throw Error('model_not_supported');
 if(typeof b.key!=='string'||!/^[A-Z0-9]{43}\d$/.test(b.key)||b.protocolKey!==b.key)throw Error('invalid_access_key');
 if(typeof b.issuerCnpj!=='string'||b.issuerCnpj!==companyCnpj||b.key.slice(6,20)!==companyCnpj)throw Error('issuer_mismatch');
 if(typeof b.number!=='string'||!/^\d{1,9}$/.test(b.number)||Number(b.number)<1||typeof b.series!=='string'||!/^\d{1,3}$/.test(b.series))throw Error('invalid_number');
 if(b.key.slice(20,22)!=='55'||b.key.slice(22,25)!==b.series.padStart(3,'0')||b.key.slice(25,34)!==b.number.padStart(9,'0'))throw Error('invalid_access_key');
 if(typeof b.issuedAt!=='string'||b.issuedAt.length>35||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(b.issuedAt)||!Number.isFinite(Date.parse(b.issuedAt)))throw Error('invalid_issue_date');
 const year=Number(b.issuedAt.slice(0,4)),month=Number(b.issuedAt.slice(5,7)),day=Number(b.issuedAt.slice(8,10));if(year<2006||month<1||month>12||day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate()||b.key.slice(2,6)!==b.issuedAt.slice(2,4)+b.issuedAt.slice(5,7))throw Error('invalid_issue_date');
 if(typeof b.total!=='string'||!/^\d{1,13}\.\d{2}$/.test(b.total))throw Error('invalid_total');const amount=BigInt(b.total.replace('.',''));if(amount>BigInt(Number.MAX_SAFE_INTEGER))throw Error('invalid_total');
 if(b.status!=='100'||typeof b.protocol!=='string'||!/^\d{15}$/.test(b.protocol)||b.signaturePresent!==true)throw Error('protocol_required');
 if(typeof b.sourceHash!=='string'||!/^[a-f0-9]{64}$/.test(b.sourceHash))throw Error('invalid_fingerprint');
 return {key:b.key,number:Number(b.number),series:Number(b.series),issuedAt:b.issuedAt,totalCents:Number(amount),protocolMasked:'***********'+b.protocol.slice(-4),keyMasked:'**************************************'+b.key.slice(-6),sourceHash:b.sourceHash};
}
