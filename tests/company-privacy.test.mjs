import {test} from 'node:test';import assert from 'node:assert/strict';
import {maskCnpj,maskFiscal} from '../lib/companies/privacy.ts';
test('mask shows the branch only and handles empty or malformed identifiers safely',()=>{
 assert.equal(maskCnpj('11222333000181'),'**.***.***/0001-**');assert.equal(maskCnpj('12ABC34501DE35'),'**.***.***/01DE-**');assert.equal(maskCnpj(null),null);assert.equal(maskCnpj('invalid'),'CNPJ oculto');
});
test('redacted fiscal response does not contain original address or state registration and does not mutate its source',()=>{
 const raw={legalName:'Private Legal Name',stateRegistration:'110042490114',street:'Private Street',number:'765',complement:'Private Suite',district:'Private District',city:'Private City',postalCode:'01001000',state:'SP',taxRegime:'1',homologationSeries:'1'};
 const selected=maskFiscal(raw);for(const key of ['legalName','stateRegistration','street','number','complement','district','city','postalCode'])assert.notEqual(selected[key],raw[key]);
 assert.equal(selected.state,'SP');assert.equal(selected.taxRegime,'1');assert.equal(raw.street,'Private Street');assert.ok(!JSON.stringify(selected).includes('Private'));
});
