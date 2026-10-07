'use client';
import {useEffect,useState} from 'react';
type Model={modelId:number;label:string;sku:string|null;status:string|null;currency:string|null;priceMin:number|null;priceMax:number|null;availableStock:number|null};
type Data={hasModels:boolean;models:Model[];syncedAt:string|null};
export default function ModelsPanel({shopId,itemId,name,hasModels}:{shopId:number;itemId:number;name:string;hasModels:boolean}){
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const endpoint=`/api/integrations/shopee/models?shopId=${shopId}&itemId=${itemId}`;
 async function load(){const r=await fetch(endpoint,{cache:'no-store'});if(!r.ok)throw Error();setData(await r.json() as Data)}
 useEffect(()=>{let cancelled=false;setData(null);setMessage('');fetch(endpoint,{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const result=await r.json() as Data;if(!cancelled)setData(result)}).catch(()=>{if(!cancelled)setMessage('Não foi possível carregar as variações salvas.')});return()=>{cancelled=true}},[endpoint,hasModels]);
 async function sync(){
  if(busy)return;setBusy(true);setMessage('Consultando as variações na Shopee…');
  try{
   const r=await fetch('/api/integrations/shopee/models',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shopId,itemId})});
   const result=await r.json() as {received?:number;error?:string;diagnostic?:{stage?:string;reason?:string;api?:{reason?:string;upstreamError?:string;httpStatus?:number}}};
   if(!r.ok){const errors:Record<string,string>={product_without_variations:'O último cadastro importado indica um produto simples. Adicione variações no Sandbox e atualize o catálogo.',access_token_expired:'O token expirou. Autorize a loja novamente.',sync_busy:'Uma consulta está em andamento. Aguarde alguns segundos.',product_not_imported:'Importe este produto no catálogo antes de consultar as variações.'};const d=result.diagnostic;
    setMessage(errors[result.error||'']||`A consulta falhou${d?.stage?' · '+d.stage:''}${d?.reason?' · '+d.reason:''}${d?.api?.reason?' · '+d.api.reason:''}${d?.api?.upstreamError?' · '+d.api.upstreamError:''}${d?.api?.httpStatus?' · HTTP '+d.api.httpStatus:''}. As variações anteriores continuam salvas.`);return;
   }
   await load();setMessage(`${result.received} variação(ões) consultada(s) e salva(s) no JoleanUP.`);
  }catch{setMessage('Não foi possível confirmar o resultado. Reabra os detalhes para conferir os dados salvos.')}finally{setBusy(false)}
 }
 function price(model:Model){if(!model.currency||model.priceMin===null)return 'Não informado';try{const f=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:model.currency!}).format(value);return model.priceMax!==null&&model.priceMin!==model.priceMax?`${f(model.priceMin)} – ${f(model.priceMax)}`:f(model.priceMin)}catch{return `${model.priceMin} ${model.currency}`}}
 return <div className='shopee-models'><div className='shopee-model-heading'><div><p className='shopee-eyebrow'>VARIAÇÕES DO PRODUTO</p><h3>{name}</h3><p className='shopee-help'>ID {itemId} · Dados por combinação, conforme informados pela Shopee.</p></div>{hasModels&&<button className='shopee-button secondary' disabled={busy||!data} onClick={sync}>{busy?'Consultando…':data?.syncedAt?'Atualizar variações':'Consultar variações'}</button>}</div>
 {!hasModels?<p className='shopee-help'>Este produto foi importado como simples. Para testar cor e tamanho, cadastre as variações no Sandbox e clique em Atualizar catálogo desde o início. Depois, reabra estes detalhes.</p>:<><p className='shopee-message' role='status' aria-live='polite'>{message}</p>{data?.syncedAt&&<p className='shopee-help'>Última consulta: {new Date(data.syncedAt).toLocaleString('pt-BR')}. Preço e estoque representam essa consulta.</p>}{data?.models.length?<div className='shopee-table-wrap'><table className='shopee-product-table'><thead><tr><th>Combinação / ID</th><th>SKU</th><th>Preço</th><th>Estoque disponível</th><th>Situação</th></tr></thead><tbody>{data.models.map(model=><tr key={model.modelId}><td><strong>{model.label}</strong><small>{model.modelId}</small></td><td>{model.sku||'—'}</td><td>{price(model)}</td><td>{model.availableStock??'Não informado'}</td><td>{model.status||'Não informada'}</td></tr>)}</tbody></table></div>:<p className='shopee-help'>As variações ainda não foram consultadas neste servidor.</p>}</>}
 </div>
}
