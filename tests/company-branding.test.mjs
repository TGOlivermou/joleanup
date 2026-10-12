import {test} from 'node:test';import assert from 'node:assert/strict';import {deflateSync} from 'node:zlib';
import {formatCnpj,validCnpj,normalizeCnpj} from '../lib/companies/cnpj.ts';
import {validateLogo,validateLogoContent,readLogo,LOGO_MAX_BYTES} from '../lib/companies/logo.ts';
test('formats partial, complete and pasted CNPJ values',()=>{
 assert.equal(formatCnpj('1'),'1');assert.equal(formatCnpj('123'),'12.3');assert.equal(formatCnpj('11222333000181'),'11.222.333/0001-81');assert.equal(formatCnpj('12abc34501de35'),'12.ABC.345/01DE-35');assert.equal(normalizeCnpj('11.222.333/0001-81'),'11222333000181');
});
test('checks numeric and official alphanumeric verification digits, rejecting partial and malformed values',()=>{
 assert.equal(validCnpj('11.222.333/0001-81'),true);assert.equal(validCnpj('12.ABC.345/01DE-35'),true);
 for(const value of ['','11222333000180','11111111111111','12ABC34501DE36','1122233300018','11!222333000181','12ABC34501DEAB'])assert.equal(validCnpj(value),false,value);
});
function crc(bytes){let n=0xffffffff;for(const b of bytes){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return (n^0xffffffff)>>>0}
function chunk(type,data){const buffer=Buffer.alloc(data.length+12);buffer.writeUInt32BE(data.length);buffer.write(type,4);data.copy(buffer,8);buffer.writeUInt32BE(crc(buffer.subarray(4,-4)),buffer.length-4);return buffer}
function png(width=256,pixels=Buffer.alloc(256*(1+256*4))){const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(256,4);header[8]=8;header[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))])}
test('accepts a valid static canvas PNG and rejects wrong dimensions, CRC, SVG and extra content',async()=>{
 const good=png();validateLogo(good);await validateLogoContent(good);
 assert.throws(()=>validateLogo(png(512)),/invalid_logo/);assert.throws(()=>validateLogo(Buffer.from('<svg/>')),/invalid_logo/);
 const broken=Buffer.from(good);broken[broken.length-1]^=1;assert.throws(()=>validateLogo(broken),/invalid_logo/);assert.throws(()=>validateLogo(Buffer.concat([good,Buffer.from('trailing')])),/invalid_logo/);
 await assert.rejects(validateLogoContent(png(256,Buffer.alloc(300000))),/invalid_logo/);
 await assert.rejects(validateLogoContent(png(256,Buffer.alloc(10))),/invalid_logo/);
});
test('bounded request reader verifies actual bytes instead of trusting the declared MIME type',async()=>{
 const url='https://example.test/logo';await readLogo(new Request(url,{method:'PUT',headers:{'Content-Type':'image/png'},body:png()}));
 await assert.rejects(readLogo(new Request(url,{method:'PUT',headers:{'Content-Type':'image/png'},body:'<svg/>'})),/invalid_logo/);
 await assert.rejects(readLogo(new Request(url,{method:'PUT',headers:{'Content-Type':'image/png'},body:new Uint8Array(LOGO_MAX_BYTES+1)})),/logo_too_large/);
 await assert.rejects(readLogo(new Request(url,{method:'PUT',headers:{'Content-Type':'image/svg+xml'},body:'<svg/>'})),/invalid_logo/);
});
