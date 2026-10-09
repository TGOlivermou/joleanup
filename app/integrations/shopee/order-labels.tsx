'use client';
import {useState} from 'react';
export type ShippingDocument={packageNumber:string;documentType:string|null;status:string;updatedAt:string;downloadedAt:string|null;printedAt:string|null};
const documentLabels:Record<string,string>={NEW:'A preparar',PROCESSING:'Em preparação',READY:'Pronta para baixar',FAILED:'Falha na preparação'};
type LabelReply={status?:string;error?:string;diagnostic?:{stage?:string;reason?:string;api?:{upstreamError?:string;reason?:string;httpStatus?:number;requestId?:string|null;attempts?:number}}};
function explanation(d:LabelReply){
 const code=d.diagnostic?.reason||d.diagnostic?.api?.reason||d.diagnostic?.api?.upstreamError||d.error||'';
 if(code==='request_timeout'&&d.diagnostic?.stage==='document_parameters')return 'A consulta dos formatos da etiqueta não respondeu após duas tentativas automáticas. Nenhuma criação de etiqueta foi enviada nesta tentativa. Aguarde e tente mais tarde.';
 if(code==='common.batch_api_all_failed')return 'A Shopee rejeitou a criação da etiqueta deste pacote. O erro geral do lote não informa, sozinho, a causa. Seus registros continuam salvos.';
 const known:Record<string,string>={document_task_missing:'A Shopee não disponibilizou a tarefa deste documento. Clique em Preparar etiqueta novamente; nenhum registro de impressão foi alterado.',package_not_printable:'A Shopee ainda não liberou a impressão deste pacote. Confira a organização do envio e as pendências do pedido no Seller Center.',logistics_permission:'A Shopee não liberou esta operação. Confira as permissões de logística do aplicativo.',sandbox_not_supported:'Esta operação não está disponível para este cenário no Sandbox da Shopee.',channel_not_supported:'O canal logístico deste pacote não aceita este tipo de etiqueta.',logistics_parameters:'A Shopee rejeitou os parâmetros da solicitação. A etiqueta não foi gerada.',label_busy:'Já existe uma operação para este pedido. Aguarde alguns segundos.',tracking_not_ready:'O rastreamento ainda não está disponível. Organize o envio no Seller Center da Shopee e consulte novamente.',order_not_ready:'Este pedido ainda não está pronto para gerar etiqueta na Shopee.',document_type_not_supported:'A Shopee não oferece um formato de etiqueta compatível para este pacote.',document_processing:'A Shopee ainda está preparando o PDF. Consulte novamente em alguns segundos.',document_failed:'A Shopee não conseguiu gerar a etiqueta. Tente prepará-la novamente.',download_required:'Baixe a etiqueta oficial antes de confirmar a impressão.',prepare_required:'Prepare a etiqueta antes de consultar ou baixar.',refresh_busy:'A conexão está sendo renovada. Aguarde alguns segundos.',token_refresh_failed:'Confira a conexão com a Shopee no menu Marketplaces.',server_configuration_pending:'Confira a configuração da integração Shopee.',package_not_found:'Os pacotes deste pedido mudaram. Atualize a lista e consulte a Shopee novamente.'};
 if(known[code])return known[code];
 if(/permission|access_denied|not_authorized|error_auth/.test(code))return 'A Shopee não liberou esta operação para a conexão atual. Confira as permissões de logística do aplicativo.';
 if(/tracking/.test(code))return 'A Shopee ainda não disponibilizou o rastreamento deste pacote. Confira a organização do envio no Seller Center.';
 return 'A Shopee não confirmou esta operação. Seus pedidos e registros de impressão continuam salvos.';
}
export default function OrderLabels({shopId,orderSn,status,documents,disabled,onChanged}:{shopId:number;orderSn:string;status:string;documents:ShippingDocument[];disabled:boolean;onChanged:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[diagnostic,setDiagnostic]=useState(''),[confirm,setConfirm]=useState<string|null>(null);
 async function act(action:string,packageNumber?:string){
  if(busy||disabled)return;setBusy(true);setMessage(action==='prepare'?'Consultando os parâmetros na Shopee… Se houver demora, faremos uma nova tentativa automática. Aguarde até cerca de um minuto.':'Consultando a Shopee…');setDiagnostic('');
  try{
   const r=await fetch('/api/integrations/shopee/labels',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shopId,orderSn,action,...(packageNumber!==undefined?{packageNumber}:{})})});
   if(action==='download'&&r.ok&&r.headers.get('content-type')?.includes('application/pdf')){
    const blob=await r.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`shopee-${orderSn}${packageNumber?'-'+packageNumber:''}.pdf`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);setMessage('PDF oficial baixado. Abra o arquivo para imprimir e depois confirme abaixo.');
   }else{
    const d=await r.json() as LabelReply;if(!r.ok){setMessage(explanation(d));const code=d.diagnostic?.reason||d.diagnostic?.api?.reason||d.diagnostic?.api?.upstreamError||d.diagnostic?.api?.reason||d.error;setDiagnostic([d.diagnostic?.stage,code,d.diagnostic?.api?.httpStatus?'HTTP '+d.diagnostic.api.httpStatus:null,d.diagnostic?.api?.requestId?'Solicitação '+d.diagnostic.api.requestId:null,d.diagnostic?.api?.attempts?d.diagnostic.api.attempts+' tentativa(s)':null].filter(Boolean).join(' · '));try{await onChanged()}catch{}return}
    setMessage(action==='confirm'?'Impressão confirmada. O pedido aparecerá em Impressos quando todos os pacotes estiverem confirmados.':d.status==='READY'?'Etiqueta pronta. Você já pode baixar o PDF.':d.status==='FAILED'?'A Shopee não conseguiu preparar a etiqueta. Tente novamente.':'Etiqueta em preparação. Consulte novamente em alguns segundos.');setConfirm(null);
   }
   try{await onChanged()}catch{setMessage(previous=>previous+' Atualize a lista para conferir os registros salvos.')}
  }catch{setMessage('Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.')}finally{setBusy(false)}
 }
 const canPrepare=['READY_TO_SHIP','PROCESSED','SHIPPED','TO_CONFIRM_RECEIVE','COMPLETED'].includes(status);
 return <section className='order-labels' aria-label={`Etiquetas do pedido ${orderSn}`}><div className='order-labels-heading'><strong>Etiqueta oficial</strong>{!documents.length&&<button className='shopee-button secondary' disabled={busy||disabled||!canPrepare} onClick={()=>act('prepare')}>{busy?'Consultando…':'Preparar etiqueta'}</button>}</div>
 {!canPrepare&&!documents.length&&<p className='shopee-help'>Disponível quando o pedido estiver pronto para envio na Shopee.</p>}
 {documents.map((d,index)=><div className='order-label-row' key={d.packageNumber}><div><strong>Pacote {index+1}</strong>{d.packageNumber&&<small>{d.packageNumber}</small>}<span>{d.printedAt?'Impressão confirmada':documentLabels[d.status]||'A consultar'}{d.documentType=== 'THERMAL_AIR_WAYBILL'?' · Térmica':d.documentType==='NORMAL_AIR_WAYBILL'?' · Normal':''}</span>{d.printedAt&&<small>{new Date(d.printedAt).toLocaleString('pt-BR')}</small>}</div><div className='order-label-actions'>
 {(d.status==='NEW'||d.status==='FAILED')&&<button className='shopee-button secondary' disabled={busy||disabled} onClick={()=>act('prepare',d.packageNumber)}>Preparar etiqueta</button>}
 {d.documentType&&<button className='shopee-button secondary' disabled={busy||disabled} onClick={()=>act('check',d.packageNumber)}>Consultar etiqueta</button>}
 {d.status==='READY'&&<button className='shopee-button primary' disabled={busy||disabled} onClick={()=>act('download',d.packageNumber)}>Baixar PDF{d.printedAt?' novamente':''}</button>}
 {d.status==='READY'&&d.downloadedAt&&!d.printedAt&&<button className='shopee-button secondary' disabled={busy||disabled} onClick={()=>setConfirm(d.packageNumber)}>Confirmar impressão</button>}
 </div>{confirm===d.packageNumber&&<div className='order-print-confirm'><p>Você já imprimiu a etiqueta deste pacote?</p><button className='shopee-button primary' disabled={busy||disabled} onClick={()=>act('confirm',d.packageNumber)}>Sim, imprimi</button><button className='shopee-button secondary' disabled={busy} onClick={()=>setConfirm(null)}>Cancelar</button></div>}</div>)}
 {message&&<p className='shopee-message' role='status' aria-live='polite'>{message}</p>}{diagnostic&&<details className='order-label-diagnostic'><summary>Detalhe da consulta</summary><span>{diagnostic}</span></details>}
 </section>
}
