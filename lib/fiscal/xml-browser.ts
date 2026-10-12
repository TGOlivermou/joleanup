import {XML_MAX_BYTES,type TestSummaryInput} from './test-summary';
const NS='http://www.portalfiscal.inf.br/nfe',DS='http://www.w3.org/2000/09/xmldsig#';
function single(parent:Element,name:string,namespace=NS){const found=Array.from(parent.children).filter(e=>e.localName===name&&e.namespaceURI===namespace);if(found.length!==1)throw Error('xml_fields_missing');return found[0]}
const text=(parent:Element,name:string)=>single(parent,name).textContent?.trim()||'';
export async function summarizeTestXml(file:File):Promise<TestSummaryInput>{
 if(file.size>XML_MAX_BYTES)throw Error('xml_too_large');const bytes=await file.arrayBuffer();let xml:string;
 try{xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw Error('xml_encoding_not_supported')}
 if(/<!\s*(DOCTYPE|ENTITY)|<\?xml-stylesheet/i.test(xml))throw Error('xml_unsafe_content');
 const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.getElementsByTagNameNS('*','parsererror').length||doc.doctype)throw Error('invalid_xml');
 const root=doc.documentElement;if(root.localName!=='nfeProc'||root.namespaceURI!==NS||root.getAttribute('versao')!=='4.00'||doc.getElementsByTagName('*').length>30000)throw Error('processed_xml_required');
 const nfe=single(root,'NFe'),info=single(nfe,'infNFe'),ide=single(info,'ide'),emit=single(info,'emit'),total=single(single(info,'total'),'ICMSTot'),protocol=single(single(root,'protNFe'),'infProt');
 const signature=single(nfe,'Signature',DS),signatureValue=single(signature,'SignatureValue',DS).textContent?.trim()||'';
 const key=(info.getAttribute('Id')||'').replace(/^NFe/,'');
 const sourceHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 return {key,issuerCnpj:text(emit,'CNPJ').toUpperCase(),environment:text(ide,'tpAmb'),protocolEnvironment:text(protocol,'tpAmb'),protocolKey:text(protocol,'chNFe'),model:text(ide,'mod'),number:text(ide,'nNF'),series:text(ide,'serie'),issuedAt:text(ide,'dhEmi'),total:text(total,'vNF'),protocol:text(protocol,'nProt'),status:text(protocol,'cStat'),signaturePresent:/^[A-Za-z0-9+/=\s]{32,8192}$/.test(signatureValue),sourceHash};
}
