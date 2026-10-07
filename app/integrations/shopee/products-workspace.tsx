'use client';
import {useEffect,useState} from 'react';
import ProductsPanel from './products-panel';
import './shopee.css';
export default function ProductsWorkspace(){
 const [shops,setShops]=useState<{shopId:number;shopName:string|null;syncedAt:string|null}[]|null>(null),[error,setError]=useState(false);
 useEffect(()=>{fetch('/api/integrations/shopee/status',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const data=await r.json() as {connections:{shopId:number;shopName:string|null;syncedAt:string|null}[]};setShops(data.connections)}).catch(()=>setError(true))},[]);
 return <div className='shopee-page shopee-erp-catalog'><div className='page-heading'><div><p>PRODUTOS · SHOPEE</p><h1>Ativos Shopee</h1><span>Catálogo importado, organizado e com rascunhos de edição.</span></div><span className='shopee-badge'>Sandbox · Brasil</span></div>{error?<p role='alert'>Não foi possível carregar suas lojas. Atualize a página.</p>:shops===null?<p>Carregando lojas…</p>:shops.length?<ProductsPanel shops={shops} manager/>:<section className='shopee-card'><h2>Conecte sua loja</h2><p>Autorize a loja de teste antes de importar os produtos.</p><a href='/integrations/shopee'>Abrir integração Shopee</a></section>}</div>
}
