'use client';
import {useEffect,useState} from 'react';
type Data={activation:string;callbackUrl:string|null;events:{id:string;shopId:number;orderSn:string;status:string;receivedAt:string;result:string}[]};
const results:Record<string,string>={applied:'Status atualizado',awaiting_import:'Aguardando importação do pedido',older_event:'Evento antigo ignorado',timestamp_conflict:'Aguardando conferência do status'};
export default function PushPanel(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);setError(false);try{const r=await fetch('/api/integrations/shopee/push',{cache:'no-store'});if(!r.ok)throw Error();setData(await r.json() as Data)}catch{setError(true)}finally{setBusy(false)}}
 useEffect(()=>{load()},[]);
 return <section className='panel' style={{padding:24,marginBottom:24}}><h2>Eventos de pedidos · Shopee</h2><p>{data?.activation==='configured'?'Receptor configurado. A primeira chamada da Shopee ainda precisa ser validada.':'Receptor preparado. A ativação externa e o cadastro da Push URL na Shopee ainda estão pendentes.'}</p><p>Esta etapa atualiza o status dos pedidos já importados. Novos pedidos continuam sendo importados em Todos os pedidos.</p>{data?.callbackUrl&&<p>Push URL preparada: <code style={{overflowWrap:'anywhere'}}>{data.callbackUrl}</code></p>}<button disabled={busy} onClick={load}>{busy?'Consultando…':'Atualizar eventos recebidos'}</button>{error&&<p role='alert'>Não foi possível carregar os eventos.</p>}{data&&!data.events.length&&<p>Nenhum evento recebido nesta empresa.</p>}{data?.events.map(e=><div key={e.id} style={{borderBottom:'1px solid var(--border)',padding:'12px 0'}}><strong>{e.orderSn} · {e.status}</strong><p>{results[e.result]||'Recebido'} · {new Date(e.receivedAt).toLocaleString('pt-BR')}</p></div>)}</section>
}
