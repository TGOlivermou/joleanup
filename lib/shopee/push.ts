const encoder=new TextEncoder();
export const PUSH_STATUSES=new Set(['UNPAID','READY_TO_SHIP','PROCESSED','SHIPPED','COMPLETED','IN_CANCEL','CANCELLED','INVOICE_PENDING','TO_CONFIRM_RECEIVE']);
export async function verifyPush(secret:string,url:string,raw:Uint8Array,authorization:string){
 if(!secret||!/^https:\/\//.test(url)||!/^[a-f0-9]{64}$/i.test(authorization))return false;
 const prefix=encoder.encode(url+'|'),bytes=new Uint8Array(prefix.length+raw.length);bytes.set(prefix);bytes.set(raw,prefix.length);
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const signature=new Uint8Array(authorization.match(/../g)!.map(v=>parseInt(v,16)));
 return crypto.subtle.verify('HMAC',key,signature,bytes);
}
export function selectedPush(raw:Uint8Array,now=Math.floor(Date.now()/1000)){
 const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)) as Record<string,unknown>;
 if(!b||typeof b!=='object'||!Number.isSafeInteger(b.shop_id)||Number(b.shop_id)<=0||!Number.isSafeInteger(b.code))throw Error('invalid_push');
 if(b.code!==3)return {shopId:Number(b.shop_id),code:Number(b.code),order:null};
 const d=b.data as Record<string,unknown>;if(!d||typeof d!=='object'||typeof d.ordersn!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(d.ordersn)||typeof d.status!=='string'||!PUSH_STATUSES.has(d.status))throw Error('invalid_push');
 const eventTime=d.update_time??b.timestamp;
 if(typeof eventTime!=='number'||!Number.isSafeInteger(eventTime)||eventTime<=0||eventTime>now+300||eventTime<now-90*86400)throw Error('invalid_push_time');
 return {shopId:Number(b.shop_id),code:3,order:{orderSn:d.ordersn,status:d.status,eventTime}};
}
export async function pushBody(request:Request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('invalid_body');
 const length=request.headers.get('content-length');if(length&&(!/^\d+$/.test(length)||Number(length)>16384))throw Error('invalid_body');
 const reader=request.body?.getReader();if(!reader)throw Error('invalid_body');const chunks:Uint8Array[]=[];let size=0;let timer:ReturnType<typeof setTimeout>|undefined;
 try{await Promise.race([(async()=>{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384)throw Error('invalid_body');chunks.push(value)}})(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('invalid_body')),5000)})]);const raw=new Uint8Array(size);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length}return raw}finally{if(timer)clearTimeout(timer);await reader.cancel().catch(()=>{})}
}
