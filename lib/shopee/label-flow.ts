export type FlowReply={status?:string;packageNumber?:string};
export async function runLabelFlow(request:(action:string,packageNumber?:string)=>Promise<FlowReply|Blob>,pause:(ms:number)=>Promise<void>,update:(message:string)=>void,packageNumber?:string){
 update('Preparando a etiqueta oficial na Shopee…');const prepared=await request('prepare',packageNumber);if(prepared instanceof Blob)throw Error('invalid_label_reply');
 const selected=packageNumber??prepared.packageNumber;if(typeof selected!=='string'||!/^[A-Za-z0-9_-]{0,128}$/.test(selected))throw Error('invalid_label_reply');
 let status=prepared.status;if(!['READY','PROCESSING'].includes(status||''))throw Error('document_failed');
 for(const delay of [1000,2000,3000,5000,8000]){if(status==='READY')break;update('A Shopee está gerando o PDF. Consultando automaticamente…');await pause(delay);const checked=await request('check',selected);if(checked instanceof Blob)throw Error('invalid_label_reply');status=checked.status;if(status==='FAILED')throw Error('document_failed');if(!['READY','PROCESSING'].includes(status||''))throw Error('invalid_label_reply')}
 if(status!=='READY')throw Error('document_processing');update('Baixando o PDF oficial…');const result=await request('download',selected);if(!(result instanceof Blob)||!result.size||result.size>10*1024*1024)throw Error('invalid_label_reply');return {blob:result,packageNumber:selected};
}
