"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Box, ChevronDown, ChevronRight, CircleDollarSign, ClipboardList, FileText, Gauge, LayoutDashboard, Menu, PackageSearch, Palette, PlugZap, Search, Settings, ShoppingBag, Tags, Truck, WandSparkles } from "lucide-react";

const nav = [
  { label: "Tela inicial", icon: LayoutDashboard }, { label: "Todos os pedidos", icon: ShoppingBag },
  { label: "Produtos", icon: Box, trail: true }, { label: "Estoque", icon: PackageSearch },
  { label: "Notas fiscais", icon: FileText }, { label: "Financeiro", icon: CircleDollarSign },
  { label: "Análises", icon: Gauge, trail: true },
];
const themes = { pink:{name:"Jolean Pink",accent:"#ff2e9d",accentSoft:"#43203d"}, ocean:{name:"Oceano",accent:"#27c7d4",accentSoft:"#173c46"}, emerald:{name:"Esmeralda",accent:"#32d583",accentSoft:"#193c36"} };

export default function Home() {
  const [active,setActive]=useState("Tela inicial"); const [theme,setTheme]=useState<keyof typeof themes>("pink"); const [sidebar,setSidebar]=useState(false);
  const palette=useMemo(()=>themes[theme],[theme]);
  useEffect(()=>{
    const context=(document as Document & {modelContext?:{registerTool:(tool:unknown,options?:{signal?:AbortSignal})=>void|Promise<void>}}).modelContext;
    if(!context?.registerTool)return; const lifecycle=new AbortController();
    void Promise.resolve(context.registerTool({name:"set_color_palette",title:"Escolher paleta",description:"Altera a paleta visual do ambiente JoleanUP para uma opção disponível.",inputSchema:{type:"object",properties:{palette:{type:"string",enum:["pink","ocean","emerald"]}},required:["palette"],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute:(input:unknown)=>{const value=(input as {palette?:string}).palette;if(value!=="pink"&&value!=="ocean"&&value!=="emerald")throw new Error("Paleta inválida");setTheme(value);return{palette:value,name:themes[value].name}}},{signal:lifecycle.signal})).catch(()=>{});
    return()=>lifecycle.abort();
  },[]);
  return <main className="app-shell" style={{"--brand":palette.accent,"--brand-soft":palette.accentSoft} as React.CSSProperties}>
    <aside className={`sidebar ${sidebar?"open":""}`}>
      <div className="brand-lockup" aria-label="JoleanUP"><span className="brand-mark">↗</span><span>Jolean<span>UP</span></span></div>
      <button className="company-card"><span className="company-avatar">JF</span><span><strong>Jolean Modas</strong><small>Empresa principal</small></span><ChevronDown size={16}/></button>
      <div className="channel-pill"><span className="status-dot"/> Shopee <button>trocar canal</button></div>
      <nav aria-label="Navegação principal">{nav.map(({label,icon:Icon,trail})=><button key={label} className={active===label?"active":""} onClick={()=>setActive(label)}><Icon size={18}/><span>{label}</span>{trail&&<ChevronRight className="trail" size={16}/>}</button>)}</nav>
      <p className="nav-label">Ferramentas</p><button className="copy-tool"><ClipboardList size={18}/> Copiar anúncios</button><button className="plain-tool"><Tags size={18}/> Etiquetas 10 × 15</button><button className="plain-tool"><PlugZap size={18}/> Integrações</button><button className="plain-tool"><Settings size={18}/> Configurações</button>
      <div className="sidebar-footer"><WandSparkles size={17}/><span>Ambiente personalizado<br/><small>{palette.name}</small></span></div>
    </aside>
    <section className="workspace">
      <header className="topbar"><button className="mobile-menu" onClick={()=>setSidebar(!sidebar)} aria-label="Abrir menu"><Menu/></button><button className="integration"><PlugZap size={17}/> Integrações <ChevronDown size={16}/></button><div className="top-actions"><label className="search"><Search size={17}/><input aria-label="Buscar" placeholder="Buscar pedido, SKU ou cliente"/></label><button className="icon-btn" aria-label="Notificações"><Bell size={20}/><span>2</span></button><button className="tenant-brand"><span className="tenant-logo">JM</span><span><strong>Jolean Modas</strong><small>Sua marca</small></span></button></div></header>
      <div className="content"><div className="page-heading"><div><p>QUINTA-FEIRA, 10 DE SETEMBRO</p><h1>Boa tarde, Thiago</h1><span>O essencial da sua operação em um só lugar.</span></div><button className="sync"><span className="status-dot"/> Sincronizado agora</button></div>
        <section className="metrics" aria-label="Resumo do dia"><Metric label="Vendas hoje" value="R$ 1.240" note="+12% vs. ontem" tone="good"/><Metric label="Pedidos abertos" value="8" note="4 para enviar"/><Metric label="NFs emitidas" value="34" note="mês atual"/><Metric label="Estoque baixo" value="3" note="precisam de atenção" tone="warn"/></section>
        <div className="main-grid"><section className="panel tasks-panel"><div className="panel-title"><div><h2>Tarefas de hoje</h2><p>Prioridades organizadas por prazo</p></div><button>Ver pedidos <ChevronRight size={16}/></button></div><div className="task-list"><Task icon={Truck} count="4" title="Pedidos para enviar" text="O primeiro vence em 3h 24min" status="Agora"/><Task icon={FileText} count="2" title="Notas pendentes" text="Documentos prontos para emissão" status="Fiscal"/><Task icon={PackageSearch} count="3" title="Estoque baixo" text="Reposição recomendada para hoje" status="Estoque"/></div></section>
          <aside className="panel performance"><div className="panel-title"><div><h2>Desempenho</h2><p>Últimos 7 dias</p></div><button>Detalhes</button></div><strong>R$ 8.730</strong><span className="up">+8,4% no período</span><div className="bars" aria-label="Gráfico de vendas"><i/><i/><i/><i/><i/><i/><i/></div><div className="legend"><span><b/> Vendas</span><small>melhor dia: sábado</small></div></aside></div>
        <section className="panel orders"><div className="panel-title"><div><h2>Pedidos recentes</h2><p>Acompanhe os próximos envios</p></div><button>Ver todos <ChevronRight size={16}/></button></div><div className="order-row header"><span>Pedido</span><span>Cliente</span><span>Valor</span><span>Prazo</span><span>Status</span></div><Order id="#28603010" customer="Mariana S." price="R$ 99,90" deadline="Hoje, 17:40" status="Para enviar"/><Order id="#28602984" customer="Beatriz A." price="R$ 191,80" deadline="Amanhã" status="Etiqueta pronta"/></section>
      </div>
    </section>
    <div className="theme-dock" aria-label="Escolher paleta"><Palette size={17}/>{(Object.keys(themes) as (keyof typeof themes)[]).map(k=><button key={k} aria-label={themes[k].name} className={theme===k?"selected":""} style={{background:themes[k].accent}} onClick={()=>setTheme(k)}/>)}</div>
  </main>;
}
function Metric({label,value,note,tone=""}:{label:string,value:string,note:string,tone?:string}){return <article className="metric"><p>{label}</p><strong>{value}</strong><span className={tone}>{note}</span></article>}
function Task({icon:Icon,count,title,text,status}:{icon:typeof Truck,count:string,title:string,text:string,status:string}){return <article className="task"><span className="task-icon"><Icon size={19}/></span><strong>{count}</strong><div><h3>{title}</h3><p>{text}</p></div><span className="task-status">{status}</span><ChevronRight size={18}/></article>}
function Order({id,customer,price,deadline,status}:{id:string,customer:string,price:string,deadline:string,status:string}){return <div className="order-row"><strong>{id}</strong><span>{customer}</span><span>{price}</span><span>{deadline}</span><span className="order-status">{status}</span></div>}
