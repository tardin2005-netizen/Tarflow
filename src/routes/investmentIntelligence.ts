import express from "express";
import { normalizeSymbol, validSymbol } from "../lib/investmentIntelligence.mjs";

const router = express.Router();
type Quote = {symbol:string; market:string; price:number|null; currency:string; asOf:string|null; fetchedAt:string; source:string; status:"available"|"unavailable"; reason?:string};
const cache = new Map<string,{until:number;quote:Quote}>();
const inFlight = new Map<string,Promise<Quote>>();
const requests = new Map<string,{until:number;count:number}>();
const currency = (market:string) => market==="US"?"USD":"BRL";
function missing(symbol:string,market:string,source:string,reason:string):Quote {
  return {symbol,market,price:null,currency:currency(market),asOf:null,fetchedAt:new Date().toISOString(),source,status:"unavailable",reason};
}
async function readQuote(symbol:string,market:string):Promise<Quote> {
  const source=market==="BR"?"brapi":market==="US"?"Finnhub":"Binance";
  try {
    let price:number, timestamp:unknown;
    if(market==="BR"){
      const url=new URL("https://brapi.dev/api/quote/"+encodeURIComponent(symbol));
      if(process.env.BRAPI_TOKEN) url.searchParams.set("token",process.env.BRAPI_TOKEN);
      const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
      if(!response.ok) return missing(symbol,market,source,"Provedor indisponível ou limite de acesso.");
      const data=await response.json(); const q=data.results?.[0];
      if(q?.symbol!==symbol) return missing(symbol,market,source,"Ticker não retornado.");
      price=q.regularMarketPrice;timestamp=q.regularMarketTime;
    }else if(market==="US"){
      if(!process.env.FINNHUB_TOKEN) return missing(symbol,market,source,"Provedor internacional não configurado.");
      const url=new URL("https://finnhub.io/api/v1/quote");url.searchParams.set("symbol",symbol);url.searchParams.set("token",process.env.FINNHUB_TOKEN);
      const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
      if(!response.ok) return missing(symbol,market,source,"Provedor indisponível ou limite de acesso.");
      const q=await response.json();price=q.c;timestamp=typeof q.t==="number"?q.t*1000:null;
    }else{
      const response=await fetch("https://api.binance.com/api/v3/ticker/24hr?symbol=BTCBRL",{signal:AbortSignal.timeout(8000)});
      if(!response.ok) return missing(symbol,market,source,"Provedor indisponível.");
      const q=await response.json();price=Number(q.lastPrice);timestamp=q.closeTime;
    }
    const date=new Date(typeof timestamp==="number"||typeof timestamp==="string"?timestamp:NaN);
    if(typeof price!=="number"||!Number.isFinite(price)||price<=0||!Number.isFinite(date.getTime())||date.getTime()>Date.now()+300000) return missing(symbol,market,source,"Preço ou horário de mercado não confirmado.");
    return {symbol,market,price,currency:currency(market),asOf:date.toISOString(),fetchedAt:new Date().toISOString(),source,status:"available"};
  }catch{return missing(symbol,market,source,"Não foi possível consultar o provedor.");}
}
function cached(symbol:string,market:string):Promise<Quote>{
  const key=market+":"+symbol;const prev=cache.get(key);
  if(prev&&prev.until>Date.now()) return Promise.resolve(prev.quote);
  const running=inFlight.get(key);if(running)return running;
  if(cache.size>=500)cache.delete(cache.keys().next().value!);
  const promise=readQuote(symbol,market).then(quote=>{cache.set(key,{until:Date.now()+(quote.status==="available"?60000:30000),quote});return quote;}).finally(()=>inFlight.delete(key));
  inFlight.set(key,promise);return promise;
}
router.get("/quotes", async(req,res)=>{
  const ip=req.ip||"unknown";const now=Date.now();
  for(const [key,v] of requests) if(v.until<=now) requests.delete(key);
  const entry=requests.get(ip)||{until:now+60000,count:0};
  if(requests.size>1000&&!requests.has(ip))return res.status(429).json({error:"Tente novamente em instantes."});
  if(++entry.count>15)return res.status(429).json({error:"Limite de consultas por minuto."});requests.set(ip,entry);
  const raw=typeof req.query.symbols==="string"?req.query.symbols:"";
  const items=[...new Set(raw.split(",").filter(Boolean))];
  if(!items.length||items.length>20)return res.status(400).json({error:"Informe de 1 a 20 ativos."});
  const parsed=items.map(item=>{const [market,symbol,...rest]=item.split(":");return {market,symbol:normalizeSymbol(symbol),rest};});
  if(parsed.some(x=>x.rest.length||!validSymbol(x.symbol,x.market)))return res.status(400).json({error:"Ticker ou mercado inválido."});
  const quotes=await Promise.all(parsed.map(x=>cached(x.symbol,x.market)));
  res.set("Cache-Control","no-store").json({quotes,notice:"Dados do provedor, possivelmente atrasados; horário de mercado não é horário de consulta."});
});
export default router;
