import {test} from 'node:test';import assert from 'node:assert/strict';
import {validateTestSummary} from '../lib/fiscal/test-summary.ts';
const cnpj='11222333000181',key='352610'+cnpj+'55'+'001'+'000000123'+'1'+'12345678'+'0';
const fixture=()=>({companyId:'company',key,issuerCnpj:cnpj,environment:'2',protocolEnvironment:'2',protocolKey:key,model:'55',number:'123',series:'1',issuedAt:'2026-10-12T12:00:00-03:00',total:'69.18',protocol:'135260000000001',status:'100',signaturePresent:true,sourceHash:'a'.repeat(64)});
test('selects only masked document metadata from an unverified test summary',()=>{
 const selected=validateTestSummary(fixture(),cnpj);assert.equal(selected.totalCents,6918);assert.equal(selected.number,123);assert.equal(selected.series,1);assert.ok(!selected.keyMasked.includes(cnpj));assert.equal(selected.protocolMasked,'***********0001');assert.equal(selected.key,key);
});
test('rejects production, other issuers, missing protocol and buyer fields',()=>{
 for(const changes of [{environment:'1'},{protocolEnvironment:'1'},{issuerCnpj:'00000000000100'},{protocolKey:'0'.repeat(44)},{status:'204'},{signaturePresent:false},{buyerName:'PRIVATE'},{xml:'<PRIVATE/>'}])assert.throws(()=>validateTestSummary({...fixture(),...changes},cnpj));
 assert.throws(()=>validateTestSummary(fixture(),null),/company_cnpj_required/);
});
test('checks key and selected field consistency, actual calendar dates and bounded amounts',()=>{
 for(const changes of [{model:'65'},{number:'124'},{series:'2'},{issuedAt:'2026-02-31T12:00:00-03:00'},{issuedAt:'2026-09-12T12:00:00-03:00'},{total:'NaN'},{total:'1e10'},{total:'99999999999999.99'},{sourceHash:'private'}])assert.throws(()=>validateTestSummary({...fixture(),...changes},cnpj));
});
