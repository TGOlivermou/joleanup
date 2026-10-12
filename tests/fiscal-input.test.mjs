import {test} from 'node:test';import assert from 'node:assert/strict';
import {profileInput,profilePending,productInput} from '../lib/fiscal/input.ts';
test('allows incomplete drafts and reports missing fields without claiming emission readiness',()=>{
 const draft=profileInput({companyId:'c'});assert.equal(draft.legalName,'');assert.ok(profilePending(draft,null).includes('CNPJ no cadastro da empresa'));
 const full=profileInput({legalName:'Empresa Teste',stateRegistration:'110.042.490.114',taxRegime:'1',street:'Rua Teste',number:'10',district:'Centro',city:'São Paulo',state:'sp',municipalityCode:'3550308',postalCode:'01001-000',homologationSeries:'001'});
 assert.equal(full.stateRegistration,'110042490114');assert.equal(full.postalCode,'01001000');assert.equal(full.homologationSeries,'1');assert.deepEqual(profilePending(full,'12345678000100'),[]);
});
test('rejects municipality from another state, malformed fields and unintended secrets',()=>{
 assert.throws(()=>profileInput({state:'RJ',municipalityCode:'3550308'}),/municipality_state_mismatch/);
 for(const body of [{taxRegime:'9'},{homologationSeries:'1000'},{postalCode:'abc'},{legalName:'<script>'},{certificate:'secret'},{password:'secret'},{environment:'production'}])assert.throws(()=>profileInput(body));
});
test('product drafts preserve unknown classification and validate only the allowed base fields',()=>{
 const product={companyId:'c',connectionId:'conn',itemId:123};
 assert.deepEqual(productInput(product),{connectionId:'conn',itemId:123,ncm:'',cest:'',origin:'',unit:''});
 assert.equal(productInput({...product,ncm:'61099000',origin:'0',unit:'un'}).unit,'UN');
 for(const bad of [{ncm:'123'},{cest:'ABC'},{origin:'9'},{unit:'<UN>'},{cfop:'5101'},{accessToken:'secret'},{itemId:0}])assert.throws(()=>productInput({...product,...bad}));
});
