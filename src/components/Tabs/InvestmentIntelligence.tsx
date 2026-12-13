import React,{useEffect,useMemo,useState} from "react";
import { Activity, RefreshCw, FileText, ShieldCheck, Plus, Trash2 } from "lucide-react";
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth,db } from "../../lib/firebase";
import { apiUrl } from "../../lib/apiBase";
import { parseReport, validSymbol, normalizeSymbol, monthlyCdi } from "../../lib/investmentIntelligence.mjs";

type Market="BR"|"US"|"CRYPTO";
type Watch={symbol:string;market:Market;status:"watch"|"review"};
type Quote={symbol:string;market:Market;price:number|null;currency:string;asOf:string|null;source:string;status:string;reason?:string};
type Report=ReturnType<typeof parseReport>;
type SavedReport={id:string;data:Report};
const panel="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4";
const btn="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold disabled:opacity-40";
const field="w-full rounded-xl border border-[var(--border-color)] bg-[var(--section-bg)] px-3 py-2 text-sm";
const money=(v:number,c="BRL")=>v.toLocaleString("pt-BR",{style:"currency",currency:c});
const date=(v:string)=>new Date(v).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
const key=(v:{market:string;symbol:string})=>v.market+":"+v.symbol;
const cadences=[["Diário","19h"],["Semanal","Sexta-feira, 19h"],["Mensal","Último dia, 19h"]];
export default function InvestmentIntelligence({holdings}:{holdings:{code:string;category:string}[]}){
  const [user]=useAuthState(auth);
  const [watch,setWatch]=useState<Watch[]>([]);
  const [reports,setReports]=useState<SavedReport[]>([]);
  const [error,setError]=useState("");
  const [syncError,setSyncError]=useState("");
  const [symbol,setSymbol]=useState("");
  const [market,setMarket]=useState<Market>("BR");
  const [status,setStatus]=useState<Watch["status"]>("watch");
  const [raw,setRaw]=useState("");
  const [quotes,setQuotes]=useState<Record<string,Quote>>({});
  const [loading,setLoading]=useState(false);
  const [quoteError,setQuoteError]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [budget,setBudget]=useState("");
  const [annual,setAnnual]=useState("");
  const [selected,setSelected]=useState("");
  const uid=user?.uid;
  useEffect(()=>{
    setWatch([]);setReports([]);setSelected("");setRaw("");setError("");setSyncError("");
    if(!uid)return;
    const a=onSnapshot(collection(db,"users",uid,"investmentWatchlist"),snap=>{
      setWatch(snap.docs.map(d=>d.data() as Watch).filter(w=>validSymbol(w.symbol,w.market)));
    },()=>setSyncError("Watchlist indisponível. Confira as regras do Firestore no ambiente de teste."));
    const b=onSnapshot(query(collection(db,"users",uid,"investmentReports"),orderBy("asOf","desc"),limit(30)),snap=>{
      const next:SavedReport[]=[];
      for(const d of snap.docs){try{next.push({id:d.id,data:parseReport(d.data())});}catch{/* invalid records excluded */}}
      setReports(next);
    },()=>setSyncError("Histórico indisponível. Confira as regras do Firestore no ambiente de teste."));
    return()=>{a();b();};
  },[uid]);
  const tracked=useMemo(()=>{
    const list=new Map<string,{symbol:string;market:Market;label:string}>();
    for(const h of holdings){const s=normalizeSymbol(h.code);const m:Market=s==="BTC"?"CRYPTO":validSymbol(s,"BR")?"BR":"US";if(validSymbol(s,m))list.set(key({symbol:s,market:m}),{symbol:s,market:m,label:"Posição cadastrada"});}
    for(const w of watch){const k=key(w);list.set(k,{symbol:w.symbol,market:w.market,label:(list.has(k)?"Posição · ":"")+(w.status==="review"?"Revisar tese":"Monitorar")});}
    return Array.from(list.values());
  },[holdings,watch]);
  const querySymbols=tracked.map(key).join(",");
  useEffect(()=>{
    let stopped=false;let busy=false;let controller:AbortController|undefined;
    setQuotes({});setQuoteError("");setLoading(false);
    if(!querySymbols)return;
    const load=async()=>{
      if(busy||stopped)return;busy=true;controller=new AbortController();setLoading(true);
      try{
        const all=querySymbols.split(",");const out:Record<string,Quote>={};
        for(let i=0;i<all.length;i+=20){
          const response=await fetch(apiUrl("/api/investment-intelligence/quotes?symbols="+encodeURIComponent(all.slice(i,i+20).join(","))),{signal:controller.signal});
          if(!response.ok)throw new Error("Falha no provedor");
          const data=await response.json();
          for(const q of data.quotes||[])out[key(q)]=q;
        }
        if(!stopped){setQuotes(out);setQuoteError("");}
      }catch{if(!stopped){setQuoteError("Atualização indisponível; preços anteriores, se houver, permanecem identificados pela data.");}}
      finally{busy=false;if(!stopped)setLoading(false);}
    };
    load();const timer=setInterval(load,60000);return()=>{stopped=true;controller?.abort();clearInterval(timer);};
  },[querySymbols,refresh]);
  async function addWatch(e:React.FormEvent){
    e.preventDefault();setError("");const s=normalizeSymbol(symbol);
    if(!uid||!validSymbol(s,market)){setError("Confira o ticker e o mercado.");return;}
    try{await setDoc(doc(db,"users",uid,"investmentWatchlist",market+"_"+s),{symbol:s,market,status});setSymbol("");}catch{setError("Não foi possível salvar o ativo.");}
  }
  async function removeWatch(w:Watch){if(!uid)return;try{await deleteDoc(doc(db,"users",uid,"investmentWatchlist",w.market+"_"+w.symbol));}catch{setError("Não foi possível remover o ativo.");}}
  async function importReport(e:React.FormEvent){
    e.preventDefault();setError("");if(!uid)return;
    try{const data=parseReport(raw);const id=data.type+"_"+data.asOf.replace(/[^0-9]/g,"");await setDoc(doc(db,"users",uid,"investmentReports",id),data);setRaw("");setSelected(id);}
    catch(err){setError(err instanceof Error?err.message:"Falha ao importar relatório.");}
  }
  const current=reports.find(r=>r.id===selected)||reports[0];
  const projection=budget!==""&&annual!==""?monthlyCdi(Number(budget),Number(annual)):null;
  if(!uid)return <p>Entre na sua conta para acessar a inteligência financeira.</p>;
  return <section className="space-y-4 text-[var(--text-primary)]">
    <div className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-emerald-500 font-bold uppercase">Investment Intelligence</p><h3 className="text-xl font-black">Radar de investimentos</h3><p className="text-xs text-[var(--text-muted)]">Dados privados, análise crítica e acompanhamento de teses.</p></div><Activity className="text-emerald-500"/></div></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[["Ativos cadastrados",holdings.length],["Radar",tracked.length],["Relatórios recentes",reports.length]].map(([label,value])=><div key={label} className={panel}><p className="text-xs text-[var(--text-muted)]">{label}</p><p className="text-2xl font-black">{value}</p></div>)}</div>
    {syncError&&<p role="alert" className="text-sm text-amber-500">{syncError}</p>}
    {error&&<p role="alert" className="text-sm text-red-500">{error}</p>}
    <div className={panel}><div className="flex justify-between items-center gap-2"><h4 className="font-bold">Cotações do radar</h4><button className={btn} disabled={loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={13} className="inline mr-1"/>{loading?"Consultando":"Atualizar"}</button></div><p className="text-xs text-[var(--text-muted)] my-2">Atualização a cada minuto enquanto esta tela estiver aberta. Dados podem estar atrasados; sem preço fictício. Valores na moeda original.</p>
    {quoteError&&<p className="text-xs text-amber-500">{quoteError}</p>}
    {!tracked.length&&<p className="text-sm py-3">Adicione ativos ao radar ou cadastre uma posição.</p>}
    <div className="overflow-x-auto"><table className="w-full text-xs min-w-[490px]"><thead><tr className="text-left text-[var(--text-muted)]"><th className="p-2">Ativo</th><th>Estratégia</th><th>Preço</th><th>Fonte / referência</th></tr></thead><tbody>{tracked.map(t=>{const q=quotes[key(t)];return <tr key={key(t)} className="border-t border-[var(--border-color)]"><td className="p-2 font-bold">{t.symbol}</td><td>{t.label}</td><td>{q?.price!=null?money(q.price,q.currency):"—"}</td><td className="py-2">{q?.asOf? <>{q.source}<br/>{date(q.asOf)}</>:q?.reason||"Aguardando consulta"}</td></tr>})}</tbody></table></div></div>
    <div className={panel}><h4 className="font-bold mb-3">Watchlist e revisão de tese</h4><form onSubmit={addWatch} className="grid grid-cols-1 sm:grid-cols-4 gap-2"><input aria-label="Ticker" className={field} value={symbol} onChange={e=>setSymbol(e.target.value)} placeholder="Ticker"/><select aria-label="Mercado" className={field} value={market} onChange={e=>setMarket(e.target.value as Market)}><option value="BR">B3</option><option value="US">EUA</option><option value="CRYPTO">Cripto</option></select><select aria-label="Estratégia" className={field} value={status} onChange={e=>setStatus(e.target.value as Watch["status"])}><option value="watch">Monitorar</option><option value="review">Revisar tese</option></select><button className={btn}><Plus size={14} className="inline"/> Adicionar</button></form><div className="mt-3 space-y-2">{watch.map(w=><div key={key(w)} className="flex items-center justify-between text-sm"><span>{w.symbol} · {w.status==="review"?"Revisar tese":"Monitorar"}</span><button aria-label={"Remover "+w.symbol} className={btn} onClick={()=>removeWatch(w)}><Trash2 size={13}/></button></div>)}</div><p className="text-xs text-[var(--text-muted)] mt-2">Adicionar ao radar não registra uma compra.</p></div>
    <div className={panel}><h4 className="font-bold flex gap-2 items-center"><FileText size={17}/> Central de análises</h4><div className="grid grid-cols-1 sm:grid-cols-3 gap-2 my-3">{cadences.map(([name,time])=><div key={name} className="rounded-xl border border-[var(--border-color)] p-3"><p className="font-bold text-sm">{name}</p><p className="text-xs">{time}</p><p className="text-xs text-[var(--text-muted)]">Cadência planejada · conexão externa não verificada</p></div>)}</div>
    <form onSubmit={importReport} className="space-y-2"><label className="text-xs font-bold" htmlFor="analysis-json">Importar relatório JSON (v1)</label><textarea id="analysis-json" className={field} rows={4} value={raw} onChange={e=>setRaw(e.target.value)} placeholder="Cole aqui o relatório estruturado produzido pela análise."/><button className={btn} disabled={!raw.trim()}>Salvar relatório privado</button></form>
    {reports.length>0&&<select aria-label="Histórico" className={field+" mt-3"} value={current?.id||""} onChange={e=>setSelected(e.target.value)}>{reports.map(r=><option key={r.id} value={r.id}>{r.data.type} · {date(r.data.asOf)}</option>)}</select>}
    {current?<article className="mt-4 space-y-3"><p className="text-sm whitespace-pre-wrap">{current.data.summary}</p>{current.data.assets.map(a=><details key={key(a)} className="border border-[var(--border-color)] rounded-xl p-3"><summary className="font-bold cursor-pointer">{a.symbol} · {a.thesis}</summary>{[["A favor",a.pros],["Contra",a.cons],["Riscos",a.risks],["Invalidação",a.invalidation],["Valuation",a.valuation],["Rendimentos",a.dividends]].map(([label,value])=><p key={label} className="text-sm mt-2 whitespace-pre-wrap"><b>{label}: </b>{value||"Não informado"}</p>)}</details>)}<p className="text-xs text-amber-500 whitespace-pre-wrap">Limitações: {current.data.limitations}</p>{current.data.sources.map((s,i)=><a className="block text-xs text-blue-500 break-all underline" href={s.url} key={i} target="_blank" rel="noopener noreferrer">{s.title} · {s.date}</a>)}</article>:<p className="text-sm mt-3 text-[var(--text-muted)]">Nenhum relatório importado. Não há análise automática publicada neste ambiente.</p>}</div>
    <div className={panel}><h4 className="font-bold">Custo de oportunidade · CDI</h4><div className="grid grid-cols-2 gap-2 mt-3"><label className="text-xs">Aporte em R$<input className={field} type="number" min="0" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label className="text-xs">CDI anual (%)<input className={field} type="number" min="0" step=".01" value={annual} onChange={e=>setAnnual(e.target.value)}/></label></div><p className="text-xl font-bold mt-3">{projection===null?"—":money(projection)} <span className="text-xs font-normal">bruto / 21 dias úteis</span></p><p className="text-xs text-[var(--text-muted)]">Hipótese informada pelo usuário; não é cotação atual nem garantia de retorno.</p></div>
    <p className="text-xs text-[var(--text-muted)] flex gap-2"><ShieldCheck size={16}/> Informações para estudo. Nenhuma ordem de compra ou venda é executada.</p>
  </section>;
}
