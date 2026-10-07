import {test} from 'node:test';import assert from 'node:assert/strict';
import {modelDetails} from '../lib/shopee/models.ts';
const fixture=()=>({response:{tier_variation:[{name:'Cor',option_list:[{option:'Preto'},{option:'Branco'}]},{name:'Tamanho',option_list:[{option:'M'},{option:'G'}]}],model:[{model_id:10,model_sku:'PRETO-G',tier_index:[0,1],model_status:'NORMAL',price_info:[{currency:'BRL',current_price:0}],stock_info_v2:{summary_info:{total_available_stock:0}}},{model_id:11,tier_index:[1,0],price_info:[{currency:'BRL',current_price:62.9}]}]}});
test('tier indices map to the correct color/size and preserve zero prices and stock',()=>{
 const result=modelDetails(fixture());
 assert.deepEqual(result[0],{modelId:10,label:'Cor: Preto · Tamanho: G',sku:'PRETO-G',status:'NORMAL',currency:'BRL',priceMin:0,priceMax:0,availableStock:0});
 assert.equal(result[1].label,'Cor: Branco · Tamanho: M');assert.equal(result[1].availableStock,null);assert.equal(result[1].sku,null);
});
test('unknown values stay null and only selected model fields are returned',()=>{
 const data=fixture();data.response.model[0].access_token='secret';data.response.model[0].buyer={name:'private'};delete data.response.model[0].price_info;
 const model=modelDetails(data)[0];assert.equal(model.priceMin,null);assert.equal(model.currency,null);assert.ok(!JSON.stringify(model).includes('secret'));assert.ok(!JSON.stringify(model).includes('private'));
});
test('malformed and duplicate combinations cannot replace a saved snapshot',()=>{
 for(const modify of [d=>d.response.model[0].tier_index=[9,0],d=>d.response.model[0].tier_index=[0],d=>d.response.model[1].model_id=10,d=>d.response.model[1].tier_index=[0,1],d=>d.response.model[0].model_id=0,d=>d.response.model=[],d=>d.response.tier_variation=[],d=>d.response.model[0].tier_index=[0,-1]]){const data=fixture();modify(data);assert.throws(()=>modelDetails(data))}
 assert.throws(()=>modelDetails({error:'error_permission'}));
});
test('one tier products retain the actual dimension name without inventing color or size',()=>{
 const data={response:{tier_variation:[{name:'Kit',option_list:[{option:'2 peças'}]}],model:[{model_id:1,tier_index:[0]}]}};
 assert.equal(modelDetails(data)[0].label,'Kit: 2 peças');
});
