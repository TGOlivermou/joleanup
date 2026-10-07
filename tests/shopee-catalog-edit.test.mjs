import {test} from 'node:test';import assert from 'node:assert/strict';
import {compareModelLabels,validateDraft} from '../lib/shopee/catalog-edit.ts';
test('variants are grouped alphabetically by color and then by clothing size instead of API ID',()=>{
 const labels=['Cor: Vermelho · Tamanho: GG','Cor: Preto · Tamanho: GG','Cor: Preto · Tamanho: M','Cor: Azul · Tamanho: P','Cor: Preto · Tamanho: P','Cor: Preto · Tamanho: PP','Cor: Preto · Tamanho: G'];
 const result=labels.map((label,i)=>({label,modelId:100+i})).sort(compareModelLabels).map(x=>x.label);
 assert.deepEqual(result,['Cor: Azul · Tamanho: P','Cor: Preto · Tamanho: PP','Cor: Preto · Tamanho: P','Cor: Preto · Tamanho: M','Cor: Preto · Tamanho: G','Cor: Preto · Tamanho: GG','Cor: Vermelho · Tamanho: GG']);
});
test('numeric sizes and reversed tier labels retain deterministic order',()=>{
 const rows=[{label:'Tamanho: 40 · Cor: Preto',modelId:2},{label:'Tamanho: 38 · Cor: Preto',modelId:1},{label:'Tamanho: 40 · Cor: Azul',modelId:3}];
 assert.deepEqual(rows.sort(compareModelLabels).map(x=>x.modelId),[3,1,2]);
});
test('draft validation accepts zero values and rejects invalid money, quantities, names and base variant stock',()=>{
 assert.deepEqual(validateDraft({sku:'SKU',price:0,stock:0},true,true),{name:null,sku:'SKU',price:0,stock:0});
 assert.deepEqual(validateDraft({name:' Regata ',sku:'SKU',price:null,stock:null},false,true),{name:'Regata',sku:'SKU',price:null,stock:null});
 for(const values of [{sku:'SKU',price:-1,stock:0},{sku:'SKU',price:1.123,stock:0},{sku:'SKU',price:1,stock:0.5},{sku:'SKU',price:Infinity,stock:0},{sku:'bad\nSKU',price:1,stock:0},{sku:'SKU',price:'1',stock:0}])assert.throws(()=>validateDraft(values,true,true));
 assert.throws(()=>validateDraft({name:'',sku:'SKU',price:null,stock:null},false,false));
 assert.throws(()=>validateDraft({name:'Regata',sku:'SKU',price:10,stock:1},false,true));
});
