'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
export default function OrderPhoto({url,name,model}:{url:string|null;name:string;model:string|null}){
 const [broken,setBroken]=useState(false),[preview,setPreview]=useState<{left:number;top:number;width:number}|null>(null),[expanded,setExpanded]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null),id=useId();
 useEffect(()=>{setBroken(false);setPreview(null);setExpanded(false)},[url]);
 useEffect(()=>{if(!preview)return;const close=()=>setPreview(null);window.addEventListener('scroll',close,true);window.addEventListener('resize',close);return()=>{window.removeEventListener('scroll',close,true);window.removeEventListener('resize',close)}},[preview]);
 useEffect(()=>{if(expanded&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[expanded]);
 function show(){if(!button.current||!url||broken)return;const r=button.current.getBoundingClientRect(),width=Math.min(320,window.innerWidth-32),height=Math.min(390,window.innerHeight-32);const left=r.right+16+width<window.innerWidth?r.right+16:Math.max(16,r.left-width-16);setPreview({left,top:Math.max(16,Math.min(r.top,window.innerHeight-height-16)),width})}
 if(!url||broken)return <div className='orders-photo'><span>Sem foto</span></div>;
 return <><button ref={button} className='orders-photo orders-photo-button' aria-label={`Ampliar foto de ${name}`} aria-haspopup='dialog' aria-describedby={preview?id:undefined} onMouseEnter={show} onMouseLeave={()=>setPreview(null)} onFocus={show} onBlur={()=>setPreview(null)} onKeyDown={e=>{if(e.key==='Escape')setPreview(null)}} onClick={()=>{setPreview(null);setExpanded(true)}}><img src={url} alt={name} loading='lazy' referrerPolicy='no-referrer' onError={()=>setBroken(true)}/><span className='orders-photo-zoom' aria-hidden='true'>↗</span></button>
 {preview&&createPortal(<div id={id} role='tooltip' className='orders-image-preview' style={{left:preview.left,top:preview.top,width:preview.width}}><img src={url} alt='' referrerPolicy='no-referrer'/><strong>{name}</strong>{model&&<small>{model}</small>}</div>,document.body)}
 {expanded&&createPortal(<dialog ref={dialog} className='orders-image-dialog' aria-label={`Foto de ${name}`} onClose={()=>{setExpanded(false);button.current?.focus()}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}><button className='orders-image-close' onClick={()=>dialog.current?.close()} aria-label='Fechar foto'>✕</button><img src={url} alt={name} referrerPolicy='no-referrer'/><strong>{name}</strong>{model&&<p>{model}</p>}</dialog>,document.body)}
 </>
}
