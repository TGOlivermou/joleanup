const encoder = new TextEncoder();
export async function digest(value: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), b => b.toString(16).padStart(2, '0')).join('');
}
export async function sign(secret: string, value: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(value))), b=>b.toString(16).padStart(2,'0')).join('');
}
export async function encryptTokens(master: string, value: unknown, context: string) {
  if (!/^[a-f0-9]{64}$/i.test(master)) throw new Error('invalid_encryption_key');
  const bytes = new Uint8Array(master.match(/../g)!.map(x=>parseInt(x,16)));
  const key = await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context)},key,encoder.encode(JSON.stringify(value)));
  return JSON.stringify({v:1,iv:Array.from(iv),data:Array.from(new Uint8Array(encrypted))});
}

export async function decryptSecret(master: string, ciphertext: string, context: string): Promise<unknown> {
  if (!/^[a-f0-9]{64}$/i.test(master)) throw new Error('invalid_encryption_key');
  const payload=JSON.parse(ciphertext) as {v:number;iv:number[];data:number[]};
  if(payload.v!==1||!Array.isArray(payload.iv)||payload.iv.length!==12||!Array.isArray(payload.data))throw new Error('invalid_ciphertext');
  const bytes=new Uint8Array(master.match(/../g)!.map(x=>parseInt(x,16)));
  const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(payload.iv),additionalData:encoder.encode(context)},key,new Uint8Array(payload.data));
  return JSON.parse(new TextDecoder().decode(plaintext));
}
