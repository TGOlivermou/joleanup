import {test} from 'node:test';import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';import {digest,sign,encryptTokens} from '../lib/shopee/crypto.ts';
test('Shopee HMAC matches independently calculated signature',async()=>assert.equal(await sign('test-key','1246904/api/v2/auth/token/get123'),createHmac('sha256','test-key').update('1246904/api/v2/auth/token/get123').digest('hex')));
test('state hash never stores original state',async()=>{const hash=await digest('random-state');assert.equal(hash.length,64);assert.notEqual(hash,'random-state')});
test('AES-GCM roundtrip and tenant isolation',async()=>{const master='ab'.repeat(32),payload=JSON.parse(await encryptTokens(master,{access_token:'secret'},'owner:sandbox:1'));const key=await crypto.subtle.importKey('raw',new Uint8Array(32).fill(0xab),'AES-GCM',false,['decrypt']);const params={name:'AES-GCM',iv:new Uint8Array(payload.iv),additionalData:new TextEncoder().encode('owner:sandbox:1')};const bytes=await crypto.subtle.decrypt(params,key,new Uint8Array(payload.data));assert.equal(JSON.parse(new TextDecoder().decode(bytes)).access_token,'secret');await assert.rejects(crypto.subtle.decrypt({...params,additionalData:new TextEncoder().encode('other')},key,new Uint8Array(payload.data)));assert.notEqual(await encryptTokens(master,{access_token:'secret'},'owner:sandbox:1'),JSON.stringify(payload))});

import {decryptSecret} from '../lib/shopee/crypto.ts';
import {validPartnerKey,readCredentialBody} from '../lib/shopee/credential-input.ts';
test('saved partner key decrypts only for the bound user and app',async()=>{
 const master='cd'.repeat(32),context='shopee-partner-key:v1:owner:sandbox:1246904',cipher=await encryptTokens(master,'dummy-partner-key-for-test',context);
 assert.equal(await decryptSecret(master,cipher,context),'dummy-partner-key-for-test');
 await assert.rejects(decryptSecret(master,cipher,'shopee-partner-key:v1:other:sandbox:1246904'));
 await assert.rejects(decryptSecret('ef'.repeat(32),cipher,context));
 const changed=JSON.parse(cipher);changed.data[0]^=1;await assert.rejects(decryptSecret(master,JSON.stringify(changed),context));
 assert.ok(!cipher.includes('dummy-partner-key-for-test'));
});
test('credential input rejects pasted whitespace, objects and oversized bodies',async()=>{
 assert.ok(validPartnerKey('dummy-key-for-testing'));
 assert.ok(!validPartnerKey('dummy-key-for-testing '));assert.ok(!validPartnerKey({partnerKey:'test'}));assert.ok(!validPartnerKey('x'.repeat(257)));
 const request=new Request('https://app.test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({partnerKey:'dummy-key-for-testing'})});
 assert.deepEqual(await readCredentialBody(request),{partnerKey:'dummy-key-for-testing'});
 await assert.rejects(readCredentialBody(new Request('https://app.test',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(4097)})));
 await assert.rejects(readCredentialBody(new Request('https://app.test',{method:'POST',body:'{}'})));
});
