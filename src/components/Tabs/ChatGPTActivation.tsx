import React,{useEffect,useState} from "react";
import {CalendarClock,Check,Copy,ExternalLink,ShieldCheck,Info} from "lucide-react";
import {doc,onSnapshot,setDoc,serverTimestamp} from "firebase/firestore";
import {useAuthState} from "react-firebase-hooks/auth";
import {auth,db} from "../../lib/firebase";
import {TASKS,preferences} from "../../lib/chatgptActivation.mjs";

const card="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4 sm:p-6";
const button="min-h-11 rounded-xl px-4 py-2 text-sm font-semibold border border-[var(--border-color)] disabled:opacity-50";
export default function ChatGPTActivation(){
 const [user]=useAuthState(auth);
 const uid=user?.uid;
 const [selected,setSelected]=useState<string[]>([]);
 const [consent,setConsent]=useState(false);
 const [saved,setSaved]=useState(false);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
   setConsent(false);setSelected([]);setSaved(false);setReady(false);setMessage("");
   if(!uid)return;
   return onSnapshot(doc(db,"users",uid,"integrationPreferences","chatgpt"),snap=>{
     const d=snap.data();
     setSaved(d?.enabled===true);setConsent(d?.enabled===true);
     setSelected(d?.enabled===true?TASKS.filter(t=>d[t.id]===true).map(t=>t.id):TASKS.map(t=>t.id));
     setReady(true);
   },()=>{setReady(false);setMessage("Preferências indisponíveis. Verifique o ambiente Firebase.");});
 },[uid]);
 const toggle=(id:string)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
 async function save(enabled:boolean){
   if(!uid||!ready||busy||enabled&&(!consent||!selected.length))return;
   setBusy(true);setMessage("");
   try{await setDoc(doc(db,"users",uid,"integrationPreferences","chatgpt"),{...preferences(enabled,selected),updatedAt:serverTimestamp()});setMessage(enabled?"Preferências salvas. Ative cada modelo na sua conta ChatGPT.":"Preferências revogadas no Tarflow. Gerencie ou desative separadamente as tarefas já criadas no ChatGPT.");}
   catch{setMessage("Não foi possível salvar as preferências.");}
   finally{setBusy(false);}
 }
 async function copy(prompt:string){
   try{await navigator.clipboard.writeText(prompt);setMessage("Modelo copiado. Cole-o no ChatGPT e revise antes de confirmar.");}
   catch{setMessage("Não foi possível copiar. Selecione e copie o texto manualmente.");}
 }
 if(!uid)return null;
 return <section className="space-y-4 text-[var(--text-primary)]">
   <div className={card}><p className="text-xs font-bold uppercase tracking-wider text-[var(--info)]">Tarflow · Integrações</p><h3 className="text-2xl font-bold mt-2">Seu ChatGPT, sua estratégia</h3><p className="text-sm mt-2 text-[var(--text-secondary)]">Configure análises financeiras na sua conta pessoal, sem inserir chave de API ou senha no Tarflow.</p></div>
   <div className={card}><h4 className="font-bold flex items-center gap-2"><ShieldCheck size={20}/> Autorização opcional</h4><p className="text-sm mt-2 text-[var(--text-secondary)]">Ao aceitar, você permite que o Tarflow guarde suas preferências de agendamento. Nenhuma informação bancária é enviada ao ChatGPT. Abrir o ChatGPT não conecta nem verifica sua conta. Você deve revisar e criar cada tarefa lá. O recurso depende da disponibilidade na sua conta.</p>
   <label className="flex items-start gap-3 mt-4 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={!ready||busy} onChange={e=>setConsent(e.target.checked)}/> Quero utilizar os modelos de tarefas do ChatGPT e salvar minhas preferências no Tarflow.</label>
   <div className="grid gap-2 mt-4">{TASKS.map(t=><label className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] p-3" key={t.id}><input type="checkbox" disabled={!ready||!consent||busy} checked={selected.includes(t.id)} onChange={()=>toggle(t.id)}/><span><strong className="block text-sm">{t.title}</strong><span className="text-xs text-[var(--text-muted)]">{t.schedule}</span></span></label>)}</div>
   <div className="flex flex-wrap gap-2 mt-4"><button className={button+" bg-[var(--brand-action)] text-white"} disabled={!ready||!consent||!selected.length||busy} onClick={()=>save(true)}>Salvar preferências</button>{saved&&<button className={button} disabled={busy} onClick={()=>save(false)}>Revogar no Tarflow</button>}</div></div>
   {message&&<p role="status" className="text-sm p-3 border border-[var(--border-color)] rounded-xl">{message}</p>}
   {saved&&consent&&<div className={card}><h4 className="font-bold flex gap-2"><CalendarClock size={19}/> Ativação manual no ChatGPT</h4><p className="text-xs mt-2 text-[var(--text-muted)]">Preferências salvas não significam tarefas criadas. Nenhuma ativação é verificada pelo Tarflow.</p>{TASKS.filter(t=>selected.includes(t.id)).map(t=><details className="mt-3 rounded-xl border border-[var(--border-color)] p-3" key={t.id}><summary className="cursor-pointer font-semibold text-sm">{t.title}</summary><p className="text-sm my-3 select-text whitespace-pre-wrap">{t.prompt}</p><div className="flex flex-wrap gap-2"><button className={button} onClick={()=>copy(t.prompt)}><Copy size={15} className="inline mr-1"/> Copiar modelo</button><a className={button+" inline-flex items-center gap-2"} href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Abrir ChatGPT <ExternalLink size={14}/></a></div></details>)}</div>}
   <div className={card}><p className="text-sm flex items-start gap-2"><Info size={18} className="shrink-0"/> Você pode continuar usando o Tarflow sem ativar o ChatGPT. As tarefas criadas externamente não são canceladas automaticamente ao revogar preferências aqui.</p><a className="text-sm underline text-[var(--info)] inline-block mt-2" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Gerenciar na conta ChatGPT</a></div>
 </section>;
}
