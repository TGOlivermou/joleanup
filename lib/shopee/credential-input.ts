export function validPartnerKey(value:unknown):value is string {
 return typeof value==='string'&&value.length>=16&&value.length<=256&&/^[\x21-\x7e]+$/.test(value);
}
export async function readCredentialBody(request:Request):Promise<unknown>{
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('invalid_body');
 const reader=request.body?.getReader();if(!reader)throw Error('invalid_body');
 const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error('body_too_large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return JSON.parse(new TextDecoder().decode(bytes));
}
