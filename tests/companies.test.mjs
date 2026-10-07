import {test} from 'node:test';import assert from 'node:assert/strict';
import {companyInput} from '../lib/companies/input.ts';
test('company input normalizes optional CNPJ, name and activity without retaining unrelated fields',()=>{
 assert.deepEqual(companyInput({name:' Lean Modas ',activity:'ecommerce',cnpj:'11.222.333/0001-81',secret:'discard'}),{name:'Lean Modas',activity:'ecommerce',cnpj:'11222333000181'});
 assert.deepEqual(companyInput({name:'Lean',activity:'servicos',cnpj:''}),{name:'Lean',activity:'servicos',cnpj:null});
});
test('invalid CNPJ, repeated digits and incompatible company fields are rejected',()=>{
 for(const cnpj of ['11.222.333/0001-82','00000000000000','1122233300018','11222333000181secret',{}])assert.throws(()=>companyInput({name:'Lean',activity:'ecommerce',cnpj}));
 for(const body of [{name:'',activity:'ecommerce'},{name:'Lean',activity:'admin'},{name:'Lean\nModas',activity:'ecommerce'},{name:'a'.repeat(121),activity:'both'}])assert.throws(()=>companyInput(body));
});
