import {parseCompanyDocument} from './document';
export async function readCompanyPdf(file:File){
 if(file.size>2*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))throw Error('pdf_required');
 const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
 const bytes=new Uint8Array(await file.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('pdf_required');
 const task=pdfjs.getDocument({data:bytes,disableFontFace:true});let pdf;
 try{pdf=await task.promise;if(pdf.numPages>5)throw Error('pdf_pages');let source='';for(let i=1;i<=pdf.numPages;i++){
 const page=await pdf.getPage(i),content=await page.getTextContent();
 const items=content.items.filter((x):x is import('pdfjs-dist/types/src/display/api').TextItem=>'str' in x&&!!x.str.trim());
 source+=items.map(x=>x.str).join('\n')+'\n';
 const labels=['NOME EMPRESARIAL','LOGRADOURO','NÚMERO','COMPLEMENTO','BAIRRO/DISTRITO','MUNICÍPIO','UF','CEP'];
 let mapped='';for(const label of labels){const anchor=items.find(x=>x.str.trim().toUpperCase().replace(/:$/, '')===label);if(!anchor)continue;
 const values=items.filter(x=>x.transform[5]<anchor.transform[5]-2&&x.transform[5]>anchor.transform[5]-28&&Math.abs(x.transform[4]-anchor.transform[4])<8&&!labels.includes(x.str.trim())).sort((a,b)=>b.transform[5]-a.transform[5]);
 if(values[0])mapped+=label+'\n'+values[0].str.trim()+'\n';}
 source=mapped+source;if(source.length>100000)throw Error('pdf_pages');
 }return parseCompanyDocument(source)}finally{await task.destroy()}
}
