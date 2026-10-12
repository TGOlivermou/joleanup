export const LOGO_MAX_BYTES=200*1024;
const signature=[137,80,78,71,13,10,26,10];
function crc(bytes:Uint8Array){let value=0xffffffff;for(const byte of bytes){value^=byte;for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0)}return (value^0xffffffff)>>>0}
/** Accept a bounded, static canvas PNG only. No SVG, animation or ancillary payloads. */
export function validateLogo(bytes:Uint8Array){
 if(bytes.length<57||bytes.length>LOGO_MAX_BYTES||signature.some((v,i)=>bytes[i]!==v))throw Error('invalid_logo');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let offset=8,header=false,data=false,ended=false;
 while(offset<bytes.length){
  if(offset+12>bytes.length)throw Error('invalid_logo');const length=view.getUint32(offset),end=offset+12+length;
  if(end>bytes.length)throw Error('invalid_logo');const type=String.fromCharCode(...bytes.slice(offset+4,offset+8));
  if(!['IHDR','IDAT','IEND','sRGB','gAMA','pHYs'].includes(type)||crc(bytes.subarray(offset+4,end-4))!==view.getUint32(end-4))throw Error('invalid_logo');
  if((type==='sRGB'&&length!==1)||(type==='gAMA'&&length!==4)||(type==='pHYs'&&length!==9))throw Error('invalid_logo');
  if(type==='IHDR'){
   if(header||offset!==8||length!==13||view.getUint32(offset+8)!==256||view.getUint32(offset+12)!==256||bytes[offset+16]!==8||![2,6].includes(bytes[offset+17])||bytes[offset+18]!==0||bytes[offset+19]!==0||bytes[offset+20]!==0)throw Error('invalid_logo');header=true;
  }else if(!header)throw Error('invalid_logo');
  if(type==='IDAT'){if(ended||length===0)throw Error('invalid_logo');data=true}
  if(type==='IEND'){if(length!==0||!data||end!==bytes.length)throw Error('invalid_logo');ended=true}
  offset=end;
 }
 if(!header||!data||!ended)throw Error('invalid_logo');
}
export async function validateLogoContent(bytes:Uint8Array){
 validateLogo(bytes);const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parts:Uint8Array[]=[];let offset=8,total=0;
 while(offset<bytes.length){const length=view.getUint32(offset);if(String.fromCharCode(...bytes.slice(offset+4,offset+8))==='IDAT'){const part=bytes.subarray(offset+8,offset+8+length);parts.push(part);total+=part.length}offset+=length+12}
 const packed=new Uint8Array(total);offset=0;for(const p of parts){packed.set(p,offset);offset+=p.length}
 const stride=1+256*(bytes[25]===6?4:3),expected=256*stride,reader=new Blob([packed.buffer]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();let received=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;if(received+value.length>expected)throw Error();for(let i=0;i<value.length;i++)if((received+i)%stride===0&&value[i]>4)throw Error();received+=value.length}if(received!==expected)throw Error()}
 catch{await reader.cancel().catch(()=>{});throw Error('invalid_logo')}finally{reader.releaseLock()}
}
export async function readLogo(request:Request){
 if(request.headers.get('content-type')?.toLowerCase()!=='image/png')throw Error('invalid_logo');
 const size=request.headers.get('content-length');if(size&&Number(size)>LOGO_MAX_BYTES)throw Error('logo_too_large');
 const reader=request.body?.getReader();if(!reader)throw Error('invalid_logo');const chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>LOGO_MAX_BYTES){await reader.cancel();throw Error('logo_too_large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}await validateLogoContent(bytes);return bytes;
}
export const logoUrl=(companyId:string,version:string|null|undefined)=>version?`/api/companies/${encodeURIComponent(companyId)}/logo?v=${encodeURIComponent(version)}`:null;
