export function openLabelPrintWindow(){const target=window.open('about:blank','_blank');if(!target)throw Error('print_popup_blocked');target.opener=null;target.document.title='Etiqueta oficial Shopee';target.document.body.textContent='Preparando a etiqueta oficial…';return target}
export async function renderLabelForPrint(target:Window,blob:Blob){
 if(target.closed)throw Error('print_window_closed');const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
 const task=pdfjs.getDocument({data:new Uint8Array(await blob.arrayBuffer())});
 try{const pdf=await task.promise;if(!pdf.numPages||pdf.numPages>10)throw Error('print_document_limit');const doc=target.document;doc.body.replaceChildren();
 const style=doc.createElement('style');style.textContent='body{margin:0;background:#e8e8e8;font-family:Arial}nav{padding:14px;background:white}canvas{display:block;margin:12px auto;background:white;max-width:100%;height:auto}section{break-after:page}section:last-child{break-after:auto}@media print{body{background:white}nav{display:none}canvas{margin:0;max-width:none}}';doc.head.appendChild(style);
 const nav=doc.createElement('nav'),button=doc.createElement('button');button.textContent='Imprimir etiqueta';button.disabled=true;button.onclick=()=>target.print();nav.appendChild(button);nav.appendChild(doc.createTextNode(' Use escala 100%, sem cabeçalhos e sem rodapés. Confirme a impressão no ERP somente depois de imprimir.'));doc.body.appendChild(nav);
 let pixels=0;for(let n=1;n<=pdf.numPages;n++){if(target.closed)throw Error('print_window_closed');const page=await pdf.getPage(n),physical=page.getViewport({scale:1}),viewport=page.getViewport({scale:3});pixels+=Math.ceil(viewport.width)*Math.ceil(viewport.height);if(pixels>60000000||physical.width>1200||physical.height>1600)throw Error('print_document_limit');
 if(n===1){const paper=doc.createElement('style');paper.textContent=`@page{size:${physical.width}pt ${physical.height}pt;margin:0}`;doc.head.appendChild(paper)}
 const section=doc.createElement('section'),canvas=doc.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=physical.width+'pt';canvas.style.height=physical.height+'pt';section.appendChild(canvas);doc.body.appendChild(section);const context=canvas.getContext('2d');if(!context)throw Error('print_render_failed');await page.render({canvas,canvasContext:context,viewport}).promise;page.cleanup()}
 button.disabled=false;target.focus();target.print();
 }finally{await task.destroy()}
}
